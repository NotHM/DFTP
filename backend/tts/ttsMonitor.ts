import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { TtsManifest, TtsManifestEntry, TtsTraceEntry, TtsTraceStage } from '../../src/types.ts';
import { collectRequiredTtsCorpus, type TtsCorpusItem } from '../../src/utils/ttsCorpus.ts';
import { fnv1aPhraseKey } from '../../src/utils/ttsProsody.ts';
import {
  compressWavToMp3,
  isValidMp3Buffer,
  loadExistingTtsManifest,
  PUBLIC_CACHE_DIR,
  readMp3DurationSec,
  synthesizePhraseWithLocalAi,
  writeManifestFiles,
} from './generateTtsCache.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_ERROR_LOG_PATH = path.resolve(__dirname, '../data/tts-error-log.json');
const MAX_TRACE_ENTRIES = 250;
const MAX_INCIDENTS = 200;
const DEFAULT_MAX_AUTO_ATTEMPTS = 3;
const DEFAULT_COOLDOWN_MS = 60_000;

export type TtsErrorCode =
  | 'MISSING_STATIC_AUDIO'
  | 'CORRUPT_AUDIO_PAYLOAD'
  | 'MANIFEST_DRIFT'
  | 'SYNTHESIS_ENGINE_FAILURE'
  | 'BROWSER_ONNX_FAILURE'
  | 'PLAYBACK_ELEMENT_FAILURE'
  | 'UNKNOWN_TTS_ERROR';

export type TtsIncidentStatus = 'open' | 'resolving' | 'resolved' | 'escalated';

export interface TtsIncidentHistoryEntry {
  timestampIso: string;
  status: TtsIncidentStatus;
  note: string;
}

export interface TtsErrorIncident {
  incidentId: string;
  errorCode: TtsErrorCode;
  key: string;
  stage: TtsTraceStage;
  status: TtsIncidentStatus;
  occurrences: number;
  attempts: number;
  maxAutoAttempts: number;
  firstSeenIso: string;
  lastSeenIso: string;
  lastError: string;
  resolutionAction?: string;
  resolvedAtIso?: string;
  history: TtsIncidentHistoryEntry[];
}

export interface TtsErrorLogSnapshot {
  version: number;
  updatedAtIso: string;
  totalLoggedTraces: number;
  stats: {
    open: number;
    resolving: number;
    resolved: number;
    escalated: number;
  };
  incidents: TtsErrorIncident[];
  recentTraces: TtsTraceEntry[];
}

export interface TtsMonitorLogger {
  info: (line: string) => void;
  warn: (line: string) => void;
  error: (line: string) => void;
}

export interface TtsBackendMonitorOptions {
  cacheDir?: string;
  errorLogPath?: string;
  persistToDisk?: boolean;
  autoRemediate?: boolean;
  remediationCooldownMs?: number;
  maxAutoAttempts?: number;
  corpusItems?: TtsCorpusItem[];
  logger?: TtsMonitorLogger;
  repairCorpusKey?: (item: TtsCorpusItem, key: string) => Promise<{
    action: string;
  }>;
  syncManifest?: () => TtsManifest;
}

const REDACT_FIELDS = new Set(['rawText', 'naturalText', 'rawPreview', 'phonemes', 'body']);

function sanitizeLogPayload(payload: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(payload)) {
    if (REDACT_FIELDS.has(k)) continue;
    if (v !== undefined) out[k] = v;
  }
  return out;
}

export function classifyTtsError(
  stage: TtsTraceStage,
  rawError = '',
  detail = ''
): TtsErrorCode {
  const text = `${rawError} ${detail}`.toLowerCase();
  if (
    text.includes('404') ||
    text.includes('not found') ||
    text.includes('enoent') ||
    text.includes('missing')
  ) {
    return 'MISSING_STATIC_AUDIO';
  }
  if (
    text.includes('invalid static audio') ||
    text.includes('invalid audio payload') ||
    text.includes('unexpected content-type') ||
    text.includes('failed validation') ||
    text.includes('corrupt')
  ) {
    return 'CORRUPT_AUDIO_PAYLOAD';
  }
  if (text.includes('manifest')) {
    return 'MANIFEST_DRIFT';
  }
  if (stage === 'browser_kokoro_phoneme' || stage === 'browser_transformers') {
    return 'BROWSER_ONNX_FAILURE';
  }
  if (
    stage === 'backend_ai' ||
    text.includes('onnx') ||
    text.includes('kokoro') ||
    text.includes('synthesis') ||
    text.includes('tts')
  ) {
    return 'SYNTHESIS_ENGINE_FAILURE';
  }
  if (
    text.includes('decodeaudio') ||
    text.includes('notallowederror') ||
    text.includes('speechsynthesis') ||
    text.includes('playback')
  ) {
    return 'PLAYBACK_ELEMENT_FAILURE';
  }
  return 'UNKNOWN_TTS_ERROR';
}

function buildIncidentId(errorCode: TtsErrorCode, key: string): string {
  const raw = `${errorCode}:${key || 'unknown'}`;
  return `inc_${fnv1aPhraseKey(raw).replace(/^tts_/, '')}`;
}

function defaultLogger(): TtsMonitorLogger {
  return {
    info: (line) => console.info(line),
    warn: (line) => console.warn(line),
    error: (line) => console.error(line),
  };
}

/**
 * Repair or re-synthesize a static Kokoro-82M MP3 corpus asset and synchronize manifest files.
 */
async function defaultRepairCorpusEntry(
  item: TtsCorpusItem,
  key: string,
  cacheDir: string
): Promise<{ action: string }> {
  const mp3Path = path.resolve(cacheDir, `${key}.mp3`);
  if (!mp3Path.startsWith(cacheDir + path.sep)) {
    throw new Error('Blocked out-of-bounds repair path');
  }

  const manifest = loadExistingTtsManifest({ filterMissingFiles: false });
  if (fs.existsSync(mp3Path)) {
    const existingBytes = new Uint8Array(fs.readFileSync(mp3Path));
    if (isValidMp3Buffer(existingBytes)) {
      const existingEntry = manifest.entries[key];
      if (
        existingEntry &&
        existingEntry.file === `tts-cache/${key}.mp3` &&
        (existingEntry.durationSec || 0) > 0.2
      ) {
        return { action: 'VERIFIED_STATIC_MP3_OK' };
      }
      const durationSec = (await readMp3DurationSec(mp3Path)) ?? existingEntry?.durationSec ?? 1.0;
      const patched: TtsManifestEntry = {
        ...(existingEntry || {
          key,
          file: `tts-cache/${key}.mp3`,
          rawText: item.rawText,
          naturalText: item.rawText,
          voice: 'am_michael',
          sampleRate: 24000,
          durationSec,
          bytes: existingBytes.byteLength,
          model: 'onnx-community/Kokoro-82M-v1.0-ONNX (q8)',
          generatedAtIso: new Date().toISOString(),
        }),
        key,
        file: `tts-cache/${key}.mp3`,
        durationSec,
        bytes: existingBytes.byteLength,
      };
      manifest.entries[key] = patched;
      writeManifestFiles(manifest, cacheDir === PUBLIC_CACHE_DIR);
      return { action: 'REPAIRED_MANIFEST_ENTRY' };
    }
  }

  const { entry } = await synthesizePhraseWithLocalAi(item.rawText, {
    force: true,
    saveManifest: false,
    writeCacheFile: true,
    engine: 'auto',
    voice: 'am_michael',
  });
  const wavPath = path.resolve(PUBLIC_CACHE_DIR, `${entry.key}.wav`);
  const targetMp3 = path.resolve(cacheDir, `${entry.key}.mp3`);
  fs.mkdirSync(cacheDir, { recursive: true });
  const mp3Bytes = await compressWavToMp3(wavPath, targetMp3);
  if (fs.existsSync(wavPath)) {
    fs.unlinkSync(wavPath);
  }
  const actualDur = (await readMp3DurationSec(targetMp3)) ?? entry.durationSec;
  entry.file = `tts-cache/${entry.key}.mp3`;
  entry.bytes = mp3Bytes.byteLength;
  entry.durationSec = actualDur > 0.2 ? actualDur : entry.durationSec;

  const latestManifest = loadExistingTtsManifest({ filterMissingFiles: false });
  latestManifest.version = 3;
  latestManifest.entries[entry.key] = entry;
  writeManifestFiles(latestManifest, cacheDir === PUBLIC_CACHE_DIR);
  return { action: 'REBUILT_KOKORO_MP3' };
}

/**
 * Server-side TTS observability, structured console logging, error incident tracker, and
 * automated self-healing workflow. Never expose instance output directly to frontend users.
 */
export function createTtsBackendMonitor(options: TtsBackendMonitorOptions = {}) {
  const cacheDir = options.cacheDir || PUBLIC_CACHE_DIR;
  const errorLogPath =
    options.errorLogPath || process.env.DFTP_TTS_ERROR_LOG_PATH || DEFAULT_ERROR_LOG_PATH;
  const persistToDisk = options.persistToDisk ?? true;
  const autoRemediate = options.autoRemediate ?? true;
  const cooldownMs = options.remediationCooldownMs ?? DEFAULT_COOLDOWN_MS;
  const maxAutoAttempts = options.maxAutoAttempts ?? DEFAULT_MAX_AUTO_ATTEMPTS;
  const logger = options.logger || defaultLogger();

  const corpusItems = options.corpusItems || collectRequiredTtsCorpus();
  const corpusByKey = new Map<string, TtsCorpusItem>();
  for (const item of corpusItems) {
    corpusByKey.set(item.key, item);
  }

  const incidentsById = new Map<string, TtsErrorIncident>();
  const traces: TtsTraceEntry[] = [];
  const inFlightRemediations = new Map<string, Promise<boolean>>();
  const lastAttemptAtByIncident = new Map<string, number>();
  let totalLoggedTraces = 0;

  const emitLog = (
    level: 'info' | 'warn' | 'error',
    event: string,
    payload: Record<string, unknown>
  ) => {
    const clean = sanitizeLogPayload({
      timestampIso: new Date().toISOString(),
      ...payload,
    });
    const line = `[DFTP Backend TTS][${level.toUpperCase()}][${event}] ${JSON.stringify(clean)}`;
    logger[level](line);
  };

  const loadPersistedState = () => {
    if (!persistToDisk || !fs.existsSync(errorLogPath)) return;
    try {
      const raw = JSON.parse(fs.readFileSync(errorLogPath, 'utf8')) as Partial<TtsErrorLogSnapshot>;
      if (Array.isArray(raw.incidents)) {
        for (const inc of raw.incidents.slice(0, MAX_INCIDENTS)) {
          if (inc && typeof inc.incidentId === 'string') {
            incidentsById.set(inc.incidentId, {
              ...inc,
              status: inc.status === 'resolving' ? 'open' : inc.status,
              history: Array.isArray(inc.history) ? inc.history.slice(0, 10) : [],
            });
          }
        }
      }
      if (Array.isArray(raw.recentTraces)) {
        traces.push(...raw.recentTraces.slice(0, MAX_TRACE_ENTRIES));
      }
      if (typeof raw.totalLoggedTraces === 'number') {
        totalLoggedTraces = raw.totalLoggedTraces;
      }
    } catch (err) {
      emitLog('warn', 'INCIDENT_STORE_READ_WARN', {
        error: err instanceof Error ? err.message : String(err),
      });
    }
  };

  const buildSnapshot = (): TtsErrorLogSnapshot => {
    const incidents = Array.from(incidentsById.values()).sort((a, b) =>
      b.lastSeenIso.localeCompare(a.lastSeenIso)
    );
    const stats = { open: 0, resolving: 0, resolved: 0, escalated: 0 };
    for (const inc of incidents) {
      stats[inc.status]++;
    }
    return {
      version: 1,
      updatedAtIso: new Date().toISOString(),
      totalLoggedTraces,
      stats,
      incidents: incidents.slice(0, MAX_INCIDENTS),
      recentTraces: traces.slice(0, MAX_TRACE_ENTRIES),
    };
  };

  const persistState = () => {
    if (!persistToDisk) return;
    try {
      fs.mkdirSync(path.dirname(errorLogPath), { recursive: true });
      const snapshot = buildSnapshot();
      const tmpPath = `${errorLogPath}.tmp-${process.pid}`;
      fs.writeFileSync(tmpPath, JSON.stringify(snapshot, null, 2), 'utf8');
      fs.renameSync(tmpPath, errorLogPath);
    } catch (err) {
      emitLog('error', 'INCIDENT_STORE_WRITE_FAIL', {
        error: err instanceof Error ? err.message : String(err),
      });
    }
  };

  const pushTrace = (entry: TtsTraceEntry) => {
    const safeEntry: TtsTraceEntry = {
      ...entry,
      rawPreview: entry.rawPreview ? '[redacted]' : '',
      naturalText: entry.naturalText ? '[redacted]' : '',
      phonemes: undefined,
    };
    traces.unshift(safeEntry);
    if (traces.length > MAX_TRACE_ENTRIES) {
      traces.length = MAX_TRACE_ENTRIES;
    }
    totalLoggedTraces++;
  };

  const appendHistory = (inc: TtsErrorIncident, status: TtsIncidentStatus, note: string) => {
    inc.history.unshift({
      timestampIso: new Date().toISOString(),
      status,
      note: note.slice(0, 240),
    });
    if (inc.history.length > 10) {
      inc.history.length = 10;
    }
  };

  const upsertFailureIncident = (
    errorCode: TtsErrorCode,
    key: string,
    stage: TtsTraceStage,
    errorMessage: string
  ): TtsErrorIncident => {
    const nowIso = new Date().toISOString();
    const incidentId = buildIncidentId(errorCode, key);
    const existing = incidentsById.get(incidentId);
    if (existing) {
      existing.occurrences += 1;
      existing.lastSeenIso = nowIso;
      existing.lastError = errorMessage.slice(0, 240);
      existing.stage = stage;
      if (existing.status === 'resolved') {
        existing.status = 'open';
        existing.resolvedAtIso = undefined;
        appendHistory(existing, 'open', `Reopened after recurrence: ${errorMessage}`);
      }
      if (incidentsById.size > MAX_INCIDENTS) {
        const oldest = Array.from(incidentsById.keys()).pop();
        if (oldest && oldest !== incidentId) incidentsById.delete(oldest);
      }
      persistState();
      return existing;
    }

    const created: TtsErrorIncident = {
      incidentId,
      errorCode,
      key,
      stage,
      status: 'open',
      occurrences: 1,
      attempts: 0,
      maxAutoAttempts,
      firstSeenIso: nowIso,
      lastSeenIso: nowIso,
      lastError: errorMessage.slice(0, 240),
      history: [{ timestampIso: nowIso, status: 'open', note: errorMessage.slice(0, 240) }],
    };
    incidentsById.set(incidentId, created);
    persistState();
    return created;
  };

  const resolveIncident = (incident: TtsErrorIncident, resolutionAction: string, note: string) => {
    const nowIso = new Date().toISOString();
    incident.status = 'resolved';
    incident.resolutionAction = resolutionAction;
    incident.resolvedAtIso = nowIso;
    appendHistory(incident, 'resolved', `${resolutionAction}: ${note}`);
    persistState();
    emitLog('info', 'TTS_INCIDENT_RESOLVED', {
      incidentId: incident.incidentId,
      errorCode: incident.errorCode,
      key: incident.key,
      stage: incident.stage,
      resolutionAction,
      attempts: incident.attempts,
    });
  };

  const resolveOpenIncidentsForKey = (key: string, resolutionAction: string, note: string) => {
    for (const inc of incidentsById.values()) {
      if (inc.key === key && (inc.status === 'open' || inc.status === 'resolving')) {
        resolveIncident(inc, resolutionAction, note);
      }
    }
  };

  const remediateIncident = async (
    incident: TtsErrorIncident,
    force = false
  ): Promise<boolean> => {
    if (!autoRemediate) return false;
    if (incident.status === 'resolved' || incident.status === 'escalated') {
      return incident.status === 'resolved';
    }
    const pending = inFlightRemediations.get(incident.incidentId);
    if (pending) return pending;

    const lastAttemptAt = lastAttemptAtByIncident.get(incident.incidentId) || 0;
    if (!force && cooldownMs > 0 && Date.now() - lastAttemptAt < cooldownMs) {
      return false;
    }
    if (incident.attempts >= incident.maxAutoAttempts) {
      incident.status = 'escalated';
      appendHistory(
        incident,
        'escalated',
        `Reached max automated remediation attempts (${incident.maxAutoAttempts}).`
      );
      persistState();
      emitLog('error', 'TTS_INCIDENT_ESCALATED', {
        incidentId: incident.incidentId,
        errorCode: incident.errorCode,
        key: incident.key,
        attempts: incident.attempts,
      });
      return false;
    }

    const job = (async (): Promise<boolean> => {
      lastAttemptAtByIncident.set(incident.incidentId, Date.now());
      incident.status = 'resolving';
      incident.attempts += 1;
      appendHistory(
        incident,
        'resolving',
        `Automated resolution attempt #${incident.attempts} started.`
      );
      persistState();
      emitLog('info', 'TTS_AUTO_REMEDIATION_START', {
        incidentId: incident.incidentId,
        errorCode: incident.errorCode,
        key: incident.key,
        attempt: incident.attempts,
      });

      try {
        if (incident.errorCode === 'MANIFEST_DRIFT') {
          if (options.syncManifest) {
            options.syncManifest();
          } else {
            const loaded = loadExistingTtsManifest({ filterMissingFiles: true });
            writeManifestFiles(loaded, false);
          }
          resolveIncident(incident, 'RESYNCED_MANIFEST', 'Rebuilt valid static manifest.');
          return true;
        }

        const corpusItem = corpusByKey.get(incident.key);
        if (!corpusItem) {
          emitLog('info', 'TTS_REMEDIATION_SKIPPED_DYNAMIC_KEY', {
            incidentId: incident.incidentId,
            key: incident.key,
          });
          incident.status = 'open';
          persistState();
          return false;
        }

        const result = options.repairCorpusKey
          ? await options.repairCorpusKey(corpusItem, incident.key)
          : await defaultRepairCorpusEntry(corpusItem, incident.key, cacheDir);

        resolveIncident(
          incident,
          result.action,
          `Static corpus key ${incident.key} verified/restored.`
        );
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        const reachedLimit = incident.attempts >= incident.maxAutoAttempts;
        incident.status = reachedLimit ? 'escalated' : 'open';
        appendHistory(incident, incident.status, `Attempt #${incident.attempts} failed: ${msg}`);
        persistState();
        emitLog('error', reachedLimit ? 'TTS_INCIDENT_ESCALATED' : 'TTS_AUTO_REMEDIATION_FAIL', {
          incidentId: incident.incidentId,
          errorCode: incident.errorCode,
          key: incident.key,
          attempt: incident.attempts,
          error: msg,
        });
        return false;
      } finally {
        inFlightRemediations.delete(incident.incidentId);
      }
    })();

    inFlightRemediations.set(incident.incidentId, job);
    return job;
  };

  loadPersistedState();

  return {
    getTraces(): TtsTraceEntry[] {
      return traces.slice(0, 100);
    },

    getIncidentSnapshot(): TtsErrorLogSnapshot {
      return buildSnapshot();
    },

    recordSynthesizeOutcome(input: {
      traceId: string;
      key: string;
      engine: string;
      ok: boolean;
      durationMs: number;
      cacheHit?: boolean;
      error?: string;
    }): { incident?: TtsErrorIncident } {
      pushTrace({
        traceId: input.traceId,
        timestampIso: new Date().toISOString(),
        key: input.key,
        rawPreview: '[redacted]',
        naturalText: '[redacted]',
        engine: input.engine,
        stage: 'backend_ai',
        ok: input.ok,
        durationMs: input.durationMs,
        detail: input.ok
          ? input.cacheHit
            ? `Served cached audio (${input.engine})`
            : `Synthesized fallback audio (${input.engine})`
          : undefined,
        error: input.ok ? undefined : input.error,
      });

      if (input.ok) {
        emitLog('info', 'TTS_SYNTHESIZE_OK', {
          traceId: input.traceId,
          key: input.key,
          engine: input.engine,
          cacheHit: Boolean(input.cacheHit),
          durationMs: input.durationMs,
        });
        resolveOpenIncidentsForKey(
          input.key,
          'SYNTHESIS_RECOVERED',
          `Backend synthesis succeeded (${input.engine}).`
        );
        persistState();
        return {};
      }

      const errorCode = classifyTtsError('backend_ai', input.error || '');
      const incident = upsertFailureIncident(
        errorCode,
        input.key,
        'backend_ai',
        input.error || 'Local AI synthesis failed'
      );
      emitLog('error', 'TTS_SYNTHESIZE_FAIL', {
        traceId: input.traceId,
        incidentId: incident.incidentId,
        errorCode,
        key: input.key,
        engine: input.engine,
        durationMs: input.durationMs,
        error: input.error,
      });

      if (corpusByKey.has(input.key)) {
        void remediateIncident(incident);
      }
      return { incident };
    },

    recordManifestError(errorMessage: string): TtsErrorIncident {
      const incident = upsertFailureIncident(
        'MANIFEST_DRIFT',
        'manifest',
        'static_cache',
        errorMessage
      );
      emitLog('error', 'TTS_MANIFEST_FAIL', {
        incidentId: incident.incidentId,
        error: errorMessage,
      });
      void remediateIncident(incident);
      return incident;
    },

    recordMissingStaticAssetRequest(key: string): TtsErrorIncident | null {
      if (!corpusByKey.has(key)) {
        emitLog('warn', 'TTS_STATIC_ASSET_UNKNOWN_404', { key });
        return null;
      }
      const incident = upsertFailureIncident(
        'MISSING_STATIC_AUDIO',
        key,
        'static_cache',
        `Client requested missing static MP3 asset tts-cache/${key}.mp3`
      );
      emitLog('warn', 'TTS_STATIC_ASSET_MISSING', {
        incidentId: incident.incidentId,
        key,
      });
      void remediateIncident(incident);
      return incident;
    },

    recordClientTrace(body: Partial<TtsTraceEntry>): {
      trace: TtsTraceEntry;
      incident?: TtsErrorIncident;
      remediationTriggered: boolean;
    } {
      const trace: TtsTraceEntry = {
        traceId: String(body.traceId || `cli_${Date.now().toString(36)}`).slice(0, 48),
        timestampIso:
          typeof body.timestampIso === 'string'
            ? body.timestampIso.slice(0, 40)
            : new Date().toISOString(),
        key: typeof body.key === 'string' ? body.key.slice(0, 48) : 'unknown',
        rawPreview: '',
        naturalText: '',
        stage: (body.stage || 'static_cache') as TtsTraceStage,
        ok: Boolean(body.ok),
        durationMs:
          typeof body.durationMs === 'number' && Number.isFinite(body.durationMs)
            ? body.durationMs
            : 0,
        detail: typeof body.detail === 'string' ? body.detail.slice(0, 200) : undefined,
        error: typeof body.error === 'string' ? body.error.slice(0, 200) : undefined,
      };
      pushTrace(trace);

      if (trace.ok) {
        emitLog('info', 'CLIENT_TTS_TRACE_OK', {
          traceId: trace.traceId,
          key: trace.key,
          stage: trace.stage,
          durationMs: trace.durationMs,
        });
        resolveOpenIncidentsForKey(
          trace.key,
          'CLIENT_PLAYBACK_RECOVERED',
          `Client verified ${trace.stage} playback succeeded.`
        );
        persistState();
        return { trace, remediationTriggered: false };
      }

      const errorCode = classifyTtsError(trace.stage, trace.error || '', trace.detail || '');
      const incident = upsertFailureIncident(
        errorCode,
        trace.key,
        trace.stage,
        trace.error || trace.detail || 'Client TTS stage failed'
      );
      emitLog('warn', 'CLIENT_TTS_ERROR_TRACE', {
        traceId: trace.traceId,
        incidentId: incident.incidentId,
        errorCode,
        key: trace.key,
        stage: trace.stage,
        durationMs: trace.durationMs,
        error: trace.error,
        detail: trace.detail,
      });

      let remediationTriggered = false;
      if (
        (errorCode === 'MISSING_STATIC_AUDIO' ||
          errorCode === 'CORRUPT_AUDIO_PAYLOAD' ||
          trace.stage === 'static_cache' ||
          trace.stage === 'backend_ai') &&
        corpusByKey.has(trace.key)
      ) {
        remediationTriggered = true;
        void remediateIncident(incident);
      }

      return { trace, incident, remediationTriggered };
    },

    async runIntegrityAuditAndAutoHeal(optionsAudit: { healMissing?: boolean } = {}): Promise<{
      totalCorpus: number;
      validCount: number;
      repairedCount: number;
      openIncidentCount: number;
    }> {
      const healMissing = optionsAudit.healMissing !== false;
      let validCount = 0;
      let repairedCount = 0;

      for (const item of corpusItems) {
        const mp3Path = path.resolve(cacheDir, `${item.key}.mp3`);
        const existsAndValid =
          mp3Path.startsWith(cacheDir + path.sep) &&
          fs.existsSync(mp3Path) &&
          isValidMp3Buffer(new Uint8Array(fs.readFileSync(mp3Path)));

        if (existsAndValid) {
          validCount++;
          resolveOpenIncidentsForKey(
            item.key,
            'VERIFIED_ON_AUDIT',
            'Integrity audit confirmed valid MP3 file.'
          );
          continue;
        }

        const inc = upsertFailureIncident(
          'MISSING_STATIC_AUDIO',
          item.key,
          'static_cache',
          `Integrity audit detected missing/corrupt asset for ${item.label}`
        );
        if (healMissing) {
          const ok = await remediateIncident(inc, true);
          if (ok) {
            repairedCount++;
            validCount++;
          }
        }
      }

      const snap = buildSnapshot();
      emitLog('info', 'TTS_BACKEND_AUDIT_COMPLETE', {
        totalCorpus: corpusItems.length,
        validCount,
        repairedCount,
        openIncidents: snap.stats.open,
        resolvedIncidents: snap.stats.resolved,
        escalatedIncidents: snap.stats.escalated,
      });

      return {
        totalCorpus: corpusItems.length,
        validCount,
        repairedCount,
        openIncidentCount: snap.stats.open,
      };
    },

    async waitForRemediations(): Promise<void> {
      const jobs = Array.from(inFlightRemediations.values());
      if (jobs.length > 0) {
        await Promise.allSettled(jobs);
      }
    },
  };
}

export type TtsBackendMonitor = ReturnType<typeof createTtsBackendMonitor>;
