import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  ExternalLink,
  Globe,
  Languages,
  Maximize2,
  PhoneCall,
  RotateCcw,
  Scale,
  ShieldCheck,
  Volume2,
} from 'lucide-react';
import type {
  DoorstepWarrantStatus,
  ImmigrantCard,
  LanguageCode,
  UserProfile,
  WarrantInspectionState,
  WarrantScopeType,
} from '../types';
import { IMMIGRANT_CARDS, IMMIGRANT_TTS_PHRASES, WARRANT_CHECKS } from '../data/flashcards';
import { I18N, LANGUAGES } from '../data/languages';
import { getItemPlaybackStatus, useTtsPlayback } from '../hooks/useTtsPlayback';
import { evaluateDoorstepWarrantStatus, extractDialablePhone } from '../utils/logic';
import { SpeakPauseButton } from './SpeakPauseButton';

interface ImmigrantSectionProps {
  activeProfile?: UserProfile;
  readingLang: LanguageCode;
  highContrast: boolean;
  onOpenImmigrantCard: (card: ImmigrantCard) => void;
  onOpenPersonalCard?: () => void;
  onOpenSettings?: () => void;
  onFindImmigrationLawyer?: () => void;
  onToggleSpeak: (cardId: string, text: string, forceEnglish?: boolean) => void;
  onShowToast: (msg: string) => void;
}

export const ImmigrantSection: React.FC<ImmigrantSectionProps> = ({
  activeProfile,
  readingLang,
  highContrast,
  onOpenImmigrantCard,
  onOpenPersonalCard,
  onOpenSettings,
  onFindImmigrationLawyer,
  onToggleSpeak,
  onShowToast,
}) => {
  const [inspectionState, setInspectionState] = useState<WarrantInspectionState>('cannot_verify');
  const [warrantScope, setWarrantScope] = useState<WarrantScopeType>('arrest_own_home');
  const [warrantChecks, setWarrantChecks] = useState<Record<string, boolean>>({});
  const dict = I18N[readingLang] || I18N.en;
  const playbackSnap = useTtsPlayback();

  const verdict: DoorstepWarrantStatus = evaluateDoorstepWarrantStatus({
    inspectionState,
    checksState: warrantChecks,
    requiredIds: WARRANT_CHECKS.map((c) => c.id),
    warrantScope,
  });

  const toggleCheck = (id: string, checked: boolean) => {
    setWarrantChecks((prev) => ({ ...prev, [id]: checked }));
  };

  const resetChecks = () => {
    setInspectionState('cannot_verify');
    setWarrantScope('arrest_own_home');
    setWarrantChecks({});
    onShowToast(dict.warrant_reset_toast);
  };

  const verdictText = (() => {
    switch (verdict) {
      case 'unverified':
        return dict.warrant_verdict_unverified;
      case 'judicial_search':
        return dict.warrant_verdict_judicial_search;
      case 'judicial_arrest':
        return dict.warrant_verdict_judicial_arrest;
      case 'third_party_insufficient':
        return dict.warrant_verdict_third_party;
      case 'administrative':
      default:
        return dict.warrant_verdict_admin;
    }
  })();

  const verdictStyle = (() => {
    if (verdict === 'judicial_search' || verdict === 'judicial_arrest') {
      return highContrast
        ? 'border-yellow-400 bg-black text-yellow-300'
        : 'border-amber-500 bg-amber-50 text-amber-950';
    }
    if (verdict === 'unverified' || verdict === 'third_party_insufficient') {
      return highContrast
        ? 'border-yellow-400 bg-neutral-900 text-yellow-100'
        : 'border-red-500 bg-red-50 text-red-950';
    }
    return highContrast
      ? 'border-yellow-400 bg-neutral-900 text-white'
      : 'border-emerald-600 bg-emerald-50 text-emerald-950';
  })();

  return (
    <section aria-labelledby="imm-heading" className="space-y-6 min-w-0 max-w-full">
      <div>
        <div
          className={`text-xs font-extrabold uppercase tracking-wider mb-1 ${
            highContrast ? 'text-yellow-400' : 'text-red-700'
          }`}
        >
          {dict.imm_badge}
        </div>
        <h2 id="imm-heading" className="text-2xl font-extrabold tracking-tight">
          {dict.imm_title}
        </h2>
      </div>

      <div
        className={`rounded-2xl p-4 border flex items-start gap-3 ${
          highContrast
            ? 'bg-neutral-950 border-2 border-yellow-400 text-yellow-200'
            : 'bg-red-50 border-red-200 text-red-950'
        }`}
      >
        <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
        <p className="text-xs sm:text-sm leading-relaxed">{dict.imm_core_rule}</p>
      </div>

      {/* Focused Action Hub: Qualified Interpreter · Consulate / Diplomat · Immigration Lawyer */}
      {(() => {
        const consulateCard = IMMIGRANT_CARDS.find((c) => c.id === 'imm-consulate-diplomat');
        const interpreterCard = IMMIGRANT_CARDS.find((c) => c.id === 'imm-interpreter');
        const preferredLangDisplay =
          activeProfile?.preferredLanguage?.trim() ||
          LANGUAGES[readingLang]?.name ||
          'Your Primary Language';
        const consulateSaved = activeProfile?.consulateContact?.trim() || '';
        const consulateDial = consulateSaved ? extractDialablePhone(consulateSaved) : null;
        const attorneySaved = activeProfile?.attorney?.trim() || '';
        const attorneyDial = attorneySaved ? extractDialablePhone(attorneySaved) : null;

        return (
          <div
            data-testid="imm-consular-hub"
            className={`rounded-2xl p-4 sm:p-5 border space-y-3 ${
              highContrast
                ? 'bg-neutral-950 border-2 border-yellow-400 text-white'
                : 'bg-white border-slate-200 text-slate-900 shadow-sm'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm sm:text-base font-extrabold">
                  Qualified Interpreter · Consulate / Diplomat · Immigration Lawyer
                </h3>
                <p className={`text-xs mt-0.5 ${highContrast ? 'text-yellow-100' : 'text-slate-600'}`}>
                  Under Vienna Convention Art. 36 &amp; 8 C.F.R. § 236.1(e), invoke a qualified interpreter, immediate consular contact, and legal counsel before speaking or signing.
                </p>
              </div>
              {onOpenPersonalCard && (
                <button
                  type="button"
                  onClick={onOpenPersonalCard}
                  className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-extrabold border ${
                    highContrast
                      ? 'bg-yellow-400 text-black border-yellow-400'
                      : 'bg-slate-900 text-white border-slate-900 hover:bg-slate-800'
                  }`}
                >
                  Show My Saved Contacts Card
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* 1. Qualified Interpreter */}
              <div
                className={`rounded-xl p-3.5 border flex flex-col justify-between gap-2.5 ${
                  highContrast
                    ? 'bg-black border-yellow-400/70 text-white'
                    : 'bg-blue-50/60 border-blue-200 text-slate-900'
                }`}
              >
                <div className="space-y-1">
                  <div
                    className={`flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider ${
                      highContrast ? 'text-yellow-400' : 'text-blue-700'
                    }`}
                  >
                    <Languages className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Qualified Interpreter</span>
                  </div>
                  <div className="text-sm font-extrabold">{preferredLangDisplay}</div>
                  <p className={`text-xs leading-snug ${highContrast ? 'text-yellow-100' : 'text-slate-600'}`}>
                    Refuse interviews or forms without a qualified interpreter; never rely on bystanders or children.
                  </p>
                </div>
                {interpreterCard && (
                  <button
                    type="button"
                    onClick={() => onOpenImmigrantCard(interpreterCard)}
                    className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-extrabold border text-start inline-flex items-center justify-between gap-1 ${
                      highContrast
                        ? 'bg-neutral-900 border-yellow-400 text-yellow-300'
                        : 'bg-white border-blue-200 hover:bg-blue-100 text-blue-900'
                    }`}
                  >
                    <span>Display Interpreter Card</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </button>
                )}
              </div>

              {/* 2. Consulate / Diplomatic Representative */}
              <div
                className={`rounded-xl p-3.5 border flex flex-col justify-between gap-2.5 ${
                  highContrast
                    ? 'bg-black border-yellow-400/70 text-white'
                    : 'bg-red-50/60 border-red-200 text-slate-900'
                }`}
              >
                <div className="space-y-1">
                  <div
                    className={`flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider ${
                      highContrast ? 'text-yellow-400' : 'text-red-700'
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Consulate / Diplomat (Art. 36)</span>
                  </div>
                  <div className="text-sm font-extrabold break-words">
                    {consulateSaved || 'Add Consulate Number in Settings'}
                  </div>
                  <p className={`text-xs leading-snug ${highContrast ? 'text-yellow-100' : 'text-slate-600'}`}>
                    Demand prompt notification &amp; private phone access to your country’s embassy or consulate.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {consulateDial && (
                    <a
                      href={consulateDial}
                      className={`inline-flex items-center gap-1 min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-extrabold ${
                        highContrast
                          ? 'bg-yellow-400 text-black'
                          : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      }`}
                    >
                      <PhoneCall className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Call Consulate</span>
                    </a>
                  )}
                  {consulateCard && (
                    <button
                      type="button"
                      onClick={() => onOpenImmigrantCard(consulateCard)}
                      className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-extrabold border ${
                        highContrast
                          ? 'bg-neutral-900 border-yellow-400 text-yellow-300'
                          : 'bg-white border-red-200 hover:bg-red-100 text-red-900'
                      }`}
                    >
                      Consular Red Card
                    </button>
                  )}
                  <a
                    href="https://www.usembassy.gov/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`inline-flex items-center gap-1 min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold border ${
                      highContrast
                        ? 'border-yellow-400 text-yellow-300'
                        : 'bg-white border-slate-300 hover:bg-slate-100 text-slate-800'
                    }`}
                  >
                    <span>Consulate Lookup</span>
                    <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                  </a>
                </div>
              </div>

              {/* 3. Immigration / Defense Lawyer */}
              <div
                className={`rounded-xl p-3.5 border flex flex-col justify-between gap-2.5 ${
                  highContrast
                    ? 'bg-black border-yellow-400/70 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              >
                <div className="space-y-1">
                  <div
                    className={`flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider ${
                      highContrast ? 'text-yellow-400' : 'text-slate-700'
                    }`}
                  >
                    <Scale className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Immigration / Defense Lawyer</span>
                  </div>
                  <div className="text-sm font-extrabold break-words">
                    {attorneySaved || 'No Saved Lawyer Yet'}
                  </div>
                  <p className={`text-xs leading-snug ${highContrast ? 'text-yellow-100' : 'text-slate-600'}`}>
                    Do not sign Form I-826, voluntary departure, or stipulated removal without counsel.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {attorneyDial && (
                    <a
                      href={attorneyDial}
                      className={`inline-flex items-center gap-1 min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-extrabold ${
                        highContrast
                          ? 'bg-yellow-400 text-black'
                          : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      }`}
                    >
                      <PhoneCall className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Call Lawyer</span>
                    </a>
                  )}
                  {onFindImmigrationLawyer && (
                    <button
                      type="button"
                      onClick={onFindImmigrationLawyer}
                      className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-extrabold ${
                        highContrast
                          ? 'bg-yellow-400 text-black'
                          : 'bg-slate-900 hover:bg-slate-800 text-white'
                      }`}
                    >
                      Find Immigration Counsel
                    </button>
                  )}
                  {onOpenSettings && (
                    <button
                      type="button"
                      onClick={onOpenSettings}
                      className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold border ${
                        highContrast
                          ? 'border-yellow-400 text-yellow-300'
                          : 'bg-white border-slate-300 hover:bg-slate-100 text-slate-800'
                      }`}
                    >
                      Edit in Settings
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      <div className="space-y-3">
        <h3
          className={`text-xs sm:text-sm font-extrabold uppercase tracking-wider ${
            highContrast ? 'text-yellow-400' : 'text-slate-600'
          }`}
        >
          {dict.imm_cards_heading}
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {IMMIGRANT_CARDS.map((card) => {
            const localized =
              readingLang !== 'en' && card.i18n && card.i18n[readingLang]
                ? card.i18n[readingLang]
                : null;
            const displayHeadline = localized ? localized.headline : card.headline;
            const displayBody = localized ? localized.body : card.body;
            const spokenText = `${card.headline}. ${card.body}`;
            const speakStatus = getItemPlaybackStatus(playbackSnap, `imm:${card.id}`);

            return (
              <article
                key={card.id}
                data-testid={`imm-card-${card.id}`}
                className={`rounded-2xl p-5 transition-all flex flex-col justify-between gap-4 border ${
                  highContrast
                    ? 'bg-neutral-950 border-2 border-yellow-400 text-white hover:bg-neutral-900'
                    : 'bg-white border-slate-200 border-s-4 border-s-red-600 text-slate-900 hover:border-slate-300 hover:shadow-md'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onOpenImmigrantCard(card)}
                  className="text-start space-y-2 w-full min-h-[44px] focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600 rounded-xl"
                >
                  <span
                    className={`inline-block text-xs font-bold uppercase tracking-wider ${
                      highContrast ? 'text-yellow-400' : 'text-red-700'
                    }`}
                  >
                    {card.badge}
                  </span>
                  <h4 className="text-base sm:text-lg font-extrabold leading-snug">
                    {displayHeadline}
                  </h4>
                  <p
                    className={`text-xs sm:text-sm line-clamp-3 leading-relaxed ${
                      highContrast ? 'text-yellow-100' : 'text-slate-600'
                    }`}
                  >
                    {displayBody.replace(/\n+/g, ' ')}
                  </p>
                </button>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <SpeakPauseButton
                    testId={`card-speak-btn-${card.id}`}
                    status={speakStatus}
                    highContrast={highContrast}
                    variant="solid"
                    idleLabel={dict.btn_speak_en}
                    onClick={() => onToggleSpeak(`imm:${card.id}`, spokenText, true)}
                  />

                  <button
                    type="button"
                    onClick={() => onOpenImmigrantCard(card)}
                    className={`inline-flex items-center gap-1 min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                      highContrast
                        ? 'border-yellow-400 text-yellow-300 hover:bg-neutral-900'
                        : 'border-red-200 bg-red-50 hover:bg-red-100 text-red-800'
                    }`}
                  >
                    <span>{dict.btn_display_red_card}</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* Doorstep Warrant Checker */}
      <div
        className={`rounded-2xl overflow-hidden border min-w-0 max-w-full ${
          highContrast
            ? 'bg-neutral-950 border-2 border-yellow-400 text-white'
            : 'bg-white border-slate-200 text-slate-900 shadow-sm'
        }`}
      >
        <div
          className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            highContrast
              ? 'bg-black border-b-2 border-yellow-400 text-yellow-300'
              : 'bg-slate-900 text-white'
          }`}
        >
          <div className="min-w-0">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
              {dict.warrant_checker_badge}
            </span>
            <h3 className="text-base sm:text-lg font-extrabold mt-0.5">{dict.warrant_title}</h3>
            <p className="text-xs text-slate-300 mt-0.5">{dict.warrant_subtitle}</p>
          </div>
          <button
            type="button"
            onClick={resetChecks}
            className="self-start sm:self-auto shrink-0 inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{dict.warrant_reset_btn}</span>
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {/* Step 1: Inspection / Refusal Toggle */}
          <div className="space-y-2">
            <div className="text-xs sm:text-sm font-extrabold">{dict.warrant_inspect_label}</div>
            <div role="radiogroup" aria-label={dict.warrant_inspect_label} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                role="radio"
                aria-checked={inspectionState === 'cannot_verify'}
                data-testid="warrant-inspect-no"
                onClick={() => setInspectionState('cannot_verify')}
                className={`min-h-[44px] px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-bold text-start transition-colors ${
                  inspectionState === 'cannot_verify'
                    ? highContrast
                      ? 'bg-yellow-400 text-black border-yellow-400'
                      : 'bg-red-50 border-red-500 text-red-950'
                    : highContrast
                      ? 'bg-black border-yellow-400/40 text-yellow-200 hover:bg-neutral-900'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {dict.warrant_inspect_no}
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={inspectionState === 'readable'}
                data-testid="warrant-inspect-yes"
                onClick={() => setInspectionState('readable')}
                className={`min-h-[44px] px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-bold text-start transition-colors ${
                  inspectionState === 'readable'
                    ? highContrast
                      ? 'bg-yellow-400 text-black border-yellow-400'
                      : 'bg-blue-50 border-blue-600 text-blue-950'
                    : highContrast
                      ? 'bg-black border-yellow-400/40 text-yellow-200 hover:bg-neutral-900'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {dict.warrant_inspect_yes}
              </button>
            </div>
          </div>

          {inspectionState === 'cannot_verify' && (
            <p
              className={`text-xs rounded-xl px-3.5 py-2.5 border ${
                highContrast
                  ? 'bg-black border-yellow-400/50 text-yellow-200'
                  : 'bg-amber-50/70 border-amber-200 text-amber-950'
              }`}
            >
              {dict.warrant_cannot_verify_note}
            </p>
          )}

          {/* Step 2: Payton vs Steagald Scope Selector */}
          <div
            className={`grid grid-cols-1 min-w-0 max-w-full space-y-1.5 ${
              inspectionState === 'cannot_verify' ? 'opacity-50 pointer-events-none' : ''
            }`}
          >
            <label
              htmlFor="warrant-scope-select"
              className={`block text-xs sm:text-sm font-extrabold ${
                highContrast ? 'text-yellow-300' : 'text-slate-800'
              }`}
            >
              {dict.warrant_scope_label}
            </label>
            <select
              id="warrant-scope-select"
              data-testid="warrant-scope-select"
              disabled={inspectionState === 'cannot_verify'}
              value={warrantScope}
              onChange={(e) => setWarrantScope(e.target.value as WarrantScopeType)}
              className={`w-full min-w-0 max-w-full truncate min-h-[44px] ps-3.5 pe-8 py-2.5 rounded-xl border text-xs sm:text-sm font-bold focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                highContrast
                  ? 'bg-black border-yellow-400 text-yellow-200'
                  : 'bg-white border-slate-300 text-slate-900'
              }`}
            >
              <option value="arrest_own_home">{dict.warrant_scope_arrest_own}</option>
              <option value="arrest_third_party">{dict.warrant_scope_arrest_third}</option>
              <option value="search_warrant">{dict.warrant_scope_search}</option>
            </select>
          </div>

          {/* Step 3: 4 Core Judicial Criteria Checkboxes */}
          <div className={`space-y-2.5 ${inspectionState === 'cannot_verify' ? 'opacity-50' : ''}`}>
            {WARRANT_CHECKS.map((item) => {
              const checked = Boolean(warrantChecks[item.id]);
              const labelText =
                readingLang !== 'en' && item.i18n[readingLang] ? item.i18n[readingLang]! : item.en;

              return (
                <label
                  key={item.id}
                  className={`flex items-start gap-3 min-h-[44px] p-3.5 rounded-xl border transition-colors ${
                    inspectionState === 'cannot_verify' ? 'cursor-not-allowed' : 'cursor-pointer'
                  } ${
                    highContrast
                      ? checked
                        ? 'border-yellow-400 bg-neutral-900'
                        : 'border-yellow-400/40 bg-black'
                      : checked
                        ? 'border-blue-600 bg-blue-50/70'
                        : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
                  }`}
                >
                  <input
                    type="checkbox"
                    disabled={inspectionState === 'cannot_verify'}
                    checked={checked}
                    onChange={(e) => toggleCheck(item.id, e.target.checked)}
                    className="mt-0.5 w-5 h-5 rounded text-blue-700 focus:ring-blue-600 shrink-0"
                  />
                  <span className="text-xs sm:text-sm font-bold leading-snug">{labelText}</span>
                </label>
              );
            })}
          </div>

          {/* Verdict & 1-Tap Actions */}
          <div
            data-testid="warrant-verdict"
            className={`rounded-xl p-4 border-2 space-y-3 text-xs sm:text-sm font-bold leading-relaxed min-w-0 max-w-full ${verdictStyle}`}
          >
            <p>{verdictText}</p>
            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 pt-1">
              <button
                type="button"
                data-testid="warrant-verdict-display-btn"
                onClick={() => onOpenImmigrantCard(IMMIGRANT_CARDS[0])}
                className={`w-full sm:w-auto inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2.5 rounded-xl text-xs font-extrabold text-center whitespace-normal leading-snug transition-colors ${
                  highContrast
                    ? 'bg-yellow-400 text-black hover:bg-yellow-300'
                    : 'bg-red-700 hover:bg-red-800 text-white'
                }`}
              >
                <Maximize2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{dict.warrant_cta_display}</span>
              </button>
              <SpeakPauseButton
                testId="warrant-verdict-speak-btn"
                status={getItemPlaybackStatus(playbackSnap, 'warrant-verdict-speak')}
                highContrast={highContrast}
                variant="solid"
                idleLabel={dict.warrant_cta_speak}
                onClick={() =>
                  onToggleSpeak('warrant-verdict-speak', IMMIGRANT_TTS_PHRASES[0].en, true)
                }
                className="w-full sm:w-auto min-h-[44px] px-3.5 py-2.5 text-center whitespace-normal leading-snug"
              />
            </div>
          </div>

        </div>
      </div>

      {/* 1-Tap Spoken English Statements */}
      <div
        className={`rounded-2xl p-4 sm:p-5 border space-y-3 ${
          highContrast
            ? 'bg-neutral-950 border-2 border-yellow-400 text-white'
            : 'bg-white border-slate-200 text-slate-900 shadow-sm'
        }`}
      >
        <div>
          <h3 className="text-base font-extrabold">{dict.imm_speak_heading}</h3>
          <p className={`text-xs mt-0.5 ${highContrast ? 'text-yellow-100' : 'text-slate-600'}`}>
            {dict.imm_speak_sub}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 [&>*:last-child:nth-child(odd)]:md:col-span-2">
          {IMMIGRANT_TTS_PHRASES.map((phrase, idx) => {
            const displayLabel =
              readingLang !== 'en' && phrase.i18n[readingLang]
                ? phrase.i18n[readingLang]!
                : phrase.en;
            const pStatus = getItemPlaybackStatus(playbackSnap, `imm-tts:${idx}`);
            const isPlaying = pStatus === 'playing';
            const isPaused = pStatus === 'paused';

            return (
              <button
                key={idx}
                type="button"
                aria-pressed={isPlaying || isPaused}
                onClick={() => onToggleSpeak(`imm-tts:${idx}`, phrase.en, true)}
                className={`text-start min-h-[44px] p-3.5 rounded-xl border transition-colors flex items-start justify-between gap-3 ${
                  highContrast
                    ? isPlaying
                      ? 'border-yellow-400 bg-neutral-900 text-yellow-200'
                      : 'border-yellow-400 bg-black hover:bg-neutral-900 text-white'
                    : isPlaying
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-950'
                      : isPaused
                        ? 'border-amber-400 bg-amber-50 text-amber-950'
                        : 'border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-500 text-slate-900'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                      highContrast
                        ? 'bg-yellow-400 text-black'
                        : isPlaying
                          ? 'bg-emerald-700 text-white'
                          : isPaused
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-blue-700 text-white'
                    }`}
                  >
                    <Volume2 className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="space-y-1 min-w-0">
                    <p className="text-xs sm:text-sm font-bold leading-snug">{displayLabel}</p>
                    {readingLang !== 'en' && (
                      <p
                        dir="ltr"
                        className={`text-xs font-semibold ${
                          highContrast ? 'text-yellow-300' : 'text-blue-800'
                        }`}
                      >
                        EN: &ldquo;{phrase.en}&rdquo;
                      </p>
                    )}
                  </div>
                </div>
                {(isPlaying || isPaused) && (
                  <span
                    className={`shrink-0 px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase ${
                      isPlaying
                        ? 'bg-emerald-700 text-white'
                        : 'bg-amber-500 text-slate-950'
                    }`}
                  >
                    {isPlaying ? 'Pause' : 'Resume'}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Preparedness Checklist */}
      <details
        className={`group rounded-2xl p-4 sm:p-5 ${
          highContrast
            ? 'bg-neutral-950 border-2 border-yellow-400 text-white'
            : 'bg-slate-900 text-white'
        }`}
      >
        <summary className="list-none cursor-pointer flex items-center justify-between gap-2 min-h-[40px]">
          <h3 className="text-base font-extrabold flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" aria-hidden="true" />
            <span>{dict.imm_prep_title}</span>
          </h3>
          <ChevronDown
            className="w-4 h-4 shrink-0 transition-transform group-open:rotate-180"
            aria-hidden="true"
          />
        </summary>
        <ul className="text-xs sm:text-sm text-slate-200 space-y-2 list-disc ps-5 pt-3 leading-relaxed">
          <li>{dict.imm_prep_1}</li>
          <li>{dict.imm_prep_2}</li>
          <li>{dict.imm_prep_3}</li>
          <li>{dict.imm_prep_4}</li>
        </ul>
      </details>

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
