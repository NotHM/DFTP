import React, { useState } from 'react';
import { ArrowRight, Layers, ShieldAlert } from 'lucide-react';
import type { EncounterStageId, LanguageCode } from '../types';
import { ENCOUNTER_STAGES } from '../data/encounterStages';
import { I18N } from '../data/languages';
import { getItemPlaybackStatus, useTtsPlayback } from '../hooks/useTtsPlayback';
import { SpeakPauseButton } from './SpeakPauseButton';

interface EncounterStagesBarProps {
  readingLang?: LanguageCode;
  highContrast: boolean;
  defaultOpenStage?: EncounterStageId | null;
  onToggleSpeak: (cardId: string, text: string, forceEnglish?: boolean) => void;
  onNavigateTarget?: (target: 'questioning' | 'detained' | 'arrested' | 'laws_rights' | 'help') => void;
}

export const EncounterStagesBar: React.FC<EncounterStagesBarProps> = ({
  readingLang = 'en',
  highContrast,
  defaultOpenStage = null,
  onToggleSpeak,
  onNavigateTarget,
}) => {
  const [activeStageId, setActiveStageId] = useState<EncounterStageId | null>(defaultOpenStage);
  const playbackSnap = useTtsPlayback();
  const dict = I18N[readingLang] || I18N.en;

  const selectedStage = ENCOUNTER_STAGES.find((s) => s.id === activeStageId) || null;

  const handleStageClick = (id: EncounterStageId) => {
    setActiveStageId((prev) => (prev === id ? null : id));
  };

  return (
    <div
      data-testid="encounter-stages-guide"
      className={`rounded-2xl p-3.5 sm:p-4 border space-y-3 ${
        highContrast
          ? 'bg-neutral-950 border-2 border-yellow-400 text-white'
          : 'bg-white border-slate-200 text-slate-900 shadow-sm'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Layers
            className={`w-4 h-4 shrink-0 ${highContrast ? 'text-yellow-400' : 'text-blue-700'}`}
            aria-hidden="true"
          />
          <div>
            <h3 className="text-sm sm:text-base font-extrabold leading-snug">
              {dict.stages_heading}
            </h3>
            <p className={`text-xs ${highContrast ? 'text-yellow-100' : 'text-slate-600'}`}>
              {dict.stages_sub}
            </p>
          </div>
        </div>
      </div>

      <div
        role="group"
        aria-label="Police encounter escalation stages"
        className="flex flex-wrap items-center gap-1.5"
      >
        {ENCOUNTER_STAGES.map((stage) => {
          const isOpen = activeStageId === stage.id;
          const isHighUrgency = stage.id === 'detained' || stage.id === 'arrested';
          return (
            <button
              key={stage.id}
              type="button"
              data-testid={`stage-pill-${stage.id}`}
              aria-expanded={isOpen}
              onClick={() => handleStageClick(stage.id)}
              className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-extrabold border whitespace-nowrap transition-colors ${
                highContrast
                  ? isOpen
                    ? 'bg-yellow-400 text-black border-yellow-400'
                    : 'bg-black border-yellow-400/60 text-yellow-200 hover:bg-neutral-900'
                  : isOpen
                    ? isHighUrgency
                      ? 'bg-red-700 text-white border-red-700 shadow-sm'
                      : 'bg-slate-900 text-white border-slate-900 shadow-sm'
                    : isHighUrgency
                      ? 'bg-red-50/70 border-red-200 text-red-900 hover:bg-red-100/70'
                      : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100'
              }`}
            >
              <span
                className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-extrabold ${
                  isOpen
                    ? 'bg-white/20 text-current'
                    : highContrast
                      ? 'bg-yellow-400/20 text-yellow-300'
                      : 'bg-slate-200/80 text-slate-700'
                }`}
              >
                {stage.order}
              </span>
              <span>{stage.title}</span>
            </button>
          );
        })}
      </div>

      {selectedStage && (
        <div
          data-testid={`stage-detail-${selectedStage.id}`}
          className={`rounded-xl p-4 border space-y-3 ${
            highContrast
              ? 'bg-black border-yellow-400 text-yellow-100'
              : selectedStage.id === 'arrested'
                ? 'bg-red-50/80 border-red-300 text-slate-900'
                : 'bg-slate-50 border-slate-200 text-slate-900'
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-0.5">
              <span
                className={`text-[11px] font-extrabold uppercase tracking-wider ${
                  highContrast
                    ? 'text-yellow-400'
                    : selectedStage.id === 'arrested' || selectedStage.id === 'detained'
                      ? 'text-red-700'
                      : 'text-blue-700'
                }`}
              >
                {selectedStage.badge}
              </span>
              <h4 className="text-base sm:text-lg font-extrabold leading-snug">
                {selectedStage.order}. {selectedStage.title}
              </h4>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <SpeakPauseButton
                testId={`stage-speak-btn-${selectedStage.id}`}
                status={getItemPlaybackStatus(playbackSnap, `stage-${selectedStage.id}`)}
                highContrast={highContrast}
                variant="solid"
                idleLabel="Speak Stage Phrase"
                onClick={() =>
                  onToggleSpeak(`stage-${selectedStage.id}`, selectedStage.spokenPhrase, true)
                }
              />

              <SpeakPauseButton
                testId={`stage-explain-btn-${selectedStage.id}`}
                status={getItemPlaybackStatus(playbackSnap, `stage-explain:${selectedStage.id}`)}
                highContrast={highContrast}
                variant="subtle"
                idleLabel="Speak Stage Guide"
                onClick={() =>
                  onToggleSpeak(
                    `stage-explain:${selectedStage.id}`,
                    `${selectedStage.title}. ${selectedStage.badge}. Legal threshold: ${selectedStage.threshold}. ${selectedStage.summary}`,
                    true
                  )
                }
              />

              {onNavigateTarget && (
                <button
                  type="button"
                  onClick={() => onNavigateTarget(selectedStage.targetTab)}
                  className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-colors ${
                    highContrast
                      ? 'border-yellow-400 text-yellow-300 hover:bg-neutral-900'
                      : selectedStage.id === 'arrested'
                        ? 'bg-red-700 hover:bg-red-800 border-red-700 text-white'
                        : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-800'
                  }`}
                >
                  {selectedStage.id === 'arrested' && (
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  )}
                  <span>{selectedStage.targetActionLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <p className={`text-xs sm:text-sm leading-relaxed ${highContrast ? 'text-white' : 'text-slate-700'}`}>
            {selectedStage.summary}
          </p>

          <div
            className={`rounded-xl border divide-y md:divide-y-0 md:divide-x grid grid-cols-1 md:grid-cols-3 text-xs overflow-hidden ${
              highContrast
                ? 'bg-neutral-950 border-yellow-400/50 divide-yellow-400/40'
                : 'bg-white border-slate-200 divide-slate-200'
            }`}
          >
            <div className="p-2.5">
              <div className="font-extrabold uppercase tracking-wide text-[10px] opacity-75">
                {dict.stages_legal_std}
              </div>
              <div className="font-bold mt-0.5 leading-snug">{selectedStage.threshold}</div>
            </div>
            <div className="p-2.5">
              <div className="font-extrabold uppercase tracking-wide text-[10px] opacity-75">
                {dict.stages_can_leave}
              </div>
              <div className="font-bold mt-0.5 leading-snug">{selectedStage.canLeave}</div>
            </div>
            <div className="p-2.5">
              <div className="font-extrabold uppercase tracking-wide text-[10px] opacity-75">
                {dict.stages_id_rule}
              </div>
              <div className="font-bold mt-0.5 leading-snug">{selectedStage.mustIdRule}</div>
            </div>
          </div>

          <ul className="space-y-1.5 text-xs leading-relaxed list-disc ps-4">
            {selectedStage.rules.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>

          <div
            className={`text-[11px] font-semibold pt-1 border-t ${
              highContrast
                ? 'border-yellow-400/40 text-yellow-300'
                : 'border-slate-200 text-slate-600'
            }`}
          >
            Reference: {selectedStage.legalCitation} (Educational information — not legal advice)
          </div>
        </div>
      )}
    </div>
  );
};
