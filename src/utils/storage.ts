import { DEFAULT_PREFS, DEFAULT_PROFILES, MODE_METADATA } from '../data/profiles';
import type { AppPreferences, LawCitation, UserMode, UserProfile } from '../types';

const KEYS = {
  profiles: 'dftp_profiles_v2',
  activeProfile: 'dftp_active_profile_v2',
  prefs: 'dftp_prefs_v2',
  customLaws: 'dftp_custom_laws_v2',
} as const;

const LEGACY_KEYS = {
  profiles: 'clearrights_profiles_v2',
  activeProfile: 'clearrights_active_profile_v2',
  prefs: 'clearrights_prefs_v2',
  customLaws: 'clearrights_custom_laws_v2',
} as const;

function readStorageItem(key: keyof typeof KEYS): string | null {
  return localStorage.getItem(KEYS[key]) ?? localStorage.getItem(LEGACY_KEYS[key]);
}

export interface LoadedAppState {
  profiles: UserProfile[];
  activeProfileId: string;
  prefs: AppPreferences;
  customLaws: LawCitation[];
}

function normalizeProfileMode(mode: string): UserMode {
  if (mode === 'hearing_citizen') return 'rights_silence';
  if (mode in MODE_METADATA) return mode as UserMode;
  return 'ally_observer';
}

export function loadPersistedState(): LoadedAppState {
  try {
    const rawProfiles = readStorageItem('profiles');
    let profiles: UserProfile[] = rawProfiles
      ? JSON.parse(rawProfiles)
      : JSON.parse(JSON.stringify(DEFAULT_PROFILES));
    if (!Array.isArray(profiles) || profiles.length === 0) {
      profiles = JSON.parse(JSON.stringify(DEFAULT_PROFILES));
    } else {
      profiles = profiles.map((p) => ({
        ...p,
        mode: normalizeProfileMode(p.mode),
      }));
    }

    const savedActiveId = readStorageItem('activeProfile');
    const activeProfileId =
      savedActiveId && profiles.some((p) => p.id === savedActiveId)
        ? savedActiveId
        : profiles[0].id;

    const rawPrefs = readStorageItem('prefs');
    const prefs: AppPreferences = rawPrefs
      ? { ...DEFAULT_PREFS, ...JSON.parse(rawPrefs) }
      : { ...DEFAULT_PREFS };

    const rawCustomLaws = readStorageItem('customLaws');
    let customLaws: LawCitation[] = rawCustomLaws ? JSON.parse(rawCustomLaws) : [];
    if (!Array.isArray(customLaws)) customLaws = [];

    return { profiles, activeProfileId, prefs, customLaws };
  } catch {
    return {
      profiles: JSON.parse(JSON.stringify(DEFAULT_PROFILES)),
      activeProfileId: DEFAULT_PROFILES[0].id,
      prefs: { ...DEFAULT_PREFS },
      customLaws: [],
    };
  }
}

export function savePersistedState(state: LoadedAppState): void {
  try {
    localStorage.setItem(KEYS.profiles, JSON.stringify(state.profiles));
    localStorage.setItem(KEYS.activeProfile, state.activeProfileId);
    localStorage.setItem(KEYS.prefs, JSON.stringify(state.prefs));
    localStorage.setItem(KEYS.customLaws, JSON.stringify(state.customLaws));
  } catch {
    // Gracefully continue in memory if storage is unavailable
  }
}

export async function copyTextSafely(text: string): Promise<boolean> {
  try {
    if (
      typeof navigator !== 'undefined' &&
      navigator.clipboard &&
      typeof navigator.clipboard.writeText === 'function'
    ) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // Fall through to execCommand fallback
      }
    }
    if (typeof document === 'undefined' || !document.body) {
      return false;
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    try {
      ta.select();
      ta.setSelectionRange(0, text.length);
      return Boolean(document.execCommand('copy'));
    } finally {
      if (ta.parentNode) {
        ta.parentNode.removeChild(ta);
      }
    }
  } catch {
    return false;
  }
}
