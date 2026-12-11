import { useEffect, useRef } from 'react';

interface WakeLockSentinelLike {
  released?: boolean;
  release: () => Promise<void>;
}

interface NavigatorWithWakeLock {
  wakeLock?: {
    request: (type: 'screen') => Promise<WakeLockSentinelLike>;
  };
}

/**
 * Keeps the mobile screen awake while active (recording evidence or showing full-screen cards).
 * Automatically re-acquires the lock when returning from background if still active.
 */
export function useWakeLock(active: boolean): void {
  const sentinelRef = useRef<WakeLockSentinelLike | null>(null);

  useEffect(() => {
    if (!active) {
      if (sentinelRef.current) {
        const s = sentinelRef.current;
        sentinelRef.current = null;
        void s.release().catch(() => {});
      }
      return;
    }

    let cancelled = false;

    const acquire = async () => {
      if (cancelled) return;
      if (typeof navigator === 'undefined') return;
      const nav = navigator as unknown as NavigatorWithWakeLock;
      if (!nav.wakeLock || typeof nav.wakeLock.request !== 'function') return;

      try {
        const sentinel = await nav.wakeLock.request('screen');
        if (cancelled) {
          void sentinel.release().catch(() => {});
          return;
        }
        sentinelRef.current = sentinel;
      } catch {
        // Screen Wake Lock may be denied on low-battery or unsupported contexts; degrade silently
      }
    };

    void acquire();

    const handleVisibilityChange = () => {
      if (
        typeof document !== 'undefined' &&
        document.visibilityState === 'visible' &&
        !cancelled &&
        (!sentinelRef.current || sentinelRef.current.released)
      ) {
        void acquire();
      }
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    return () => {
      cancelled = true;
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
      if (sentinelRef.current) {
        const s = sentinelRef.current;
        sentinelRef.current = null;
        void s.release().catch(() => {});
      }
    };
  }, [active]);
}
