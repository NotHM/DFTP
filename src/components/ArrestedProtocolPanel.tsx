import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BatteryCharging,
  BatteryLow,
  ChevronDown,
  KeyRound,
  Loader2,
  Lock,
  MapPin,
  MessageSquareText,
  Radio,
  Share2,
  ShieldAlert,
  Video,
} from 'lucide-react';
import type {
  ArrestedLocationFix,
  CityPolicyCache,
  EmergencyVaultPublicConfig,
  UserProfile,
} from '../types';
import crawledCityPoliciesRaw from '../data/crawledCityPolicies.json';
import { useBatteryStatus } from '../hooks/useBatteryStatus';
import {
  buildGroupSmsHref,
  buildSmsHref,
  formatArrestedSmsMessage,
  parseFamilyPhoneList,
  resolveNearestAddressOffline,
} from '../utils/arrestedProtocol';
import {
  markBackendApiUnavailable,
  reverseGeocodePublic,
  shouldSkipBackendApi,
} from '../utils/staticHost';
import { copyTextSafely } from '../utils/storage';
import { SpeakPauseButton } from './SpeakPauseButton';
import { getItemPlaybackStatus, useTtsPlayback } from '../hooks/useTtsPlayback';

const CITY_POLICY_CACHE = crawledCityPoliciesRaw as unknown as CityPolicyCache;
const BATTERY_CUTOFF_PERCENT = 15;

interface ArrestedProtocolPanelProps {
  activeProfile: UserProfile;
  highContrast: boolean;
  isOnline: boolean;
  isRecording: boolean;
  elapsedSeconds: number;
  vaultConfig: EmergencyVaultPublicConfig | null;
  isVaultLocked: boolean;
  encryptedCount: number;
  onStartRecording: () => Promise<void>;
  onFinalizeAndEncryptVault: (params: {
    reason: 'battery_15' | 'manual_arrest';
    locationLog: ArrestedLocationFix[];
  }) => Promise<number>;
  onLockTouchOverlay: () => void;
  onSetupVaultPassword: (password: string) => Promise<boolean>;
  onOpenSettings: () => void;
  onToggleSpeak: (cardId: string, text: string, forceEnglish?: boolean) => void;
  onShowToast: (msg: string) => void;
}

export const ArrestedProtocolPanel: React.FC<ArrestedProtocolPanelProps> = ({
  activeProfile,
  highContrast,
  isOnline,
  isRecording,
  elapsedSeconds,
  vaultConfig,
  isVaultLocked,
  encryptedCount,
  onStartRecording,
  onFinalizeAndEncryptVault,
  onLockTouchOverlay,
  onSetupVaultPassword,
  onOpenSettings,
  onToggleSpeak,
  onShowToast,
}) => {
  const [isArrestedActive, setIsArrestedActive] = useState(false);
  const [isActivating, setIsActivating] = useState(false);
  const [isEncrypting, setIsEncrypting] = useState(false);
  const [locationLog, setLocationLog] = useState<ArrestedLocationFix[]>([]);
  const [latestLocation, setLatestLocation] = useState<ArrestedLocationFix | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [inlinePassword, setInlinePassword] = useState('');
  const [completionSummary, setCompletionSummary] = useState<string | null>(null);

  const watchIdRef = useRef<number | null>(null);
  const batteryTriggeredRef = useRef(false);
  const mountedRef = useRef(true);
  const battery = useBatteryStatus();
  const playbackSnap = useTtsPlayback();

  const familyPhones = useMemo(
    () => parseFamilyPhoneList(activeProfile.contactPhone, activeProfile.familyContacts || ''),
    [activeProfile.contactPhone, activeProfile.familyContacts]
  );

  const resolveCoordinatesToFix = useCallback(
    async (lat: number, lon: number): Promise<ArrestedLocationFix> => {
      const offlineFix = resolveNearestAddressOffline({
        lat,
        lon,
        cities: CITY_POLICY_CACHE.cities || {},
      });
      if (!isOnline || typeof fetch !== 'function') {
        return offlineFix;
      }
      if (shouldSkipBackendApi()) {
        const publicRev = await reverseGeocodePublic(lat, lon);
        if (!publicRev?.formattedAddress) return offlineFix;
        return {
          lat,
          lon,
          streetAddress: publicRev.streetAddress || offlineFix.streetAddress,
          city: publicRev.city || offlineFix.city,
          stateCode: publicRev.stateCode || offlineFix.stateCode,
          formattedAddress: publicRev.formattedAddress,
          mapsUrl: publicRev.mapsUrl || offlineFix.mapsUrl,
          capturedAtIso: new Date().toISOString(),
          source: publicRev.source || 'OpenStreetMap Photon',
        };
      }
      try {
        const res = await fetch(`/api/reverse-geocode?lat=${lat}&lon=${lon}`, {
          signal: AbortSignal.timeout(4500),
        });
        if (res.status === 404 || res.status === 405) {
          markBackendApiUnavailable();
          const publicRev = await reverseGeocodePublic(lat, lon);
          if (publicRev?.formattedAddress) {
            return {
              lat,
              lon,
              streetAddress: publicRev.streetAddress || offlineFix.streetAddress,
              city: publicRev.city || offlineFix.city,
              stateCode: publicRev.stateCode || offlineFix.stateCode,
              formattedAddress: publicRev.formattedAddress,
              mapsUrl: publicRev.mapsUrl || offlineFix.mapsUrl,
              capturedAtIso: new Date().toISOString(),
              source: publicRev.source || 'OpenStreetMap Photon',
            };
          }
          return offlineFix;
        }
        const ct = res.headers.get('content-type') || '';
        if (!res.ok || !ct.includes('application/json')) return offlineFix;
        const json = (await res.json()) as Partial<ArrestedLocationFix>;
        if (!json?.formattedAddress) return offlineFix;
        return {
          lat,
          lon,
          streetAddress: json.streetAddress || offlineFix.streetAddress,
          city: json.city || offlineFix.city,
          stateCode: json.stateCode || offlineFix.stateCode,
          formattedAddress: json.formattedAddress,
          mapsUrl: json.mapsUrl || offlineFix.mapsUrl,
          capturedAtIso: new Date().toISOString(),
          source: json.source || 'OpenStreetMap Nominatim',
        };
      } catch {
        return offlineFix;
      }
    },
    [isOnline]
  );

  const stopLocationWatch = useCallback(() => {
    if (
      watchIdRef.current !== null &&
      typeof navigator !== 'undefined' &&
      navigator.geolocation &&
      typeof navigator.geolocation.clearWatch === 'function'
    ) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, []);

  const executeFinalizeAndEncrypt = useCallback(
    async (reason: 'battery_15' | 'manual_arrest') => {
      if (isEncrypting) return;
      setIsEncrypting(true);
      stopLocationWatch();
      try {
        const count = await onFinalizeAndEncryptVault({
          reason,
          locationLog,
        });
        if (!mountedRef.current) return;
        setIsArrestedActive(false);
        const why =
          reason === 'battery_15'
            ? `Battery hit <= ${BATTERY_CUTOFF_PERCENT}%`
            : 'Completed by user';
        setCompletionSummary(
          `${why}: Recording stopped, ${count} vault item(s) encrypted with your Pre-Set Password, and plaintext cache cleared.`
        );
      } catch (err) {
        if (mountedRef.current) {
          const msg =
            err instanceof Error
              ? err.message
              : 'Vault encryption failed — check device storage and Pre-Set Password.';
          setCompletionSummary(`Encryption warning: ${msg}`);
          onShowToast(msg);
        }
      } finally {
        if (mountedRef.current) {
          setIsEncrypting(false);
        }
      }
    },
    [isEncrypting, locationLog, onFinalizeAndEncryptVault, onShowToast, stopLocationWatch]
  );

  // Automatic <= 15% Battery Threshold Monitor while Arrested Protocol / recording is active
  useEffect(() => {
    if (!isArrestedActive || batteryTriggeredRef.current || isEncrypting) return;
    if (
      battery.supported &&
      battery.levelPercent !== null &&
      battery.levelPercent <= BATTERY_CUTOFF_PERCENT &&
      battery.charging === false
    ) {
      batteryTriggeredRef.current = true;
      onShowToast(`Battery at ${battery.levelPercent}% (<=15%) — auto-stopping & encrypting vault now!`);
      void executeFinalizeAndEncrypt('battery_15');
    }
  }, [
    battery.charging,
    battery.levelPercent,
    battery.supported,
    executeFinalizeAndEncrypt,
    isArrestedActive,
    isEncrypting,
    onShowToast,
  ]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stopLocationWatch();
    };
  }, [stopLocationWatch]);

  const handleActivateArrested = async () => {
    if (isActivating) return;
    setIsActivating(true);
    batteryTriggeredRef.current = false;
    setCompletionSummary(null);
    setLocationError(null);
    setIsArrestedActive(true);

    // 1. Start continuous timestamp recording right away if not already recording
    if (!isRecording) {
      await onStartRecording();
    }

    // 2. Capture GPS fix + reverse geocode current street address and city, and watch live location
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          void resolveCoordinatesToFix(pos.coords.latitude, pos.coords.longitude).then((fix) => {
            if (!mountedRef.current) return;
            setLatestLocation(fix);
            setLocationLog((prev) => [...prev, fix]);
          });
        },
        () => {
          if (mountedRef.current) {
            setLocationError('GPS permission unavailable — enter or verify your address before sending texts.');
          }
        },
        { enableHighAccuracy: true, timeout: 8000 }
      );

      if (typeof navigator.geolocation.watchPosition === 'function' && watchIdRef.current === null) {
        watchIdRef.current = navigator.geolocation.watchPosition(
          (pos) => {
            void resolveCoordinatesToFix(pos.coords.latitude, pos.coords.longitude).then((fix) => {
              if (!mountedRef.current) return;
              setLatestLocation(fix);
              setLocationLog((prev) => {
                const last = prev[prev.length - 1];
                if (
                  last &&
                  Math.abs(last.lat - fix.lat) < 0.0002 &&
                  Math.abs(last.lon - fix.lon) < 0.0002
                ) {
                  return prev;
                }
                return [...prev.slice(-19), fix];
              });
            });
          },
          () => {
            // Keep initial GPS fix or fallback error
          },
          { enableHighAccuracy: true, maximumAge: 10_000 }
        );
      }
    } else {
      setLocationError('Geolocation unavailable on this device.');
    }

    setIsActivating(false);
    onShowToast('Arrested Protocol active: Send Lawyer & Family alerts, lock phone, or encrypt vault.');
  };

  const smsBody = useMemo(
    () =>
      formatArrestedSmsMessage({
        location: latestLocation,
        userName: activeProfile.name,
        attorneyContact: activeProfile.attorney,
        consulateContact: activeProfile.consulateContact,
        preferredLanguage: activeProfile.preferredLanguage,
      }),
    [
      activeProfile.attorney,
      activeProfile.consulateContact,
      activeProfile.name,
      activeProfile.preferredLanguage,
      latestLocation,
    ]
  );

  const lawyerSmsHref = useMemo(
    () => buildSmsHref(activeProfile.attorney || '', smsBody),
    [activeProfile.attorney, smsBody]
  );
  const groupFamilySmsHref = useMemo(
    () => buildGroupSmsHref(familyPhones, smsBody),
    [familyPhones, smsBody]
  );

  const handleSaveInlinePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await onSetupVaultPassword(inlinePassword);
    if (ok) {
      setInlinePassword('');
    }
  };

  const handleShareLocation = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Urgent Location & Legal Alert',
          text: smsBody,
          url: latestLocation?.mapsUrl,
        });
        return;
      } catch {
        // Fall through to copy
      }
    }
    const ok = await copyTextSafely(smsBody);
    onShowToast(
      ok
        ? 'Alert text with current address & GPS pin copied to clipboard.'
        : 'Unable to copy alert text on this device.'
    );
  };

  return (
    <div
      id="arrested-protocol-panel"
      data-testid="arrested-protocol-panel"
      className={`rounded-2xl p-4 sm:p-5 border-2 space-y-4 ${
        highContrast
          ? 'bg-neutral-950 border-yellow-400 text-white'
          : 'bg-gradient-to-br from-red-50 via-white to-white border-red-400 text-slate-900 shadow-sm'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-extrabold uppercase tracking-wider ${
                highContrast ? 'bg-yellow-400 text-black' : 'bg-red-700 text-white'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Stage 4 · Arrested Emergency Protocol</span>
            </span>

            {battery.supported && battery.levelPercent !== null ? (
              <span
                data-testid="arrested-battery-pill"
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-extrabold tabular-nums ${
                  highContrast
                    ? 'bg-black border border-yellow-400 text-yellow-300'
                    : battery.levelPercent <= BATTERY_CUTOFF_PERCENT
                      ? 'bg-red-100 text-red-900 border border-red-300'
                      : 'bg-slate-100 text-slate-800 border border-slate-300'
                }`}
              >
                {battery.charging ? (
                  <BatteryCharging className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <BatteryLow className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>
                  Battery {battery.levelPercent}% · Auto-Encrypt &le;{BATTERY_CUTOFF_PERCENT}%
                </span>
              </span>
            ) : (
              <span
                data-testid="arrested-battery-pill"
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold ${
                  highContrast
                    ? 'bg-black border border-yellow-400/60 text-yellow-200'
                    : 'bg-amber-50 text-amber-900 border border-amber-200'
                }`}
              >
                <span>Battery auto-cutoff only on Chromium/Android · Use Encrypt Now on iOS</span>
              </span>
            )}
          </div>

          <h3 className="text-base sm:text-lg font-extrabold leading-snug">
            Immediate Phone Lock, Lawyer/Family SMS, Location Share &amp; Auto-Encrypted Vault
          </h3>
          <p className={`text-xs leading-relaxed ${highContrast ? 'text-yellow-100' : 'text-slate-600'}`}>
            Alerts lawyer &amp; family with your exact address &amp; city, records while battery &gt;15%, and encrypts evidence with your Pre-Set Password.
          </p>
        </div>

        <SpeakPauseButton
          testId="arrested-speak-btn"
          status={getItemPlaybackStatus(playbackSnap, 'arrested-emergency-voice')}
          highContrast={highContrast}
          variant="subtle"
          idleLabel="Speak Rights"
          onClick={() =>
            onToggleSpeak(
              'arrested-emergency-voice',
              'I am exercising my Fifth Amendment right to remain silent and requesting an attorney.',
              true
            )
          }
        />
      </div>

      {/* Primary Emergency Activation / Active Status Banner */}
      {!isArrestedActive ? (
        <button
          type="button"
          data-testid="activate-arrested-btn"
          onClick={() => void handleActivateArrested()}
          disabled={isActivating}
          className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded-xl text-sm font-extrabold transition-colors ${
            highContrast
              ? 'bg-yellow-400 text-black hover:bg-yellow-300'
              : 'bg-red-700 hover:bg-red-800 text-white shadow-md'
          }`}
        >
          {isActivating ? (
            <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
          ) : (
            <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
          <span>ACTIVATE ARRESTED PROTOCOL (Location · Record · Alerts)</span>
        </button>
      ) : (
        <div
          data-testid="arrested-active-banner"
          className={`w-full rounded-xl p-3.5 border-2 flex flex-wrap items-center justify-between gap-2.5 ${
            highContrast
              ? 'bg-black border-yellow-400 text-yellow-300'
              : 'bg-red-950 border-red-700 text-white'
          }`}
        >
          <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold">
            <Radio className="w-4 h-4 animate-pulse shrink-0" aria-hidden="true" />
            <span>
              ARRESTED PROTOCOL ACTIVE ·{' '}
              {isRecording ? `Recording (${elapsedSeconds}s)` : 'Location Watch Active'} · Vault{' '}
              {isVaultLocked ? 'LOCKED' : 'Armed'}
            </span>
          </div>
          <button
            type="button"
            data-testid="arrested-encrypt-now-btn"
            disabled={isEncrypting}
            onClick={() => void executeFinalizeAndEncrypt('manual_arrest')}
            className="inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold transition-colors"
          >
            {isEncrypting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
            ) : (
              <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>Finish, Encrypt Vault &amp; Wipe Plaintext Now</span>
          </button>
        </div>
      )}

      {/* Live Address & SMS / Lock Action Sheet */}
      {isArrestedActive && (
        <div
          className={`rounded-xl p-4 border space-y-3 ${
            highContrast ? 'bg-black border-yellow-400' : 'bg-white border-red-200'
          }`}
        >
          <div className="space-y-1">
            <div
              className={`text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5 ${
                highContrast ? 'text-yellow-400' : 'text-red-700'
              }`}
            >
              <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Current Street Address, City &amp; Live Location ({locationLog.length} fix)</span>
            </div>
            <p
              data-testid="arrested-resolved-address"
              className="text-xs sm:text-sm font-bold break-words"
            >
              {latestLocation
                ? `${latestLocation.formattedAddress} (${latestLocation.source})`
                : locationError || 'Resolving GPS address & city...'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {lawyerSmsHref ? (
              <a
                href={lawyerSmsHref}
                data-testid="arrested-text-lawyer-link"
                className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold transition-colors"
              >
                <MessageSquareText className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Text Lawyer Address &amp; City</span>
              </a>
            ) : (
              <button
                type="button"
                onClick={onOpenSettings}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-slate-800 text-white text-xs font-bold"
              >
                <MessageSquareText className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Add Lawyer # in Settings</span>
              </button>
            )}

            {groupFamilySmsHref ? (
              <a
                href={groupFamilySmsHref}
                data-testid="arrested-text-family-link"
                className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-extrabold transition-colors"
              >
                <MessageSquareText className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Text Family ({familyPhones.length}) Address &amp; City</span>
              </a>
            ) : (
              <button
                type="button"
                onClick={onOpenSettings}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-slate-800 text-white text-xs font-bold"
              >
                <MessageSquareText className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Add Family # in Settings</span>
              </button>
            )}

            <button
              type="button"
              data-testid="arrested-share-location-btn"
              onClick={() => void handleShareLocation()}
              className={`inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-bold transition-colors ${
                highContrast
                  ? 'border-yellow-400 text-yellow-300 hover:bg-neutral-900'
                  : 'border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-900'
              }`}
            >
              <Share2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Share / Copy Alert</span>
            </button>

            <button
              type="button"
              data-testid="arrested-touch-lock-btn"
              onClick={onLockTouchOverlay}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold transition-colors"
            >
              <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Lock Display Overlay Now</span>
            </button>
          </div>
        </div>
      )}

      {/* Compact Readiness Summary Bar & Quick Vault Password */}
      <div
        className={`rounded-xl p-3 border flex flex-wrap items-center justify-between gap-2.5 text-xs ${
          highContrast ? 'bg-black border-yellow-400/60' : 'bg-white border-slate-200'
        }`}
      >
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 min-w-0">
          <span className="inline-flex items-center gap-1.5 font-bold">
            <KeyRound className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              {vaultConfig
                ? `Vault Ready ✓ (${encryptedCount} encrypted)`
                : 'Vault: Password Unset'}
            </span>
          </span>
          <span
            className={`inline-flex items-center gap-1.5 truncate max-w-[220px] ${
              highContrast ? 'text-yellow-200' : 'text-slate-700'
            }`}
          >
            <MessageSquareText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">
              Lawyer: {activeProfile.attorney?.trim() || 'Not set'}
            </span>
          </span>
          <span
            className={`inline-flex items-center gap-1.5 ${
              highContrast ? 'text-yellow-200' : 'text-slate-700'
            }`}
          >
            <MessageSquareText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              Family: {familyPhones.length > 0 ? `${familyPhones.length} saved` : 'None'}
            </span>
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1 rounded-xl border text-xs font-bold transition-colors shrink-0 ${
            highContrast
              ? 'border-yellow-400 bg-black text-yellow-300 hover:bg-neutral-900'
              : 'border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800'
          }`}
        >
          <KeyRound className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Edit Contacts &amp; Key</span>
        </button>
      </div>

      {/* Quick Pre-Set Password setup if missing */}
      {!vaultConfig && (
        <form
          onSubmit={handleSaveInlinePassword}
          className={`rounded-xl p-3 border flex flex-col sm:flex-row sm:items-center gap-2 ${
            highContrast ? 'bg-black border-yellow-400' : 'bg-amber-50 border-amber-300'
          }`}
        >
          <label htmlFor="arrested-preset-password" className="sr-only">
            Pre-set emergency encryption password
          </label>
          <input
            id="arrested-preset-password"
            data-testid="arrested-preset-password-input"
            type="password"
            value={inlinePassword}
            onChange={(e) => setInlinePassword(e.target.value)}
            placeholder="Pre-set emergency encryption password (min 4 chars)..."
            className={`flex-1 min-h-[44px] px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600 ${
              highContrast
                ? 'bg-neutral-950 border-yellow-400 text-yellow-200 placeholder:text-yellow-500/60'
                : 'bg-white border-amber-300 text-slate-900'
            }`}
          />
          <button
            type="submit"
            data-testid="arrested-save-password-btn"
            className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap transition-colors ${
              highContrast
                ? 'bg-yellow-400 text-black hover:bg-yellow-300'
                : 'bg-slate-900 hover:bg-slate-800 text-white'
            }`}
          >
            Save Pre-Set Password
          </button>
        </form>
      )}

      {completionSummary && (
        <div
          role="status"
          data-testid="arrested-completion-status"
          className={`rounded-xl p-3.5 border text-xs font-extrabold ${
            highContrast
              ? 'bg-black border-yellow-400 text-yellow-300'
              : 'bg-emerald-50 border-emerald-300 text-emerald-950'
          }`}
        >
          {completionSummary}
        </div>
      )}

      <details
        className={`group rounded-xl p-2.5 px-3 border text-[11px] leading-relaxed ${
          highContrast
            ? 'bg-black border-yellow-400/50 text-yellow-200'
            : 'bg-slate-100 border-slate-200 text-slate-700'
        }`}
      >
        <summary className="list-none cursor-pointer flex items-center justify-between gap-2 min-h-[40px] font-extrabold">
          <span className="inline-flex items-center gap-2">
            <Video className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Browser &amp; OS Limits (Hardware Lock &amp; SMS Send Tap)</span>
          </span>
          <ChevronDown
            className="w-4 h-4 shrink-0 transition-transform group-open:rotate-180"
            aria-hidden="true"
          />
        </summary>
        <p className="pt-1.5">
          Web apps cannot trigger hardware power-button screen locks, bypass Apple/Android SMS Send taps silently, or record video after you lock the OS screen. After tapping <strong>Text Lawyer</strong> &amp; <strong>Text Family</strong>, tap <strong>Finish, Encrypt Vault &amp; Wipe Plaintext Now</strong> (or wait for &le;15% battery on Chromium) and press your hardware Side/Power button lockdown (iPhone: 5x side button / Android: Power -&gt; Lockdown) to disable biometrics.
        </p>
      </details>
    </div>
  );
};
