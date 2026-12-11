import { useEffect, useState } from 'react';

export interface BatteryStatusState {
  supported: boolean;
  levelPercent: number | null;
  charging: boolean | null;
}

interface BatteryManagerLike extends EventTarget {
  level: number;
  charging: boolean;
}

export function useBatteryStatus(): BatteryStatusState {
  const [state, setState] = useState<BatteryStatusState>({
    supported: false,
    levelPercent: null,
    charging: null,
  });

  useEffect(() => {
    if (typeof navigator === 'undefined') return;
    const nav = navigator as Navigator & {
      getBattery?: () => Promise<BatteryManagerLike>;
    };
    if (typeof nav.getBattery !== 'function') {
      return;
    }

    let cancelled = false;
    let manager: BatteryManagerLike | null = null;

    const updateFromManager = (bat: BatteryManagerLike) => {
      if (cancelled) return;
      const pct = Number.isFinite(bat.level) ? Math.round(bat.level * 100) : null;
      setState({
        supported: true,
        levelPercent: pct,
        charging: Boolean(bat.charging),
      });
    };

    const handleChange = () => {
      if (manager) updateFromManager(manager);
    };

    void nav
      .getBattery()
      .then((bat) => {
        if (cancelled || !bat) return;
        manager = bat;
        updateFromManager(bat);
        bat.addEventListener('levelchange', handleChange);
        bat.addEventListener('chargingchange', handleChange);
      })
      .catch(() => {
        // Keep supported: false if rejected or blocked
      });

    return () => {
      cancelled = true;
      if (manager) {
        manager.removeEventListener('levelchange', handleChange);
        manager.removeEventListener('chargingchange', handleChange);
      }
    };
  }, []);

  return state;
}
