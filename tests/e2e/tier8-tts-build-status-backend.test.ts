import './_helpers/domEnv';
import test from 'node:test';
import assert from 'node:assert/strict';
import { act } from 'react';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {
  clearTtsPlaybackNotice,
  speakNaturalSpeech,
  stopNaturalSpeech,
} from '../../src/utils/naturalTts';
import { collectTtsCorpusReport } from '../../src/utils/ttsCorpus';
import { createTtsBackendMonitor } from '../../backend/tts/ttsMonitor';
import { resetTestEnv } from './_helpers/domEnv';
import { click, mountApp } from './_helpers/renderHarness';
import { inspectDist, REPO_ROOT } from './_helpers/serverAndDist';

test('T8-1: Production build script invokes tts:build with local model verification & zero duplicates', () => {
  const pkg = JSON.parse(
    fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8')
  ) as { scripts: Record<string, string> };
  assert.match(pkg.scripts['tts:build'] || '', /generateTtsCache\.ts/);
  assert.match(pkg.scripts['tts:build'] || '', /--ensure-models/);
  assert.match(pkg.scripts['tts:build'] || '', /--compress=mp3/);
  assert.match(pkg.scripts['tts:build'] || '', /--strict/);
  assert.match(pkg.scripts['build'] || '', /tts:build.*vite build/);

  const report = collectTtsCorpusReport();
  assert.ok(report.uniqueCount >= 272);
  assert.equal(new Set(report.items.map((i) => i.key)).size, report.items.length);
});

test('T8-2: UI displays accurate playback tier status for cached, AI generation fallback, and last-resort robot TTS', async () => {

  // 1. Instant pre-cached audio -> shows "Instant Cached Voice" banner
  const appCached = await mountApp({ search: '?mode=serious' });
  try {
    const speakBtns = Array.from(appCached.rootEl.querySelectorAll('[data-testid^="quick-phrase-btn-"]'));
    assert.ok(speakBtns.length >= 2, 'Expected at least 2 quick phrase speak buttons');
    await click(speakBtns[0]);
    await appCached.flushAsync(60);

    const banner = appCached.findByTestId('tts-playback-status-banner');
    assert.ok(banner, 'Expected playback status banner in view');
    assert.equal(banner.getAttribute('data-tts-outcome'), 'cached_static');
    assert.match(banner.textContent || '', /Instant Cached Voice/i);
  } finally {
    stopNaturalSpeech();
    clearTtsPlaybackNotice();
    await appCached.unmount();
  }

  // 2. When static cache fails (404) & local AI backend succeeds -> shows "Live AI Generation Fallback"
  const wavHeader = new Uint8Array(64);
  wavHeader.set([0x52, 0x49, 0x46, 0x46, 56, 0, 0, 0, 0x57, 0x41, 0x56, 0x45, 0x66, 0x6d, 0x74, 0x20]);
  const appGen = await mountApp({
    search: '?mode=serious',
    fetchRouter: (url: string) => {
      if (url.includes('/tts-cache/')) {
        return new Response('Missing', { status: 404 });
      }
      if (url.includes('/api/tts/synthesize')) {
        return new Response(wavHeader.buffer as ArrayBuffer, {
          status: 200,
          headers: {
            'Content-Type': 'audio/wav',
            'X-DFTP-TTS-Model': 'onnx-community/Kokoro-82M-v1.0-ONNX (q8)',
          },
        });
      }
      return null;
    },
  });
  try {
    const genBtns = Array.from(appGen.rootEl.querySelectorAll('[data-testid^="quick-phrase-btn-"]'));
    assert.ok(genBtns.length >= 2, 'Expected second quick phrase speak button for generation fallback test');
    await click(genBtns[1]);
    await appGen.flushAsync(60);

    const banner = appGen.findByTestId('tts-playback-status-banner');
    assert.ok(banner, 'Expected generation fallback status banner in view');
    assert.equal(banner.getAttribute('data-tts-outcome'), 'generated_backend');
    assert.match(banner.textContent || '', /Live AI Generation Fallback/i);
  } finally {
    stopNaturalSpeech();
    clearTtsPlaybackNotice();
    await appGen.unmount();
  }

  // 3. When cached AND AI generation fail (503) & OS only has robot/default TTS -> shows "Last-Resort Robot TTS Used"
  const origGetVoices = (globalThis.window as { speechSynthesis?: { getVoices?: () => unknown[] } })
    .speechSynthesis?.getVoices;
  const appRobot = await mountApp({
    search: '?mode=serious',
    fetchRouter: (url: string) => {
      if (url.includes('/tts-cache/') || url.includes('/api/tts/synthesize')) {
        return new Response(JSON.stringify({ error: 'Unavailable' }), {
          status: 503,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return null;
    },
  });
  try {
    const synth = (
      globalThis.window as { speechSynthesis?: { getVoices?: () => unknown[] } }
    ).speechSynthesis;
    if (synth) {
      synth.getVoices = () => [
        { name: 'Zarvox', lang: 'en-US', voiceURI: 'zarvox', localService: true, default: true },
      ];
    }
    const robotPhrase = `Unique uncached robot fallback phrase ${Date.now()}`;
    await act(async () => {
      await speakNaturalSpeech(robotPhrase, { targetLang: 'en-US', engine: 'kokoro_phoneme' });
    });
    await appRobot.flushAsync(60);

    const banner = appRobot.findByTestId('tts-playback-status-banner');
    assert.ok(banner, 'Expected robot TTS last-resort status banner');
    assert.equal(banner.getAttribute('data-tts-outcome'), 'fallback_robot_tts');
    assert.match(banner.textContent || '', /Last-Resort Robot TTS Used/i);

    // Ensure zero backend incident/file-path logs ever leak into the rendered DOM
    const domText = appRobot.rootEl.textContent || '';
    assert.doesNotMatch(domText, /tts-error-log\.json/i);
    assert.doesNotMatch(domText, /\[DFTP Backend TTS\]/i);
    assert.doesNotMatch(domText, /inc_[0-9a-f]+/i);

    const dismissBtn = appRobot.findByTestId('tts-status-dismiss-btn');
    if (dismissBtn) {
      await click(dismissBtn);
      await appRobot.flush();
      assert.equal(appRobot.findByTestId('tts-playback-status-banner'), null);
    }
  } finally {
    if (origGetVoices && (globalThis.window as { speechSynthesis?: { getVoices?: unknown } }).speechSynthesis) {
      (globalThis.window as { speechSynthesis: { getVoices: () => unknown[] } }).speechSynthesis.getVoices =
        origGetVoices;
    }
    stopNaturalSpeech();
    clearTtsPlaybackNotice();
    await appRobot.unmount();
  }
});

test('T8-3: Backend TTS monitor logs structured events, tracks incidents, and auto-resolves without UI exposure', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dftp-tts-mon-'));
  const logPath = path.join(tmpDir, 'tts-error-log.json');
  const loggedLines: Array<{ level: string; line: string }> = [];
  let repairCalls = 0;

  try {
    const monitor = createTtsBackendMonitor({
      cacheDir: tmpDir,
      errorLogPath: logPath,
      persistToDisk: true,
      autoRemediate: true,
      remediationCooldownMs: 0,
      logger: {
        info: (line) => loggedLines.push({ level: 'info', line }),
        warn: (line) => loggedLines.push({ level: 'warn', line }),
        error: (line) => loggedLines.push({ level: 'error', line }),
      },
      repairCorpusKey: async (_item, key) => {
        repairCalls++;
        fs.writeFileSync(
          path.join(tmpDir, `${key}.mp3`),
          new Uint8Array([0x49, 0x44, 0x33, 0x03, 0, 0, 0, 0, 1, 2, 3, 4])
        );
        return { action: 'REBUILT_KOKORO_MP3' };
      },
    });

    const corpusItem = collectTtsCorpusReport().items[0];
    const recorded = monitor.recordClientTrace({
      traceId: 'trace_err_1',
      stage: 'static_cache',
      key: corpusItem.key,
      ok: false,
      durationMs: 14,
      error: 'HTTP 404 loading /tts-cache/missing.mp3',
      rawPreview: 'Secret preview must never persist',
    });

    assert.equal(recorded.remediationTriggered, true);
    assert.ok(recorded.incident);
    assert.equal(recorded.incident.errorCode, 'MISSING_STATIC_AUDIO');

    await monitor.waitForRemediations();
    assert.equal(repairCalls, 1);

    const persisted = JSON.parse(fs.readFileSync(logPath, 'utf8')) as {
      stats: { open: number; resolved: number };
      incidents: Array<{ incidentId: string; status: string; resolutionAction?: string }>;
      recentTraces: Array<{ rawPreview: string }>;
    };
    assert.equal(persisted.stats.resolved, 1);
    assert.equal(persisted.stats.open, 0);
    assert.equal(persisted.incidents[0].status, 'resolved');
    assert.equal(persisted.incidents[0].resolutionAction, 'REBUILT_KOKORO_MP3');
    assert.doesNotMatch(JSON.stringify(persisted), /Secret preview must never persist/);

    assert.ok(loggedLines.some((l) => l.level === 'warn' && l.line.includes('[CLIENT_TTS_ERROR_TRACE]')));
    assert.ok(loggedLines.some((l) => l.level === 'info' && l.line.includes('[TTS_INCIDENT_RESOLVED]')));

    // Verify failing remediation escalates cleanly at maxAutoAttempts
    const monitorEscalate = createTtsBackendMonitor({
      cacheDir: tmpDir,
      errorLogPath: path.join(tmpDir, 'escalate.json'),
      persistToDisk: true,
      autoRemediate: true,
      remediationCooldownMs: 0,
      maxAutoAttempts: 1,
      logger: {
        info: (line) => loggedLines.push({ level: 'info', line }),
        warn: (line) => loggedLines.push({ level: 'warn', line }),
        error: (line) => loggedLines.push({ level: 'error', line }),
      },
      repairCorpusKey: async () => {
        throw new Error('Disk write failure');
      },
    });
    monitorEscalate.recordClientTrace({
      traceId: 'trace_esc_1',
      stage: 'static_cache',
      key: corpusItem.key,
      ok: false,
      durationMs: 9,
      error: 'HTTP 404 loading missing.mp3',
    });
    await monitorEscalate.waitForRemediations();
    // Trigger one more trace so attempt limit is enforced -> escalated
    monitorEscalate.recordClientTrace({
      traceId: 'trace_esc_2',
      stage: 'static_cache',
      key: corpusItem.key,
      ok: false,
      durationMs: 9,
      error: 'HTTP 404 loading missing.mp3',
    });
    await monitorEscalate.waitForRemediations();
    assert.equal(monitorEscalate.getIncidentSnapshot().stats.escalated, 1);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

function nodeHttpRequest(
  port: number,
  relPath: string,
  opts: { method?: string; body?: string } = {}
): Promise<{ status: number; text: string }> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path: relPath,
        method: opts.method || 'GET',
        headers: opts.body
          ? {
              'Content-Type': 'application/json',
              'Content-Length': Buffer.byteLength(opts.body),
            }
          : undefined,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (c) => chunks.push(Buffer.from(c)));
        res.on('end', () =>
          resolve({ status: res.statusCode || 0, text: Buffer.concat(chunks).toString('utf8') })
        );
      }
    );
    req.on('error', reject);
    if (opts.body) req.write(opts.body);
    req.end();
  });
}

test('T8-4: Express backend logs errors/audit to console only and returns sanitized HTTP JSON without internals', async () => {
  const port = 34500 + Math.floor(Math.random() * 1000);
  const tmpLog = path.join(os.tmpdir(), `dftp-srv-err-${Date.now()}.json`);
  const tsxCli = path.join(REPO_ROOT, 'node_modules/tsx/dist/cli.mjs');
  const child = spawn(process.execPath, [tsxCli, 'server.ts'], {
    cwd: REPO_ROOT,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      PORT: String(port),
      DFTP_TTS_ERROR_LOG_PATH: tmpLog,
      DFTP_TTS_AUTO_HEAL: '0',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  const logs: string[] = [];
  child.stdout?.on('data', (chunk) => logs.push(String(chunk)));
  child.stderr?.on('data', (chunk) => logs.push(String(chunk)));

  try {
    let ready = false;
    for (let i = 0; i < 40; i++) {
      try {
        const res = await nodeHttpRequest(port, '/api/health');
        if (res.status === 200) {
          ready = true;
          break;
        }
      } catch {
        // Booting
      }
      await new Promise((r) => setTimeout(r, 150));
    }
    assert.equal(ready, true, 'Express server did not become ready');

    // Wait for boot audit log (400ms timer)
    await new Promise((r) => setTimeout(r, 650));

    const traceRes = await nodeHttpRequest(port, '/api/tts/trace', {
      method: 'POST',
      body: JSON.stringify({
        traceId: 'trace_srv_log_test',
        stage: 'backend_ai',
        key: 'tts_0000000000000000',
        ok: false,
        durationMs: 25,
        error: 'Simulated backend engine timeout',
      }),
    });
    assert.equal(traceRes.status, 200);
    const traceJson = JSON.parse(traceRes.text);
    // Response stays minimal without exposing backend incident internals
    assert.deepEqual(traceJson, { ok: true });

    const allLogs = logs.join('\n');
    assert.match(allLogs, /\[DFTP Backend TTS\]\[WARN\]\[CLIENT_TTS_ERROR_TRACE\]/);
    assert.match(allLogs, /\[DFTP Backend TTS\]\[INFO\]\[TTS_BACKEND_AUDIT_COMPLETE\]/);
    assert.equal(fs.existsSync(tmpLog), true, 'Expected persisted backend error log JSON');

    resetTestEnv();
    const dist = inspectDist();
    assert.equal(dist.distExists, true);
  } finally {
    child.kill('SIGTERM');
    await new Promise((r) => setTimeout(r, 150));
    if (fs.existsSync(tmpLog)) fs.unlinkSync(tmpLog);
  }
});
