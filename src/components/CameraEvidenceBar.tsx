import React from 'react';
import {
  ChevronDown,
  Copy,
  Download,
  Mic,
  MicOff,
  ShieldAlert,
  Square,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import type { CameraFacing, EvidenceMediaKind } from '../types';
import type { HydratedEvidenceClip } from '../hooks/useCourtCamera';
import { formatDurationClock, formatEvidenceSummary } from '../utils/logic';

interface CameraEvidenceBarProps {
  highContrast: boolean;
  facing: CameraFacing;
  isRecording: boolean;
  recordingMode?: EvidenceMediaKind | null;
  elapsedSeconds: number;
  cameraError: string | null;
  errorMode?: EvidenceMediaKind | null;
  latestEvidence: HydratedEvidenceClip | null;
  hasAudio?: boolean;
  savedClips?: HydratedEvidenceClip[];
  previewCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  onStopRecording: () => void;
  onDismiss: () => void;
  onDeleteSavedClip?: (id: string) => void;
  onClearSavedClips?: () => void;
  onCopy: (text: string, msg?: string) => void;
}

function isAudioClip(clip: Pick<HydratedEvidenceClip, 'mediaKind' | 'mimeType'>): boolean {
  return clip.mediaKind === 'audio' || (clip.mimeType || '').toLowerCase().startsWith('audio/');
}

export const CameraEvidenceBar: React.FC<CameraEvidenceBarProps> = ({
  highContrast,
  facing,
  isRecording,
  recordingMode = 'video',
  elapsedSeconds,
  cameraError,
  errorMode = null,
  latestEvidence,
  hasAudio = true,
  savedClips = [],
  previewCanvasRef,
  onStopRecording,
  onDismiss,
  onDeleteSavedClip,
  onClearSavedClips,
  onCopy,
}) => {
  if (!isRecording && !cameraError && !latestEvidence && savedClips.length === 0) {
    return null;
  }

  const isAudioError = errorMode
    ? errorMode === 'audio'
    : Boolean(cameraError) &&
      /microphone|audio/i.test(cameraError || '') &&
      !/camera/i.test(cameraError || '');
  const latestIsAudio = latestEvidence ? isAudioClip(latestEvidence) : false;

  return (
    <section
      aria-label="Court Evidence Recorder"
      className={`mb-5 rounded-2xl border p-4 space-y-3 ${
        highContrast
          ? 'bg-neutral-950 border-2 border-yellow-400 text-white'
          : 'bg-white border-slate-200 text-slate-900 shadow-sm'
      }`}
    >
      {isRecording && (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 min-w-0 flex-1">
            {recordingMode === 'audio' ? (
              <div
                data-testid="live-audio-recording-badge"
                className={`inline-flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border shrink-0 ${
                  highContrast
                    ? 'bg-black border-yellow-400 text-yellow-300'
                    : 'bg-red-50 border-red-200 text-red-800'
                }`}
              >
                <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-pulse shrink-0" />
                <Mic className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span className="text-xs font-extrabold uppercase tracking-wider">
                  Audio Only
                </span>
              </div>
            ) : (
              <canvas
                ref={previewCanvasRef}
                width={960}
                height={540}
                className="w-full max-w-[260px] sm:w-auto sm:max-h-40 object-contain rounded-xl bg-black border border-slate-700 shrink-0"
                aria-label="Live timestamped court video feed"
              />
            )}
            <div className="space-y-1 min-w-0">
              <div
                className={`flex flex-wrap items-center gap-2 text-xs font-extrabold uppercase tracking-wider ${
                  highContrast ? 'text-yellow-400' : 'text-red-600'
                }`}
              >
                {recordingMode === 'audio' ? (
                  <Mic className="w-4 h-4 shrink-0" aria-hidden="true" />
                ) : (
                  <Video className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {recordingMode === 'audio'
                    ? 'Recording Timestamped Court Audio (Microphone Only)'
                    : `Recording Timestamped Court Evidence · ${
                        facing === 'user' ? 'Front Cam' : 'Rear Cam'
                      }`}
                </span>
              </div>
              {recordingMode !== 'audio' && !hasAudio && (
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-extrabold ${
                    highContrast
                      ? 'bg-yellow-400 text-black'
                      : 'bg-amber-100 text-amber-950 border border-amber-300'
                  }`}
                >
                  <MicOff className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>Video-only (microphone unavailable/denied)</span>
                </span>
              )}
              <p className="font-mono text-sm font-bold tabular-nums">
                Elapsed: {formatDurationClock(elapsedSeconds)} ·{' '}
                {recordingMode === 'audio'
                  ? 'Local & UTC capture timestamps'
                  : 'Local & UTC timestamps burned into frames'}
              </p>
              <p className={`text-xs ${highContrast ? 'text-yellow-100' : 'text-slate-600'}`}>
                Stored locally in browser memory &amp; IndexedDB until saved. Never uploaded to any server.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onStopRecording}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] w-full sm:w-auto px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-extrabold whitespace-nowrap shrink-0"
          >
            <Square className="w-4 h-4 shrink-0 fill-current" aria-hidden="true" />
            <span>Stop &amp; Save Clip</span>
          </button>
        </div>
      )}

      {!isRecording && cameraError && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs sm:text-sm">
            <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-extrabold">
                {isAudioError ? 'Microphone stream unavailable' : 'Camera stream unavailable'}
              </p>
              <p className={highContrast ? 'text-yellow-100' : 'text-slate-600'}>
                {cameraError.replace(/\.$/, '')}.{' '}
                {isAudioError
                  ? 'Allow microphone access on HTTPS or verify a microphone is attached.'
                  : 'Allow camera/microphone access on HTTPS or verify a camera is attached.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold border ${
              highContrast ? 'border-yellow-400 text-yellow-300' : 'border-slate-300 text-slate-700'
            }`}
          >
            Dismiss
          </button>
        </div>
      )}

      {!isRecording && latestEvidence && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1.5 min-w-0 flex-1">
            <div
              className={`flex flex-wrap items-center gap-2 text-xs font-extrabold uppercase tracking-wider ${
                highContrast ? 'text-yellow-400' : 'text-emerald-700'
              }`}
            >
              <span>
                {latestIsAudio
                  ? `Court Audio Ready · Microphone Only · ${formatDurationClock(
                      latestEvidence.durationSeconds
                    )}`
                  : `Court Video Ready · ${
                      latestEvidence.facing === 'user' ? 'Front Cam' : 'Rear Cam'
                    } · ${formatDurationClock(latestEvidence.durationSeconds)}`}
              </span>
              {!latestIsAudio && latestEvidence.hasAudio === false && (
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-extrabold normal-case ${
                    highContrast
                      ? 'bg-yellow-400 text-black'
                      : 'bg-amber-100 text-amber-950 border border-amber-300'
                  }`}
                >
                  <MicOff className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>Video-only (microphone unavailable/denied)</span>
                </span>
              )}
            </div>
            <p className="font-mono text-xs truncate">
              {latestEvidence.filename} · SHA-256: {latestEvidence.sha256}
            </p>
            <p className={`text-[11px] ${highContrast ? 'text-yellow-100' : 'text-slate-500'}`}>
              Device-clock timestamps are not externally notarized; SHA-256 verifies file integrity from finalization.
            </p>
            {latestIsAudio && (
              <audio
                controls
                preload="metadata"
                src={latestEvidence.url}
                aria-label="Recorded court audio playback"
                className="w-full max-w-md h-10 mt-1"
              />
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href={latestEvidence.url}
              download={latestEvidence.filename}
              className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap ${
                highContrast
                  ? 'bg-yellow-400 text-black'
                  : 'bg-blue-700 hover:bg-blue-800 text-white'
              }`}
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{latestIsAudio ? 'Download Audio' : 'Download Video'}</span>
            </a>
            <button
              type="button"
              onClick={() =>
                onCopy(
                  formatEvidenceSummary(latestEvidence),
                  'Court evidence timestamp & SHA-256 summary copied.'
                )
              }
              className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl border text-xs font-bold whitespace-nowrap ${
                highContrast
                  ? 'border-yellow-400 text-yellow-300 hover:bg-neutral-900'
                  : 'border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800'
              }`}
            >
              <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Copy Hash</span>
            </button>
            <button
              type="button"
              onClick={onDismiss}
              aria-label={latestIsAudio ? 'Dismiss saved audio notice' : 'Dismiss saved video notice'}
              className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border ${
                highContrast
                  ? 'border-yellow-400/50 text-yellow-300 hover:bg-neutral-900'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-100'
              }`}
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {!isRecording && savedClips.length > 0 && (
        <details
          open={!latestEvidence}
          data-testid="saved-evidence-clips"
          className={`group space-y-2 ${
            cameraError || latestEvidence
              ? `pt-2.5 border-t ${highContrast ? 'border-yellow-400/40' : 'border-slate-200'}`
              : ''
          }`}
        >
          <summary className="list-none cursor-pointer flex items-center justify-between gap-2 min-h-[40px]">
            <span className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-extrabold uppercase tracking-wider min-w-0 truncate">
              <ChevronDown
                className="w-4 h-4 shrink-0 transition-transform group-open:rotate-180"
                aria-hidden="true"
              />
              <span className="truncate">Saved Evidence Clips ({savedClips.length})</span>
            </span>
            {onClearSavedClips && (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  onClearSavedClips();
                }}
                className={`inline-flex items-center gap-1 min-h-[40px] px-2.5 py-1 rounded-lg border text-[11px] sm:text-xs font-bold whitespace-nowrap shrink-0 ${
                  highContrast
                    ? 'border-yellow-400 text-yellow-300 hover:bg-neutral-900'
                    : 'border-red-200 bg-red-50 hover:bg-red-100 text-red-800'
                }`}
              >
                <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Clear All Clips</span>
              </button>
            )}
          </summary>

          <div className="space-y-1.5 pt-1">
            {savedClips.map((clip) => {
              const clipIsAudio = isAudioClip(clip);
              return (
                <div
                  key={clip.id}
                  className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 border text-xs ${
                    highContrast
                      ? 'bg-black border-yellow-400/50 text-yellow-100'
                      : 'bg-slate-50 border-slate-200 text-slate-800'
                  }`}
                >
                  <div className="min-w-0 flex-1 w-full">
                    <div className="flex flex-wrap items-center gap-1.5 font-mono font-bold truncate">
                      <span
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-sans font-extrabold uppercase ${
                          highContrast
                            ? 'bg-yellow-400 text-black'
                            : 'bg-slate-200 text-slate-800'
                        }`}
                      >
                        {clipIsAudio ? (
                          <Mic className="w-3 h-3" aria-hidden="true" />
                        ) : (
                          <Video className="w-3 h-3" aria-hidden="true" />
                        )}
                        <span>{clipIsAudio ? 'Audio' : 'Video'}</span>
                      </span>
                      <span className="truncate">
                        {clip.filename} · {formatDurationClock(clip.durationSeconds)}
                      </span>
                    </div>
                    <div className="font-mono text-[11px] opacity-80 truncate">
                      SHA-256: {clip.sha256}
                    </div>
                    {clipIsAudio && (
                      <audio
                        controls
                        preload="metadata"
                        src={clip.url}
                        aria-label={`Play saved audio clip ${clip.filename}`}
                        className="w-full sm:max-w-sm h-9 mt-1.5"
                      />
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <a
                      href={clip.url}
                      download={clip.filename}
                      className={`inline-flex items-center gap-1 min-h-[40px] px-2.5 py-1 rounded-lg text-xs font-bold ${
                        highContrast
                          ? 'bg-yellow-400 text-black'
                          : 'bg-blue-700 hover:bg-blue-800 text-white'
                      }`}
                    >
                      <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Download</span>
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        onCopy(
                          formatEvidenceSummary(clip),
                          'Saved clip timestamp & SHA-256 summary copied.'
                        )
                      }
                      className={`inline-flex items-center gap-1 min-h-[40px] px-2.5 py-1 rounded-lg border text-xs font-bold ${
                        highContrast
                          ? 'border-yellow-400 text-yellow-300 hover:bg-neutral-900'
                          : 'border-slate-300 bg-white hover:bg-slate-100 text-slate-800'
                      }`}
                    >
                      <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Copy Hash</span>
                    </button>
                    {onDeleteSavedClip && (
                      <button
                        type="button"
                        onClick={() => onDeleteSavedClip(clip.id)}
                        aria-label={`Delete ${clip.filename}`}
                        className={`inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-lg border ${
                          highContrast
                            ? 'border-yellow-400/60 text-yellow-300 hover:bg-neutral-900'
                            : 'border-red-200 bg-red-50 hover:bg-red-100 text-red-700'
                        }`}
                      >
                        <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </details>
      )}
    </section>
  );
};
