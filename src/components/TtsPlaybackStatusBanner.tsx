import React from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Cpu,
  DownloadCloud,
  Loader2,
  Pause,
  Play,
  Square,
  X,
} from 'lucide-react';
import type {
  TtsCacheSyncSnapshot,
  TtsPlaybackSnapshot,
} from '../utils/naturalTts';

interface TtsPlaybackStatusBannerProps {
  playback: TtsPlaybackSnapshot;
  cacheSync?: TtsCacheSyncSnapshot;
  highContrast?: boolean;
  compactDark?: boolean;
  className?: string;
  onTogglePauseResume?: () => void;
  onStop?: () => void;
  onDismiss?: () => void;
}

function getTierCopy(playback: TtsPlaybackSnapshot): {
  title: string;
  detail: string;
  tone: 'loading' | 'cached' | 'generated' | 'robot' | 'error';
} {
  if (playback.status === 'loading') {
    return {
      title: 'Preparing Voice',
      detail: playback.statusDetail || 'Checking local cached voice...',
      tone: 'loading',
    };
  }

  switch (playback.outcome) {
    case 'cached_static':
    case 'cached_browser':
      return {
        title: 'Instant Cached Voice',
        detail:
          playback.statusDetail ||
          'Playing pre-generated natural voice from local offline cache.',
        tone: 'cached',
      };
    case 'generated_backend':
    case 'generated_browser':
      return {
        title: 'Live AI Generation Fallback',
        detail:
          playback.statusDetail ||
          'Pre-cached clip unavailable — generated live with local AI and saved for instant replay.',
        tone: 'generated',
      };
    case 'fallback_device_voice':
      return {
        title: 'Last-Resort Device Voice Used',
        detail:
          playback.statusDetail ||
          'Pre-cached and local AI voices were unavailable, so your device built-in voice was used.',
        tone: 'robot',
      };
    case 'fallback_robot_tts':
      return {
        title: 'Last-Resort Robot TTS Used',
        detail:
          playback.statusDetail ||
          'Pre-cached audio and local AI generation were unavailable, so device robot TTS spoke as a last resort.',
        tone: 'robot',
      };
    case 'error':
      return {
        title: 'Voice Playback Unavailable',
        detail:
          playback.statusDetail ||
          'Audio playback failed on this device. Use Fullscreen visual cards silently.',
        tone: 'error',
      };
    default:
      return {
        title: 'Voice Playback',
        detail: playback.statusDetail || 'Playing spoken statement.',
        tone: 'cached',
      };
  }
}

export const TtsPlaybackStatusBanner: React.FC<TtsPlaybackStatusBannerProps> = ({
  playback,
  cacheSync,
  highContrast = false,
  compactDark = false,
  className = '',
  onTogglePauseResume,
  onStop,
  onDismiss,
}) => {
  const hasVisibleOutcome = Boolean(playback.outcome && playback.outcome !== 'idle');
  const isActive = playback.status !== 'idle';

  if (!isActive && !hasVisibleOutcome) {
    return null;
  }

  const info = getTierCopy(playback);
  const isPlaying = playback.status === 'playing';
  const isPaused = playback.status === 'paused';

  const Icon =
    info.tone === 'loading'
      ? Loader2
      : info.tone === 'cached'
        ? CheckCircle2
        : info.tone === 'generated'
          ? Cpu
          : info.tone === 'robot'
            ? Bot
            : AlertTriangle;

  const paletteClass = compactDark
    ? info.tone === 'robot' || info.tone === 'error'
      ? 'bg-red-950/90 border-red-400/60 text-red-100'
      : info.tone === 'generated'
        ? 'bg-amber-950/90 border-amber-300/60 text-amber-100'
        : 'bg-slate-900/90 border-emerald-400/45 text-emerald-100'
    : highContrast
      ? 'bg-neutral-950 border-2 border-yellow-400 text-yellow-200'
      : info.tone === 'error'
        ? 'bg-red-50 border-red-300 text-red-950'
        : info.tone === 'robot'
          ? 'bg-orange-50 border-orange-300 text-orange-950'
          : info.tone === 'generated'
            ? 'bg-amber-50 border-amber-300 text-amber-950'
            : info.tone === 'loading'
              ? 'bg-blue-50 border-blue-200 text-blue-950'
              : 'bg-emerald-50 border-emerald-300 text-emerald-950';

  const cachePercent =
    cacheSync && cacheSync.totalCount > 0
      ? Math.min(100, Math.round((cacheSync.cachedCount / cacheSync.totalCount) * 100))
      : null;

  const isCompactModalCached = compactDark && info.tone === 'cached';

  return (
    <div
      data-testid={compactDark ? 'modal-tts-status-banner' : 'tts-playback-status-banner'}
      data-tts-outcome={playback.outcome || playback.status}
      role="status"
      aria-live="polite"
      className={`rounded-2xl border shadow-sm flex flex-wrap items-center justify-between gap-2 text-xs ${
        isCompactModalCached ? 'px-3 py-1.5' : 'px-3.5 py-2.5'
      } ${paletteClass} ${className}`}
    >
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <Icon
          className={`w-4 h-4 shrink-0 ${info.tone === 'loading' ? 'animate-spin' : ''}`}
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1 space-y-0.5 text-start">
          <div className="flex flex-wrap items-center gap-1.5 font-extrabold leading-tight">
            <span>{info.title}</span>
            {isPaused && (
              <span className="px-1.5 py-0.5 rounded bg-black/15 text-[10px] uppercase tracking-wider">
                Paused
              </span>
            )}
            {playback.engineLabel && (
              <span
                className={`px-1.5 py-0.5 rounded bg-black/10 text-[10px] font-bold truncate max-w-[16rem] ${
                  isCompactModalCached ? 'max-sm:hidden' : ''
                }`}
              >
                {playback.engineLabel}
              </span>
            )}
            {cacheSync && cacheSync.totalCount > 0 && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/10 text-[10px] font-bold">
                <DownloadCloud className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>
                  Offline Cache {cacheSync.cachedCount}/{cacheSync.totalCount} ({cachePercent}%)
                </span>
              </span>
            )}
          </div>
          {!isCompactModalCached && (
            <p className="text-[11px] font-medium opacity-90 leading-snug break-words">
              {info.detail}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {(isPlaying || isPaused) && onTogglePauseResume && (
          <button
            type="button"
            data-testid={compactDark ? 'modal-tts-pause-btn' : 'tts-status-pause-btn'}
            onClick={onTogglePauseResume}
            className="inline-flex items-center gap-1 min-h-[40px] px-3 py-1.5 rounded-xl bg-black/15 hover:bg-black/25 font-extrabold transition-colors"
          >
            {isPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Resume</span>
              </>
            )}
          </button>
        )}

        {isActive && onStop && (
          <button
            type="button"
            data-testid={compactDark ? 'modal-tts-stop-btn' : 'tts-status-stop-btn'}
            onClick={onStop}
            className="inline-flex items-center gap-1 min-h-[40px] px-3 py-1.5 rounded-xl bg-black/15 hover:bg-black/25 font-extrabold transition-colors"
          >
            <Square className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Stop</span>
          </button>
        )}

        {!isActive && onDismiss && (
          <button
            type="button"
            data-testid={compactDark ? 'modal-tts-dismiss-btn' : 'tts-status-dismiss-btn'}
            onClick={onDismiss}
            aria-label="Dismiss voice status notice"
            className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-xl bg-black/10 hover:bg-black/20 transition-colors"
          >
            <X className="w-4 h-4 shrink-0" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
};

interface OfflineVoiceCacheNoticeProps {
  cacheSync: TtsCacheSyncSnapshot;
  isOnline: boolean;
  highContrast?: boolean;
  stacked?: boolean;
  onSyncAll: () => void;
}

export const OfflineVoiceCacheNotice: React.FC<OfflineVoiceCacheNoticeProps> = ({
  cacheSync,
  isOnline,
  highContrast = false,
  stacked = false,
  onSyncAll,
}) => {
  if (cacheSync.totalCount <= 0) return null;
  const isReady = cacheSync.cachedCount >= cacheSync.totalCount;
  const isSyncing = cacheSync.status === 'syncing';
  const pct = Math.min(100, Math.round((cacheSync.cachedCount / cacheSync.totalCount) * 100));

  return (
    <div
      data-testid="offline-tts-cache-notice"
      className={`rounded-xl border px-3 py-2.5 flex gap-2 text-xs ${
        stacked
          ? 'flex-col items-stretch'
          : 'flex-wrap items-center justify-between'
      } ${
        highContrast
          ? 'bg-neutral-950 border-yellow-400 text-yellow-200'
          : isReady
            ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
            : 'bg-slate-50 border-slate-200 text-slate-800'
      }`}
    >
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="font-extrabold flex items-start gap-1.5 leading-snug">
          {isReady ? (
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
          ) : isSyncing ? (
            <Loader2 className="w-3.5 h-3.5 shrink-0 mt-0.5 animate-spin" aria-hidden="true" />
          ) : (
            <DownloadCloud className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <span className="min-w-0 break-words">
            {isReady
              ? `Instant Offline Voices Ready (${cacheSync.cachedCount}/${cacheSync.totalCount})`
              : isSyncing
                ? `Downloading Offline Voices (${cacheSync.cachedCount}/${cacheSync.totalCount} · ${pct}%)`
                : `Instant Voice Cache: ${cacheSync.cachedCount}/${cacheSync.totalCount} Cached`}
          </span>
        </div>
        <p className="text-[11px] opacity-85 leading-snug break-words">
          Pre-cached local AI MP3s play first with 0ms delay; live generation and last-resort robot TTS activate only if missing.
        </p>
      </div>

      {!isReady && (
        <button
          type="button"
          data-testid="download-tts-cache-btn"
          disabled={!isOnline || isSyncing}
          onClick={onSyncAll}
          className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-extrabold transition-colors disabled:opacity-50 ${
            stacked ? 'w-full' : 'shrink-0'
          } ${
            highContrast
              ? 'bg-yellow-400 text-black hover:bg-yellow-300'
              : 'bg-slate-900 hover:bg-slate-800 text-white'
          }`}
        >
          <DownloadCloud className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{isSyncing ? 'Caching...' : 'Cache Offline Voices'}</span>
        </button>
      )}
    </div>
  );
};
