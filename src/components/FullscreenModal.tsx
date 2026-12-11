import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Copy,
  ExternalLink,
  Loader2,
  Lock,
  Navigation,
  PhoneCall,
  RotateCw,
  Search,
  Unlock,
  X,
} from 'lucide-react';
import type {
  CityPolicyCache,
  FullscreenModalPayload,
  JurisdictionCode,
  LanguageCode,
  NonEmergencyInfo,
  TextScale,
} from '../types';
import { I18N, LANGUAGES } from '../data/languages';
import crawledCityPoliciesRaw from '../data/crawledCityPolicies.json';
import { useModalFocusTrap } from '../hooks/useModalFocusTrap';
import { useWakeLock } from '../hooks/useWakeLock';
import { getItemPlaybackStatus, useTtsPlayback } from '../hooks/useTtsPlayback';
import {
  extractDialablePhone,
  resolveCityPolicyForContext,
  resolveNonEmergencyDispatch,
} from '../utils/logic';
import { markBackendApiUnavailable, shouldSkipBackendApi } from '../utils/staticHost';
import {
  clearTtsPlaybackNotice,
  pauseNaturalSpeech,
  resumeNaturalSpeech,
  stopNaturalSpeech,
} from '../utils/naturalTts';
import { SpeakPauseButton } from './SpeakPauseButton';
import { TtsPlaybackStatusBanner } from './TtsPlaybackStatusBanner';

interface FullscreenModalProps {
  payload: FullscreenModalPayload | null;
  textScale: TextScale;
  readingLang: LanguageCode;
  jurisdiction?: JurisdictionCode;
  showDeviceFooter: boolean;
  autoFlipModal: boolean;
  ttsAlwaysEnglish: boolean;
  containsPii?: boolean;
  onClose: () => void;
  onToggleSpeak?: (
    cardId: string,
    textOrSegments: string | string[],
    forceEnglish?: boolean,
    containsPii?: boolean,
    fallbackStandardText?: string
  ) => void;
  onSpeak?: (text: string, forceEnglish?: boolean, containsPii?: boolean) => void;
  onCopy: (text: string) => void;
  onConfigureAttorney: () => void;
  onOpenLawyerSearch?: () => void;
}

const UNLOCK_HOLD_MS = 1200;
const CITY_POLICY_CACHE = crawledCityPoliciesRaw as unknown as CityPolicyCache;

export const FullscreenModal: React.FC<FullscreenModalProps> = ({
  payload,
  textScale,
  readingLang,
  jurisdiction = 'az_tempe',
  showDeviceFooter,
  autoFlipModal,
  ttsAlwaysEnglish,
  containsPii = false,
  onClose,
  onToggleSpeak,
  onSpeak,
  onCopy,
  onConfigureAttorney,
  onOpenLawyerSearch,
}) => {
  const playbackSnap = useTtsPlayback();
  const [isFlipped, setIsFlipped] = useState(autoFlipModal);
  const [isTouchLocked, setIsTouchLocked] = useState(false);
  const [unlockProgress, setUnlockProgress] = useState(0);
  const [showDirectoryLinks, setShowDirectoryLinks] = useState(false);
  const [nonEmergency, setNonEmergency] = useState<NonEmergencyInfo>(() =>
    resolveNonEmergencyDispatch({ jurisdiction })
  );
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);

  const modalRef = useRef<HTMLDivElement | null>(null);
  const lockBtnRef = useRef<HTMLButtonElement | null>(null);
  const unlockPillRef = useRef<HTMLButtonElement | null>(null);
  const wasTouchLockedRef = useRef(false);
  const holdTimerRef = useRef<number | null>(null);
  const holdStartedAtRef = useRef<number>(0);
  const pointerDownActiveRef = useRef(false);

  useWakeLock(Boolean(payload));
  useModalFocusTrap(Boolean(payload), modalRef, onClose, !isTouchLocked);

  const clearHoldTimer = useCallback(() => {
    if (holdTimerRef.current !== null) {
      window.clearInterval(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  }, []);

  const fetchNonEmergency = useCallback(
    async (lat?: number, lon?: number) => {
      const resolveLocalFallback = (): NonEmergencyInfo => {
        if (typeof lat === 'number' && typeof lon === 'number') {
          const nearest = resolveCityPolicyForContext({
            lat,
            lon,
            cityPolicies: CITY_POLICY_CACHE.cities || {},
          });
          if (nearest) {
            return resolveNonEmergencyDispatch({
              jurisdiction,
              city: nearest.cityName,
              state: nearest.stateName,
              nearbyStationName: nearest.departmentName,
              nearbyStationPhone: nearest.nonEmergencyPhone,
            });
          }
        }
        return resolveNonEmergencyDispatch({ jurisdiction });
      };

      if (shouldSkipBackendApi()) {
        setNonEmergency(resolveLocalFallback());
        return;
      }

      try {
        const params = new URLSearchParams();
        params.set('jurisdiction', jurisdiction);
        if (typeof lat === 'number' && typeof lon === 'number') {
          params.set('lat', String(lat));
          params.set('lon', String(lon));
        }
        const res = await fetch(`/api/non-emergency?${params.toString()}`);
        if (res.status === 404 || res.status === 405) {
          markBackendApiUnavailable();
          setNonEmergency(resolveLocalFallback());
          return;
        }
        if (res.ok) {
          const ct = res.headers.get('content-type') || '';
          if (ct.includes('application/json')) {
            const json = (await res.json()) as NonEmergencyInfo;
            if (json && json.dialHref && json.phone) {
              setNonEmergency(json);
              return;
            }
          }
        }
      } catch {
        // Offline or network error: retain deterministic local non-emergency dispatch fallback
      }
      setNonEmergency(resolveLocalFallback());
    },
    [jurisdiction]
  );

  useEffect(() => {
    clearHoldTimer();
    pointerDownActiveRef.current = false;
    wasTouchLockedRef.current = false;
    setIsFlipped(autoFlipModal);
    setIsTouchLocked(Boolean(payload?.startTouchLocked));
    setUnlockProgress(0);
    setShowDirectoryLinks(false);
    setNonEmergency(resolveNonEmergencyDispatch({ jurisdiction }));
  }, [payload, autoFlipModal, jurisdiction, clearHoldTimer]);

  useEffect(() => {
    if (!payload) return;
    if (isTouchLocked) {
      wasTouchLockedRef.current = true;
      unlockPillRef.current?.focus();
    } else if (wasTouchLockedRef.current) {
      wasTouchLockedRef.current = false;
      lockBtnRef.current?.focus();
    }
  }, [payload, isTouchLocked]);

  useEffect(() => {
    return () => {
      clearHoldTimer();
    };
  }, [clearHoldTimer]);

  useEffect(() => {
    if (!payload) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const showStrip = Boolean(payload.showLawyerHelp || payload.urgent);
    if (showStrip) {
      void fetchNonEmergency();
      // If geolocation permission is already granted, refine automatically with coordinates
      if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
        navigator.permissions
          .query({ name: 'geolocation' as PermissionName })
          .then((status) => {
            if (status.state === 'granted' && navigator.geolocation) {
              navigator.geolocation.getCurrentPosition(
                (pos) => {
                  void fetchNonEmergency(pos.coords.latitude, pos.coords.longitude);
                },
                () => {
                  // Ignore silent GPS error
                },
                { enableHighAccuracy: false, timeout: 6000, maximumAge: 120000 }
              );
            }
          })
          .catch(() => {
            // Permissions API unavailable
          });
      }
    }

    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [payload, fetchNonEmergency]);

  const handleLocateNonEmergency = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      return;
    }
    setIsDetectingLocation(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsDetectingLocation(false);
        void fetchNonEmergency(pos.coords.latitude, pos.coords.longitude);
      },
      () => {
        setIsDetectingLocation(false);
        void fetchNonEmergency();
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  const handleUnlockPointerDown = () => {
    clearHoldTimer();
    pointerDownActiveRef.current = true;
    holdStartedAtRef.current = Date.now();
    setUnlockProgress(5);

    holdTimerRef.current = window.setInterval(() => {
      const elapsed = Date.now() - holdStartedAtRef.current;
      const pct = Math.min(100, Math.round((elapsed / UNLOCK_HOLD_MS) * 100));
      setUnlockProgress(pct);
      if (elapsed >= UNLOCK_HOLD_MS) {
        clearHoldTimer();
        pointerDownActiveRef.current = false;
        setUnlockProgress(0);
        setIsTouchLocked(false);
      }
    }, 40);
  };

  const handleUnlockPointerUp = () => {
    if (!pointerDownActiveRef.current) return;
    clearHoldTimer();
    pointerDownActiveRef.current = false;
    setUnlockProgress(0);
  };

  const handleUnlockPointerCancel = () => {
    if (!pointerDownActiveRef.current) return;
    clearHoldTimer();
    pointerDownActiveRef.current = false;
    setUnlockProgress(0);
  };

  const handleUnlockClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    // Pointer/touch unlocking happens exclusively via the 1.2s hold timer above;
    // allow only keyboard activation (detail === 0).
    if (e.detail !== 0) {
      return;
    }
    clearHoldTimer();
    pointerDownActiveRef.current = false;
    setUnlockProgress(0);
    setIsTouchLocked(false);
  };

  if (!payload) return null;

  const dict = I18N[readingLang] || I18N.en;
  const langMeta = LANGUAGES[readingLang] || LANGUAGES.en;
  const hasDistinctEnglish =
    readingLang !== 'en' &&
    Boolean(payload.enHeadline) &&
    (payload.enHeadline !== payload.headline || payload.enBody !== payload.body);

  const scaleClasses: Record<TextScale, { h: string; b: string }> = {
    standard: {
      h: 'text-[22px] sm:text-3xl lg:text-4xl font-extrabold tracking-tight leading-tight text-balance',
      b: 'text-[15px] sm:text-lg lg:text-xl font-semibold text-slate-200 leading-snug sm:leading-normal whitespace-pre-line',
    },
    large: {
      h: 'text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight text-balance',
      b: 'text-lg sm:text-xl lg:text-2xl font-bold text-slate-100 leading-snug sm:leading-normal whitespace-pre-line',
    },
    xlarge: {
      h: 'text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-none text-balance',
      b: 'text-xl sm:text-2xl lg:text-3xl font-extrabold text-white leading-snug whitespace-pre-line',
    },
  };
  const chosenScale = scaleClasses[textScale] || scaleClasses.standard;

  const speakHeadline = payload.enHeadline || payload.headline;
  const speakBody = payload.enBody !== undefined ? payload.enBody : payload.body;
  const speakText = `${speakHeadline}. ${speakBody || ''}`.trim();
  const copyText = [
    payload.headline,
    payload.body,
    hasDistinctEnglish ? `--- ENGLISH ---\n${payload.enHeadline}\n${payload.enBody}` : '',
    payload.legal || '',
  ]
    .filter(Boolean)
    .join('\n\n');

  const attorneyRaw = (payload.attorneyContact || '').trim();
  const dialHref = extractDialablePhone(attorneyRaw);
  const showLawyerStrip = Boolean(payload.showLawyerHelp || payload.urgent);

  const modalSpeakId = `modal:${payload.headline.slice(0, 64)}`;
  const modalSpeakStatus = getItemPlaybackStatus(playbackSnap, modalSpeakId);

  return (
    <div
      ref={modalRef}
      tabIndex={-1}
      className={`fixed inset-0 z-50 flex flex-col ${
        payload.urgent
          ? 'bg-red-950 bg-gradient-to-b from-red-950 via-red-950 to-slate-950 text-white'
          : 'bg-slate-950 bg-gradient-to-b from-slate-950 to-slate-900 text-white'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-headline"
    >
      <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-2 gap-y-2 px-3 sm:px-5 py-2.5 sm:py-3 border-b border-white/15 bg-black/55 backdrop-blur-sm shrink-0">
        <span className="order-1 min-w-0 flex-1 text-xs sm:text-sm font-bold uppercase tracking-wider text-amber-300 truncate">
          {payload.badge}
        </span>

        {!isTouchLocked ? (
          <>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close full-screen display"
              className="order-2 sm:order-3 shrink-0 inline-flex items-center justify-center gap-1 min-h-[40px] px-3 sm:px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-extrabold whitespace-nowrap transition-colors shadow-sm"
            >
              <span>Close</span>
              <X className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>

            <div className="order-3 sm:order-2 w-full sm:w-auto grid grid-cols-4 sm:flex items-center gap-1.5 sm:gap-2">
              <SpeakPauseButton
                testId="modal-speak-btn"
                status={modalSpeakStatus}
                variant="dark_modal"
                idleLabel="Speak"
                ariaLabel={
                  modalSpeakStatus === 'playing'
                    ? 'Pause speech playback'
                    : modalSpeakStatus === 'paused'
                      ? 'Resume speech playback'
                      : ttsAlwaysEnglish
                        ? 'Speak aloud in English'
                        : 'Speak aloud'
                }
                onClick={() => {
                  const payloadSpeak =
                    payload.speakSegments && payload.speakSegments.length > 0
                      ? payload.speakSegments.length === 1
                        ? payload.speakSegments[0]
                        : payload.speakSegments
                      : speakText;
                  if (onToggleSpeak) {
                    onToggleSpeak(
                      modalSpeakId,
                      payloadSpeak,
                      true,
                      containsPii,
                      payload.fallbackSpeakText
                    );
                  } else {
                    onSpeak?.(speakText, true, containsPii);
                  }
                }}
                className="w-full sm:w-auto justify-center px-1.5 sm:px-3 py-2 text-xs sm:text-sm"
              />

              <button
                type="button"
                onClick={() => onCopy(copyText)}
                aria-label="Copy display card text"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1 sm:gap-1.5 min-h-[40px] px-1.5 sm:px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs sm:text-sm font-bold whitespace-nowrap transition-colors"
              >
                <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Copy</span>
              </button>

              <button
                type="button"
                onClick={() => setIsFlipped((prev) => !prev)}
                aria-label="Flip display 180 degrees"
                aria-pressed={isFlipped}
                className={`w-full sm:w-auto inline-flex items-center justify-center gap-1 sm:gap-1.5 min-h-[40px] px-1.5 sm:px-3 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-colors ${
                  isFlipped
                    ? 'bg-blue-600 text-white'
                    : 'bg-white/15 hover:bg-white/25 text-white'
                }`}
              >
                <RotateCw className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Flip</span>
              </button>

              <button
                ref={lockBtnRef}
                type="button"
                data-testid="touch-lock-btn"
                onClick={() => setIsTouchLocked(true)}
                aria-label="Lock screen for display-only viewing"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1 sm:gap-1.5 min-h-[40px] px-1.5 sm:px-3 py-2 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-amber-200 text-xs sm:text-sm font-bold whitespace-nowrap transition-colors"
              >
                <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  Lock<span className="max-sm:hidden"> Screen</span>
                </span>
              </button>
            </div>
          </>
        ) : (
          <span className="order-2 text-xs font-extrabold uppercase tracking-wider text-amber-300 shrink-0">
            Display Touch-Locked
          </span>
        )}
      </div>

      <div
        dir={langMeta.dir}
        className={`flex-1 min-h-0 overflow-y-auto px-4 py-2 sm:px-8 sm:py-5 text-center transition-transform duration-300 ${
          isFlipped ? 'rotate-180' : ''
        }`}
      >
        <div className="min-h-full w-full flex flex-col items-center py-0.5">
          <div className="my-auto max-w-3xl w-full space-y-2.5 sm:space-y-4">
            {!isTouchLocked && (
              <TtsPlaybackStatusBanner
                playback={playbackSnap}
                compactDark
                onTogglePauseResume={() => {
                  if (playbackSnap.status === 'playing') {
                    pauseNaturalSpeech();
                  } else if (playbackSnap.status === 'paused') {
                    void resumeNaturalSpeech();
                  }
                }}
                onStop={stopNaturalSpeech}
                onDismiss={clearTtsPlaybackNotice}
              />
            )}
            <h2 id="modal-headline" className={chosenScale.h}>
              {payload.headline}
            </h2>

            {payload.imageDataUrl && (
              <div className="mx-auto max-w-xl rounded-2xl overflow-hidden border-2 border-white/30 bg-black/50 p-2">
                <img
                  src={payload.imageDataUrl}
                  alt={payload.headline}
                  className="w-full max-h-[42vh] object-contain mx-auto rounded-xl"
                />
              </div>
            )}

            {payload.body && <p className={chosenScale.b}>{payload.body}</p>}

            {hasDistinctEnglish && (
              <div
                dir="ltr"
                className="rounded-2xl bg-white/10 border border-white/25 p-4 sm:p-5 text-left space-y-2"
              >
                <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-amber-300">
                  English Official Statement · Spoken by TTS
                </span>
                <div className="text-lg sm:text-2xl font-extrabold text-white leading-snug">
                  {payload.enHeadline}
                </div>
                <div className="text-sm sm:text-base font-medium text-slate-200 whitespace-pre-line leading-relaxed">
                  {payload.enBody}
                </div>
              </div>
            )}

            {payload.legal && (
              <div className="pt-2 border-t border-white/20 text-[11px] sm:text-sm font-semibold leading-snug text-amber-300">
                {payload.legal}
              </div>
            )}
          </div>
        </div>
      </div>

      {isTouchLocked && (
        <div className="px-4 py-3 bg-black/80 border-t border-white/15 flex justify-center shrink-0">
          <button
            ref={unlockPillRef}
            type="button"
            data-testid="touch-unlock-pill"
            onPointerDown={handleUnlockPointerDown}
            onPointerUp={handleUnlockPointerUp}
            onPointerLeave={handleUnlockPointerCancel}
            onPointerCancel={handleUnlockPointerCancel}
            onClick={handleUnlockClick}
            className="relative overflow-hidden inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-full bg-amber-400 text-slate-950 text-xs sm:text-sm font-extrabold shadow-lg select-none"
          >
            {unlockProgress > 0 && (
              <span
                aria-hidden="true"
                className="absolute inset-y-0 start-0 bg-emerald-400/50 transition-all"
                style={{ width: `${unlockProgress}%` }}
              />
            )}
            <Unlock className="relative w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="relative">Display Locked — Hold 1.2s to Unlock</span>
          </button>
        </div>
      )}

      {!isTouchLocked && showLawyerStrip && (
        <div
          data-testid="urgent-lawyer-bar"
          className="px-2.5 sm:px-4 py-1.5 sm:py-2 bg-black/80 border-t border-white/20 shrink-0 space-y-1.5"
        >
          <div className="max-w-5xl mx-auto grid grid-cols-[minmax(0,1.55fr)_minmax(0,0.85fr)] sm:flex sm:flex-nowrap items-center justify-center gap-1.5 sm:gap-2">
            {dialHref ? (
              <a
                href={dialHref}
                title={`Call Your Lawyer: ${attorneyRaw}`}
                className="col-span-2 sm:col-span-1 max-w-full sm:max-w-[44%] min-w-0 inline-flex items-center justify-center gap-1 min-h-[40px] px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-extrabold transition-colors"
              >
                <PhoneCall className="w-4 h-4 shrink-0" aria-hidden="true" />
                {(() => {
                  const formattedPhoneMatch = attorneyRaw.match(
                    /(?:\+?1[-.\s]?)?(?:\(\d{3}\)|\d{3})[-.\s]?\d{3}[-.\s]?\d{4}/
                  );
                  const displayPhone = formattedPhoneMatch
                    ? formattedPhoneMatch[0].trim()
                    : dialHref.replace(/^tel:/, '');
                  const labelWithoutPhone = attorneyRaw
                    .replace(displayPhone, '')
                    .replace(dialHref.replace(/^tel:/, ''), '')
                    .replace(/[\s·—–-]+$/g, '')
                    .trim();
                  return (
                    <>
                      <span className="shrink-0">Call Your Lawyer</span>
                      {labelWithoutPhone && (
                        <span className="truncate font-semibold opacity-95">
                          · {labelWithoutPhone}
                        </span>
                      )}
                      <span className="shrink-0 tabular-nums">· {displayPhone}</span>
                    </>
                  );
                })()}
              </a>
            ) : attorneyRaw ? (
              <button
                type="button"
                onClick={() => onCopy(attorneyRaw)}
                className="col-span-2 sm:col-span-1 max-w-full sm:max-w-[44%] min-w-0 inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-extrabold transition-colors"
              >
                <PhoneCall className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">Your Lawyer: {attorneyRaw}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onConfigureAttorney}
                className="col-span-2 sm:col-span-1 max-w-full min-w-0 inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-extrabold whitespace-nowrap transition-colors"
              >
                <PhoneCall className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">Call / Save Your Lawyer</span>
              </button>
            )}

            <a
              href={nonEmergency.dialHref}
              data-testid="non-emergency-call-btn"
              title={`${nonEmergency.source}: ${nonEmergency.note}`}
              className="max-w-full min-w-0 sm:shrink-0 inline-flex items-center justify-center gap-1 min-h-[40px] px-2 sm:px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] sm:text-xs font-extrabold whitespace-nowrap transition-colors"
            >
              <PhoneCall className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">Non-Emergency · {nonEmergency.phone}</span>
            </a>

            <button
              type="button"
              onClick={() => setShowDirectoryLinks((prev) => !prev)}
              aria-expanded={showDirectoryLinks}
              className="max-w-full min-w-0 sm:shrink-0 inline-flex items-center justify-center gap-1 min-h-[40px] px-2 sm:px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-[11px] sm:text-xs font-bold whitespace-nowrap transition-colors"
            >
              <span className="truncate">
                {showDirectoryLinks ? (
                  'Hide Free Directories'
                ) : (
                  <>
                    <span className="max-sm:hidden">More Free Defenders &amp; Legal Aid</span>
                    <span className="sm:hidden">Free Defenders</span>
                  </>
                )}
              </span>
            </button>
          </div>

          {showDirectoryLinks && (
            <div className="max-w-3xl max-h-[24vh] overflow-y-auto mx-auto rounded-xl bg-white/10 border border-white/20 p-2.5 text-xs text-slate-100 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5">
              <button
                type="button"
                onClick={handleLocateNonEmergency}
                disabled={isDetectingLocation}
                data-testid="non-emergency-gps-btn"
                title={`Update non-emergency number using device GPS (current: ${nonEmergency.locationLabel})`}
                aria-label="Update non-emergency dispatch number using GPS location"
                className="inline-flex items-center gap-1 min-h-[40px] px-3 py-1.5 rounded-lg bg-indigo-900/90 hover:bg-indigo-800 border border-indigo-400/40 text-indigo-100 text-xs font-bold whitespace-nowrap transition-colors"
              >
                {isDetectingLocation ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                ) : (
                  <Navigation className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>GPS # ({nonEmergency.agencyName})</span>
              </button>

              {onOpenLawyerSearch && (
                <button
                  type="button"
                  onClick={onOpenLawyerSearch}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold whitespace-nowrap transition-colors"
                >
                  <Search className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Search Local Lawyers &amp; Defenders</span>
                </button>
              )}

              <a
                href="https://www.lawhelp.org/find-help/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 min-h-[40px] py-1 font-bold text-amber-300 hover:underline"
              >
                <span>LawHelp.org (Free State Legal Aid)</span>
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
              <a
                href="https://www.lsc.gov/about-lsc/what-legal-aid/get-legal-help"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 min-h-[40px] py-1 font-bold text-amber-300 hover:underline"
              >
                <span>LSC.gov Legal Aid Finder</span>
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
              <a
                href="https://www.nlada.org/defender-resources"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 min-h-[40px] py-1 font-bold text-amber-300 hover:underline"
              >
                <span>NLADA Public Defender Resources</span>
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
              <span className="text-slate-300">
                Or state aloud: &ldquo;I cannot afford an attorney and request a court-appointed public defender.&rdquo;
              </span>
            </div>
          )}
        </div>
      )}

      <div className="px-4 py-2 bg-black/75 border-t border-white/15 text-center text-xs font-semibold shrink-0 space-y-1">
        {showDeviceFooter && (
          <div className="text-amber-300">
            4th Amendment Notice: Maintaining physical device possession — no consent to touch or search (Riley v. California).
          </div>
        )}
        <div
          data-testid="modal-upl-notice"
          className="text-[10px] leading-tight text-slate-300 line-clamp-2 sm:line-clamp-none"
        >
          {dict.upl_short_notice}
        </div>
      </div>
    </div>
  );
};
