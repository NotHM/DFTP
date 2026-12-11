import React, { useState } from 'react';
import { BookOpen, Scale } from 'lucide-react';
import type {
  FullscreenModalPayload,
  JurisdictionCode,
  LanguageCode,
  LawCitation,
  LawTopic,
  UserProfile,
} from '../types';
import { I18N } from '../data/languages';
import { LawsSection } from './LawsSection';
import { RightsSection } from './RightsSection';

interface LawsRightsSectionProps {
  readingLang: LanguageCode;
  highContrast: boolean;
  jurisdiction: JurisdictionCode;
  selectedCityKey: string;
  customLaws: LawCitation[];
  activeProfile: UserProfile;
  onChangeJurisdiction: (jur: JurisdictionCode) => void;
  onSelectCityKey: (cityKey: string) => void;
  onAddCustomLaw: (law: LawCitation) => void;
  onRemoveCustomLaw: (id: string) => void;
  onOpenFullscreen: (payload: FullscreenModalPayload) => void;
  onToggleSpeak: (cardId: string, textOrSegments: string | string[], forceEnglish?: boolean) => void;
  onCopy: (text: string, successMsg?: string) => void;
  onShowToast: (msg: string) => void;
}

export const LawsRightsSection: React.FC<LawsRightsSectionProps> = ({
  readingLang,
  highContrast,
  jurisdiction,
  selectedCityKey,
  customLaws,
  activeProfile,
  onChangeJurisdiction,
  onSelectCityKey,
  onAddCustomLaw,
  onRemoveCustomLaw,
  onOpenFullscreen,
  onToggleSpeak,
  onCopy,
  onShowToast,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'laws' | 'rights'>('laws');
  const [topic, setTopic] = useState<'all' | LawTopic>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [incidentLocation, setIncidentLocation] = useState('');
  const [incidentBadge, setIncidentBadge] = useState('');
  const dict = I18N[readingLang] || I18N.en;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className={`grid grid-cols-2 w-full sm:w-auto sm:inline-flex items-center gap-1 p-1 rounded-xl border ${
            highContrast ? 'bg-black border-yellow-400' : 'bg-slate-100 border-slate-200'
          }`}
          role="tablist"
          aria-label="Laws and Rights sub-views"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === 'laws'}
            onClick={() => setActiveSubTab('laws')}
            className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-extrabold whitespace-nowrap transition-colors ${
              highContrast
                ? activeSubTab === 'laws'
                  ? 'bg-yellow-400 text-black'
                  : 'text-yellow-300 hover:bg-neutral-900'
                : activeSubTab === 'laws'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Scale className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{dict.tab_use_of_force}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === 'rights'}
            onClick={() => setActiveSubTab('rights')}
            className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-extrabold whitespace-nowrap transition-colors ${
              highContrast
                ? activeSubTab === 'rights'
                  ? 'bg-yellow-400 text-black'
                  : 'text-yellow-300 hover:bg-neutral-900'
                : activeSubTab === 'rights'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{dict.tab_know_rights}</span>
          </button>
        </div>
      </div>

      {activeSubTab === 'laws' ? (
        <LawsSection
          readingLang={readingLang}
          highContrast={highContrast}
          jurisdiction={jurisdiction}
          selectedCityKey={selectedCityKey}
          customLaws={customLaws}
          activeProfile={activeProfile}
          topic={topic}
          selectedIds={selectedIds}
          incidentLocation={incidentLocation}
          incidentBadge={incidentBadge}
          onChangeTopic={setTopic}
          onChangeSelectedIds={setSelectedIds}
          onChangeIncidentLocation={setIncidentLocation}
          onChangeIncidentBadge={setIncidentBadge}
          onChangeJurisdiction={onChangeJurisdiction}
          onSelectCityKey={onSelectCityKey}
          onAddCustomLaw={onAddCustomLaw}
          onRemoveCustomLaw={onRemoveCustomLaw}
          onOpenFullscreen={onOpenFullscreen}
          onToggleSpeak={onToggleSpeak}
          onCopy={onCopy}
          onShowToast={onShowToast}
        />
      ) : (
        <RightsSection
          readingLang={readingLang}
          highContrast={highContrast}
          onToggleSpeak={onToggleSpeak}
        />
      )}
    </div>
  );
};
