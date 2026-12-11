import React, { useEffect, useState } from 'react';
import { CheckSquare, ChevronDown, RotateCcw } from 'lucide-react';
import type { EncounterChecklistItem } from '../types';
import { getItemPlaybackStatus, useTtsPlayback } from '../hooks/useTtsPlayback';
import { SpeakPauseButton } from './SpeakPauseButton';

const CHECKLIST_STORAGE_KEY = 'dftp_checklist_state_v1';

interface EncounterChecklistProps {
  stageKey: 'questioning' | 'detained';
  title: string;
  subtitle: string;
  items: EncounterChecklistItem[];
  highContrast: boolean;
  accent?: 'blue' | 'red';
  defaultOpen?: boolean;
  testId?: string;
  onToggleSpeak?: (cardId: string, text: string, forceEnglish?: boolean) => void;
}

function loadCheckedIds(stageKey: string): string[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(CHECKLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Record<string, string[]>;
    const list = parsed?.[stageKey];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function saveCheckedIds(stageKey: string, ids: string[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const raw = localStorage.getItem(CHECKLIST_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, string[]>) : {};
    const next = { ...(parsed || {}), [stageKey]: ids };
    localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

export const EncounterChecklist: React.FC<EncounterChecklistProps> = ({
  stageKey,
  title,
  subtitle,
  items,
  highContrast,
  accent = 'blue',
  defaultOpen = true,
  testId,
  onToggleSpeak,
}) => {
  const [checkedIds, setCheckedIds] = useState<string[]>(() => loadCheckedIds(stageKey));
  const playbackSnap = useTtsPlayback();

  useEffect(() => {
    saveCheckedIds(stageKey, checkedIds);
  }, [stageKey, checkedIds]);

  const completedCount = items.filter((item) => checkedIds.includes(item.id)).length;
  const pct = items.length > 0 ? Math.round((completedCount / items.length) * 100) : 0;

  const toggleItem = (id: string, checked: boolean) => {
    setCheckedIds((prev) =>
      checked ? (prev.includes(id) ? prev : [...prev, id]) : prev.filter((x) => x !== id)
    );
  };

  const resetChecklist = () => {
    setCheckedIds([]);
  };

  const progressBarColor = highContrast
    ? 'bg-yellow-400'
    : accent === 'red'
      ? 'bg-red-600'
      : 'bg-blue-700';

  return (
    <details
      open={defaultOpen}
      data-testid={testId || `${stageKey}-checklist`}
      className={`group rounded-2xl p-4 sm:p-5 border ${
        highContrast
          ? 'bg-neutral-950 border-2 border-yellow-400 text-white'
          : 'bg-white border-slate-200 text-slate-900 shadow-sm'
      }`}
    >
      <summary className="list-none cursor-pointer flex items-center justify-between gap-2.5 min-h-[40px]">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <CheckSquare
            className={`w-4 h-4 shrink-0 ${
              highContrast
                ? 'text-yellow-400'
                : accent === 'red'
                  ? 'text-red-700'
                  : 'text-blue-700'
            }`}
            aria-hidden="true"
          />
          <h3 className="text-sm sm:text-base font-extrabold">{title}</h3>
          <span
            className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold tabular-nums ${
              highContrast
                ? 'bg-yellow-400 text-black'
                : accent === 'red'
                  ? 'bg-red-50 text-red-800 border border-red-200'
                  : 'bg-blue-50 text-blue-800 border border-blue-200'
            }`}
          >
            {completedCount}/{items.length} Done
          </span>
        </div>
        <ChevronDown
          className={`w-4 h-4 shrink-0 transition-transform group-open:rotate-180 ${
            highContrast ? 'text-yellow-400' : 'text-slate-500'
          }`}
          aria-hidden="true"
        />
      </summary>

      <div className="space-y-3 pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className={`text-xs leading-relaxed ${highContrast ? 'text-yellow-100' : 'text-slate-600'}`}>
            {subtitle}
          </p>
          <button
            type="button"
            onClick={resetChecklist}
            disabled={completedCount === 0}
            className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors disabled:opacity-50 shrink-0 ${
              highContrast
                ? 'border-yellow-400 bg-black text-yellow-300 hover:bg-neutral-900'
                : 'border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>

        <div
          aria-hidden="true"
          className={`h-1.5 w-full rounded-full overflow-hidden ${
            highContrast ? 'bg-neutral-800' : 'bg-slate-100'
          }`}
        >
          <div
            className={`h-full transition-all duration-300 ${progressBarColor}`}
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {items.map((item) => {
            const checked = checkedIds.includes(item.id);
            return (
              <div
                key={item.id}
                className={`flex items-start justify-between gap-2.5 p-3 rounded-xl border transition-colors ${
                  highContrast
                    ? checked
                      ? 'border-yellow-400 bg-neutral-900 text-yellow-200'
                      : 'border-yellow-400/40 bg-black text-white hover:bg-neutral-900'
                    : checked
                      ? accent === 'red'
                        ? 'border-red-500 bg-red-50/70 text-slate-900'
                        : 'border-blue-600 bg-blue-50/70 text-slate-900'
                      : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-900'
                }`}
              >
                <label className="flex items-start gap-2.5 min-h-[44px] min-w-0 flex-1 cursor-pointer">
                  <input
                    type="checkbox"
                    data-testid={`checklist-item-${item.id}`}
                    checked={checked}
                    onChange={(e) => toggleItem(item.id, e.target.checked)}
                    className="mt-0.5 w-5 h-5 rounded text-blue-700 focus:ring-blue-600 shrink-0"
                  />
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`text-xs sm:text-sm font-extrabold leading-snug ${
                          checked ? 'line-through opacity-75' : ''
                        }`}
                      >
                        {item.title}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide ${
                          highContrast
                            ? 'bg-yellow-400/20 text-yellow-300'
                            : 'bg-slate-200/80 text-slate-700'
                        }`}
                      >
                        {item.legalTag}
                      </span>
                    </div>
                    <p
                      className={`text-xs leading-relaxed ${
                        highContrast ? 'text-yellow-100' : 'text-slate-600'
                      }`}
                    >
                      {item.detail}
                    </p>
                  </div>
                </label>

                {onToggleSpeak && (
                  <div className="shrink-0">
                    <SpeakPauseButton
                      testId={`checklist-speak-btn-${item.id}`}
                      status={getItemPlaybackStatus(playbackSnap, `chk:${item.id}`)}
                      highContrast={highContrast}
                      variant="subtle"
                      idleLabel="Speak"
                      onClick={() =>
                        onToggleSpeak(`chk:${item.id}`, `${item.title}. ${item.detail}`, true)
                      }
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </details>
  );
};
