import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCopy,
  Download,
  ExternalLink,
  FileJson,
  FileText,
  Gavel,
  Mail,
  MapPin,
  Maximize2,
  Mic,
  Printer,
  RotateCcw,
  Scale,
  Search,
  ShieldAlert,
  Square,
  Trash2,
  Video,
} from 'lucide-react';
import {
  COMPLAINT_AGENCIES,
  MISCONDUCT_CATEGORY_META,
  MISCONDUCT_TACTICS,
  type ComplaintIncidentMetadata,
  type MisconductCategory,
  type MisconductLogEntry,
  type MisconductPrecedent,
  type MisconductTactic,
} from '../data/misconductTactics';
import type {
  EvidenceMediaKind,
  FullscreenModalPayload,
  LanguageCode,
  RecordedEvidence,
} from '../types';
import { getItemPlaybackStatus, useTtsPlayback } from '../hooks/useTtsPlayback';
import { formatDurationClock } from '../utils/logic';
import {
  buildComplaintEmailHref,
  buildComplaintEvidenceJson,
  buildFormalComplaintPacket,
  deduplicateEvidenceClips,
  formatReadableTimestamp,
  getComplaintAgencyById,
  getTacticById,
} from '../utils/misconductComplaint';
import { SpeakPauseButton } from './SpeakPauseButton';

interface MisconductSectionProps {
  readingLang: LanguageCode;
  highContrast: boolean;
  entries: MisconductLogEntry[];
  metadata: ComplaintIncidentMetadata;
  isRecording: boolean;
  recordingMode: EvidenceMediaKind | null;
  elapsedSeconds: number;
  isStartingCamera: boolean;
  isStartingAudio: boolean;
  latestEvidence: RecordedEvidence | null;
  savedClips: RecordedEvidence[];
  onToggleTactic: (tacticId: string) => void;
  onMarkTacticSpoken: (tacticId: string) => void;
  onUpdateEntryNote: (tacticId: string, note: string) => void;
  onUpdateMetadata: (patch: Partial<ComplaintIncidentMetadata>) => void;
  onClearLog: () => void;
  onToggleRecording: () => void;
  onToggleAudioRecording: () => void;
  onOpenFullscreen: (payload: FullscreenModalPayload) => void;
  onToggleSpeak: (cardId: string, text: string, forceEnglish?: boolean) => void;
  onCopy: (text: string, successMsg?: string) => void;
  onShowToast: (msg: string) => void;
}

function getPrecedentBadgeStyle(
  outcomeType: MisconductPrecedent['outcomeType'],
  highContrast: boolean
): string {
  if (highContrast) {
    return 'bg-yellow-400 text-black border-yellow-400';
  }
  switch (outcomeType) {
    case 'officer_fired':
      return 'bg-rose-100 text-rose-900 border-rose-300';
    case 'criminal_conviction':
      return 'bg-red-100 text-red-900 border-red-300';
    case 'court_award':
      return 'bg-emerald-100 text-emerald-900 border-emerald-300';
    case 'conviction_reversed':
      return 'bg-indigo-100 text-indigo-900 border-indigo-300';
    default:
      return 'bg-amber-100 text-amber-900 border-amber-300';
  }
}

export const MisconductSection: React.FC<MisconductSectionProps> = ({
  readingLang: _readingLang,
  highContrast,
  entries,
  metadata,
  isRecording,
  recordingMode,
  elapsedSeconds,
  isStartingCamera,
  isStartingAudio,
  latestEvidence,
  savedClips,
  onToggleTactic,
  onMarkTacticSpoken,
  onUpdateEntryNote,
  onUpdateMetadata,
  onClearLog,
  onToggleRecording,
  onToggleAudioRecording,
  onOpenFullscreen,
  onToggleSpeak,
  onCopy,
  onShowToast,
}) => {
  void _readingLang;
  const playbackSnap = useTtsPlayback();
  const [category, setCategory] = useState<'all' | MisconductCategory>('all');
  const [query, setQuery] = useState('');
  const [isLocating, setIsLocating] = useState(false);

  const entryMap = useMemo(
    () => new Map(entries.map((entry) => [entry.tacticId, entry])),
    [entries]
  );

  const evidenceClips = useMemo(
    () => deduplicateEvidenceClips(latestEvidence, savedClips),
    [latestEvidence, savedClips]
  );

  const selectedAgency = useMemo(
    () => getComplaintAgencyById(metadata.agencyId),
    [metadata.agencyId]
  );

  const filteredTactics = useMemo(() => {
    const q = query.trim().toLowerCase();
    return MISCONDUCT_TACTICS.filter((tactic) => {
      if (category !== 'all' && tactic.category !== category) return false;
      if (!q) return true;
      return (
        tactic.shortTitle.toLowerCase().includes(q) ||
        tactic.tacticSummary.toLowerCase().includes(q) ||
        tactic.governingLaw.toLowerCase().includes(q) ||
        tactic.spokenStatement.toLowerCase().includes(q) ||
        tactic.precedents.some(
          (p) =>
            p.caseTitle.toLowerCase().includes(q) ||
            p.summary.toLowerCase().includes(q)
        )
      );
    });
  }, [category, query]);

  const complaintPacketText = useMemo(
    () =>
      buildFormalComplaintPacket({
        entries,
        metadata,
        evidenceClips,
      }),
    [entries, metadata, evidenceClips]
  );

  const emailHref = useMemo(
    () =>
      buildComplaintEmailHref({
        entries,
        metadata,
        evidenceClips,
      }),
    [entries, metadata, evidenceClips]
  );

  const isVideoRec = isRecording && (recordingMode ?? 'video') === 'video';
  const isAudioRec = isRecording && recordingMode === 'audio';

  const handleSpeakTactic = (tactic: MisconductTactic) => {
    const cardId = `misconduct:${tactic.id}`;
    const currentStatus = getItemPlaybackStatus(playbackSnap, cardId);
    if (currentStatus === 'idle') {
      onMarkTacticSpoken(tactic.id);
    }
    onToggleSpeak(cardId, tactic.spokenStatement, true);
  };

  const handleDisplayTacticFullscreen = (tactic: MisconductTactic) => {
    onOpenFullscreen({
      badge: 'ON-RECORD MISCONDUCT NOTICE',
      headline: tactic.shortTitle.toUpperCase(),
      body: tactic.spokenStatement,
      legal: `${tactic.governingLaw} — ${tactic.governingSummary}`,
      enHeadline: tactic.shortTitle.toUpperCase(),
      enBody: tactic.spokenStatement,
      fallbackSpeakText: tactic.spokenStatement,
    });
  };

  const handleUseGpsLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      onShowToast('Geolocation is unavailable on this browser. Enter street & city manually.');
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = `GPS ${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)} (±${Math.round(pos.coords.accuracy)}m)`;
        const existing = metadata.locationText.trim();
        onUpdateMetadata({
          locationText: existing && !existing.includes('GPS ') ? `${existing} (${coords})` : coords,
        });
        setIsLocating(false);
        onShowToast('GPS coordinates stamped into complaint location.');
      },
      () => {
        setIsLocating(false);
        onShowToast('GPS permission denied or unavailable. Enter cross streets manually.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleDownloadTextPacket = () => {
    if (typeof window === 'undefined') return;
    const blob = new Blob([complaintPacketText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dftp-officer-complaint-${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    onShowToast('Formal complaint packet (.txt) downloaded.');
  };

  const handleDownloadJsonBundle = () => {
    if (typeof window === 'undefined') return;
    const json = buildComplaintEvidenceJson({
      entries,
      metadata,
      evidenceClips,
    });
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dftp-misconduct-evidence-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    onShowToast('Structured complaint & evidence bundle (.json) downloaded.');
  };

  const handleCopyAndOpenPortal = (url: string, label: string) => {
    onCopy(
      complaintPacketText,
      `Complaint copied! Opening ${label} — paste directly into the form and attach your video/audio clips.`
    );
    if (typeof window !== 'undefined') {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  const handlePrintPacket = () => {
    if (typeof window === 'undefined') return;
    const printWin = window.open('', '_blank', 'noopener,noreferrer');
    if (!printWin) {
      onCopy(complaintPacketText, 'Popup blocked — complaint copied to clipboard instead.');
      return;
    }
    const escaped = complaintPacketText
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    printWin.document.write(
      `<!doctype html><html><head><title>Officer Misconduct Complaint Packet</title><style>body{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;line-height:1.5;padding:24px;color:#0f172a;white-space:pre-wrap;}</style></head><body>${escaped}</body></html>`
    );
    printWin.document.close();
    printWin.focus();
    printWin.print();
  };

  const scrollToComplaintCenter = () => {
    if (typeof document === 'undefined') return;
    const el = document.getElementById('complaint-filing-center');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const surfaceCls = highContrast
    ? 'bg-neutral-950 border-2 border-yellow-400 text-white'
    : 'bg-white border border-slate-200 text-slate-900 shadow-xs';
  const inputCls = highContrast
    ? 'border-yellow-400 bg-black text-yellow-200 placeholder:text-yellow-500/60'
    : 'border-slate-300 bg-white text-slate-900 placeholder:text-slate-400';

  return (
    <section aria-labelledby="conduct-heading" className="space-y-5 min-w-0 max-w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-rose-700 dark:text-yellow-300 mb-1">
            <Gavel className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>On-Record Accountability &amp; Automatic IA Filing</span>
          </div>
          <h2 id="conduct-heading" className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Officer Misconduct Checklist &amp; Complaint Builder
          </h2>
          <p
            className={`text-sm mt-1 max-w-3xl ${
              highContrast ? 'text-yellow-100' : 'text-slate-600'
            }`}
          >
            Tap <strong>Speak on Record</strong> to calmly state the constitutional rule on audio/bodycam, and check off unlawful tactics as they happen to stamp exact timestamps, link recorded video/audio hashes, attach officer firing &amp; court-award precedents, and open official complaint portals.
          </p>
        </div>

        <button
          type="button"
          data-testid="jump-to-complaint-btn"
          onClick={scrollToComplaintCenter}
          className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-extrabold shrink-0 transition-transform active:scale-95 ${
            entries.length > 0
              ? highContrast
                ? 'bg-yellow-400 text-black hover:bg-yellow-300'
                : 'bg-rose-600 hover:bg-rose-700 text-white shadow-sm'
              : highContrast
                ? 'bg-neutral-900 border-2 border-yellow-400 text-yellow-300'
                : 'bg-slate-900 hover:bg-slate-800 text-white shadow-sm'
          }`}
        >
          <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>
            {entries.length > 0
              ? `File Complaint (${entries.length} Logged)`
              : 'Complaint Filing Center'}
          </span>
        </button>
      </div>

      {/* Live Recording & Evidence Sync Strip */}
      <div
        data-testid="conduct-recording-sync-bar"
        className={`rounded-2xl p-3.5 sm:p-4 border flex flex-col md:flex-row md:items-center justify-between gap-3 ${
          isRecording
            ? highContrast
              ? 'bg-neutral-950 border-2 border-yellow-400 text-yellow-200'
              : 'bg-rose-50 border-rose-300 text-rose-950'
            : highContrast
              ? 'bg-neutral-950 border-2 border-yellow-400 text-yellow-100'
              : 'bg-slate-900 border-slate-800 text-white'
        }`}
      >
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {isRecording ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-red-600 text-white">
                <span className="w-2 h-2 rounded-full bg-white animate-pulse" aria-hidden="true" />
                <span>
                  REC {(recordingMode || 'video').toUpperCase()} {formatDurationClock(elapsedSeconds)}
                </span>
              </span>
            ) : (
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-extrabold ${
                  highContrast ? 'bg-yellow-400 text-black' : 'bg-blue-600 text-white'
                }`}
              >
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Live Evidence Link</span>
              </span>
            )}
            <span className="text-xs font-bold">
              {entries.length} Tactic{entries.length === 1 ? '' : 's'} Logged · {evidenceClips.length} Recorded Clip{evidenceClips.length === 1 ? '' : 's'} Attached
            </span>
          </div>
          <p className="text-xs opacity-90 leading-snug">
            {isRecording
              ? 'Every tactic you check or speak right now automatically stamps the exact wall-clock time AND active recording timecode into your complaint.'
              : 'Start Video or Audio recording before checking tactics so exact recording offsets (+MM:SS) and SHA-256 media hashes attach automatically.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleRecording}
            disabled={isStartingCamera}
            className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-extrabold transition-colors ${
              isVideoRec
                ? 'bg-red-600 hover:bg-red-700 text-white'
                : highContrast
                  ? 'bg-yellow-400 text-black hover:bg-yellow-300'
                  : 'bg-white text-slate-900 hover:bg-slate-100'
            }`}
          >
            {isVideoRec ? (
              <>
                <Square className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
                <span>Stop Video</span>
              </>
            ) : (
              <>
                <Video className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{isStartingCamera ? 'Starting...' : 'Start Video'}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleAudioRecording}
            disabled={isStartingAudio}
            className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-extrabold transition-colors ${
              isAudioRec
                ? 'bg-red-600 hover:bg-red-700 text-white'
                : highContrast
                  ? 'bg-neutral-900 border border-yellow-400 text-yellow-300 hover:bg-neutral-800'
                  : 'bg-slate-800 border border-slate-600 text-white hover:bg-slate-700'
            }`}
          >
            {isAudioRec ? (
              <>
                <Square className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
                <span>Stop Audio</span>
              </>
            ) : (
              <>
                <Mic className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{isStartingAudio ? 'Starting...' : 'Start Audio'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Category Filter + Search */}
      <div className="flex flex-col md:flex-row gap-3 md:items-center justify-between">
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="tablist"
          aria-label="Filter misconduct tactics by category"
        >
          {MISCONDUCT_CATEGORY_META.map((cat) => {
            const active = category === cat.id;
            const count =
              cat.id === 'all'
                ? MISCONDUCT_TACTICS.length
                : MISCONDUCT_TACTICS.filter((t) => t.category === cat.id).length;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCategory(cat.id)}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-colors ${
                  active
                    ? highContrast
                      ? 'bg-yellow-400 text-black border-yellow-400'
                      : 'bg-blue-700 text-white border-blue-700 shadow-xs'
                    : highContrast
                      ? 'bg-black text-yellow-200 border-yellow-400/60 hover:bg-neutral-900'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                {cat.label} ({count})
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-72 shrink-0">
          <Search
            className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 opacity-60 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tactics, cases, awards..."
            aria-label="Search officer misconduct tactics"
            className={`w-full min-h-[42px] pl-9 pr-3 py-2 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 ${inputCls}`}
          />
        </div>
      </div>

      {/* Tactic Checklist Cards */}
      <div className="space-y-3" data-testid="misconduct-tactic-list">
        {filteredTactics.length === 0 ? (
          <div className={`rounded-2xl p-6 text-center text-sm ${surfaceCls}`}>
            No tactics match &ldquo;{query}&rdquo;. Clear the search filter to see all 16 verified misconduct tactics.
          </div>
        ) : (
          filteredTactics.map((tactic) => {
            const entry = entryMap.get(tactic.id);
            const isChecked = Boolean(entry);
            const speakStatus = getItemPlaybackStatus(playbackSnap, `misconduct:${tactic.id}`);

            return (
              <article
                key={tactic.id}
                data-testid={`misconduct-card-${tactic.id}`}
                className={`rounded-2xl p-4 sm:p-5 transition-colors space-y-3 ${
                  isChecked
                    ? highContrast
                      ? 'bg-neutral-950 border-2 border-yellow-400 ring-2 ring-yellow-400/50 text-white'
                      : 'bg-rose-50/70 border-2 border-rose-500 text-slate-900 shadow-sm'
                    : surfaceCls
                }`}
              >
                {/* Top Row: Checkbox + Title + Severity */}
                <div className="flex items-start gap-3">
                  <label className="flex items-center justify-center min-w-[44px] min-h-[44px] -m-1.5 cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      data-testid={`misconduct-check-${tactic.id}`}
                      checked={isChecked}
                      onChange={() => onToggleTactic(tactic.id)}
                      aria-label={`Log tactic: ${tactic.shortTitle}`}
                      className="w-5 h-5 rounded accent-rose-600 cursor-pointer"
                    />
                  </label>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider border ${
                          tactic.severity === 'critical'
                            ? highContrast
                              ? 'bg-yellow-400 text-black border-yellow-400'
                              : 'bg-rose-100 text-rose-800 border-rose-300'
                            : highContrast
                              ? 'bg-neutral-900 text-yellow-300 border-yellow-400'
                              : 'bg-amber-100 text-amber-900 border-amber-300'
                        }`}
                      >
                        {tactic.severity === 'critical' ? 'Critical Violation' : 'Unlawful Tactic'}
                      </span>
                      {isChecked && entry && (
                        <span
                          data-testid={`misconduct-timestamp-${tactic.id}`}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono font-bold ${
                            highContrast
                              ? 'bg-yellow-400 text-black'
                              : 'bg-rose-600 text-white'
                          }`}
                        >
                          <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>
                            Logged {new Date(entry.checkedAtIso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                            {typeof entry.recordingOffsetSeconds === 'number'
                              ? ` · REC +${formatDurationClock(entry.recordingOffsetSeconds)}`
                              : ''}
                          </span>
                        </span>
                      )}
                      {entry?.spokenAtIso && (
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold ${
                            highContrast
                              ? 'bg-neutral-900 border border-yellow-400 text-yellow-300'
                              : 'bg-blue-100 text-blue-900'
                          }`}
                        >
                          Spoken on Record
                        </span>
                      )}
                    </div>

                    <h3 className="text-base sm:text-lg font-extrabold leading-snug">
                      {tactic.shortTitle}
                    </h3>
                    <p
                      className={`text-xs sm:text-sm leading-relaxed ${
                        highContrast ? 'text-yellow-100' : 'text-slate-600'
                      }`}
                    >
                      {tactic.tacticSummary}
                    </p>
                  </div>
                </div>

                {/* On-Record Spoken Statement Box */}
                <div
                  className={`rounded-xl p-3 border space-y-2.5 ${
                    highContrast
                      ? 'bg-black border-yellow-400/70 text-yellow-200'
                      : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`text-[11px] font-extrabold uppercase tracking-wider ${
                        highContrast ? 'text-yellow-300' : 'text-blue-700'
                      }`}
                    >
                      Calm On-Record Statement (English Audio)
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <SpeakPauseButton
                        status={speakStatus}
                        onClick={() => handleSpeakTactic(tactic)}
                        highContrast={highContrast}
                        idleLabel="Speak on Record (EN)"
                        variant="solid"
                        testId={`misconduct-speak-${tactic.id}`}
                        ariaLabel={`Speak on record for ${tactic.shortTitle}`}
                      />
                      <button
                        type="button"
                        data-testid={`misconduct-fullscreen-${tactic.id}`}
                        onClick={() => handleDisplayTacticFullscreen(tactic)}
                        className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-colors ${
                          highContrast
                            ? 'bg-neutral-900 border-yellow-400 text-yellow-300 hover:bg-neutral-800'
                            : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-100'
                        }`}
                      >
                        <Maximize2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Full Screen</span>
                      </button>
                    </div>
                  </div>
                  <p className="text-xs sm:text-sm font-semibold italic leading-relaxed">
                    &ldquo;{tactic.spokenStatement}&rdquo;
                  </p>
                </div>

                {/* Inline Observer Note when Checked */}
                {isChecked && entry && (
                  <div className="space-y-1">
                    <label
                      htmlFor={`note-${tactic.id}`}
                      className="block text-xs font-extrabold"
                    >
                      Timestamped Note for This Violation (Optional — Included in Complaint)
                    </label>
                    <input
                      id={`note-${tactic.id}`}
                      data-testid={`misconduct-note-${tactic.id}`}
                      type="text"
                      value={entry.note || ''}
                      onChange={(e) => onUpdateEntryNote(tactic.id, e.target.value)}
                      placeholder={tactic.evidenceHint}
                      className={`w-full min-h-[42px] px-3 py-2 rounded-xl border text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-rose-600 ${inputCls}`}
                    />
                  </div>
                )}

                {/* Governing Law & Verified Officer Firing / Court Award Precedents */}
                <div className="space-y-2 pt-1 border-t border-slate-200/70 dark:border-yellow-400/30">
                  <div className="flex items-start gap-2 text-xs">
                    <Scale className="w-4 h-4 shrink-0 mt-0.5 text-blue-600 dark:text-yellow-400" aria-hidden="true" />
                    <div className="min-w-0">
                      <span className="font-extrabold">{tactic.governingLaw}: </span>
                      <span className={highContrast ? 'text-yellow-100' : 'text-slate-700'}>
                        {tactic.governingSummary}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {tactic.precedents.map((prec) => (
                      <div
                        key={prec.caseTitle}
                        className={`rounded-xl p-2.5 border text-xs space-y-1 ${
                          highContrast
                            ? 'bg-black border-yellow-400/50 text-yellow-100'
                            : 'bg-slate-50/80 border-slate-200 text-slate-800'
                        }`}
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-extrabold border ${getPrecedentBadgeStyle(
                              prec.outcomeType,
                              highContrast
                            )}`}
                          >
                            {prec.outcomeBadge}
                          </span>
                        </div>
                        <div className="font-extrabold leading-snug">{prec.caseTitle}</div>
                        <p className="text-[11px] leading-relaxed opacity-90">{prec.summary}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Automatic Formal Complaint Filing Center */}
      <section
        id="complaint-filing-center"
        data-testid="complaint-filing-center"
        aria-labelledby="complaint-center-heading"
        className={`rounded-2xl p-4 sm:p-6 space-y-5 ${
          entries.length > 0
            ? highContrast
              ? 'bg-neutral-950 border-2 border-yellow-400 text-white'
              : 'bg-white border-2 border-rose-600 text-slate-900 shadow-md'
            : surfaceCls
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-3 border-slate-200/70 dark:border-yellow-400/30">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-rose-700 dark:text-yellow-300">
              <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Automatic Internal Affairs &amp; Civil Rights Complaint Packet</span>
            </div>
            <h3 id="complaint-center-heading" className="text-xl font-extrabold mt-0.5">
              File Formal Officer Complaint ({entries.length} Tactic{entries.length === 1 ? '' : 's'} · {evidenceClips.length} Media Clip{evidenceClips.length === 1 ? '' : 's'})
            </h3>
            <p className={`text-xs mt-1 ${highContrast ? 'text-yellow-100' : 'text-slate-600'}`}>
              Auto-assembled live from your checked tactics, exact timestamps, active recording offsets, SHA-256 media evidence, and verified case law.
            </p>
          </div>

          {entries.length > 0 && (
            <button
              type="button"
              data-testid="clear-misconduct-log-btn"
              onClick={onClearLog}
              className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                highContrast
                  ? 'bg-black border-yellow-400 text-yellow-300 hover:bg-neutral-900'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-300'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Clear Checked Log</span>
            </button>
          )}
        </div>

        {/* Target Agency + Officer Metadata Form */}
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="complaint-agency" className="block text-xs font-extrabold mb-1">
                Target Police Agency / Oversight Authority
              </label>
              <select
                id="complaint-agency"
                data-testid="complaint-agency-select"
                value={metadata.agencyId}
                onChange={(e) => onUpdateMetadata({ agencyId: e.target.value })}
                className={`w-full min-h-[44px] px-3 py-2 rounded-xl border text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600 ${inputCls}`}
              >
                {COMPLAINT_AGENCIES.map((agency) => (
                  <option key={agency.id} value={agency.id}>
                    {agency.name}
                  </option>
                ))}
              </select>
              <p className={`text-[11px] mt-1 leading-snug ${highContrast ? 'text-yellow-200' : 'text-slate-600'}`}>
                {selectedAgency.oversightNote}
              </p>
            </div>

            <div>
              <label htmlFor="complaint-location" className="block text-xs font-extrabold mb-1">
                Incident Location / Cross Streets
              </label>
              <div className="flex gap-2">
                <input
                  id="complaint-location"
                  data-testid="complaint-location-input"
                  type="text"
                  value={metadata.locationText}
                  onChange={(e) => onUpdateMetadata({ locationText: e.target.value })}
                  placeholder="e.g., Mill Ave & University Dr, Tempe, AZ"
                  className={`flex-1 min-w-0 min-h-[44px] px-3 py-2 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 ${inputCls}`}
                />
                <button
                  type="button"
                  onClick={handleUseGpsLocation}
                  disabled={isLocating}
                  className={`inline-flex items-center gap-1 min-h-[44px] px-3 rounded-xl border text-xs font-extrabold shrink-0 transition-colors ${
                    highContrast
                      ? 'bg-yellow-400 text-black border-yellow-400'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-900 border-slate-300'
                  }`}
                >
                  <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{isLocating ? '...' : 'GPS'}</span>
                </button>
              </div>
            </div>
          </div>

          {metadata.agencyId === 'other_local' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="complaint-custom-agency" className="block text-xs font-extrabold mb-1">
                  Police Department / Agency Name
                </label>
                <input
                  id="complaint-custom-agency"
                  type="text"
                  value={metadata.customAgencyName}
                  onChange={(e) => onUpdateMetadata({ customAgencyName: e.target.value })}
                  placeholder="e.g., Scottsdale Police Department"
                  className={`w-full min-h-[42px] px-3 py-2 rounded-xl border text-sm ${inputCls}`}
                />
              </div>
              <div>
                <label htmlFor="complaint-custom-email" className="block text-xs font-extrabold mb-1">
                  Internal Affairs / Oversight Email (Optional)
                </label>
                <input
                  id="complaint-custom-email"
                  type="email"
                  value={metadata.customAgencyEmail}
                  onChange={(e) => onUpdateMetadata({ customAgencyEmail: e.target.value })}
                  placeholder="e.g., internalaffairs@city.gov"
                  className={`w-full min-h-[42px] px-3 py-2 rounded-xl border text-sm ${inputCls}`}
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="complaint-officer-name" className="block text-xs font-extrabold mb-1">
                Officer Name(s)
              </label>
              <input
                id="complaint-officer-name"
                data-testid="complaint-officer-name-input"
                type="text"
                value={metadata.officerName}
                onChange={(e) => onUpdateMetadata({ officerName: e.target.value })}
                placeholder="Name or 'Refused to identify'"
                className={`w-full min-h-[42px] px-3 py-2 rounded-xl border text-sm ${inputCls}`}
              />
            </div>
            <div>
              <label htmlFor="complaint-badge" className="block text-xs font-extrabold mb-1">
                Badge / Serial Number(s)
              </label>
              <input
                id="complaint-badge"
                data-testid="complaint-badge-input"
                type="text"
                value={metadata.badgeNumber}
                onChange={(e) => onUpdateMetadata({ badgeNumber: e.target.value })}
                placeholder="e.g., #4821"
                className={`w-full min-h-[42px] px-3 py-2 rounded-xl border text-sm ${inputCls}`}
              />
            </div>
            <div>
              <label htmlFor="complaint-unit" className="block text-xs font-extrabold mb-1">
                Patrol Vehicle / Unit #
              </label>
              <input
                id="complaint-unit"
                type="text"
                value={metadata.patrolUnit}
                onChange={(e) => onUpdateMetadata({ patrolUnit: e.target.value })}
                placeholder="e.g., Unit 214 / Plate G-..."
                className={`w-full min-h-[42px] px-3 py-2 rounded-xl border text-sm ${inputCls}`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="complaint-witnesses" className="block text-xs font-extrabold mb-1">
                Witnesses / Bystanders (Optional)
              </label>
              <input
                id="complaint-witnesses"
                type="text"
                value={metadata.witnessInfo}
                onChange={(e) => onUpdateMetadata({ witnessInfo: e.target.value })}
                placeholder="Names, phone numbers, or nearby business cameras"
                className={`w-full min-h-[42px] px-3 py-2 rounded-xl border text-sm ${inputCls}`}
              />
            </div>
            <div className="flex flex-col justify-end">
              <label className="flex items-center gap-2.5 min-h-[42px] px-3 py-2 rounded-xl border cursor-pointer border-slate-300 dark:border-yellow-400">
                <input
                  type="checkbox"
                  data-testid="complaint-anonymous-toggle"
                  checked={metadata.fileAnonymously}
                  onChange={(e) => onUpdateMetadata({ fileAnonymously: e.target.checked })}
                  className="w-4 h-4 accent-blue-700"
                />
                <span className="text-xs font-extrabold">
                  Request Anonymous Filing (omit my name &amp; contact from packet)
                </span>
              </label>
            </div>
          </div>

          {!metadata.fileAnonymously && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="complaint-complainant-name" className="block text-xs font-extrabold mb-1">
                  Your Name (Optional)
                </label>
                <input
                  id="complaint-complainant-name"
                  type="text"
                  value={metadata.complainantName}
                  onChange={(e) => onUpdateMetadata({ complainantName: e.target.value })}
                  placeholder="Leave blank if filing anonymously"
                  className={`w-full min-h-[42px] px-3 py-2 rounded-xl border text-sm ${inputCls}`}
                />
              </div>
              <div>
                <label htmlFor="complaint-complainant-contact" className="block text-xs font-extrabold mb-1">
                  Your Callback Phone or Email (Optional)
                </label>
                <input
                  id="complaint-complainant-contact"
                  type="text"
                  value={metadata.complainantContact}
                  onChange={(e) => onUpdateMetadata({ complainantContact: e.target.value })}
                  placeholder="Phone or email for IA follow-up"
                  className={`w-full min-h-[42px] px-3 py-2 rounded-xl border text-sm ${inputCls}`}
                />
              </div>
            </div>
          )}

          <div>
            <label htmlFor="complaint-narrative" className="block text-xs font-extrabold mb-1">
              Additional Narrative / Timeline Details (Optional)
            </label>
            <textarea
              id="complaint-narrative"
              rows={2}
              value={metadata.additionalNarrative}
              onChange={(e) => onUpdateMetadata({ additionalNarrative: e.target.value })}
              placeholder="Summarize what led to the stop, any injuries, or statements made by supervisors..."
              className={`w-full px-3 py-2 rounded-xl border text-sm ${inputCls}`}
            />
          </div>
        </div>

        {/* Auto-Linked Media Evidence Clips */}
        <div
          className={`rounded-xl p-3.5 border space-y-2.5 ${
            highContrast
              ? 'bg-black border-yellow-400/70 text-yellow-100'
              : 'bg-slate-50 border-slate-200 text-slate-900'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-extrabold uppercase tracking-wider">
              Auto-Linked Video &amp; Audio Evidence ({evidenceClips.length})
            </div>
            <span className="text-[11px] opacity-80">
              SHA-256 hashes are embedded in the complaint packet; download clips to upload as attachments.
            </span>
          </div>

          {evidenceClips.length === 0 ? (
            <p className="text-xs opacity-80">
              No in-app video or audio clips recorded yet. Tap <strong>Video</strong> or <strong>Audio</strong> above to record timestamped evidence—saved clips appear here automatically.
            </p>
          ) : (
            <div className="space-y-2">
              {evidenceClips.map((clip) => (
                <div
                  key={clip.id}
                  className={`rounded-xl p-2.5 border flex flex-wrap items-center justify-between gap-2 text-xs ${
                    highContrast
                      ? 'bg-neutral-950 border-yellow-400/50'
                      : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="font-extrabold truncate">
                      {clip.filename} · {formatDurationClock(clip.durationSeconds)}
                    </div>
                    <div className="text-[11px] opacity-80 break-all">
                      {formatReadableTimestamp(clip.startedAtIso)}
                    </div>
                    <div className="text-[10px] font-mono opacity-75 truncate">
                      SHA-256: {clip.sha256}
                    </div>
                  </div>
                  <a
                    href={clip.url}
                    download={clip.filename}
                    className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-extrabold shrink-0 ${
                      highContrast
                        ? 'bg-yellow-400 text-black'
                        : 'bg-blue-700 hover:bg-blue-800 text-white'
                    }`}
                  >
                    <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Download Clip</span>
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Checked Summary Chips */}
        {entries.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {entries.map((entry) => {
              const tactic = getTacticById(entry.tacticId);
              if (!tactic) return null;
              return (
                <span
                  key={entry.tacticId}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${
                    highContrast
                      ? 'bg-neutral-900 border-yellow-400 text-yellow-200'
                      : 'bg-rose-100 border-rose-300 text-rose-900'
                  }`}
                >
                  <span>{tactic.shortTitle}</span>
                  <button
                    type="button"
                    onClick={() => onToggleTactic(entry.tacticId)}
                    aria-label={`Remove ${tactic.shortTitle} from complaint`}
                    className="hover:opacity-75"
                  >
                    <Trash2 className="w-3 h-3" aria-hidden="true" />
                  </button>
                </span>
              );
            })}
          </div>
        )}

        {/* Live Generated Complaint Preview */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-extrabold uppercase tracking-wider">
              Live Complaint &amp; Preservation Packet Preview
            </span>
            <button
              type="button"
              data-testid="complaint-copy-btn"
              onClick={() =>
                onCopy(
                  complaintPacketText,
                  'Complete timestamped complaint packet & case law copied to clipboard.'
                )
              }
              className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-colors ${
                highContrast
                  ? 'bg-yellow-400 text-black border-yellow-400'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-900 border-slate-300'
              }`}
            >
              <ClipboardCopy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Copy Full Packet</span>
            </button>
          </div>
          <pre
            data-testid="complaint-packet-preview"
            className={`max-h-72 overflow-y-auto rounded-xl p-3.5 text-[11px] font-mono leading-relaxed whitespace-pre-wrap break-words border ${
              highContrast
                ? 'bg-black border-yellow-400 text-yellow-200'
                : 'bg-slate-950 border-slate-800 text-slate-100'
            }`}
          >
            {complaintPacketText}
          </pre>
        </div>

        {/* 1-Tap Official Filing & Export Action Grid */}
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            <button
              type="button"
              data-testid="complaint-open-portal-btn"
              onClick={() =>
                handleCopyAndOpenPortal(selectedAgency.portalUrl, selectedAgency.name)
              }
              className={`inline-flex items-center justify-center gap-2 min-h-[46px] px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-colors ${
                highContrast
                  ? 'bg-yellow-400 text-black hover:bg-yellow-300'
                  : 'bg-rose-600 hover:bg-rose-700 text-white shadow-sm'
              }`}
            >
              <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Copy &amp; Open {selectedAgency.name.split(' ')[0]} IA Portal</span>
            </button>

            <a
              href={emailHref}
              data-testid="complaint-email-btn"
              onClick={() =>
                onCopy(
                  complaintPacketText,
                  'Opening pre-filled email draft — full packet also copied to clipboard.'
                )
              }
              className={`inline-flex items-center justify-center gap-2 min-h-[46px] px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold border transition-colors ${
                highContrast
                  ? 'bg-neutral-900 border-yellow-400 text-yellow-300 hover:bg-neutral-800'
                  : 'bg-blue-700 hover:bg-blue-800 text-white border-blue-700 shadow-sm'
              }`}
            >
              <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Draft IA Email</span>
            </a>

            <button
              type="button"
              data-testid="complaint-open-doj-btn"
              onClick={() =>
                handleCopyAndOpenPortal(
                  'https://civilrights.justice.gov/',
                  'U.S. DOJ Civil Rights Portal'
                )
              }
              className={`inline-flex items-center justify-center gap-2 min-h-[46px] px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold border transition-colors ${
                highContrast
                  ? 'bg-neutral-900 border-yellow-400 text-yellow-300 hover:bg-neutral-800'
                  : 'bg-slate-900 hover:bg-slate-800 text-white border-slate-900'
              }`}
            >
              <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Escalate to DOJ Civil Rights</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {selectedAgency.secondaryPortalUrl && selectedAgency.secondaryPortalLabel && (
              <button
                type="button"
                onClick={() =>
                  handleCopyAndOpenPortal(
                    selectedAgency.secondaryPortalUrl!,
                    selectedAgency.secondaryPortalLabel!
                  )
                }
                className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-extrabold border ${
                  highContrast
                    ? 'bg-black border-yellow-400 text-yellow-300'
                    : 'bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-950'
                }`}
              >
                <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{selectedAgency.secondaryPortalLabel}</span>
              </button>
            )}

            {selectedAgency.stateCode === 'AZ' && selectedAgency.id !== 'azpost' && (
              <button
                type="button"
                data-testid="complaint-open-azpost-btn"
                onClick={() =>
                  handleCopyAndOpenPortal(
                    'https://post.az.gov/compliance',
                    'AZPOST State Decertification Compliance'
                  )
                }
                className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-extrabold border ${
                  highContrast
                    ? 'bg-black border-yellow-400 text-yellow-300'
                    : 'bg-indigo-50 hover:bg-indigo-100 border-indigo-300 text-indigo-950'
                }`}
              >
                <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>File AZPOST Decertification Notice</span>
              </button>
            )}

            <button
              type="button"
              data-testid="complaint-download-txt-btn"
              onClick={handleDownloadTextPacket}
              className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-extrabold border ${
                highContrast
                  ? 'bg-black border-yellow-400 text-yellow-300'
                  : 'bg-white hover:bg-slate-50 border-slate-300 text-slate-800'
              }`}
            >
              <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Download Packet (.txt)</span>
            </button>

            <button
              type="button"
              data-testid="complaint-download-json-btn"
              onClick={handleDownloadJsonBundle}
              className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-extrabold border ${
                highContrast
                  ? 'bg-black border-yellow-400 text-yellow-300'
                  : 'bg-white hover:bg-slate-50 border-slate-300 text-slate-800'
              }`}
            >
              <FileJson className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Evidence JSON (.json)</span>
            </button>

            <button
              type="button"
              onClick={handlePrintPacket}
              className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-extrabold border ${
                highContrast
                  ? 'bg-black border-yellow-400 text-yellow-300'
                  : 'bg-white hover:bg-slate-50 border-slate-300 text-slate-800'
              }`}
            >
              <Printer className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Print / Save PDF</span>
            </button>
          </div>
        </div>

        {/* Honest Educational & Self-Submission Notice */}
        <div
          data-testid="conduct-upl-notice"
          className={`rounded-xl p-3 border text-xs leading-relaxed flex items-start gap-2 ${
            highContrast
              ? 'bg-black border-yellow-400/60 text-yellow-200'
              : 'bg-amber-50 border-amber-200 text-amber-950'
          }`}
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <p>
            <strong>Educational &amp; Self-Filing Tool (Not Legal Advice):</strong> DFTP compiles your timestamped misconduct log, SHA-256 video/audio manifest, and verified constitutional/accountability citations offline on your device and opens official IA, AZPOST, or DOJ portals so you can review and submit directly. If you were arrested or injured, share this packet and your raw video/audio clips with a licensed civil rights or defense attorney before giving formal statements.
          </p>
        </div>
      </section>
    </section>
  );
};
