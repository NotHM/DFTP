import crawledCityPoliciesRaw from '../data/crawledCityPolicies.json';
import {
  DETENTION_CHECKLIST,
  ENCOUNTER_STAGES,
  QUESTIONING_CHECKLIST,
} from '../data/encounterStages';
import {
  FLASHCARDS,
  IMMIGRANT_CARDS,
  IMMIGRANT_TTS_PHRASES,
  OFFICER_ACCOUNTABILITY_PROMPTS,
  QUICK_PHRASE_ITEMS,
} from '../data/flashcards';
import { BUILTIN_LAWS, RIGHTS_GUIDES } from '../data/laws';
import { MISCONDUCT_TACTICS } from '../data/misconductTactics';
import { DEFAULT_PROFILES, MODE_METADATA } from '../data/profiles';
import type { CityPolicyCache, UserMode } from '../types';
import {
  buildCityProfileLaws,
  buildPersonalCardContent,
  getProfileStatutoryFocus,
} from './logic';
import { fnv1aVoiceCacheKey, normalizeRawSpeechInput } from './ttsProsody';

export const SETTINGS_TEST_VOICE_PHRASE =
  'I am exercising my Fifth Amendment right to remain silent and requesting an attorney.';

export const DOCUMENT_DISPLAY_SPEAK_PHRASE =
  'I am displaying my stored identification or insurance document on this screen while maintaining sole physical possession of my device. I do not consent to any search of my phone.';

export const ARRESTED_LOCK_OVERLAY_HEADLINE =
  'I AM IN CUSTODY AND INVOKING MY 5TH & 6TH AMENDMENT RIGHTS.';

export const ARRESTED_LOCK_OVERLAY_BODY =
  'I am choosing to remain silent and demand an attorney before any questioning.\n\nI am keeping my device locked and do NOT consent to any search of this phone or its contents (Riley v. California).';

export const ARRESTED_LOCK_OVERLAY_EN_BODY =
  'I am choosing to remain silent and demand an attorney before any questioning. I do NOT consent to any search of this phone (Riley v. California).';

export interface TtsCorpusItem {
  key: string;
  label: string;
  rawText: string;
}

export interface TtsCorpusReport {
  rawCandidateCount: number;
  uniqueCount: number;
  duplicatesRemoved: number;
  items: TtsCorpusItem[];
}

/**
 * Single source of truth for every pre-cached English audio entry shipped with DFTP.
 * Deduplicates across normalized speech text + voice cache key so each unique statement
 * is synthesized once during build and shared across cards, modals, checklists, and guides.
 */
export function collectTtsCorpusReport(): TtsCorpusReport {
  const unique = new Map<string, TtsCorpusItem>();
  let rawCandidateCount = 0;
  const add = (label: string, raw: string) => {
    const normalized = normalizeRawSpeechInput(raw);
    if (!normalized) return;
    rawCandidateCount++;
    const key = fnv1aVoiceCacheKey(normalized, 'auto', 'am_michael');
    if (!unique.has(key)) {
      unique.set(key, { key, label, rawText: normalized });
    }
  };

  for (const card of FLASHCARDS) {
    add(`flashcard:${card.id}`, `${card.headline}. ${card.body}`);
  }
  for (const card of IMMIGRANT_CARDS) {
    add(`imm_card:${card.id}`, `${card.headline}. ${card.body}`);
  }
  for (const [idx, phrase] of IMMIGRANT_TTS_PHRASES.entries()) {
    add(`imm_phrase:${idx}`, phrase.en);
  }
  for (const item of QUICK_PHRASE_ITEMS) {
    add(`quick_phrase:${item.id}`, item.en);
  }
  for (const prompt of OFFICER_ACCOUNTABILITY_PROMPTS) {
    add(`prompt:${prompt.id}`, prompt.question);
    add(`prompt_modal:${prompt.id}`, `${prompt.question}. ${prompt.impact}`);
  }
  for (const stage of ENCOUNTER_STAGES) {
    add(`stage_phrase:${stage.id}`, stage.spokenPhrase);
    add(
      `stage_explain:${stage.id}`,
      `${stage.title}. ${stage.badge}. Legal threshold: ${stage.threshold}. ${stage.summary}`
    );
  }
  for (const item of [...QUESTIONING_CHECKLIST, ...DETENTION_CHECKLIST]) {
    add(`checklist:${item.id}`, `${item.title}. ${item.detail}`);
  }
  for (const tactic of MISCONDUCT_TACTICS) {
    add(`misconduct_speak:${tactic.id}`, tactic.spokenStatement);
  }
  for (const guide of RIGHTS_GUIDES) {
    add(`rights_guide:${guide.id}`, `${guide.title}. ${guide.summary}. ${guide.points.join(' ')}`);
  }
  for (const profile of DEFAULT_PROFILES) {
    const meta = MODE_METADATA[profile.mode];
    const personal = buildPersonalCardContent(profile, meta);
    add(`personal:${profile.id}`, `${personal.headline}. ${personal.body}`);
  }
  add('settings_test_voice', SETTINGS_TEST_VOICE_PHRASE);
  add('document_display_safe', DOCUMENT_DISPLAY_SPEAK_PHRASE);
  add(
    'arrested_lock_overlay',
    `${ARRESTED_LOCK_OVERLAY_HEADLINE} ${ARRESTED_LOCK_OVERLAY_BODY}`
  );
  add(
    'arrested_lock_overlay_en',
    `${ARRESTED_LOCK_OVERLAY_HEADLINE} ${ARRESTED_LOCK_OVERLAY_EN_BODY}`
  );

  for (const mode of [
    'rights_silence',
    'deaf_nonverbal',
    'immigrant_rights',
    'ally_observer',
  ] as UserMode[]) {
    const focus = getProfileStatutoryFocus(mode);
    add(
      `profile_focus:${mode}`,
      `Citation: ${focus.profileCitation.citation}. ${focus.profileCitation.quote}`
    );
  }

  for (const law of BUILTIN_LAWS) {
    add(`builtin_law:${law.id}`, `Citation: ${law.citation}. ${law.quote}`);
  }

  const cityCache = crawledCityPoliciesRaw as unknown as CityPolicyCache;
  for (const cityRec of Object.values(cityCache.cities || {})) {
    for (const cit of cityRec.citations || []) {
      add(`city_citation:${cityRec.key}:${cit.id}`, `Citation: ${cit.citation}. ${cit.quote}`);
    }
    for (const profile of DEFAULT_PROFILES) {
      const visible = buildCityProfileLaws({
        cityRecord: cityRec,
        builtinLaws: BUILTIN_LAWS,
        customLaws: [],
        profileMode: profile.mode,
        topic: 'all',
      });
      for (const law of visible) {
        add(`city_law:${cityRec.key}:${law.id}`, `Citation: ${law.citation}. ${law.quote}`);
      }
    }
  }

  const items = Array.from(unique.values());
  return {
    rawCandidateCount,
    uniqueCount: items.length,
    duplicatesRemoved: Math.max(0, rawCandidateCount - items.length),
    items,
  };
}

export function collectRequiredTtsCorpus(): TtsCorpusItem[] {
  return collectTtsCorpusReport().items;
}
