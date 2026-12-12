import React, { useState } from 'react';
import {
  Accessibility,
  ArrowRight,
  Briefcase,
  Car,
  ChevronDown,
  Eye,
  Footprints,
  Gavel,
  HeartPulse,
  Home,
  LayoutGrid,
  Maximize2,
  Shield,
  Volume2,
} from 'lucide-react';
import type {
  CardScenario,
  Flashcard,
  FullscreenModalPayload,
  ImmigrantCard,
  LanguageCode,
  PracticeArea,
  UserProfile,
} from '../types';
import {
  FLASHCARDS,
  IMMIGRANT_CARDS,
  OFFICER_ACCOUNTABILITY_PROMPTS,
  QUICK_PHRASE_ITEMS,
} from '../data/flashcards';
import { QUESTIONING_CHECKLIST } from '../data/encounterStages';
import { I18N, type I18nKey } from '../data/languages';
import { getItemPlaybackStatus, useTtsPlayback } from '../hooks/useTtsPlayback';
import {
  filterCardsByScenario,
  filterPromptsByScenario,
  isCardVisibleForMode,
  isDeafOrAdaMode,
} from '../utils/logic';
import { EncounterChecklist } from './EncounterChecklist';
import { EncounterStagesBar } from './EncounterStagesBar';
import { SpeakPauseButton } from './SpeakPauseButton';

interface QuestioningSectionProps {
  activeProfile: UserProfile;
  readingLang: LanguageCode;
  highContrast: boolean;
  onOpenFlashcard: (card: Flashcard | ImmigrantCard) => void;
  onOpenPersonalCard: () => void;
  onOpenFullscreen: (payload: FullscreenModalPayload) => void;
  onToggleSpeak: (cardId: string, text: string, forceEnglish?: boolean) => void;
  onNavigateStageTarget?: (target: 'questioning' | 'detained' | 'arrested' | 'laws_rights' | 'help') => void;
  onNavigateHelp?: (category?: PracticeArea) => void;
  loggedMisconductCount?: number;
  onOpenConduct?: () => void;
}

const SCENARIO_TABS: { id: CardScenario; labelKey: I18nKey; icon: React.ReactNode }[] = [
  { id: 'all', labelKey: 'scenario_all', icon: <LayoutGrid className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> },
  { id: 'car', labelKey: 'scenario_car', icon: <Car className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> },
  { id: 'street', labelKey: 'scenario_street', icon: <Footprints className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> },
  { id: 'home', labelKey: 'scenario_home', icon: <Home className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> },
  { id: 'work', labelKey: 'scenario_work', icon: <Briefcase className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> },
  { id: 'medical', labelKey: 'scenario_medical', icon: <HeartPulse className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> },
  { id: 'ada', labelKey: 'scenario_ada', icon: <Accessibility className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> },
  { id: 'observer', labelKey: 'scenario_observer', icon: <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> },
];

export const QuestioningSection: React.FC<QuestioningSectionProps> = ({
  activeProfile,
  readingLang,
  highContrast,
  onOpenFlashcard,
  onOpenPersonalCard,
  onOpenFullscreen,
  onToggleSpeak,
  onNavigateStageTarget,
  onNavigateHelp,
  loggedMisconductCount = 0,
  onOpenConduct,
}) => {
  const [scenario, setScenario] = useState<CardScenario>('all');
  const dict = I18N[readingLang] || I18N.en;
  const playbackSnap = useTtsPlayback();

  const isAdaMode = isDeafOrAdaMode(activeProfile.mode);
  const isObserverMode = activeProfile.mode === 'ally_observer';
  const isImmigrantMode = activeProfile.mode === 'immigrant_rights';
  const effectiveScenario: CardScenario = !isAdaMode && scenario === 'ada' ? 'all' : scenario;

  const visibleScenarioTabs = SCENARIO_TABS.filter((tab) => isAdaMode || tab.id !== 'ada');

  const encounterPool = FLASHCARDS.filter(
    (card) =>
      (card.category === 'questioning' || card.category === 'medical' || card.category === 'daily') &&
      isCardVisibleForMode(card.id, activeProfile.mode)
  );
  const filteredPool = filterCardsByScenario(encounterPool, effectiveScenario);
  const questioningCards = (() => {
    if (effectiveScenario !== 'all') return filteredPool;
    const priorityIds = isObserverMode
      ? ['observer-1st', 'silence-interpreter-stop', 'questioning-detained-or-free', 'questioning-no-search']
      : isImmigrantMode
        ? ['silence-interpreter-stop', 'home-doorstep-questioning', 'street-checkpoint', 'questioning-detained-or-free']
        : isAdaMode
          ? ['deaf-ada-stop', 'ada-sensory-neurodivergent', 'silence-interpreter-stop', 'questioning-detained-or-free']
          : [];
    if (priorityIds.length === 0) return filteredPool;
    const rank = new Map(priorityIds.map((id, idx) => [id, idx]));
    return [...filteredPool].sort((a, b) => {
      const ra = rank.get(a.id) ?? 999;
      const rb = rank.get(b.id) ?? 999;
      return ra - rb;
    });
  })();

  const visibleQuickPhrases = QUICK_PHRASE_ITEMS.filter(
    (item) => !item.onlyModes || item.onlyModes.includes(activeProfile.mode)
  );

  const accountabilityPrompts =
    effectiveScenario === 'medical'
      ? []
      : filterPromptsByScenario(
          OFFICER_ACCOUNTABILITY_PROMPTS,
          'questioning',
          effectiveScenario,
          activeProfile.mode
        );

  const immConsulateCard = IMMIGRANT_CARDS.find((c) => c.id === 'imm-consulate-diplomat');
  const immInterpreterCard = IMMIGRANT_CARDS.find((c) => c.id === 'imm-interpreter');

  return (
    <section aria-labelledby="questioning-heading" className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 id="questioning-heading" className="text-2xl font-extrabold tracking-tight">
            {dict.questioning_title}
          </h2>
          <p className={`text-sm mt-1 ${highContrast ? 'text-yellow-100' : 'text-slate-600'}`}>
            {dict.questioning_subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onOpenConduct && (
            <button
              type="button"
              data-testid="questioning-open-conduct-btn"
              onClick={onOpenConduct}
              className={`inline-flex items-center gap-2 min-h-[42px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-extrabold whitespace-nowrap shrink-0 border transition-colors ${
                highContrast
                  ? 'bg-neutral-900 border-yellow-400 text-yellow-300 hover:bg-neutral-800'
                  : 'bg-rose-50 hover:bg-rose-100 border-rose-300 text-rose-900'
              }`}
            >
              <Gavel className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {loggedMisconductCount > 0
                  ? `Officer Misconduct (${loggedMisconductCount})`
                  : 'Log Bad Officer Tactic'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenPersonalCard}
            className={`inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold whitespace-nowrap shrink-0 transition-colors ${
              highContrast
                ? 'bg-yellow-400 text-black hover:bg-yellow-300'
                : 'bg-slate-900 hover:bg-slate-800 text-white shadow-sm'
            }`}
          >
            <Maximize2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{dict.btn_my_silence_card}</span>
          </button>
        </div>
      </div>

      {/* Interactive Police Encounter Stages Explainer */}
      <EncounterStagesBar
        readingLang={readingLang}
        highContrast={highContrast}
        onToggleSpeak={onToggleSpeak}
        onNavigateTarget={onNavigateStageTarget}
      />

      {/* Immigrant Mode Priority Focus: Interpreter, Consulate & Lawyer */}
      {isImmigrantMode && (
        <div
          data-testid="questioning-immigrant-focus"
          className={`rounded-2xl p-4 border-2 space-y-3 ${
            highContrast
              ? 'bg-neutral-950 border-yellow-400 text-white'
              : 'bg-red-50/60 border-red-200 text-slate-900'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div
                className={`text-[11px] font-extrabold uppercase tracking-wider ${
                  highContrast ? 'text-yellow-400' : 'text-red-700'
                }`}
              >
                Immigrant Rights Focus · Interpreter, Consulate &amp; Counsel
              </div>
              <p className={`text-xs mt-0.5 ${highContrast ? 'text-yellow-100' : 'text-slate-700'}`}>
                Demand a qualified interpreter, immediate consulate or diplomatic contact (Vienna Convention Art. 36), and an attorney before answering or signing anything.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {onNavigateStageTarget && (
                <button
                  type="button"
                  onClick={() => onNavigateStageTarget('detained')}
                  className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-colors ${
                    highContrast
                      ? 'bg-black border-yellow-400 text-yellow-300'
                      : 'bg-white border-red-200 hover:bg-red-100 text-red-900'
                  }`}
                >
                  Warrant Checker &amp; Red Cards
                </button>
              )}
              {onNavigateHelp && (
                <button
                  type="button"
                  onClick={() => onNavigateHelp('immigration')}
                  className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-extrabold transition-colors ${
                    highContrast
                      ? 'bg-yellow-400 text-black'
                      : 'bg-red-700 hover:bg-red-800 text-white'
                  }`}
                >
                  Find Immigration Lawyer
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {[immInterpreterCard, immConsulateCard]
              .filter((c): c is ImmigrantCard => Boolean(c))
              .map((immCard) => {
                const loc =
                  readingLang !== 'en' && immCard.i18n?.[readingLang]
                    ? immCard.i18n[readingLang]
                    : null;
                const spokenText = `${immCard.headline}. ${immCard.body}`;
                return (
                  <div
                    key={immCard.id}
                    className={`rounded-xl p-3 border flex flex-col justify-between gap-2 ${
                      highContrast
                        ? 'bg-black border-yellow-400/70 text-white'
                        : 'bg-white border-red-200 text-slate-900'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onOpenFlashcard(immCard)}
                      className="text-start space-y-1 min-h-[44px]"
                    >
                      <div
                        className={`text-[10px] font-extrabold uppercase tracking-wider ${
                          highContrast ? 'text-yellow-400' : 'text-red-700'
                        }`}
                      >
                        {immCard.badge}
                      </div>
                      <div className="text-xs sm:text-sm font-extrabold leading-snug">
                        {loc ? loc.headline : immCard.headline}
                      </div>
                    </button>
                    <div className="flex flex-wrap items-center gap-2">
                      <SpeakPauseButton
                        testId={`focus-speak-btn-${immCard.id}`}
                        status={getItemPlaybackStatus(playbackSnap, `imm:${immCard.id}`)}
                        highContrast={highContrast}
                        variant="solid"
                        idleLabel={dict.btn_speak_en}
                        onClick={() => onToggleSpeak(`imm:${immCard.id}`, spokenText, true)}
                      />
                      <button
                        type="button"
                        onClick={() => onOpenFlashcard(immCard)}
                        className={`inline-flex items-center gap-1 min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold border ${
                          highContrast
                            ? 'border-yellow-400 text-yellow-300'
                            : 'border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800'
                        }`}
                      >
                        <span>{dict.btn_fullscreen}</span>
                        <ArrowRight className="w-3.5 h-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* Scenario Subviews */}
      <div
        role="tablist"
        aria-label="Encounter location subviews"
        className={`flex items-center gap-1.5 p-1.5 pe-4 rounded-2xl border overflow-x-auto no-scrollbar snap-x [&>button]:shrink-0 [&>button]:snap-start ${
          highContrast ? 'bg-black border-yellow-400' : 'bg-slate-100 border-slate-200'
        }`}
      >
        {visibleScenarioTabs.map((tab) => {
          const isSelected = effectiveScenario === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              data-testid={`questioning-scenario-${tab.id}`}
              onClick={() => setScenario(tab.id)}
              className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition-colors ${
                highContrast
                  ? isSelected
                    ? 'bg-yellow-400 text-black'
                    : 'text-yellow-200 hover:bg-neutral-900'
                  : isSelected
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.icon}
              <span>{dict[tab.labelKey]}</span>
            </button>
          );
        })}
      </div>

      {/* 1-Tap Spoken English Quick Phrases */}
      <div
        className={`rounded-2xl p-4 border space-y-2.5 ${
          highContrast
            ? 'bg-neutral-950 border-2 border-yellow-400 text-white'
            : 'bg-white border-slate-200 text-slate-900 shadow-xs'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider">
              {dict.quick_phrases_heading}
            </h3>
            <p className={`text-xs mt-0.5 ${highContrast ? 'text-yellow-100' : 'text-slate-600'}`}>
              {dict.quick_phrases_sub}
            </p>
          </div>
          <span
            aria-hidden="true"
            className={`sm:hidden shrink-0 inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-[10px] font-bold ${
              highContrast ? 'bg-yellow-400/20 text-yellow-300' : 'bg-slate-100 text-slate-600'
            }`}
          >
            <span>{dict.quick_phrases_swipe_hint}</span>
            <ArrowRight className="w-3 h-3 shrink-0 rtl:rotate-180" />
          </span>
        </div>
        <div className="grid grid-flow-col auto-cols-[80%] grid-rows-2 gap-2 overflow-x-auto pe-4 pb-1 snap-x sm:grid-flow-row sm:auto-cols-auto sm:grid-rows-none sm:grid-cols-2 sm:overflow-visible sm:pe-0 [&>*:last-child:nth-child(odd)]:sm:col-span-2 [&>button]:w-full [&>button]:justify-start [&>button]:text-start [&>button]:rounded-xl [&>button]:min-h-[44px] [&>button]:snap-start">
          {visibleQuickPhrases.map((item) => {
            const label = readingLang !== 'en' ? item.i18n[readingLang] || item.en : item.en;
            const phraseStatus = getItemPlaybackStatus(playbackSnap, `qp:${item.id}`);
            const isPlaying = phraseStatus === 'playing';
            const isPaused = phraseStatus === 'paused';
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`quick-phrase-btn-${item.id}`}
                aria-pressed={isPlaying || isPaused}
                onClick={() => onToggleSpeak(`qp:${item.id}`, item.en, true)}
                className={`inline-flex items-center justify-between gap-2 min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold text-start border transition-colors ${
                  highContrast
                    ? isPlaying
                      ? 'bg-yellow-400 border-yellow-400 text-black'
                      : 'bg-black border-yellow-400 text-yellow-200 hover:bg-neutral-900'
                    : isPlaying
                      ? 'bg-emerald-50 border-emerald-500 text-emerald-950'
                      : isPaused
                        ? 'bg-amber-50 border-amber-400 text-amber-950'
                        : 'bg-slate-50 border-slate-200 hover:bg-blue-50 hover:border-blue-400 text-slate-800'
                }`}
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  <Volume2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </span>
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

      {/* Display Cards for Questioning, Medical/VRI & Observer */}
      {(() => {
        const splitSecondary = effectiveScenario === 'all' && questioningCards.length > 4;
        const primaryCards = splitSecondary ? questioningCards.slice(0, 4) : questioningCards;
        const secondaryCards = splitSecondary ? questioningCards.slice(4) : [];

        const renderCard = (card: Flashcard, index: number, totalCount: number, isPrimaryList: boolean) => {
          const localized =
            readingLang !== 'en' && card.i18n && card.i18n[readingLang]
              ? card.i18n[readingLang]
              : null;
          const displayHeadline = localized ? localized.headline : card.headline;
          const displayBody = localized ? localized.body : card.body;
          const spokenText = `${card.headline}. ${card.body}`;
          const speakStatus = getItemPlaybackStatus(playbackSnap, `card:${card.id}`);
          const isFeatured =
            isPrimaryList && totalCount >= 3 && totalCount % 2 === 1 && index === 0;
          const accentBorder =
            card.accent === 'red'
              ? 'border-s-4 border-s-red-600'
              : card.accent === 'emerald'
                ? 'border-s-4 border-s-emerald-600'
                : card.accent === 'blue'
                  ? 'border-s-4 border-s-blue-600'
                  : 'border-s-4 border-s-amber-500';
          const featuredSurface =
            isFeatured && card.accent === 'red'
              ? 'bg-gradient-to-br from-red-50/70 via-white to-white border-red-200'
              : 'bg-white border-slate-200';

          return (
            <article
              key={card.id}
              data-testid={`questioning-card-${card.id}`}
              className={`rounded-2xl p-4 sm:p-5 transition-all flex flex-col justify-between gap-3.5 border ${
                isFeatured ? 'md:col-span-2' : ''
              } ${
                highContrast
                  ? 'bg-neutral-950 border-2 border-yellow-400 text-white hover:bg-neutral-900'
                  : `${featuredSurface} ${accentBorder} text-slate-900 hover:border-slate-300 hover:shadow-md`
              }`}
            >
              <button
                type="button"
                onClick={() => onOpenFlashcard(card)}
                className="text-start space-y-1.5 w-full min-h-[44px] focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-xl"
              >
                <span
                  className={`inline-block text-xs font-bold uppercase tracking-wider ${
                    highContrast
                      ? 'text-yellow-400'
                      : card.accent === 'red'
                        ? 'text-red-700'
                        : card.accent === 'emerald'
                          ? 'text-emerald-700'
                          : card.accent === 'blue'
                            ? 'text-blue-700'
                            : 'text-amber-700'
                  }`}
                >
                  {card.badge}
                </span>
                <h3 className="text-base sm:text-lg font-extrabold leading-snug">
                  {displayHeadline}
                </h3>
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
                  onClick={() => onToggleSpeak(`card:${card.id}`, spokenText, true)}
                />

                <button
                  type="button"
                  onClick={() => onOpenFlashcard(card)}
                  className={`inline-flex items-center gap-1 min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                    highContrast
                      ? 'border-yellow-400 text-yellow-300 hover:bg-neutral-900'
                      : 'border-slate-300 bg-slate-50 hover:bg-slate-100 text-blue-700'
                  }`}
                >
                  <span>{dict.btn_display_fullscreen}</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
                </button>
              </div>
            </article>
          );
        };

        return (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {primaryCards.map((card, index) => renderCard(card, index, primaryCards.length, true))}
            </div>

            {secondaryCards.length > 0 && (
              <details
                data-testid="questioning-secondary-cards"
                className={`group rounded-2xl p-4 border ${
                  highContrast
                    ? 'bg-neutral-950 border-2 border-yellow-400 text-white'
                    : 'bg-white border-slate-200 text-slate-900 shadow-xs'
                }`}
              >
                <summary className="list-none cursor-pointer flex items-center justify-between gap-2 min-h-[40px] text-xs sm:text-sm font-extrabold">
                  <span>
                    {isAdaMode
                      ? `More Situations, ADA, Medical & Observer Cards (${secondaryCards.length})`
                      : `More Situations, Medical & Other Cards (${secondaryCards.length})`}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 shrink-0 transition-transform group-open:rotate-180 ${
                      highContrast ? 'text-yellow-400' : 'text-slate-500'
                    }`}
                    aria-hidden="true"
                  />
                </summary>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4">
                  {secondaryCards.map((card, index) =>
                    renderCard(card, index, secondaryCards.length, false)
                  )}
                </div>
              </details>
            )}
          </div>
        );
      })()}

      {/* Interactive Questioning & Investigation Stage Checklist */}
      <EncounterChecklist
        stageKey="questioning"
        testId="questioning-checklist"
        title="Stage 1–2 Checklist · Questioning & Investigation"
        subtitle="Check off steps as an encounter unfolds to stay calm and protect your record."
        items={QUESTIONING_CHECKLIST}
        highContrast={highContrast}
        accent="blue"
        defaultOpen={false}
        onToggleSpeak={onToggleSpeak}
      />

      {/* Leading Questions & Statements for Officers (On-Record Accountability) */}
      {accountabilityPrompts.length > 0 && (
        <details
          className={`group rounded-2xl p-4 sm:p-5 border ${
            highContrast
              ? 'bg-neutral-950 border-2 border-yellow-400 text-white'
              : 'bg-white border-slate-200 text-slate-900 shadow-sm'
          }`}
        >
          <summary className="list-none cursor-pointer flex items-center justify-between gap-3 min-h-[40px]">
            <div className="flex items-center gap-2.5 min-w-0">
              <Shield
                className={`w-5 h-5 shrink-0 ${
                  highContrast ? 'text-yellow-400' : 'text-blue-700'
                }`}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-extrabold">{dict.acc_q_heading}</h3>
                <p className={`text-xs truncate ${highContrast ? 'text-yellow-100' : 'text-slate-600'}`}>
                  {dict.acc_q_sub}
                </p>
              </div>
            </div>
            <ChevronDown
              className={`w-4 h-4 shrink-0 transition-transform group-open:rotate-180 ${
                highContrast ? 'text-yellow-400' : 'text-slate-500'
              }`}
              aria-hidden="true"
            />
          </summary>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-4 [&>*:last-child:nth-child(odd)]:md:col-span-2">
            {accountabilityPrompts.map((prompt) => {
              const loc = readingLang !== 'en' ? prompt.i18n?.[readingLang] : undefined;
              const displayTag = loc?.tag || prompt.tag;
              const displayQuestion = loc?.question || prompt.question;
              const displayImpact = loc?.impact || prompt.impact;

              return (
                <article
                  key={prompt.id}
                  className={`rounded-xl p-4 border flex flex-col justify-between gap-3 ${
                    highContrast
                      ? 'border-yellow-400/60 bg-black text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-900'
                  }`}
                >
                  <div className="space-y-2">
                    <div
                      className={`text-[11px] font-extrabold uppercase tracking-wider ${
                        highContrast ? 'text-yellow-400' : 'text-blue-700'
                      }`}
                    >
                      {displayTag}
                    </div>
                    <p className="text-sm font-extrabold leading-snug">
                      &ldquo;{displayQuestion}&rdquo;
                    </p>
                    {readingLang !== 'en' && (
                      <p
                        dir="ltr"
                        className={`text-xs font-semibold ${
                          highContrast ? 'text-yellow-300' : 'text-blue-800'
                        }`}
                      >
                        EN: &ldquo;{prompt.question}&rdquo;
                      </p>
                    )}
                    <p
                      className={`text-xs leading-relaxed ${
                        highContrast ? 'text-yellow-100' : 'text-slate-600'
                      }`}
                    >
                      {displayImpact}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <SpeakPauseButton
                      testId={`prompt-speak-btn-${prompt.id}`}
                      status={getItemPlaybackStatus(playbackSnap, `prompt:${prompt.id}`)}
                      highContrast={highContrast}
                      variant="solid"
                      idleLabel={dict.btn_speak_en}
                      onClick={() => onToggleSpeak(`prompt:${prompt.id}`, prompt.question, true)}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onOpenFullscreen({
                          badge: displayTag,
                          headline: displayQuestion,
                          body: displayImpact,
                          enHeadline: prompt.question,
                          enBody: prompt.impact,
                          legal: prompt.legal,
                          urgent: false,
                          showLawyerHelp: true,
                          attorneyContact: activeProfile.attorney,
                        })
                      }
                      className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                        highContrast
                          ? 'border-yellow-400 text-yellow-300 hover:bg-neutral-900'
                          : 'border-slate-300 bg-white hover:bg-slate-100 text-slate-800'
                      }`}
                    >
                      <Maximize2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{dict.btn_fullscreen}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </details>
      )}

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
