import React, { useState } from 'react';
import { Check, ChevronDown, FileText, Search, X } from 'lucide-react';
import type { LanguageCode } from '../types';
import { RIGHTS_GUIDES } from '../data/laws';
import { I18N } from '../data/languages';
import { getItemPlaybackStatus, useTtsPlayback } from '../hooks/useTtsPlayback';
import { filterRightsGuides } from '../utils/logic';
import { SpeakPauseButton } from './SpeakPauseButton';

interface RightsSectionProps {
  readingLang: LanguageCode;
  highContrast: boolean;
  onToggleSpeak?: (cardId: string, textOrSegments: string | string[], forceEnglish?: boolean) => void;
}

export const RightsSection: React.FC<RightsSectionProps> = ({
  readingLang,
  highContrast,
  onToggleSpeak,
}) => {
  const [query, setQuery] = useState('');
  const dict = I18N[readingLang] || I18N.en;
  const playbackSnap = useTtsPlayback();
  const filtered = filterRightsGuides(RIGHTS_GUIDES, query);

  return (
    <section aria-labelledby="rights-heading" className="space-y-5">
      <div>
        <h2 id="rights-heading" className="text-2xl font-extrabold tracking-tight">
          {dict.rights_title}
        </h2>
        <p className={`text-sm mt-1 ${highContrast ? 'text-yellow-100' : 'text-slate-600'}`}>
          {dict.rights_subtitle}
        </p>
      </div>

      <div className="relative">
        <Search
          className={`w-5 h-5 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${
            highContrast ? 'text-yellow-400' : 'text-slate-400'
          }`}
          aria-hidden="true"
        />
        <label htmlFor="rights-search" className="sr-only">
          Search legal rights guides
        </label>
        <input
          id="rights-search"
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search rights (e.g., phone, warrant, stop-and-id, checkpoint, minor, sensory, VRI, recording)..."
          className={`w-full min-h-[44px] ps-11 ${query ? 'pe-12' : 'pe-4'} py-3 rounded-xl border text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-600 ${
            highContrast
              ? 'bg-neutral-950 border-yellow-400 text-yellow-200 placeholder:text-yellow-500/60'
              : 'bg-white border-slate-300 text-slate-900 shadow-sm'
          }`}
        />
        {query.trim().length > 0 && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Clear rights search"
            className={`absolute end-1.5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-lg ${
              highContrast
                ? 'text-yellow-300 hover:bg-neutral-900'
                : 'text-slate-500 hover:bg-slate-100'
            }`}
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div
            className={`rounded-2xl p-6 text-center text-sm font-medium border ${
              highContrast
                ? 'bg-neutral-950 border-yellow-400 text-yellow-200'
                : 'bg-white border-slate-200 text-slate-500'
            }`}
          >
            No rights guides matched &ldquo;{query}&rdquo;. Try &ldquo;phone&rdquo;,
            &ldquo;silence&rdquo;, &ldquo;checkpoint&rdquo;, &ldquo;minor&rdquo;,
            &ldquo;sensory&rdquo;, &ldquo;interpreter&rdquo;, or &ldquo;recording&rdquo;.
          </div>
        ) : (
          filtered.map((guide, index) => {
            const loc = readingLang !== 'en' ? guide.i18n?.[readingLang] : undefined;
            const displayTitle = loc?.title || guide.title;
            const displayTag = loc?.tag || guide.tag;
            const displaySummary = loc?.summary || guide.summary;
            const displayPoints = loc?.points && loc.points.length > 0 ? loc.points : guide.points;

            return (
              <details
                key={guide.id}
                open={index === 0 || query.trim().length > 0}
                className={`group rounded-2xl border overflow-hidden ${
                  highContrast
                    ? 'bg-neutral-950 border-2 border-yellow-400 text-white'
                    : 'bg-white border-slate-200 text-slate-900 shadow-sm'
                }`}
              >
                <summary className="cursor-pointer list-none min-h-[44px] p-4 sm:p-5 flex items-start justify-between gap-3 select-none">
                  <div className="space-y-1">
                    <span
                      className={`text-xs font-extrabold uppercase tracking-wider ${
                        highContrast ? 'text-yellow-400' : 'text-blue-700'
                      }`}
                    >
                      {displayTag}
                    </span>
                    <h3 className="text-base sm:text-lg font-extrabold leading-snug">
                      {displayTitle}
                    </h3>
                    <p className={`text-xs sm:text-sm ${highContrast ? 'text-yellow-100' : 'text-slate-600'}`}>
                      {displaySummary}
                    </p>
                  </div>

                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-transform group-open:rotate-180 ${
                      highContrast ? 'bg-yellow-400/20 text-yellow-300' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    <ChevronDown className="w-5 h-5" aria-hidden="true" />
                  </div>
                </summary>

                <div
                  className={`px-4 sm:px-5 pb-4 sm:pb-5 pt-3 border-t space-y-3 ${
                    highContrast ? 'border-yellow-400/30' : 'border-slate-100'
                  }`}
                >
                  {onToggleSpeak && (
                    <div className="flex items-center justify-between gap-2">
                      <SpeakPauseButton
                        testId={`rights-speak-btn-${guide.id}`}
                        status={getItemPlaybackStatus(playbackSnap, `rights:${guide.id}`)}
                        highContrast={highContrast}
                        variant="solid"
                        idleLabel="Speak Guide (EN)"
                        onClick={() =>
                          onToggleSpeak(
                            `rights:${guide.id}`,
                            `${guide.title}. ${guide.summary}. ${guide.points.join(' ')}`,
                            true
                          )
                        }
                      />
                    </div>
                  )}
                  <ul
                    className={`grid grid-cols-1 md:grid-cols-2 gap-3 text-xs sm:text-sm leading-relaxed ${
                      highContrast ? 'text-white' : 'text-slate-700'
                    }`}
                  >
                    {displayPoints.map((pt, i) => (
                      <li key={i} className="flex items-start gap-2.5">
                        <Check
                          className={`w-4 h-4 shrink-0 mt-0.5 ${
                            highContrast ? 'text-yellow-400' : 'text-blue-700'
                          }`}
                          aria-hidden="true"
                        />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </details>
            );
          })
        )}
      </div>

      <div
        className={`rounded-2xl p-4 sm:p-5 space-y-2.5 ${
          highContrast
            ? 'bg-neutral-950 border-2 border-yellow-400 text-white'
            : 'bg-slate-900 text-white'
        }`}
      >
        <h3 className="text-base sm:text-lg font-extrabold flex items-center gap-2">
          <FileText className="w-5 h-5 text-amber-400 shrink-0" aria-hidden="true" />
          <span>If Your Rights Are Violated: Preserve the Record</span>
        </h3>
        <ul
          className={`text-xs sm:text-sm space-y-1.5 list-disc ps-5 ${
            highContrast ? 'text-yellow-100' : 'text-slate-200'
          }`}
        >
          <li>
            <strong>Preserve evidence immediately:</strong> Record date, time, location, agency name,
            officer badge numbers, patrol vehicle numbers, and witness contact details.
          </li>
          <li>
            <strong>Do not physically resist:</strong> Even if a detention or order appears unlawful,
            state your non-consent clearly (visually or verbally) and challenge violations later through
            counsel or oversight bodies.
          </li>
          <li>
            <strong>Report violations:</strong> File ADA complaints at{' '}
            <a
              href="https://www.ada.gov/file-a-complaint/"
              target="_blank"
              rel="noopener noreferrer"
              className="underline text-amber-300 hover:text-amber-200 font-semibold"
            >
              ada.gov/file-a-complaint
            </a>
            , contact your local Civilian Oversight Board, or consult a civil rights attorney.
          </li>
        </ul>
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
