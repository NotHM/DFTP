import { useSyncExternalStore } from 'react';
import {
  getTtsPlaybackSnapshot,
  subscribeTtsPlayback,
  type TtsPlaybackSnapshot,
  type TtsPlaybackStatus,
} from '../utils/naturalTts';

export function useTtsPlayback(): TtsPlaybackSnapshot {
  return useSyncExternalStore(
    subscribeTtsPlayback,
    getTtsPlaybackSnapshot,
    getTtsPlaybackSnapshot
  );
}

export function getItemPlaybackStatus(
  snap: TtsPlaybackSnapshot,
  cardId: string
): TtsPlaybackStatus {
  if (snap.activeId !== cardId) return 'idle';
  return snap.status;
}
