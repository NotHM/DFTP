import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, KeyRound, Lock, Plus, Smartphone, Trash2, Volume2 } from 'lucide-react';
import type {
  AppPreferences,
  EmergencyVaultPublicConfig,
  KokoroVoiceId,
  LanguageCode,
  OnnxVoiceEngineId,
  TextScale,
  TtsManifest,
  UserMode,
  UserProfile,
} from '../types';
import { I18N } from '../data/languages';
import { MODE_METADATA, PROFILE_METHOD_OPTIONS } from '../data/profiles';
import bundledManifest from '../data/ttsManifest.json';
import { isDeafOrAdaMode } from '../utils/logic';
import {
  getOnnxEngineMeta,
  KOKORO_VOICE_PRESETS,
  ONNX_VOICE_MODELS,
} from '../utils/ttsProsody';
import { prewarmStaticTtsCache } from '../utils/naturalTts';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useTtsCacheSync } from '../hooks/useTtsCacheSync';
import { OfflineVoiceCacheNotice } from './TtsPlaybackStatusBanner';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsSectionProps {
  readingLang: LanguageCode;
  profiles: UserProfile[];
  activeProfile: UserProfile;
  prefs: AppPreferences;
  vaultConfig?: EmergencyVaultPublicConfig | null;
  onSelectProfile: (id: string) => void;
  onCreateProfile: () => void;
  onSaveProfile: (updated: UserProfile) => void;
  onDeleteProfile: (id: string) => void;
  onUpdatePrefs: (updated: Partial<AppPreferences>) => void;
  onSetupVaultPassword?: (password: string) => Promise<boolean>;
  onClearVaultPassword?: () => void;
  onPreviewPersonalCard: () => void;
  onTestVoice?: () => void;
  onShowToast: (msg: string) => void;
}

export const SettingsSection: React.FC<SettingsSectionProps> = ({
  readingLang,
  profiles,
  activeProfile,
  prefs,
  vaultConfig = null,
  onSelectProfile,
  onCreateProfile,
  onSaveProfile,
  onDeleteProfile,
  onUpdatePrefs,
  onSetupVaultPassword,
  onClearVaultPassword,
  onPreviewPersonalCard,
  onTestVoice,
  onShowToast,
}) => {
  const [label, setLabel] = useState(activeProfile.label);
  const [mode, setMode] = useState<UserMode>(activeProfile.mode);
  const [name, setName] = useState(activeProfile.name);
  const [attorney, setAttorney] = useState(activeProfile.attorney);
  const [preferredLanguage, setPreferredLanguage] = useState(activeProfile.preferredLanguage || '');
  const [consulateContact, setConsulateContact] = useState(activeProfile.consulateContact || '');
  const [methods, setMethods] = useState<string[]>(activeProfile.methods);
  const [contactName, setContactName] = useState(activeProfile.contactName);
  const [contactPhone, setContactPhone] = useState(activeProfile.contactPhone);
  const [familyContacts, setFamilyContacts] = useState(activeProfile.familyContacts || '');
  const [notes, setNotes] = useState(activeProfile.notes);
  const [labelError, setLabelError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [vaultPwdInput, setVaultPwdInput] = useState('');
  const [isSavingVaultPwd, setIsSavingVaultPwd] = useState(false);
  const isOnline = useOnlineStatus();
  const cacheSync = useTtsCacheSync(false);

  const dict = I18N[readingLang] || I18N.en;
  const hc = prefs.highContrast;

  const voiceCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    const entries = (bundledManifest as unknown as TtsManifest)?.entries || {};
    for (const entry of Object.values(entries)) {
      const voiceId = entry.voice || 'am_michael';
      counts[voiceId] = (counts[voiceId] || 0) + 1;
    }
    return counts;
  }, []);

  useEffect(() => {
    setLabel(activeProfile.label);
    setMode(activeProfile.mode);
    setName(activeProfile.name);
    setAttorney(activeProfile.attorney);
    setPreferredLanguage(activeProfile.preferredLanguage || '');
    setConsulateContact(activeProfile.consulateContact || '');
    setMethods(activeProfile.methods);
    setContactName(activeProfile.contactName);
    setContactPhone(activeProfile.contactPhone);
    setFamilyContacts(activeProfile.familyContacts || '');
    setNotes(activeProfile.notes);
    setLabelError(null);
    setConfirmDelete(false);
  }, [activeProfile]);

  const toggleMethod = (value: string, checked: boolean) => {
    setMethods((prev) =>
      checked ? (prev.includes(value) ? prev : [...prev, value]) : prev.filter((m) => m !== value)
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) {
      setLabelError('Profile label cannot be empty.');
      return;
    }
    setLabelError(null);
    onSaveProfile({
      ...activeProfile,
      label: label.trim(),
      mode,
      name: name.trim(),
      attorney: attorney.trim(),
      preferredLanguage: preferredLanguage.trim(),
      consulateContact: consulateContact.trim(),
      methods,
      contactName: contactName.trim(),
      contactPhone: contactPhone.trim(),
      familyContacts: familyContacts.trim(),
      notes: notes.trim(),
    });
  };

  const handleDeleteClick = () => {
    if (profiles.length <= 1) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setConfirmDelete(false);
    onDeleteProfile(activeProfile.id);
  };

  const surfaceClass = hc
    ? 'bg-neutral-950 border-2 border-yellow-400 text-white'
    : 'bg-white border border-slate-200 text-slate-900 shadow-sm';

  const hcInputClass = hc
    ? 'border-yellow-400 bg-black text-yellow-200 placeholder:text-yellow-500/60'
    : 'border-slate-300 bg-white text-slate-900';

  const selectedVoiceCount = voiceCounts[prefs.ttsVoice || 'am_michael'] || 0;

  const hasUnsavedChanges = useMemo(
    () =>
      label !== activeProfile.label ||
      mode !== activeProfile.mode ||
      name !== activeProfile.name ||
      attorney !== activeProfile.attorney ||
      preferredLanguage !== (activeProfile.preferredLanguage || '') ||
      consulateContact !== (activeProfile.consulateContact || '') ||
      contactName !== activeProfile.contactName ||
      contactPhone !== activeProfile.contactPhone ||
      familyContacts !== (activeProfile.familyContacts || '') ||
      notes !== activeProfile.notes ||
      methods.length !== activeProfile.methods.length ||
      methods.some((m, idx) => activeProfile.methods[idx] !== m),
    [
      activeProfile,
      attorney,
      consulateContact,
      contactName,
      contactPhone,
      familyContacts,
      label,
      methods,
      mode,
      name,
      notes,
      preferredLanguage,
    ]
  );

  const showAdaProfiles = isDeafOrAdaMode(activeProfile.mode) || isDeafOrAdaMode(mode);
  const visibleProfiles = useMemo(
    () => (showAdaProfiles ? profiles : profiles.filter((p) => !isDeafOrAdaMode(p.mode))),
    [profiles, showAdaProfiles]
  );
  const showAdaMethodOptions = isDeafOrAdaMode(mode);
  const visibleMethodOptions = useMemo(
    () =>
      showAdaMethodOptions
        ? PROFILE_METHOD_OPTIONS
        : PROFILE_METHOD_OPTIONS.filter((opt) => !opt.adaOnly),
    [showAdaMethodOptions]
  );

  return (
    <section aria-labelledby="settings-heading" className="space-y-5 min-w-0 max-w-full">
      <div>
        <h2 id="settings-heading" className="text-2xl font-extrabold tracking-tight">
          {dict.settings_title}
        </h2>
        <p className={`text-sm mt-1 ${hc ? 'text-yellow-100' : 'text-slate-600'}`}>
          {dict.settings_subtitle}
        </p>
      </div>

      {/* Saved User Profiles */}
      <div className={`rounded-2xl p-4 space-y-3 border min-w-0 ${surfaceClass}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-extrabold">{dict.settings_saved_profiles}</h3>
            <p className={`text-xs ${hc ? 'text-yellow-100' : 'text-slate-500'}`}>
              {dict.settings_saved_profiles_sub}
            </p>
          </div>
          <button
            type="button"
            onClick={onCreateProfile}
            className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-extrabold transition-colors ${
              hc
                ? 'bg-yellow-400 text-black border-yellow-400 hover:bg-yellow-300'
                : 'bg-blue-50 hover:bg-blue-100 text-blue-800 border-blue-200'
            }`}
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{dict.settings_new_profile}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 [&>*:last-child:nth-child(odd)]:sm:col-span-2">
          {visibleProfiles.map((p) => {
            const isActive = p.id === activeProfile.id;
            const meta = MODE_METADATA[p.mode] || MODE_METADATA.ally_observer;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectProfile(p.id)}
                className={`min-w-0 text-start rounded-xl p-3 transition-colors flex items-center justify-between gap-2.5 border min-h-[44px] ${
                  hc
                    ? isActive
                      ? 'border-2 border-yellow-400 bg-neutral-900 text-white'
                      : 'border-yellow-400/50 bg-black text-yellow-200'
                    : isActive
                      ? 'border-2 border-blue-700 bg-blue-50/70 text-slate-900'
                      : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-900'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-extrabold leading-snug break-words line-clamp-2">
                    {p.label}
                  </div>
                  <div
                    className={`text-[11px] font-semibold leading-snug break-words ${
                      hc ? 'text-yellow-300' : 'text-slate-600'
                    }`}
                  >
                    {meta.tag}
                  </div>
                </div>
                <span
                  className={`shrink-0 text-[11px] font-extrabold ${
                    hc
                      ? isActive
                        ? 'text-yellow-400'
                        : 'text-yellow-200'
                      : isActive
                        ? 'text-blue-700'
                        : 'text-slate-500'
                  }`}
                >
                  {isActive ? 'ACTIVE' : 'Use'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Customize Active Profile Form */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className={`rounded-2xl p-4 sm:p-5 space-y-4 border min-w-0 ${surfaceClass}`}
      >
        <div
          className={`flex flex-wrap items-center justify-between gap-2 border-b pb-3 ${
            hc ? 'border-yellow-400/40' : 'border-slate-200/60'
          }`}
        >
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-extrabold">{dict.settings_customize_profile}</h3>
            {hasUnsavedChanges && (
              <span
                className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider ${
                  hc ? 'bg-yellow-400 text-black' : 'bg-amber-100 text-amber-900 border border-amber-300'
                }`}
              >
                Unsaved Changes
              </span>
            )}
          </div>
          {profiles.length > 1 && (
            <button
              type="button"
              onClick={handleDeleteClick}
              className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                confirmDelete
                  ? hc
                    ? 'bg-yellow-400 text-black hover:bg-yellow-300'
                    : 'bg-red-700 hover:bg-red-800 text-white'
                  : hc
                    ? 'border border-yellow-400 bg-black text-yellow-300 hover:bg-neutral-900'
                    : 'bg-red-50 hover:bg-red-100 text-red-700'
              }`}
            >
              {confirmDelete ? 'Tap Again to Confirm Delete' : 'Delete Profile'}
            </button>
          )}
        </div>

        {labelError && (
          <div
            role="alert"
            className={`rounded-xl border px-3.5 py-2.5 text-xs font-bold ${
              hc
                ? 'bg-black border-2 border-yellow-400 text-yellow-300'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            {labelError}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="min-w-0">
            <label htmlFor="prof-label" className="block text-sm font-bold mb-1.5">
              Profile Label
            </label>
            <input
              id="prof-label"
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g., My Everyday Card"
              className={`w-full min-w-0 max-w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 ${hcInputClass}`}
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="prof-mode" className="block text-sm font-bold mb-1.5">
              User Mode / Role
            </label>
            <select
              id="prof-mode"
              value={mode}
              onChange={(e) => {
                const nextMode = e.target.value as UserMode;
                setMode(nextMode);
                const meta = MODE_METADATA[nextMode];
                if (meta) onShowToast(`Mode headline: "${meta.headline}"`);
              }}
              className={`w-full min-w-0 max-w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 ${hcInputClass}`}
            >
              <option value="ally_observer">Legal Observer / 1st Amendment Mode (Default)</option>
              <option value="rights_silence">5th Amendment Silence &amp; Interpreter Mode</option>
              <option value="immigrant_rights">Immigrant Rights · Interpreter, Consulate &amp; Lawyer</option>
              <optgroup label="Accessibility / Sensory Modes (Show Only When Selected)">
                <option value="deaf_nonverbal">Deaf &amp; Non-Verbal (ADA Mode)</option>
                <option value="deaf">Deaf (ADA Mode)</option>
                <option value="hoh">Hard of Hearing (ADA Mode)</option>
                <option value="nonverbal">Non-Verbal / AAC User (ADA Mode)</option>
                <option value="deafblind">DeafBlind (ADA Mode)</option>
              </optgroup>
            </select>
          </div>
        </div>

        {mode === 'immigrant_rights' && (
          <div
            data-testid="settings-immigrant-fields"
            className={`grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl p-3.5 border ${
              hc ? 'border-yellow-400/70 bg-black' : 'border-red-200 bg-red-50/40'
            }`}
          >
            <div>
              <label htmlFor="prof-preferred-lang" className="block text-sm font-bold mb-1.5">
                Preferred Language (Qualified Interpreter Needed)
              </label>
              <input
                id="prof-preferred-lang"
                data-testid="prof-preferred-lang-input"
                type="text"
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value)}
                placeholder="e.g., Spanish (Español), Mandarin, Arabic"
                className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 ${hcInputClass}`}
              />
            </div>
            <div>
              <label htmlFor="prof-consulate-contact" className="block text-sm font-bold mb-1.5">
                Consulate / Diplomatic Representative Contact
              </label>
              <input
                id="prof-consulate-contact"
                data-testid="prof-consulate-contact-input"
                type="text"
                value={consulateContact}
                onChange={(e) => setConsulateContact(e.target.value)}
                placeholder="e.g., Consulate of Mexico — (520) 623-7874"
                className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 ${hcInputClass}`}
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prof-name" className="block text-sm font-bold mb-1.5">
              Your Name (Optional)
            </label>
            <input
              id="prof-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Leave blank if you prefer privacy"
              className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 ${hcInputClass}`}
            />
          </div>
          <div>
            <label htmlFor="prof-attorney" className="block text-sm font-bold mb-1.5">
              Attorney / Legal Aid Contact (Optional)
            </label>
            <input
              id="prof-attorney"
              type="text"
              value={attorney}
              onChange={(e) => setAttorney(e.target.value)}
              placeholder="e.g., Legal Aid — (555) 010-9999"
              className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 ${hcInputClass}`}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prof-contact-name" className="block text-sm font-bold mb-1.5">
              Emergency Contact Name
            </label>
            <input
              id="prof-contact-name"
              type="text"
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              placeholder="e.g., Jordan Rivera (Spouse)"
              className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 ${hcInputClass}`}
            />
          </div>
          <div>
            <label htmlFor="prof-contact-phone" className="block text-sm font-bold mb-1.5">
              Emergency Contact Phone / VP
            </label>
            <input
              id="prof-contact-phone"
              type="tel"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              placeholder="e.g., (555) 123-4567 (Text/VP)"
              className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 ${hcInputClass}`}
            />
          </div>
        </div>

        <div>
          <label htmlFor="prof-family-contacts" className="block text-sm font-bold mb-1.5">
            Additional Family SMS Contacts for Arrested Alerts (Comma-Separated)
          </label>
          <input
            id="prof-family-contacts"
            data-testid="prof-family-contacts-input"
            type="text"
            value={familyContacts}
            onChange={(e) => setFamilyContacts(e.target.value)}
            placeholder="e.g., (555) 222-3333, (555) 444-5555"
            className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 ${hcInputClass}`}
          />
        </div>

        <details
          className={`group rounded-xl border p-3.5 ${
            hc ? 'border-yellow-400/50 bg-black' : 'border-slate-200 bg-slate-50/70'
          }`}
        >
          <summary className="list-none cursor-pointer flex items-center justify-between gap-2 min-h-[40px] text-sm font-extrabold">
            <span>Personal Card Statements ({methods.length}) &amp; Medical / Safety Notes</span>
            <ChevronDown
              className="w-4 h-4 shrink-0 transition-transform group-open:rotate-180"
              aria-hidden="true"
            />
          </summary>

          <div className="space-y-4 pt-3">
            <div>
              <span className="block text-xs font-bold mb-2">
                Statements Included on My Personal Card
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {visibleMethodOptions.map((opt) => (
                  <label
                    key={opt.value}
                    className={`flex items-center gap-2.5 min-h-[44px] p-3 rounded-xl border cursor-pointer ${
                      hc
                        ? 'border-yellow-400/60 bg-black text-yellow-100'
                        : 'border-slate-200 bg-white hover:bg-slate-100 text-slate-900'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={methods.includes(opt.value)}
                      onChange={(e) => toggleMethod(opt.value, e.target.checked)}
                      className="w-4 h-4 rounded text-blue-700 focus:ring-blue-600 shrink-0"
                    />
                    <span className="text-xs sm:text-sm font-medium">{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="prof-notes" className="block text-sm font-bold mb-1.5">
                Additional Medical or Safety Notes (Optional)
              </label>
              <textarea
                id="prof-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g., Please lower bright flashlights so I can see visual cues. Severe penicillin allergy."
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 ${hcInputClass}`}
              />
            </div>
          </div>
        </details>

        <div
          className={`flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t ${
            hc ? 'border-yellow-400/40' : 'border-slate-200/60'
          }`}
        >
          <button
            type="button"
            onClick={onPreviewPersonalCard}
            className={`w-full sm:w-auto min-h-[44px] px-4 py-2.5 rounded-xl border text-sm font-bold transition-colors ${
              hc
                ? 'border-yellow-400 bg-black text-yellow-300 hover:bg-neutral-900'
                : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-800'
            }`}
          >
            {dict.settings_preview_card}
          </button>
          <button
            type="submit"
            className={`w-full sm:w-auto min-h-[44px] px-6 py-2.5 rounded-xl text-sm font-bold shadow-sm transition-colors ${
              hc
                ? 'bg-yellow-400 text-black hover:bg-yellow-300'
                : hasUnsavedChanges
                  ? 'bg-amber-600 hover:bg-amber-700 text-white'
                  : 'bg-blue-700 hover:bg-blue-800 text-white'
            }`}
          >
            {dict.settings_save_profile}
          </button>
        </div>
      </form>

      {/* 2-Col Desktop Workspace: Display & Voice + Emergency Vault & Offline App */}
      <div className="grid grid-cols-1 lg:grid-cols-2 lg:items-start gap-5 min-w-0">
        {/* Display & Voice Preferences */}
        <div className={`rounded-2xl p-4 sm:p-5 space-y-4 border min-w-0 max-w-full ${surfaceClass}`}>
          <h3 className="text-base font-extrabold">{dict.settings_display_voice}</h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 min-w-0">
            <div className="min-w-0">
              <label htmlFor="pref-text-scale" className="block text-xs font-bold mb-1.5">
                Full-Screen Card Text Size
              </label>
              <select
                id="pref-text-scale"
                value={prefs.textScale}
                onChange={(e) => onUpdatePrefs({ textScale: e.target.value as TextScale })}
                className={`w-full min-w-0 max-w-full min-h-[44px] px-3 py-2 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 ${hcInputClass}`}
              >
                <option value="standard">Standard (Balanced)</option>
                <option value="large">Large (High Distance Readability)</option>
                <option value="xlarge">Extra Large (Maximum Visibility)</option>
              </select>
            </div>
            <div className="min-w-0">
              <label htmlFor="pref-speech-rate" className="block text-xs font-bold mb-1.5">
                Text-to-Speech Voice Speed
              </label>
              <select
                id="pref-speech-rate"
                value={String(prefs.speechRate)}
                onChange={(e) =>
                  onUpdatePrefs({ speechRate: parseFloat(e.target.value) || 0.95 })
                }
                className={`w-full min-w-0 max-w-full min-h-[44px] px-3 py-2 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 ${hcInputClass}`}
              >
                <option value="0.8">Slow &amp; Deliberate (0.8x)</option>
                <option value="0.95">Clear Normal (0.95x)</option>
                <option value="1.1">Brisk (1.1x)</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <label
              className={`flex items-center justify-between gap-3 min-h-[44px] p-3 rounded-xl border cursor-pointer ${
                hc ? 'border-yellow-400/60 bg-black' : 'border-slate-200 bg-slate-50'
              }`}
            >
              <div>
                <span className="block text-sm font-bold">
                  Default Text-to-Speech (TTS) to English (en-US)
                </span>
                <span className={`block text-xs ${hc ? 'text-yellow-100' : 'text-slate-600'}`}>
                  Read the app in any language while speaking clear English for U.S. officers.
                </span>
              </div>
              <input
                type="checkbox"
                checked={prefs.ttsAlwaysEnglish}
                onChange={(e) => onUpdatePrefs({ ttsAlwaysEnglish: e.target.checked })}
                className="w-5 h-5 rounded text-blue-700 focus:ring-blue-600 shrink-0"
              />
            </label>

            <label
              className={`flex items-center justify-between gap-3 min-h-[44px] p-3 rounded-xl border cursor-pointer ${
                hc ? 'border-yellow-400/60 bg-black' : 'border-slate-200 bg-slate-50'
              }`}
            >
              <div>
                <span className="block text-sm font-bold">
                  Always Show 4th Amendment &ldquo;Do Not Take Device&rdquo; Footer
                </span>
                <span className={`block text-xs ${hc ? 'text-yellow-100' : 'text-slate-600'}`}>
                  Appends non-consent device notice on full-screen cards.
                </span>
              </div>
              <input
                type="checkbox"
                checked={prefs.showDeviceFooter}
                onChange={(e) => onUpdatePrefs({ showDeviceFooter: e.target.checked })}
                className="w-5 h-5 rounded text-blue-700 focus:ring-blue-600 shrink-0"
              />
            </label>

            <label
              className={`flex items-center justify-between gap-3 min-h-[44px] p-3 rounded-xl border cursor-pointer ${
                hc ? 'border-yellow-400/60 bg-black' : 'border-slate-200 bg-slate-50'
              }`}
            >
              <div>
                <span className="block text-sm font-bold">Auto-Flip Full-Screen Cards 180°</span>
                <span className={`block text-xs ${hc ? 'text-yellow-100' : 'text-slate-600'}`}>
                  Orient text outward when resting your phone across a window sill.
                </span>
              </div>
              <input
                type="checkbox"
                checked={prefs.autoFlipModal}
                onChange={(e) => onUpdatePrefs({ autoFlipModal: e.target.checked })}
                className="w-5 h-5 rounded text-blue-700 focus:ring-blue-600 shrink-0"
              />
            </label>
          </div>

          {/* Local AI Phoneme + ONNX Voice Model Settings */}
          <details
            className={`group rounded-xl p-3.5 border ${
              hc ? 'border-yellow-400/70 bg-black' : 'border-slate-200 bg-slate-50/90'
            }`}
          >
            <summary className="list-none cursor-pointer flex items-center justify-between gap-2 min-h-[40px] text-xs sm:text-sm font-extrabold">
              <span>
                Offline AI Voice Engine (
                {selectedVoiceCount > 0 ? `Pre-cached Offline: ${selectedVoiceCount}` : 'On-Device'}
                )
              </span>
              <ChevronDown
                className="w-4 h-4 shrink-0 transition-transform group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>

            <div className="space-y-3 pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className={`text-xs ${hc ? 'text-yellow-100' : 'text-slate-600'}`}>
                  {getOnnxEngineMeta(prefs.ttsEngine || 'auto').summary}
                </p>
                {onTestVoice && (
                  <button
                    type="button"
                    data-testid="test-onnx-voice-btn"
                    onClick={onTestVoice}
                    className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-colors ${
                      hc
                        ? 'bg-yellow-400 text-black hover:bg-yellow-300'
                        : 'bg-slate-900 hover:bg-slate-800 text-white'
                    }`}
                  >
                    <Volume2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Test Voice</span>
                  </button>
                )}
              </div>

              <OfflineVoiceCacheNotice
                cacheSync={cacheSync}
                isOnline={isOnline}
                highContrast={hc}
                onSyncAll={() => {
                  void prewarmStaticTtsCache({ force: false, concurrency: 4 }).then((snap) => {
                    onShowToast(
                      `Offline voice cache ready (${snap.cachedCount}/${snap.totalCount} pre-cached clips).`
                    );
                  });
                }}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0">
                <div className="min-w-0">
                  <label htmlFor="pref-tts-engine" className="block text-xs font-bold mb-1">
                    ONNX Voice Model
                  </label>
                  <select
                    id="pref-tts-engine"
                    data-testid="pref-tts-engine"
                    value={prefs.ttsEngine || 'auto'}
                    onChange={(e) =>
                      onUpdatePrefs({ ttsEngine: e.target.value as OnnxVoiceEngineId })
                    }
                    className={`w-full min-w-0 max-w-full min-h-[42px] px-3 py-2 rounded-xl border text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600 ${hcInputClass}`}
                  >
                    {ONNX_VOICE_MODELS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="min-w-0">
                  <label htmlFor="pref-tts-voice" className="block text-xs font-bold mb-1">
                    Kokoro Phoneme Voice Persona
                  </label>
                  <select
                    id="pref-tts-voice"
                    data-testid="pref-tts-voice"
                    value={prefs.ttsVoice || 'am_michael'}
                    onChange={(e) =>
                      onUpdatePrefs({ ttsVoice: e.target.value as KokoroVoiceId })
                    }
                    className={`w-full min-w-0 max-w-full min-h-[42px] px-3 py-2 rounded-xl border text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600 ${hcInputClass}`}
                  >
                    {KOKORO_VOICE_PRESETS.map((v) => {
                      const count = voiceCounts[v.id] || 0;
                      const statusSuffix =
                        count > 0
                          ? ` · Pre-cached Offline (${count})`
                          : ' · On-Device / Uncached';
                      return (
                        <option key={v.id} value={v.id}>
                          {v.label}
                          {statusSuffix}
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>
            </div>
          </details>
        </div>

        {/* Emergency Vault Encryption & Offline PWA Card */}
        <div className={`rounded-2xl p-4 sm:p-5 space-y-4 border min-w-0 max-w-full ${surfaceClass}`}>
          {/* Pre-Set Emergency Vault Encryption Password (AES-256-GCM) */}
          <div
            data-testid="settings-vault-password-section"
            className={`rounded-xl p-3.5 border space-y-3 min-w-0 ${
              hc ? 'border-yellow-400/70 bg-black' : 'border-red-200 bg-red-50/40'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-start gap-2.5">
                <KeyRound
                  className={`w-5 h-5 shrink-0 mt-0.5 ${hc ? 'text-yellow-400' : 'text-red-700'}`}
                  aria-hidden="true"
                />
                <div>
                  <h3 className="text-sm font-extrabold">
                    Emergency Vault Password (AES-256-GCM)
                  </h3>
                  <p className={`text-xs mt-0.5 ${hc ? 'text-yellow-100' : 'text-slate-600'}`}>
                    {vaultConfig
                      ? `Active key (${vaultConfig.keyId}). Arrested Mode & <=15% battery cutoff auto-encrypt evidence without saving your password.`
                      : 'Pre-set a password so Arrested Protocol can auto-encrypt recordings and IDs when triggered or at <=15% battery.'}
                  </p>
                </div>
              </div>

              {vaultConfig && (
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-extrabold ${
                    hc ? 'bg-yellow-400 text-black' : 'bg-emerald-100 text-emerald-900'
                  }`}
                >
                  <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>Key Configured</span>
                </span>
              )}
            </div>

            {onSetupVaultPassword && (
              <div className="space-y-2.5 min-w-0">
                <label htmlFor="pref-vault-password" className="sr-only">
                  Pre-set emergency vault encryption password
                </label>
                <input
                  id="pref-vault-password"
                  data-testid="settings-vault-password-input"
                  type="password"
                  value={vaultPwdInput}
                  onChange={(e) => setVaultPwdInput(e.target.value)}
                  placeholder={
                    vaultConfig
                      ? 'New password to rotate key...'
                      : 'Pre-Set Password (min 4 chars)...'
                  }
                  className={`w-full min-w-0 max-w-full min-h-[44px] px-3.5 py-2 rounded-xl border text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600 ${hcInputClass}`}
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="save-vault-password-btn"
                    disabled={isSavingVaultPwd}
                    onClick={() => {
                      setIsSavingVaultPwd(true);
                      void onSetupVaultPassword(vaultPwdInput).then((ok) => {
                        if (ok) setVaultPwdInput('');
                        setIsSavingVaultPwd(false);
                      });
                    }}
                    className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap transition-colors ${
                      hc
                        ? 'bg-yellow-400 text-black hover:bg-yellow-300'
                        : 'bg-slate-900 hover:bg-slate-800 text-white'
                    }`}
                  >
                    {vaultConfig ? 'Update Key Password' : 'Save Pre-Set Password'}
                  </button>

                  {vaultConfig && onClearVaultPassword && (
                    <button
                      type="button"
                      onClick={onClearVaultPassword}
                      className={`inline-flex items-center justify-center gap-1 min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-bold whitespace-nowrap ${
                        hc
                          ? 'border-yellow-400 bg-black text-yellow-300 hover:bg-neutral-900'
                          : 'border-red-200 bg-red-50 hover:bg-red-100 text-red-800'
                      }`}
                    >
                      <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Remove Key</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Install Mobile App Panel */}
          <div
            className={`rounded-xl p-3.5 border flex flex-wrap items-center justify-between gap-3 ${
              hc ? 'border-yellow-400 bg-black' : 'border-slate-200 bg-slate-50'
            }`}
          >
            <div className="flex items-start gap-2.5 min-w-0 flex-1">
              <Smartphone
                className={`w-5 h-5 shrink-0 mt-0.5 ${hc ? 'text-yellow-400' : 'text-blue-700'}`}
                aria-hidden="true"
              />
              <div>
                <div className="text-sm font-extrabold">Install Offline Mobile App (PWA)</div>
                <p className={`text-xs ${hc ? 'text-yellow-100' : 'text-slate-600'}`}>
                  Run standalone offline with zero browser chrome.
                </p>
              </div>
            </div>
            <PWAInstallButton highContrast={hc} variant="primary" />
          </div>

          <p className={`text-xs leading-relaxed ${hc ? 'text-yellow-100' : 'text-slate-600'}`}>
            <strong>Digital Hygiene:</strong> Prefer a strong alphanumeric passcode over biometrics (FaceID/Fingerprint), and use iOS <em>Guided Access</em> or Android <em>App Pinning</em> when holding up your screen.
          </p>
        </div>
      </div>
    </section>
  );
};
