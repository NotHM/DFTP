import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Briefcase,
  Car,
  ChevronDown,
  DoorClosed,
  Footprints,
  Home,
  LayoutGrid,
  Maximize2,
  ShieldAlert,
} from 'lucide-react';
import type {
  ArrestedLocationFix,
  CardScenario,
  EmergencyVaultPublicConfig,
  Flashcard,
  FullscreenModalPayload,
  ImmigrantCard,
  LanguageCode,
  PracticeArea,
  UserProfile,
} from '../types';
import { FLASHCARDS, IMMIGRANT_CARDS, OFFICER_ACCOUNTABILITY_PROMPTS } from '../data/flashcards';
import { DETENTION_CHECKLIST } from '../data/encounterStages';
import { I18N, type I18nKey } from '../data/languages';
import { getItemPlaybackStatus, useTtsPlayback } from '../hooks/useTtsPlayback';
import {
  extractDialablePhone,
  filterCardsByScenario,
  filterFlashcards,
  filterPromptsByScenario,
  isCardVisibleForMode,
} from '../utils/logic';
import { ArrestedProtocolPanel } from './ArrestedProtocolPanel';
import { EncounterChecklist } from './EncounterChecklist';
import { ImmigrantSection } from './ImmigrantSection';
import { SpeakPauseButton } from './SpeakPauseButton';

const DETAINED_SCENARIO_TABS: { id: CardScenario; labelKey: I18nKey; icon: React.ReactNode }[] = [
  { id: 'all', labelKey: 'scenario_all', icon: <LayoutGrid className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> },
  { id: 'car', labelKey: 'scenario_car', icon: <Car className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> },
  { id: 'street', labelKey: 'scenario_street', icon: <Footprints className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> },
  { id: 'home', labelKey: 'scenario_home', icon: <Home className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> },
  { id: 'work', labelKey: 'scenario_work', icon: <Briefcase className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> },
];

interface DetainedSectionProps {
  activeProfile: UserProfile;
  readingLang: LanguageCode;
  highContrast: boolean;
  isOnline: boolean;
  isRecording: boolean;
  elapsedSeconds: number;
  vaultConfig: EmergencyVaultPublicConfig | null;
  isVaultLocked: boolean;
  encryptedCount: number;
  arrestedJumpSeq?: number;
  onOpenFlashcard: (card: Flashcard | ImmigrantCard) => void;
  onOpenPersonalCard: () => void;
  onOpenFullscreen: (payload: FullscreenModalPayload) => void;
  onToggleSpeak: (cardId: string, text: string, forceEnglish?: boolean) => void;
  onStartRecording: () => Promise<void>;
  onFinalizeAndEncryptVault: (params: {
    reason: 'battery_15' | 'manual_arrest';
    locationLog: ArrestedLocationFix[];
  }) => Promise<number>;
  onLockTouchOverlay: () => void;
  onSetupVaultPassword: (password: string) => Promise<boolean>;
  onOpenSettings: () => void;
  onNavigateStageTarget?: (target: 'questioning' | 'detained' | 'arrested' | 'laws_rights' | 'help') => void;
  onNavigateHelp?: (category?: PracticeArea) => void;
  onShowToast: (msg: string) => void;
}

export const DetainedSection: React.FC<DetainedSectionProps> = ({
  activeProfile,
  readingLang,
  highContrast,
  isOnline,
  isRecording,
  elapsedSeconds,
  vaultConfig,
  isVaultLocked,
  encryptedCount,
  arrestedJumpSeq = 0,
  onOpenFlashcard,
  onOpenPersonalCard,
  onOpenFullscreen,
  onToggleSpeak,
  onStartRecording,
  onFinalizeAndEncryptVault,
  onLockTouchOverlay,
  onSetupVaultPassword,
  onOpenSettings,
  onNavigateStageTarget,
  onNavigateHelp,
  onShowToast,
}) => {
  const [subView, setSubView] = useState<'custody' | 'doorstep'>('custody');
  const [scenario, setScenario] = useState<CardScenario>('all');
  const dict = I18N[readingLang] || I18N.en;
  const playbackSnap = useTtsPlayback();
  const isImmigrantMode = activeProfile.mode === 'immigrant_rights';

  useEffect(() => {
    if (arrestedJumpSeq > 0) {
      setSubView('custody');
      window.setTimeout(() => {
        document.getElementById('arrested-protocol-panel')?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    }
  }, [arrestedJumpSeq]);
  const detainedCards = filterCardsByScenario(
    filterFlashcards(FLASHCARDS, 'detained').filter((c) =>
      isCardVisibleForMode(c.id, activeProfile.mode)
    ),
    scenario
  );
  const accountabilityPrompts = filterPromptsByScenario(
    OFFICER_ACCOUNTABILITY_PROMPTS,
    'detained',
    scenario,
    activeProfile.mode
  );
  const immConsularCards = isImmigrantMode
    ? IMMIGRANT_CARDS.filter((c) =>
        ['imm-consulate-diplomat', 'imm-interpreter', 'imm-no-sign'].includes(c.id)
      )
    : [];

  return (
    <section aria-labelledby="detained-heading" className="space-y-5 min-w-0 max-w-full">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div>
          <h2 id="detained-heading" className="text-2xl font-extrabold tracking-tight">
            {dict.detained_title}
          </h2>
          <p className={`text-sm mt-1 ${highContrast ? 'text-yellow-100' : 'text-slate-600'}`}>
            {dict.detained_subtitle}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 w-full lg:w-auto min-w-0 max-w-full">
          <div
            className={`flex items-center gap-1 p-1 rounded-xl border w-full sm:w-auto overflow-x-auto no-scrollbar ${
              highContrast ? 'bg-black border-yellow-400' : 'bg-slate-100 border-slate-200'
            }`}
            role="tablist"
            aria-label="Detention context"
          >
            <button
              type="button"
              role="tab"
              aria-selected={subView === 'custody'}
              onClick={() => setSubView('custody')}
              className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-extrabold whitespace-nowrap transition-colors ${
                highContrast
                  ? subView === 'custody'
                    ? 'bg-yellow-400 text-black'
                    : 'text-yellow-300 hover:bg-neutral-900'
                  : subView === 'custody'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{dict.subview_custody}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subView === 'doorstep'}
              onClick={() => setSubView('doorstep')}
              className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-extrabold whitespace-nowrap transition-colors ${
                highContrast
                  ? subView === 'doorstep'
                    ? 'bg-yellow-400 text-black'
                    : 'text-yellow-300 hover:bg-neutral-900'
                  : subView === 'doorstep'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <DoorClosed className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{dict.subview_doorstep}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenPersonalCard}
            className={`w-full sm:w-auto inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap transition-colors ${
              highContrast
                ? 'bg-yellow-400 text-black hover:bg-yellow-300'
                : 'bg-red-700 hover:bg-red-800 text-white shadow-sm'
            }`}
          >
            <Maximize2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{dict.btn_my_attorney_card}</span>
          </button>
        </div>
      </div>

      {subView === 'custody' ? (
        <div className="space-y-6">
          {/* Berghuis / Edwards STOP TALKING Guardrail Banner */}
          <div
            data-testid="custody-stop-talking-banner"
            role="note"
            className={`rounded-2xl p-4 border-2 flex items-start gap-3 ${
              highContrast
                ? 'bg-neutral-950 border-yellow-400 text-yellow-200'
                : 'bg-red-50 border-red-300 text-red-950'
            }`}
          >
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-xs sm:text-sm font-bold leading-relaxed">
              {dict.custody_berghuis_warning}
            </p>
          </div>

          {isImmigrantMode && (
            <div
              data-testid="detained-immigrant-consular-panel"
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
                    Custodial Immigrant Protections · Consulate, Interpreter &amp; Counsel
                  </div>
                  <p className={`text-xs mt-0.5 ${highContrast ? 'text-yellow-100' : 'text-slate-700'}`}>
                    {activeProfile.preferredLanguage?.trim()
                      ? `Interpreter Language: ${activeProfile.preferredLanguage.trim()} · `
                      : ''}
                    {activeProfile.consulateContact?.trim()
                      ? `Consulate: ${activeProfile.consulateContact.trim()}`
                      : 'Demand Vienna Convention Art. 36 consulate notice, a qualified interpreter, and your lawyer.'}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {activeProfile.consulateContact &&
                    extractDialablePhone(activeProfile.consulateContact) && (
                      <a
                        href={extractDialablePhone(activeProfile.consulateContact) || undefined}
                        className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-extrabold inline-flex items-center ${
                          highContrast
                            ? 'bg-yellow-400 text-black'
                            : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        }`}
                      >
                        Call Consulate
                      </a>
                    )}
                  {onNavigateHelp && (
                    <button
                      type="button"
                      onClick={() => onNavigateHelp('immigration')}
                      className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-extrabold ${
                        highContrast
                          ? 'bg-yellow-400 text-black'
                          : 'bg-red-700 hover:bg-red-800 text-white'
                      }`}
                    >
                      Immigration Lawyers
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                {immConsularCards.map((card) => {
                  const localized =
                    readingLang !== 'en' && card.i18n && card.i18n[readingLang]
                      ? card.i18n[readingLang]
                      : null;
                  const spokenText = `${card.headline}. ${card.body}`;
                  const speakStatus = getItemPlaybackStatus(playbackSnap, `imm:${card.id}`);
                  return (
                    <div
                      key={card.id}
                      className={`rounded-xl p-3 border flex flex-col justify-between gap-2 ${
                        highContrast
                          ? 'bg-black border-yellow-400/70 text-white'
                          : 'bg-white border-red-200 text-slate-900'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onOpenFlashcard(card)}
                        className="text-start space-y-1 min-h-[44px]"
                      >
                        <div
                          className={`text-[10px] font-extrabold uppercase tracking-wider ${
                            highContrast ? 'text-yellow-400' : 'text-red-700'
                          }`}
                        >
                          {card.badge}
                        </div>
                        <div className="text-xs font-extrabold leading-snug">
                          {localized ? localized.headline : card.headline}
                        </div>
                      </button>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <SpeakPauseButton
                          testId={`detained-imm-speak-${card.id}`}
                          status={speakStatus}
                          highContrast={highContrast}
                          variant="solid"
                          idleLabel={dict.btn_speak_en}
                          onClick={() => onToggleSpeak(`imm:${card.id}`, spokenText, true)}
                        />
                        <button
                          type="button"
                          onClick={() => onOpenFlashcard(card)}
                          className={`min-h-[40px] px-2.5 py-1.5 rounded-xl text-xs font-bold border ${
                            highContrast
                              ? 'border-yellow-400 text-yellow-300'
                              : 'border-red-200 bg-red-50 hover:bg-red-100 text-red-900'
                          }`}
                        >
                          {dict.btn_fullscreen}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <ArrestedProtocolPanel
            activeProfile={activeProfile}
            highContrast={highContrast}
            isOnline={isOnline}
            isRecording={isRecording}
            elapsedSeconds={elapsedSeconds}
            vaultConfig={vaultConfig}
            isVaultLocked={isVaultLocked}
            encryptedCount={encryptedCount}
            onStartRecording={onStartRecording}
            onFinalizeAndEncryptVault={onFinalizeAndEncryptVault}
            onLockTouchOverlay={onLockTouchOverlay}
            onSetupVaultPassword={onSetupVaultPassword}
            onOpenSettings={onOpenSettings}
            onToggleSpeak={onToggleSpeak}
            onShowToast={onShowToast}
          />

          <div
            role="tablist"
            aria-label="Detained scenario subviews"
            className={`flex items-center gap-1.5 p-1.5 rounded-2xl border overflow-x-auto no-scrollbar snap-x [&>button]:shrink-0 [&>button]:snap-start ${
              highContrast ? 'bg-black border-yellow-400' : 'bg-slate-100 border-slate-200'
            }`}
          >
            {DETAINED_SCENARIO_TABS.map((tab) => {
              const isSelected = scenario === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  data-testid={`detained-scenario-${tab.id}`}
                  onClick={() => setScenario(tab.id)}
                  className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition-colors ${
                    highContrast
                      ? isSelected
                        ? 'bg-yellow-400 text-black'
                        : 'text-yellow-200 hover:bg-neutral-900'
                      : isSelected
                        ? 'bg-white text-red-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.icon}
                  <span>{dict[tab.labelKey]}</span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {detainedCards.map((card, index) => {
              const localized =
                readingLang !== 'en' && card.i18n && card.i18n[readingLang]
                  ? card.i18n[readingLang]
                  : null;
              const displayHeadline = localized ? localized.headline : card.headline;
              const displayBody = localized ? localized.body : card.body;
              const spokenText = `${card.headline}. ${card.body}`;
              const speakStatus = getItemPlaybackStatus(playbackSnap, `card:${card.id}`);
              const isFeatured = index === 0 && detainedCards.length >= 2;
              const accentBorder =
                card.accent === 'red'
                  ? 'border-s-4 border-s-red-600'
                  : card.accent === 'blue'
                    ? 'border-s-4 border-s-blue-600'
                    : 'border-s-4 border-s-amber-500';

              return (
                <article
                  key={card.id}
                  data-testid={`detained-card-${card.id}`}
                  className={`rounded-2xl p-4 sm:p-5 transition-all flex flex-col justify-between gap-3.5 border ${
                    isFeatured ? 'md:col-span-2' : ''
                  } ${
                    highContrast
                      ? 'bg-neutral-950 border-2 border-yellow-400 text-white hover:bg-neutral-900'
                      : `bg-white border-slate-200 ${accentBorder} text-slate-900 hover:border-slate-300 hover:shadow-md`
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onOpenFlashcard(card)}
                    className="text-start space-y-1.5 w-full min-h-[44px] focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600 rounded-xl"
                  >
                    <span
                      className={`inline-block text-xs font-bold uppercase tracking-wider ${
                        highContrast
                          ? 'text-yellow-400'
                          : card.accent === 'red'
                            ? 'text-red-700'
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
                          : 'border-red-200 bg-red-50 hover:bg-red-100 text-red-800'
                      }`}
                    >
                      <span>{dict.btn_hold_fullscreen}</span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          <EncounterChecklist
            stageKey="detained"
            testId="detained-checklist"
            title="Stage 3–5 Checklist · Detained, Arrested & Charged"
            subtitle="Track counsel invocation, paperwork refusal, jail-call silence, and emergency device lockdown."
            items={DETENTION_CHECKLIST}
            highContrast={highContrast}
            accent="red"
            defaultOpen={false}
            onToggleSpeak={onToggleSpeak}
          />

          <details
            className={`group rounded-2xl p-4 sm:p-5 border ${
              highContrast
                ? 'bg-neutral-950 border-2 border-yellow-400 text-white'
                : 'bg-white border-slate-200 text-slate-900 shadow-sm'
            }`}
          >
            <summary className="list-none cursor-pointer flex items-center justify-between gap-3 min-h-[40px]">
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-extrabold">{dict.acc_d_heading}</h3>
                <p className={`text-xs truncate ${highContrast ? 'text-yellow-100' : 'text-slate-600'}`}>
                  {dict.acc_d_sub}
                </p>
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
                          highContrast ? 'text-yellow-400' : 'text-red-700'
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
                            urgent: true,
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

          <p
            data-testid="upl-notice"
            className={`text-xs leading-relaxed text-center px-2 ${
              highContrast ? 'text-yellow-200' : 'text-slate-500'
            }`}
          >
            {dict.upl_short_notice}
          </p>
        </div>
      ) : (
        <ImmigrantSection
          activeProfile={activeProfile}
          readingLang={readingLang}
          highContrast={highContrast}
          onOpenImmigrantCard={onOpenFlashcard}
          onOpenPersonalCard={onOpenPersonalCard}
          onOpenSettings={onOpenSettings}
          onFindImmigrationLawyer={onNavigateHelp ? () => onNavigateHelp('immigration') : undefined}
          onToggleSpeak={onToggleSpeak}
          onShowToast={onShowToast}
        />
      )}
    </section>
  );
};
