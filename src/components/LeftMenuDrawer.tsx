import React, { useEffect, useRef, useState } from 'react';
import {
  Contrast,
  Gavel,
  Globe,
  Settings,
  UserCheck,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import type { LanguageCode, TabName, TtsManifest, UserProfile } from '../types';
import { I18N, LANGUAGES } from '../data/languages';
import bundledManifest from '../data/ttsManifest.json';
import { useModalFocusTrap } from '../hooks/useModalFocusTrap';
import { useTtsCacheSync } from '../hooks/useTtsCacheSync';
import { inspectStaticTtsCacheState, prewarmStaticTtsCache } from '../utils/naturalTts';
import { PWAInstallButton } from './PWAInstallButton';
import { OfflineVoiceCacheNotice } from './TtsPlaybackStatusBanner';

interface LeftMenuDrawerProps {
  isOpen: boolean;
  activeTab: TabName;
  activeProfile: UserProfile;
  readingLang: LanguageCode;
  highContrast: boolean;
  ttsAlwaysEnglish: boolean;
  isOnline: boolean;
  loggedMisconductCount?: number;
  onClose: () => void;
  onChangeLanguage: (lang: LanguageCode) => void;
  onToggleContrast: () => void;
  onOpenProfileSwitcher: () => void;
  onSelectTab: (tab: TabName) => void;
}

export const LeftMenuDrawer: React.FC<LeftMenuDrawerProps> = ({
  isOpen,
  activeTab,
  activeProfile,
  readingLang,
  highContrast,
  ttsAlwaysEnglish,
  isOnline,
  loggedMisconductCount = 0,
  onClose,
  onChangeLanguage,
  onToggleContrast,
  onOpenProfileSwitcher,
  onSelectTab,
}) => {
  const asideRef = useRef<HTMLElement | null>(null);
  const secretTapCountRef = useRef(0);
  const secretTapTimerRef = useRef<number | null>(null);
  const cacheSync = useTtsCacheSync(false);
  const [cacheState, setCacheState] = useState<{
    checked: boolean;
    hasSw: boolean;
    cachedAudioCount: number;
  }>({ checked: false, hasSw: false, cachedAudioCount: 0 });

  useModalFocusTrap(isOpen, asideRef, onClose);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;

    const inspectOfflineReadiness = async () => {
      let hasSw = false;
      let cachedAudioCount = 0;

      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        try {
          if (navigator.serviceWorker.controller) {
            hasSw = true;
          } else if (typeof navigator.serviceWorker.getRegistration === 'function') {
            const reg = await navigator.serviceWorker.getRegistration();
            hasSw = Boolean(reg?.active);
          }
        } catch {
          hasSw = false;
        }
      }

      if (typeof caches !== 'undefined') {
        try {
          const manifestFiles = new Set(
            Object.values((bundledManifest as unknown as TtsManifest)?.entries || {}).map(
              (entry) => `/${entry.file.replace(/^\/+/, '')}`
            )
          );
          const keys = await caches.keys();
          const uniqueAudioPaths = new Set<string>();
          for (const key of keys) {
            if (key.includes('dftp-tts-audio') || key.includes('workbox-precache')) {
              const cache = await caches.open(key);
              const reqs = await cache.keys();
              for (const r of reqs) {
                if (!/\/tts-cache\/.*\.(?:mp3|m4a|wav|ogg|webm)(?:[?#]|$)/i.test(r.url)) {
                  continue;
                }
                let pathname = '';
                try {
                  pathname = new URL(
                    r.url,
                    typeof window !== 'undefined' ? window.location.origin : 'https://localhost'
                  ).pathname;
                } catch {
                  pathname = r.url.split(/[?#]/)[0];
                }
                const match = pathname.match(/(\/tts-cache\/[^?#]+)$/i);
                const normalizedPath = match ? match[1] : pathname;
                if (manifestFiles.has(normalizedPath)) {
                  uniqueAudioPaths.add(normalizedPath);
                }
              }
            }
          }
          cachedAudioCount = uniqueAudioPaths.size;
        } catch {
          cachedAudioCount = 0;
        }
      }

      if (active) {
        setCacheState({ checked: true, hasSw, cachedAudioCount });
      }
    };

    void inspectOfflineReadiness();
    void inspectStaticTtsCacheState();
    return () => {
      active = false;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const dict = I18N[readingLang] || I18N.en;
  const langMeta = LANGUAGES[readingLang] || LANGUAGES.en;
  const manifestTotal = (bundledManifest as unknown as TtsManifest)?.totalEntries || 0;
  const hasCache = cacheState.hasSw || cacheState.cachedAudioCount > 0;

  const statusLabel = (() => {
    if (!isOnline) {
      return hasCache
        ? `Offline Ready · Cached Audio (${cacheState.cachedAudioCount}/${manifestTotal}) & Legal Data`
        : 'Offline · Local Legal Data Active';
    }
    if (!cacheState.checked) {
      return 'Online · Checking Offline Cache...';
    }
    if (cacheState.hasSw && cacheState.cachedAudioCount > 0) {
      return `Online · Offline Cache Ready (SW + ${cacheState.cachedAudioCount} Audio)`;
    }
    if (cacheState.hasSw) {
      return 'Online · SW Active (Audio Caching On Demand)';
    }
    return 'Online · Browser Session (Install/Reload for SW)';
  })();

  const handleNavigate = (tab: TabName) => {
    onSelectTab(tab);
    onClose();
  };

  const handleVersionTap = () => {
    secretTapCountRef.current += 1;
    if (secretTapTimerRef.current !== null) {
      window.clearTimeout(secretTapTimerRef.current);
    }
    if (secretTapCountRef.current >= 5) {
      secretTapCountRef.current = 0;
      handleNavigate('april_fools');
      return;
    }
    secretTapTimerRef.current = window.setTimeout(() => {
      secretTapCountRef.current = 0;
    }, 2500);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex"
      role="dialog"
      aria-modal="true"
      aria-label="DFTP Menu & Controls"
      id="dftp-left-drawer"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
        aria-hidden="true"
        onClick={onClose}
      />

      <aside
        ref={asideRef}
        tabIndex={-1}
        className={`relative z-10 w-80 max-w-[88vw] h-full overflow-y-auto flex flex-col justify-between p-3.5 sm:p-4 shadow-2xl border-e transition-colors ${
          highContrast
            ? 'bg-black border-yellow-400 text-yellow-300'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        <div className="space-y-3.5">
          {/* Drawer Header */}
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-200/70 dark:border-yellow-400/30">
            <div className="flex items-center gap-2 min-w-0">
              <span
                aria-hidden="true"
                className={`w-8 h-8 rounded-lg inline-flex items-center justify-center text-base leading-none shrink-0 ${
                  highContrast ? 'bg-yellow-400 text-black' : 'bg-blue-700 text-white'
                }`}
              >
                🛡️
              </span>
              <div className="min-w-0">
                <div className="text-base font-extrabold tracking-tight leading-none">DFTP</div>
                <div
                  className={`text-[11px] font-semibold mt-0.5 truncate ${
                    highContrast ? 'text-yellow-200' : 'text-slate-500'
                  }`}
                >
                  {dict.drawer_workspace_sub}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close left menu"
              className={`min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center transition-colors ${
                highContrast
                  ? 'bg-neutral-900 border border-yellow-400 text-yellow-300 hover:bg-neutral-800'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
              }`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Real SW & Cache Readiness Status */}
          <div
            className={`rounded-xl px-3 py-2 text-xs font-bold flex items-center gap-2 border ${
              isOnline
                ? highContrast
                  ? 'bg-neutral-950 border-yellow-400 text-yellow-300'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : highContrast
                  ? 'bg-yellow-400 border-yellow-400 text-black'
                  : 'bg-amber-100 border-amber-300 text-amber-950'
            }`}
          >
            {isOnline ? (
              <Wifi className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{statusLabel}</span>
          </div>

          <OfflineVoiceCacheNotice
            cacheSync={cacheSync}
            isOnline={isOnline}
            highContrast={highContrast}
            stacked
            onSyncAll={() => void prewarmStaticTtsCache({ force: false, concurrency: 4 })}
          />

          {/* Active Profile & Settings */}
          <div className="space-y-1.5">
            <div
              className={`text-[11px] font-extrabold uppercase tracking-wider ${
                highContrast ? 'text-yellow-200' : 'text-slate-500'
              }`}
            >
              {dict.drawer_profile_section}
            </div>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenProfileSwitcher();
              }}
              data-testid="drawer-profile-switcher"
              title="Switch active user profile"
              className={`w-full inline-flex items-center justify-between gap-2 min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                highContrast
                  ? 'bg-neutral-950 border border-yellow-400 text-yellow-300 hover:bg-neutral-900'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-900'
              }`}
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <UserCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{activeProfile.label}</span>
              </span>
              <span className="text-[11px] opacity-75 shrink-0">{dict.drawer_switch_btn}</span>
            </button>

            <button
              type="button"
              onClick={() => handleNavigate('conduct')}
              data-testid="drawer-conduct-btn"
              className={`w-full inline-flex items-center justify-between gap-2 min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                activeTab === 'conduct'
                  ? highContrast
                    ? 'bg-yellow-400 text-black'
                    : 'bg-rose-600 text-white'
                  : highContrast
                    ? 'border border-yellow-400/60 text-yellow-300 hover:bg-neutral-900'
                    : 'bg-rose-50 hover:bg-rose-100 text-rose-900 border border-rose-200'
              }`}
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <Gavel className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">Officer Misconduct &amp; Complaint</span>
              </span>
              {loggedMisconductCount > 0 && (
                <span
                  className={`inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[10px] font-extrabold ${
                    highContrast ? 'bg-black text-yellow-300 border border-yellow-400' : 'bg-rose-600 text-white'
                  }`}
                >
                  {loggedMisconductCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleNavigate('settings')}
              data-testid="drawer-settings-btn"
              className={`w-full inline-flex items-center gap-2 min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                activeTab === 'settings'
                  ? highContrast
                    ? 'bg-yellow-400 text-black'
                    : 'bg-blue-700 text-white'
                  : highContrast
                    ? 'border border-yellow-400/60 text-yellow-300 hover:bg-neutral-900'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
              }`}
            >
              <Settings className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{dict.nav_settings}</span>
            </button>
          </div>

          {/* Language & Display */}
          <div className="space-y-2">
            <div
              className={`text-[11px] font-extrabold uppercase tracking-wider ${
                highContrast ? 'text-yellow-200' : 'text-slate-500'
              }`}
            >
              {dict.drawer_lang_display}
            </div>

            <div className="relative flex items-center">
              <Globe
                className={`w-4 h-4 absolute start-3 pointer-events-none ${
                  highContrast ? 'text-yellow-300' : 'text-slate-600'
                }`}
                aria-hidden="true"
              />
              <label htmlFor="reading-lang-select" className="sr-only">
                Reading Language
              </label>
              <select
                id="reading-lang-select"
                value={readingLang}
                onChange={(e) => onChangeLanguage(e.target.value as LanguageCode)}
                title="Switch reading language (TTS defaults to English)"
                className={`w-full min-h-[42px] ps-9 pe-3 py-2 rounded-xl text-xs font-bold cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                  highContrast
                    ? 'bg-black border border-yellow-400 text-yellow-300'
                    : 'bg-slate-100 border border-slate-300 hover:bg-slate-200 text-slate-800'
                }`}
              >
                {Object.values(LANGUAGES).map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.name}
                  </option>
                ))}
              </select>
            </div>

            {readingLang !== 'en' && (
              <div
                className={`rounded-xl px-3 py-2 border space-y-1 text-xs font-bold ${
                  highContrast
                    ? 'bg-neutral-950 border-yellow-400 text-yellow-300'
                    : 'bg-blue-50 border-blue-200 text-blue-950'
                }`}
              >
                <div>
                  {dict.tts_status_prefix} {langMeta.name}{' '}
                  {ttsAlwaysEnglish ? dict.tts_status_suffix : ''}
                </div>
                <button
                  type="button"
                  onClick={() => onChangeLanguage('en')}
                  className={`min-h-[40px] inline-flex items-center font-extrabold hover:underline ${
                    highContrast ? 'text-white' : 'text-blue-700'
                  }`}
                >
                  {dict.drawer_switch_to_en}
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onToggleContrast}
              aria-pressed={highContrast}
              aria-label={`${dict.btn_contrast}: ${highContrast ? 'ON' : 'OFF'}`}
              data-testid="drawer-contrast-btn"
              className={`w-full inline-flex items-center justify-between gap-2 min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                highContrast
                  ? 'bg-yellow-400 text-black border-2 border-yellow-400'
                  : 'bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <Contrast className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{dict.btn_contrast}</span>
              </span>
              {' '}
              <span
                dir="ltr"
                className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold shrink-0 ${
                  highContrast
                    ? 'bg-black text-yellow-400'
                    : 'bg-white border border-slate-300 text-slate-700'
                }`}
              >
                {highContrast ? 'ON' : 'OFF'}
              </span>
            </button>
          </div>
        </div>

        {/* Bottom PWA Install Action & Quiet Version Line (5-tap opens hidden East Valley Audit) */}
        <div className="pt-3 mt-3 border-t border-slate-200/70 dark:border-yellow-400/30 space-y-2">
          <PWAInstallButton highContrast={highContrast} variant="compact" />
          <div className="text-center">
            <span
              data-testid="drawer-valley-easter-egg"
              onClick={handleVersionTap}
              className={`inline-block select-none text-[10px] font-semibold tracking-wide cursor-default ${
                highContrast ? 'text-yellow-200/60' : 'text-slate-400'
              }`}
            >
              DFTP · Phoenix · Mesa · Tempe · Chandler Offline Edition
            </span>
          </div>
        </div>
      </aside>
    </div>
  );
};
