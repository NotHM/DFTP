import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  Copy,
  ExternalLink,
  Loader2,
  MapPin,
  Maximize2,
  Navigation,
  PhoneCall,
  Plus,
  ShieldCheck,
} from 'lucide-react';
import type {
  CityPolicyCache,
  CityPolicyRecord,
  FullscreenModalPayload,
  JurisdictionCode,
  LanguageCode,
  LawCitation,
  LawTopic,
  UserProfile,
} from '../types';
import { BUILTIN_LAWS } from '../data/laws';
import { I18N } from '../data/languages';
import crawledCityPoliciesRaw from '../data/crawledCityPolicies.json';
import { getItemPlaybackStatus, useTtsPlayback } from '../hooks/useTtsPlayback';
import {
  applyLawPresetIds,
  buildCityProfileLaws,
  extractDialablePhone,
  formatBundledQuotePreview,
  formatIncidentLog,
  getProfileStatutoryFocus,
  mapStateToLegacyJurisdiction,
  resolveCityPolicyForContext,
  validateCustomLawInput,
  type LawPresetType,
} from '../utils/logic';
import { markBackendApiUnavailable, shouldSkipBackendApi } from '../utils/staticHost';
import { SpeakPauseButton } from './SpeakPauseButton';

interface LawsSectionProps {
  readingLang: LanguageCode;
  highContrast: boolean;
  jurisdiction: JurisdictionCode;
  selectedCityKey: string;
  customLaws: LawCitation[];
  activeProfile: UserProfile;
  topic?: 'all' | LawTopic;
  selectedIds?: string[];
  incidentLocation?: string;
  incidentBadge?: string;
  onChangeTopic?: React.Dispatch<React.SetStateAction<'all' | LawTopic>>;
  onChangeSelectedIds?: React.Dispatch<React.SetStateAction<string[]>>;
  onChangeIncidentLocation?: React.Dispatch<React.SetStateAction<string>>;
  onChangeIncidentBadge?: React.Dispatch<React.SetStateAction<string>>;
  onChangeJurisdiction: (jur: JurisdictionCode) => void;
  onSelectCityKey: (cityKey: string) => void;
  onAddCustomLaw: (law: LawCitation) => void;
  onRemoveCustomLaw: (id: string) => void;
  onOpenFullscreen: (payload: FullscreenModalPayload) => void;
  onToggleSpeak: (cardId: string, textOrSegments: string | string[], forceEnglish?: boolean) => void;
  onCopy: (text: string, successMsg: string) => void;
  onShowToast: (msg: string) => void;
}

const CITY_POLICY_CACHE = crawledCityPoliciesRaw as unknown as CityPolicyCache;

const isVerbatimOrCustom = (law: LawCitation): boolean =>
  law.quoteType === 'verbatim' || law.jurisdiction === 'custom';

export const LawsSection: React.FC<LawsSectionProps> = ({
  readingLang,
  highContrast,
  jurisdiction: _jurisdiction,
  selectedCityKey,
  customLaws,
  activeProfile,
  topic: controlledTopic,
  selectedIds: controlledSelectedIds,
  incidentLocation: controlledLocation,
  incidentBadge: controlledBadge,
  onChangeTopic,
  onChangeSelectedIds,
  onChangeIncidentLocation,
  onChangeIncidentBadge,
  onChangeJurisdiction,
  onSelectCityKey,
  onAddCustomLaw,
  onRemoveCustomLaw,
  onOpenFullscreen,
  onToggleSpeak,
  onCopy,
  onShowToast,
}) => {
  void _jurisdiction;
  const playbackSnap = useTtsPlayback();
  const [localTopic, setLocalTopic] = useState<'all' | LawTopic>('all');
  const [localSelectedIds, setLocalSelectedIds] = useState<string[]>([]);
  const [localLocation, setLocalLocation] = useState('');
  const [localBadgeNumber, setLocalBadgeNumber] = useState('');

  const topic = controlledTopic ?? localTopic;
  const setTopic = onChangeTopic ?? setLocalTopic;
  const selectedIds = controlledSelectedIds ?? localSelectedIds;
  const setSelectedIds = onChangeSelectedIds ?? setLocalSelectedIds;
  const location = controlledLocation ?? localLocation;
  const setLocation = onChangeIncidentLocation ?? setLocalLocation;
  const badgeNumber = controlledBadge ?? localBadgeNumber;
  const setBadgeNumber = onChangeIncidentBadge ?? setLocalBadgeNumber;

  const [isLocating, setIsLocating] = useState(false);

  const [customCitation, setCustomCitation] = useState('');
  const [customTopic, setCustomTopic] = useState<LawTopic>('force');
  const [customTitle, setCustomTitle] = useState('');
  const [customQuote, setCustomQuote] = useState('');
  const [gpsStatusNotice, setGpsStatusNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const dict = I18N[readingLang] || I18N.en;

  const { azCities, capitalCities } = useMemo(() => {
    const all = Object.values(CITY_POLICY_CACHE.cities || {});
    const azOrder = ['az_phoenix', 'az_tempe', 'az_mesa', 'az_chandler', 'az_gilbert', 'az_scottsdale'];
    const az = azOrder
      .map((k) => CITY_POLICY_CACHE.cities[k])
      .filter(Boolean);
    const capitals = all
      .filter((c) => c.isStateCapital && c.stateCode !== 'AZ')
      .sort((a, b) => a.stateName.localeCompare(b.stateName));
    return { azCities: az, capitalCities: capitals };
  }, []);

  const activeCity: CityPolicyRecord | null = useMemo(
    () =>
      resolveCityPolicyForContext({
        cityKey: selectedCityKey || CITY_POLICY_CACHE.defaultCityKey || 'az_phoenix',
        cityPolicies: CITY_POLICY_CACHE.cities,
      }),
    [selectedCityKey]
  );

  const profileFocus = useMemo(
    () => getProfileStatutoryFocus(activeProfile.mode),
    [activeProfile.mode]
  );

  const visibleLaws = useMemo(
    () =>
      buildCityProfileLaws({
        cityRecord: activeCity,
        builtinLaws: BUILTIN_LAWS,
        customLaws,
        profileMode: activeProfile.mode,
        topic,
      }),
    [activeCity, customLaws, activeProfile.mode, topic]
  );

  const allCombined = useMemo(
    () =>
      buildCityProfileLaws({
        cityRecord: activeCity,
        builtinLaws: BUILTIN_LAWS,
        customLaws,
        profileMode: activeProfile.mode,
        topic: 'all',
      }),
    [activeCity, customLaws, activeProfile.mode]
  );

  const selectedLaws = allCombined.filter((l) => selectedIds.includes(l.id));

  const topicLabels: Record<LawTopic, string> = {
    force: 'Use of Force',
    intervene: 'De-escalation / Intervene',
    ada: 'ADA / Disability',
    privacy: 'Privacy / Recording',
  };

  const handleSelectCity = (nextKey: string) => {
    setGpsStatusNotice(null);
    onSelectCityKey(nextKey);
    const city = CITY_POLICY_CACHE.cities[nextKey];
    if (city) {
      onChangeJurisdiction(mapStateToLegacyJurisdiction(city.stateCode));
      onShowToast(`Loaded ${city.cityName}, ${city.stateCode} (${city.departmentName}) policies.`);
    }
  };

  const handleDetectLocation = () => {
    setGpsStatusNotice(null);
    if (!navigator.geolocation) {
      const msg = 'Geolocation unavailable — select your city or state capital from the dropdown.';
      setGpsStatusNotice(msg);
      onShowToast(msg);
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const lat = pos.coords.latitude;
          const lon = pos.coords.longitude;
          let matchedCity: CityPolicyRecord | null = null;
          const online = typeof navigator === 'undefined' ? true : navigator.onLine !== false;
          if (online && !shouldSkipBackendApi()) {
            try {
              const res = await fetch(`/api/policies?lat=${lat}&lon=${lon}`);
              if (res.status === 404 || res.status === 405) {
                markBackendApiUnavailable();
              } else {
                const ct = res.headers.get('content-type') || '';
                if (res.ok && ct.includes('application/json')) {
                  const json = await res.json();
                  if (json?.selectedCity?.key) {
                    matchedCity = json.selectedCity as CityPolicyRecord;
                  }
                }
              }
            } catch {
              // Static offline fallback below
            }
          }
          if (!matchedCity) {
            matchedCity = resolveCityPolicyForContext({
              lat,
              lon,
              cityPolicies: CITY_POLICY_CACHE.cities,
            });
          }
          if (matchedCity) {
            onSelectCityKey(matchedCity.key);
            onChangeJurisdiction(mapStateToLegacyJurisdiction(matchedCity.stateCode));
            setLocation(`${matchedCity.cityName}, ${matchedCity.stateCode}`);
            const msg = `Location matched: ${matchedCity.cityName}, ${matchedCity.stateCode} (${matchedCity.departmentName})`;
            setGpsStatusNotice(msg);
            onShowToast(msg);
          }
        } finally {
          setIsLocating(false);
        }
      },
      () => {
        setIsLocating(false);
        const msg =
          'Location permission denied or unavailable — choose a city manually from the dropdown.';
        setGpsStatusNotice(msg);
        onShowToast(msg);
      },
      { enableHighAccuracy: false, timeout: 5000 }
    );
  };

  const toggleLaw = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handlePreset = (preset: LawPresetType) => {
    const ids = applyLawPresetIds(visibleLaws, preset);
    setSelectedIds(ids);
    onShowToast(`Auto-loaded ${ids.length} citations into Summary Builder.`);
  };

  const handleDisplayBundled = () => {
    if (selectedLaws.length === 0) {
      onShowToast('Select at least one law or tap a preset bundle first.');
      return;
    }
    const isSingle = selectedLaws.length === 1;
    const singleLaw = isSingle ? selectedLaws[0] : null;
    const headline = singleLaw
      ? singleLaw.citation
      : `LEGAL NOTICE (${selectedLaws.length} APPLICABLE LAWS / POLICY SUMMARIES)`;
    const body = singleLaw
      ? isVerbatimOrCustom(singleLaw)
        ? `${singleLaw.title}\n\n"${singleLaw.quote}"`
        : `${singleLaw.title}\n\n${singleLaw.quote}`
      : selectedLaws
          .map((l) =>
            isVerbatimOrCustom(l)
              ? `• ${l.citation}:\n"${l.quote}"`
              : `• ${l.citation} (Summary):\n${l.quote}`
          )
          .join('\n\n');
    const speakSegments = selectedLaws.map((l) => `Citation: ${l.citation}. ${l.quote}`);
    onOpenFullscreen({
      badge:
        singleLaw && singleLaw.jurisdiction === 'custom'
          ? 'User-Entered Order'
          : activeCity
            ? `${activeCity.cityName}, ${activeCity.stateCode} · Statutory & Policy Summary (Verify Official Manual)`
            : 'Statutory & Policy Summary (Verify Official Manual)',
      headline,
      body,
      enHeadline: headline,
      enBody: body,
      legal:
        'Educational statutory/policy summary for lawful awareness & de-escalation. I am retaining sole possession of my device.',
      urgent: selectedLaws.some((l) => l.topic === 'force' || l.topic === 'intervene'),
      speakSegments,
    });
  };

  const handleSpeakBundled = () => {
    if (selectedLaws.length === 0) {
      onShowToast('Select at least one law to speak aloud.');
      return;
    }
    if (selectedLaws.length === 1) {
      onToggleSpeak(
        'law-builder-bundle',
        `Citation: ${selectedLaws[0].citation}. ${selectedLaws[0].quote}`,
        true
      );
      return;
    }
    onToggleSpeak(
      'law-builder-bundle',
      selectedLaws.map((l) => `Citation: ${l.citation}. ${l.quote}`),
      true
    );
  };

  const handleCopyLog = () => {
    if (selectedLaws.length === 0) {
      onShowToast('Select at least one statute or order to generate a log.');
      return;
    }
    const logText = formatIncidentLog({
      selectedLaws,
      location:
        location.trim() ||
        (activeCity ? `${activeCity.cityName}, ${activeCity.stateCode}` : 'Not specified'),
      badge: badgeNumber,
      profileLabel: activeProfile.label,
      timestamp: new Date().toLocaleString(),
    });
    onCopy(logText, 'Timestamped legal log copied to clipboard.');
  };

  const handleSaveCustomLaw = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateCustomLawInput({
      citation: customCitation,
      title: customTitle,
      quote: customQuote,
    });
    if (!check.valid) {
      setFormError(check.error || 'Please fill in all fields.');
      return;
    }
    setFormError(null);
    const entry: LawCitation = {
      id: `custom-law-${Date.now()}`,
      jurisdiction: 'custom',
      topic: customTopic,
      citation: customCitation.trim(),
      title: customTitle.trim(),
      quote: customQuote.trim(),
    };
    onAddCustomLaw(entry);
    setSelectedIds((prev) => [entry.id, ...prev]);
    setCustomCitation('');
    setCustomTitle('');
    setCustomQuote('');
  };

  const hcInputClass = highContrast
    ? 'border-yellow-400 bg-black text-yellow-200 placeholder:text-yellow-500/60'
    : 'border-slate-300 bg-white text-slate-900';

  return (
    <section aria-labelledby="laws-heading" className="space-y-4">
      <div>
        <h2 id="laws-heading" className="text-2xl font-extrabold tracking-tight">
          {dict.laws_title}
        </h2>
        <p className={`text-sm mt-1 ${highContrast ? 'text-yellow-100' : 'text-slate-600'}`}>
          {dict.laws_subtitle} ({CITY_POLICY_CACHE.totalCities} cities cached, defaulting to Arizona).
        </p>
      </div>

      {/* Jurisdiction & Topic Controls */}
      <div
        className={`rounded-2xl p-4 border space-y-3.5 ${
          highContrast
            ? 'bg-neutral-950 border-2 border-yellow-400 text-white'
            : 'bg-white border-slate-200 text-slate-900 shadow-sm'
        }`}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="law-jurisdiction"
                className={`text-xs font-extrabold uppercase tracking-wider ${
                  highContrast ? 'text-yellow-400' : 'text-slate-600'
                }`}
              >
                City / State Capital ({CITY_POLICY_CACHE.totalCities})
              </label>
              <button
                type="button"
                data-testid="laws-detect-gps-btn"
                onClick={handleDetectLocation}
                disabled={isLocating}
                className={`inline-flex items-center gap-1 min-h-[40px] px-2.5 py-1 rounded-xl text-xs font-extrabold whitespace-nowrap border transition-colors ${
                  highContrast
                    ? 'bg-black border-yellow-400 text-yellow-300 hover:bg-neutral-900'
                    : 'bg-blue-50 hover:bg-blue-100 border-blue-200 text-blue-900'
                }`}
              >
                {isLocating ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                ) : (
                  <Navigation className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>{isLocating ? 'Locating...' : 'Detect GPS'}</span>
              </button>
            </div>
            <select
              id="law-jurisdiction"
              data-testid="law-city-select"
              value={activeCity?.key || 'az_phoenix'}
              onChange={(e) => handleSelectCity(e.target.value)}
              className={`w-full min-w-0 max-w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-sm font-bold focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                highContrast
                  ? 'bg-black border-yellow-400 text-yellow-300'
                  : 'bg-white border-slate-300 text-slate-900'
              }`}
            >
              <optgroup label="Arizona Metro (Default: Phoenix + East Valley)">
                {azCities.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.cityName}, {c.stateCode} — {c.departmentName}
                  </option>
                ))}
              </optgroup>
              <optgroup label="All 50 State Capitals & Washington, DC">
                {capitalCities.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.cityName}, {c.stateCode} ({c.stateName}) — {c.departmentName}
                  </option>
                ))}
              </optgroup>
            </select>
            {gpsStatusNotice && (
              <p
                role="status"
                data-testid="laws-gps-status-notice"
                className={`mt-1.5 text-xs font-semibold ${
                  highContrast ? 'text-yellow-300' : 'text-blue-800'
                }`}
              >
                {gpsStatusNotice}
              </p>
            )}
          </div>

          <div className="min-w-0">
            <label
              htmlFor="law-topic"
              className={`block text-xs font-extrabold uppercase tracking-wider mb-1.5 md:min-h-[40px] md:flex md:items-center ${
                highContrast ? 'text-yellow-400' : 'text-slate-600'
              }`}
            >
              Filter by Legal Topic (Profile-Ranked)
            </label>
            <select
              id="law-topic"
              value={topic}
              onChange={(e) => setTopic(e.target.value as 'all' | LawTopic)}
              className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-sm font-bold focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                highContrast
                  ? 'bg-black border-yellow-400 text-yellow-300'
                  : 'bg-white border-slate-300 text-slate-900'
              }`}
            >
              <option value="all">All Statutory &amp; Policy Summaries ({visibleLaws.length})</option>
              <option value="force">Use of Force &amp; Deadly Force Limits</option>
              <option value="intervene">De-escalation, Duty to Intervene &amp; Aid</option>
              <option value="ada">Disability &amp; Effective Communication</option>
              <option value="privacy">Device Privacy, Searches &amp; Recording</option>
            </select>
          </div>
        </div>

        {/* Active City + Profile Context Banner */}
        {activeCity && (() => {
          const nonEmergDialHref = extractDialablePhone(activeCity.nonEmergencyPhone);
          return (
            <div
              data-testid="active-city-policy-banner"
              className={`rounded-xl p-3 border space-y-1.5 ${
                highContrast
                  ? 'bg-black border-yellow-400/70 text-yellow-100'
                  : 'bg-slate-50 border-slate-200 text-slate-800'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold">
                  <MapPin
                    className={`w-4 h-4 shrink-0 ${highContrast ? 'text-yellow-400' : 'text-blue-700'}`}
                    aria-hidden="true"
                  />
                  <span>
                    {activeCity.cityName}, {activeCity.stateName} · {activeCity.departmentName}
                  </span>
                </div>
                {nonEmergDialHref ? (
                  <a
                    href={nonEmergDialHref}
                    className={`inline-flex items-center gap-1 min-h-[40px] px-2.5 py-1 rounded-lg text-[11px] font-extrabold whitespace-nowrap ${
                      highContrast
                        ? 'bg-yellow-400 text-black hover:bg-yellow-300'
                        : 'bg-blue-100 hover:bg-blue-200 text-blue-900'
                    }`}
                  >
                    <PhoneCall className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>Non-Emergency: {activeCity.nonEmergencyPhone}</span>
                  </a>
                ) : (
                  <span
                    className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold ${
                      highContrast ? 'bg-yellow-400 text-black' : 'bg-blue-100 text-blue-900'
                    }`}
                  >
                    Non-Emergency: {activeCity.nonEmergencyPhone}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs">
                <span className="leading-snug">
                  <strong>Statute:</strong> {activeCity.stateStatuteTitle}
                </span>
                <div className="flex flex-wrap items-center gap-3 font-bold">
                  <a
                    href={activeCity.policyPortalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`inline-flex items-center gap-1 min-h-[40px] py-1 hover:underline ${
                      highContrast ? 'text-yellow-300' : 'text-blue-700'
                    }`}
                  >
                    <span>Department Policy Manual</span>
                    <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                  </a>
                  <a
                    href={activeCity.stateBarUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`inline-flex items-center gap-1 min-h-[40px] py-1 hover:underline ${
                      highContrast ? 'text-yellow-300' : 'text-emerald-700'
                    }`}
                  >
                    <span>{activeCity.stateName} Bar Lawyer Referral</span>
                    <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Active Profile Adaptation Pill */}
        <div
          data-testid="profile-law-adaptation-banner"
          className={`rounded-xl px-3 py-2 border flex items-center gap-2 text-xs ${
            highContrast
              ? 'bg-black border-yellow-400 text-yellow-200'
              : 'bg-blue-50/80 border-blue-200 text-blue-950'
          }`}
        >
          <ShieldCheck
            className={`w-4 h-4 shrink-0 ${highContrast ? 'text-yellow-400' : 'text-blue-700'}`}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <span className="font-extrabold">
              Profile: {activeProfile.label} — {profileFocus.title}:
            </span>{' '}
            <span className="opacity-90">{profileFocus.summary}</span>
          </div>
        </div>

        <div
          className={`pt-2.5 border-t ${
            highContrast ? 'border-yellow-400/40' : 'border-slate-100'
          }`}
        >
          <span
            className={`block text-xs font-extrabold uppercase tracking-wider mb-2 ${
              highContrast ? 'text-yellow-400' : 'text-slate-600'
            }`}
          >
            1-Tap Citation &amp; Summary Bundles
          </span>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handlePreset('force_deescalate')}
              className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors ${
                highContrast
                  ? 'bg-black border-yellow-400 text-yellow-200 hover:bg-neutral-900'
                  : 'bg-red-50 hover:bg-red-100 border-red-200 text-red-900'
              }`}
            >
              + De-escalation &amp; Force Limit Bundle
            </button>
            <button
              type="button"
              onClick={() => handlePreset('ada_stop')}
              className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors ${
                highContrast
                  ? 'bg-black border-yellow-400 text-yellow-200 hover:bg-neutral-900'
                  : 'bg-blue-50 hover:bg-blue-100 border-blue-200 text-blue-900'
              }`}
            >
              + ADA &amp; Device Privacy Stop Bundle
            </button>
            <button
              type="button"
              onClick={() => handlePreset('observer_intervene')}
              className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors ${
                highContrast
                  ? 'bg-black border-yellow-400 text-yellow-200 hover:bg-neutral-900'
                  : 'bg-amber-50 hover:bg-amber-100 border-amber-200 text-amber-950'
              }`}
            >
              + Duty to Intervene &amp; 1st Amend. Recording
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedIds([]);
                onShowToast('Cleared selected citations.');
              }}
              className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                highContrast
                  ? 'bg-black border border-yellow-400/70 text-yellow-300 hover:bg-neutral-900'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
              }`}
            >
              Clear Selection
            </button>
          </div>
        </div>
      </div>

      {/* 2-Col Desktop Workspace: Sticky Quote Builder on Right, Citations List on Left */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start gap-5">
        {/* Citation & Policy Summary Builder */}
        <aside className="order-1 lg:order-2 lg:sticky lg:top-20">
          <div
            className={`rounded-2xl p-4 sm:p-5 space-y-3 border ${
              highContrast
                ? 'bg-neutral-950 border-2 border-yellow-400 text-white'
                : 'bg-slate-900 border-slate-800 text-white'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                  Citation &amp; Summary Builder
                </span>
                <h3 className="text-base sm:text-lg font-extrabold tabular-nums">
                  <span data-testid="selected-law-count">{selectedLaws.length}</span> Citations Queued
                </h3>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={handleDisplayBundled}
                  className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-extrabold transition-colors ${
                    highContrast
                      ? 'bg-yellow-400 text-black hover:bg-yellow-300'
                      : selectedLaws.length === 0
                        ? 'bg-blue-600/50 text-white/80 hover:bg-blue-600'
                        : 'bg-blue-600 hover:bg-blue-500 text-white'
                  }`}
                >
                  <Maximize2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Show Full Screen</span>
                </button>
                <SpeakPauseButton
                  testId="law-builder-speak-btn"
                  status={getItemPlaybackStatus(playbackSnap, 'law-builder-bundle')}
                  highContrast={highContrast}
                  variant="dark_modal"
                  idleLabel="Speak"
                  onClick={handleSpeakBundled}
                  className="px-3 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={handleCopyLog}
                  className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                    highContrast
                      ? 'bg-black border border-yellow-400 text-yellow-300 hover:bg-neutral-900'
                      : selectedLaws.length === 0
                        ? 'bg-emerald-600/50 text-white/80 hover:bg-emerald-600'
                        : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  }`}
                >
                  <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Copy Log</span>
                </button>
              </div>
            </div>

            <details open={selectedLaws.length > 0} className="group space-y-2.5">
              <summary className="list-none cursor-pointer flex items-center justify-between gap-2 min-h-[40px] text-xs font-bold text-slate-300 border-t border-white/10 pt-2">
                <span>
                  {selectedLaws.length > 0
                    ? 'Incident Metadata & Queued Preview'
                    : 'Add Optional Location / Badge # & Preview'}
                </span>
                <ChevronDown
                  className="w-4 h-4 shrink-0 transition-transform group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>

              <div className="space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
                  <div>
                    <label htmlFor="incident-location" className="sr-only">
                      Location or Intersection (optional for copied log)
                    </label>
                    <input
                      id="incident-location"
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="Location / Intersection (optional)"
                      className={`w-full min-h-[40px] px-3 py-2 rounded-xl border text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 ${
                        highContrast
                          ? 'bg-black border-yellow-400 text-yellow-200 placeholder:text-yellow-500/60'
                          : 'bg-white/10 border-white/20 text-white placeholder:text-slate-400'
                      }`}
                    />
                  </div>
                  <div>
                    <label htmlFor="incident-badge" className="sr-only">
                      Agency or Officer Badge Number (optional for copied log)
                    </label>
                    <input
                      id="incident-badge"
                      type="text"
                      value={badgeNumber}
                      onChange={(e) => setBadgeNumber(e.target.value)}
                      placeholder="Agency / Officer Badge # (optional)"
                      className={`w-full min-h-[40px] px-3 py-2 rounded-xl border text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 ${
                        highContrast
                          ? 'bg-black border-yellow-400 text-yellow-200 placeholder:text-yellow-500/60'
                          : 'bg-white/10 border-white/20 text-white placeholder:text-slate-400'
                      }`}
                    />
                  </div>
                </div>

                <div
                  className={`rounded-xl border p-3 text-xs max-h-48 overflow-y-auto whitespace-pre-line font-mono leading-relaxed ${
                    highContrast
                      ? 'bg-black border-yellow-400/50 text-yellow-100'
                      : 'bg-black/40 border-white/15 text-slate-200'
                  }`}
                >
                  {formatBundledQuotePreview(selectedLaws)}
                </div>
              </div>
            </details>
          </div>
        </aside>

        {/* Left Column: Statutes & Department Orders List + Custom Local Order */}
        <div className="order-2 lg:order-1 space-y-4">
          <div className="space-y-3">
            {visibleLaws.length === 0 ? (
              <div
                className={`rounded-2xl p-6 text-center text-sm font-medium border ${
                  highContrast
                    ? 'bg-neutral-950 border-yellow-400 text-yellow-200'
                    : 'bg-white border-slate-200 text-slate-500'
                }`}
              >
                No local citations found for this filter. Add your own local police General Order below.
              </div>
            ) : (
              visibleLaws.map((law) => {
                const isSelected = selectedIds.includes(law.id);
                const isCustom = law.jurisdiction === 'custom';
                const verbatim = isVerbatimOrCustom(law);
                const sourceBadge = isCustom
                  ? 'User-Entered Order'
                  : law.quoteType === 'verbatim'
                    ? 'Verbatim Statutory Text'
                    : 'Policy Summary';

            return (
              <article
                key={law.id}
                className={`rounded-2xl p-4 sm:p-5 border transition-colors space-y-3 ${
                  highContrast
                    ? isSelected
                      ? 'bg-neutral-900 border-2 border-yellow-400 text-white'
                      : 'bg-neutral-950 border border-yellow-400/50 text-white'
                    : isSelected
                      ? 'bg-blue-50/70 border-2 border-blue-600 text-slate-900'
                      : 'bg-white border-slate-200 text-slate-900'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <label className="flex items-start gap-3 cursor-pointer flex-1">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleLaw(law.id)}
                      className="mt-1 w-5 h-5 rounded text-blue-700 focus:ring-blue-600 shrink-0"
                    />
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                        <span
                          className={`font-mono ${
                            highContrast ? 'text-yellow-400' : 'text-slate-900'
                          }`}
                        >
                          {law.citation}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className={highContrast ? 'text-yellow-200' : 'text-blue-700'}>
                          {topicLabels[law.topic]}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] ${
                            highContrast
                              ? 'bg-yellow-400/20 text-yellow-300'
                              : isCustom
                                ? 'bg-emerald-50 text-emerald-800'
                                : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {sourceBadge}
                        </span>
                      </div>
                      <h4 className="text-sm sm:text-base font-extrabold leading-snug">
                        {law.title}
                      </h4>
                    </div>
                  </label>

                  {isCustom && (
                    <button
                      type="button"
                      onClick={() => {
                        onRemoveCustomLaw(law.id);
                        setSelectedIds((prev) => prev.filter((id) => id !== law.id));
                      }}
                      className={`min-h-[40px] px-2.5 py-1 text-xs font-bold hover:underline shrink-0 ${
                        highContrast ? 'text-yellow-300' : 'text-red-600'
                      }`}
                    >
                      Remove
                    </button>
                  )}
                </div>

                <div
                  className={`rounded-xl p-3.5 text-xs sm:text-sm leading-relaxed ${
                    highContrast
                      ? 'bg-black border border-yellow-400/40 text-yellow-100'
                      : 'bg-slate-50 border border-slate-200/80 text-slate-700'
                  }`}
                >
                  {verbatim ? <>&ldquo;{law.quote}&rdquo;</> : law.quote}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onOpenFullscreen({
                        badge: isCustom
                          ? 'User-Entered Order'
                          : 'Statutory / Policy Summary (Verify Official Manual)',
                        headline: law.citation,
                        body: verbatim
                          ? `${law.title}\n\n"${law.quote}"`
                          : `${law.title}\n\n${law.quote}`,
                        enHeadline: law.citation,
                        enBody: verbatim
                          ? `${law.title}\n\n"${law.quote}"`
                          : `${law.title}\n\n${law.quote}`,
                        legal:
                          'Educational summary for lawful awareness & de-escalation. Verify official text via department manual. I am retaining sole possession of my device.',
                        urgent: law.topic === 'force' || law.topic === 'intervene',
                        speakSegments: [`Citation: ${law.citation}. ${law.quote}`],
                      })
                    }
                    className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                      highContrast
                        ? 'bg-yellow-400 text-black hover:bg-yellow-300'
                        : 'bg-slate-900 hover:bg-slate-800 text-white'
                    }`}
                  >
                    Show Full Screen
                  </button>
                  <SpeakPauseButton
                    testId={`law-speak-btn-${law.id}`}
                    status={getItemPlaybackStatus(playbackSnap, `law:${law.id}`)}
                    highContrast={highContrast}
                    variant="law_card"
                    idleLabel={verbatim ? 'Speak Quote' : 'Speak Summary'}
                    onClick={() => onToggleSpeak(`law:${law.id}`, `Citation: ${law.citation}. ${law.quote}`, true)}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onCopy(
                        verbatim
                          ? `${law.citation} — ${law.title}\n"${law.quote}"`
                          : `${law.citation} — ${law.title} [Summary]\n${law.quote}`,
                        'Citation copied to clipboard.'
                      )
                    }
                    className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                      highContrast
                        ? 'bg-black border border-yellow-400 text-yellow-300 hover:bg-neutral-900'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                    }`}
                  >
                    Copy Citation
                  </button>
                </div>
              </article>
            );
          })
        )}
      </div>

          {/* Add Custom Local Order */}
          <details
            className={`group rounded-2xl border overflow-hidden ${
              highContrast
                ? 'bg-neutral-950 border-2 border-yellow-400 text-white'
                : 'bg-white border-slate-200 text-slate-900 shadow-sm'
            }`}
          >
            <summary className="cursor-pointer list-none min-h-[44px] p-4 sm:p-5 flex items-center justify-between gap-3 font-extrabold text-sm sm:text-base select-none">
              <span className="flex items-center gap-2">
                <Plus
                  className={`w-5 h-5 shrink-0 ${highContrast ? 'text-yellow-400' : 'text-blue-700'}`}
                  aria-hidden="true"
                />
                <span>Add Your Own Local General Order or City Ordinance</span>
              </span>
              <ChevronDown
                className={`w-4 h-4 shrink-0 transition-transform group-open:rotate-180 ${
                  highContrast ? 'text-yellow-300' : 'text-blue-700'
                }`}
                aria-hidden="true"
              />
            </summary>

            <form
              onSubmit={handleSaveCustomLaw}
              noValidate
              className={`p-4 sm:p-5 pt-0 space-y-3 border-t ${
                highContrast ? 'border-yellow-400/30' : 'border-slate-100'
              }`}
            >
              <p className={`text-xs pt-3 ${highContrast ? 'text-yellow-100' : 'text-slate-600'}`}>
                Save a specific municipal police General Order, county policy, or state statute directly
                to your device for quick reference.
              </p>

              {formError && (
                <div
                  role="alert"
                  className={`rounded-xl border px-3.5 py-2.5 text-xs font-bold ${
                    highContrast
                      ? 'bg-black border-yellow-400 text-yellow-300'
                      : 'bg-red-50 border-red-200 text-red-800'
                  }`}
                >
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="custom-law-citation" className="block text-xs font-bold mb-1">
                    Citation Reference
                  </label>
                  <input
                    id="custom-law-citation"
                    type="text"
                    value={customCitation}
                    onChange={(e) => setCustomCitation(e.target.value)}
                    placeholder="e.g., Phoenix PD Order 1.5"
                    className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 ${hcInputClass}`}
                  />
                </div>

                <div>
                  <label htmlFor="custom-law-topic" className="block text-xs font-bold mb-1">
                    Legal Topic
                  </label>
                  <select
                    id="custom-law-topic"
                    value={customTopic}
                    onChange={(e) => setCustomTopic(e.target.value as LawTopic)}
                    className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 ${hcInputClass}`}
                  >
                    <option value="force">Use of Force &amp; Deadly Force Limits</option>
                    <option value="intervene">De-escalation, Duty to Intervene &amp; Aid</option>
                    <option value="ada">Disability &amp; Effective Communication</option>
                    <option value="privacy">Device Privacy, Searches &amp; Recording</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="custom-law-title" className="block text-xs font-bold mb-1">
                  Short Title
                </label>
                <input
                  id="custom-law-title"
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="e.g., Duty to De-escalate Before Force"
                  className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 ${hcInputClass}`}
                />
              </div>

              <div>
                <label htmlFor="custom-law-quote" className="block text-xs font-bold mb-1">
                  Policy Quote or Summary
                </label>
                <textarea
                  id="custom-law-quote"
                  rows={3}
                  value={customQuote}
                  onChange={(e) => setCustomQuote(e.target.value)}
                  placeholder="Policy quote or statutory summary to display or speak..."
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 ${hcInputClass}`}
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className={`min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-bold shadow-sm transition-colors ${
                    highContrast
                      ? 'bg-yellow-400 text-black hover:bg-yellow-300'
                      : 'bg-blue-700 hover:bg-blue-800 text-white'
                  }`}
                >
                  Save Local Citation
                </button>
              </div>
            </form>
          </details>
        </div>
      </div>

      <p
        data-testid="upl-notice"
        className={`text-xs leading-relaxed text-center px-2 ${
          highContrast ? 'text-yellow-200' : 'text-slate-500'
        }`}
      >
        {dict.upl_short_notice}
      </p>
    </section>
  );
};
