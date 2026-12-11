import React from 'react';
import { Loader2, Pause, Play, Volume2 } from 'lucide-react';
import type { TtsPlaybackStatus } from '../utils/naturalTts';

interface SpeakPauseButtonProps {
  status: TtsPlaybackStatus;
  onClick: () => void;
  highContrast?: boolean;
  idleLabel?: string;
  variant?: 'solid' | 'subtle' | 'dark_modal' | 'law_card';
  className?: string;
  testId?: string;
  ariaLabel?: string;
}

export const SpeakPauseButton: React.FC<SpeakPauseButtonProps> = ({
  status,
  onClick,
  highContrast = false,
  idleLabel = 'Speak',
  variant = 'subtle',
  className = '',
  testId,
  ariaLabel,
}) => {
  const isPlaying = status === 'playing';
  const isPaused = status === 'paused';
  const isLoading = status === 'loading';

  const label = isPlaying
    ? 'Pause'
    : isPaused
      ? 'Resume'
      : isLoading
        ? 'Loading...'
        : idleLabel;

  const Icon = isPlaying
    ? Pause
    : isPaused
      ? Play
      : isLoading
        ? Loader2
        : Volume2;

  const resolvedAriaLabel =
    ariaLabel ||
    (isPlaying
      ? 'Pause audio playback'
      : isPaused
        ? 'Resume paused audio playback'
        : `${idleLabel} aloud`);

  let colorClass = '';
  if (variant === 'dark_modal') {
    colorClass = isPlaying
      ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
      : isPaused
        ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
        : 'bg-white/15 hover:bg-white/25 text-white';
  } else if (highContrast) {
    colorClass = isPlaying
      ? 'bg-white text-black border-2 border-yellow-400'
      : isPaused
        ? 'bg-amber-300 text-black border-2 border-yellow-400'
        : 'bg-yellow-400 text-black hover:bg-yellow-300';
  } else if (isPlaying) {
    colorClass = 'bg-emerald-700 hover:bg-emerald-800 text-white shadow-sm';
  } else if (isPaused) {
    colorClass = 'bg-amber-500 hover:bg-amber-600 text-slate-950 shadow-sm';
  } else if (variant === 'solid') {
    colorClass = 'bg-blue-700 hover:bg-blue-800 text-white shadow-sm';
  } else if (variant === 'law_card') {
    colorClass = 'bg-slate-100 hover:bg-slate-200 text-slate-800';
  } else {
    colorClass = 'bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200';
  }

  return (
    <button
      type="button"
      data-testid={testId}
      aria-label={resolvedAriaLabel}
      aria-pressed={isPlaying || isPaused}
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition-colors ${colorClass} ${className}`}
    >
      <Icon
        className={`w-3.5 h-3.5 shrink-0 ${isLoading ? 'animate-spin' : ''}`}
        aria-hidden="true"
      />
      <span>{label}</span>
    </button>
  );
};
