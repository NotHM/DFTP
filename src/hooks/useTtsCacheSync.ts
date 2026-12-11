import { useEffect, useSyncExternalStore } from 'react';
import {
  getTtsCacheSyncSnapshot,
  inspectStaticTtsCacheState,
  prewarmStaticTtsCache,
  subscribeTtsCacheSync,
  type TtsCacheSyncSnapshot,
} from '../utils/naturalTts';

/**
 * Tracks browser CacheStorage sync progress for pre-generated voice files and
 * optionally schedules idle background pre-caching for instant offline playback.
 */
export function useTtsCacheSync(autoPrewarmIdle = false): TtsCacheSyncSnapshot {
  const snapshot = useSyncExternalStore(
    subscribeTtsCacheSync,
    getTtsCacheSyncSnapshot,
    getTtsCacheSyncSnapshot
  );

  useEffect(() => {
    let active = true;
    void inspectStaticTtsCacheState();

    const onSwChange = () => {
      if (active) void inspectStaticTtsCacheState();
    };
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.ready?.then(onSwChange).catch(() => {});
      navigator.serviceWorker.addEventListener?.('controllerchange', onSwChange);
    }

    if (!autoPrewarmIdle || typeof window === 'undefined') {
      return () => {
        active = false;
        if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
          navigator.serviceWorker.removeEventListener?.('controllerchange', onSwChange);
        }
      };
    }

    const timer = window.setTimeout(() => {
      if (!active) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      void prewarmStaticTtsCache({ concurrency: 4 });
    }, 2000);

    return () => {
      active = false;
      window.clearTimeout(timer);
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener?.('controllerchange', onSwChange);
      }
    };
  }, [autoPrewarmIdle]);

  return snapshot;
}
