import type {
  AccountabilityPrompt,
  CameraFacing,
  CardCategory,
  CardScenario,
  CityPolicyRecord,
  DoorstepWarrantStatus,
  Flashcard,
  FullscreenModalPayload,
  JurisdictionCode,
  LanguageCode,
  LawCitation,
  LawTopic,
  LawyerCategory,
  ModeMetadata,
  NonEmergencyInfo,
  RecordedEvidence,
  RightsGuide,
  UserMode,
  UserProfile,
  WarrantInspectionState,
  WarrantScopeType,
} from '../types.ts';
import { LANGUAGES } from '../data/languages.ts';

export const DEAF_ADA_MODES: ReadonlySet<UserMode> = new Set([
  'deaf_nonverbal',
  'deaf',
  'hoh',
  'nonverbal',
  'deafblind',
]);

export function isDeafOrAdaMode(mode: UserMode): boolean {
  return DEAF_ADA_MODES.has(mode);
}

export const DEAF_ONLY_CARD_IDS: ReadonlySet<string> = new Set(['deaf-ada-stop']);

export function isCardVisibleForMode(cardId: string, mode: UserMode): boolean {
  if (DEAF_ONLY_CARD_IDS.has(cardId)) {
    return isDeafOrAdaMode(mode);
  }
  return true;
}

export function filterFlashcards(
  cards: Flashcard[],
  category: 'all' | CardCategory,
  searchQuery = ''
): Flashcard[] {
  const q = searchQuery.trim().toLowerCase();
  return cards.filter((card) => {
    const matchesCat = category === 'all' || card.category === category;
    if (!matchesCat) return false;
    if (!q) return true;
    return `${card.badge} ${card.headline} ${card.body} ${card.legal}`.toLowerCase().includes(q);
  });
}

export function filterCardsByScenario<T extends { scenarios?: Exclude<CardScenario, 'all'>[] }>(
  cards: T[],
  scenario: CardScenario
): T[] {
  if (scenario === 'all') return cards;
  return cards.filter((c) => !c.scenarios || c.scenarios.includes(scenario));
}

export function filterPromptsByScenario(
  prompts: AccountabilityPrompt[],
  context: 'questioning' | 'detained',
  scenario: CardScenario = 'all',
  activeMode?: UserMode
): AccountabilityPrompt[] {
  return prompts.filter((p) => {
    if (p.context !== context) return false;
    if (p.onlyModes && p.onlyModes.length > 0 && (!activeMode || !p.onlyModes.includes(activeMode))) {
      return false;
    }
    if (scenario === 'all') return true;
    return !p.scenarios || p.scenarios.includes(scenario);
  });
}

export function mapStateToLegacyJurisdiction(stateCode: string): JurisdictionCode {
  switch (stateCode.toUpperCase()) {
    case 'AZ':
      return 'az_tempe';
    case 'CA':
      return 'ca';
    case 'NY':
      return 'ny';
    case 'TX':
      return 'tx';
    default:
      return 'federal';
  }
}

export function resolveCityPolicyForContext(params: {
  cityKey?: string;
  lat?: number;
  lon?: number;
  locationLabel?: string;
  cityPolicies: Record<string, CityPolicyRecord>;
}): CityPolicyRecord | null {
  const allCities = Object.values(params.cityPolicies || {});
  if (allCities.length === 0) return null;

  // 1. Explicit GPS coordinates -> closest metro / state capital
  if (
    typeof params.lat === 'number' &&
    typeof params.lon === 'number' &&
    Number.isFinite(params.lat) &&
    Number.isFinite(params.lon)
  ) {
    const ranked = allCities
      .map((city) => ({
        city,
        dist: haversineMiles(params.lat as number, params.lon as number, city.lat, city.lon),
      }))
      .sort((a, b) => a.dist - b.dist);
    if (ranked[0]) {
      return ranked[0].city;
    }
  }

  // 2. Explicit city/location label string (e.g., "Scottsdale, AZ" or "Sacramento, CA")
  if (params.locationLabel && params.locationLabel.trim()) {
    const hay = params.locationLabel.trim().toLowerCase();
    const stateCode = findUsStateCode(params.locationLabel);
    const byName = allCities.find((c) => {
      const cityLower = c.cityName.toLowerCase();
      return hay.includes(cityLower) && (!stateCode || c.stateCode === stateCode);
    });
    if (byName) return byName;

    if (stateCode) {
      const stateDefault =
        allCities.find((c) => c.stateCode === stateCode && c.isStateCapital) ||
        allCities.find((c) => c.stateCode === stateCode);
      if (stateDefault) return stateDefault;
    }
  }

  // 3. Selected city key
  if (params.cityKey && params.cityPolicies[params.cityKey]) {
    return params.cityPolicies[params.cityKey];
  }

  // 4. Default to Arizona (Phoenix)
  return params.cityPolicies['az_phoenix'] || allCities[0];
}

export function getProfileStatutoryFocus(mode: UserMode): {
  title: string;
  summary: string;
  priorityTopics: LawTopic[];
  profileCitation: LawCitation;
} {
  switch (mode) {
    case 'deaf_nonverbal':
    case 'deaf':
    case 'hoh':
    case 'nonverbal':
    case 'deafblind':
      return {
        title: 'Disability & Effective Communication Adaptation Active',
        summary:
          'Prioritizing ADA Title II effective communication mandates, Section 504, and visual/written police compliance protections for your selected locality.',
        priorityTopics: ['ada', 'force', 'intervene', 'privacy'],
        profileCitation: {
          id: 'profile-ada-focus',
          jurisdiction: 'federal',
          topic: 'ada',
          citation: 'Profile Adaptation · 28 C.F.R. § 35.160 (ADA Effective Communication)',
          title: 'Mandatory Disability Accommodation During Police Contact',
          quote:
            'Law enforcement agencies must ensure communication with people who are deaf, hard of hearing, or non-verbal is as effective as communication with others—giving primary consideration to the individual’s communication aid and never punishing silence or communication barriers as noncompliance.',
          quoteType: 'paraphrased_summary',
        },
      };
    case 'immigrant_rights':
      return {
        title: 'Interpreter, Consulate (VCCR Art. 36) & Doorstep Warrant Adaptation Active',
        summary:
          'Prioritizing qualified spoken-language interpreter requests, immediate consulate or diplomatic representative notification (Vienna Convention Art. 36), immigration defense counsel access, and judicial warrant rules.',
        priorityTopics: ['privacy', 'force', 'intervene', 'ada'],
        profileCitation: {
          id: 'profile-doorstep-focus',
          jurisdiction: 'federal',
          topic: 'privacy',
          citation: 'Profile Adaptation · VCCR Art. 36, 8 C.F.R. § 236.1(e) & Payton v. New York',
          title: 'Consular Notification, Qualified Interpreter, Counsel & Judicial Warrant Rule',
          quote:
            'Every person in the United States holds 4th and 5th Amendment rights regardless of status. Under Vienna Convention Art. 36 and 8 C.F.R. § 236.1(e), detained foreign nationals have the right to prompt notification and private communication with their consulate, a qualified interpreter, and legal counsel. Officers may not enter a home without a judge-signed judicial warrant.',
          quoteType: 'paraphrased_summary',
        },
      };
    case 'rights_silence':
      return {
        title: '5th Amendment Silence & Local Force Accountability Active',
        summary:
          'Prioritizing municipal Use of Force General Orders, state use-of-force statutes, Duty to Intervene rules, and device search protections.',
        priorityTopics: ['force', 'intervene', 'privacy', 'ada'],
        profileCitation: {
          id: 'profile-silence-focus',
          jurisdiction: 'federal',
          topic: 'privacy',
          citation: 'Profile Adaptation · Berghuis v. Thompkins & Terry v. Ohio',
          title: 'Unambiguous Silence, Stop Limits & Device Possession',
          quote:
            'Once a person unambiguously invokes the 5th Amendment right to remain silent and requests counsel, custodial interrogation must cease. Refusal to answer questions or consent to a phone search cannot create probable cause.',
          quoteType: 'paraphrased_summary',
        },
      };
    case 'ally_observer':
    default:
      return {
        title: '1st Amendment Legal Observer & Intervention Adaptation Active',
        summary:
          'Prioritizing 1st Amendment public police recording rights, safe-distance observation rules, and municipal Officer Duty to Intervene policies.',
        priorityTopics: ['privacy', 'intervene', 'force', 'ada'],
        profileCitation: {
          id: 'profile-observer-focus',
          jurisdiction: 'federal',
          topic: 'privacy',
          citation: 'Profile Adaptation · Glik v. Cunniffe, 655 F.3d 78 (1st Amend.)',
          title: 'Lawful Peaceful Recording & Non-Interference Standard',
          quote:
            'Recording police officers performing official duties in public from a safe distance without physical interference is clearly established First Amendment activity across federal circuits; officers may not order deletion or threaten retaliatory arrest.',
          quoteType: 'paraphrased_summary',
        },
      };
  }
}

export function buildCityProfileLaws(params: {
  cityRecord: CityPolicyRecord | null;
  builtinLaws: LawCitation[];
  customLaws: LawCitation[];
  profileMode: UserMode;
  topic: 'all' | LawTopic;
}): LawCitation[] {
  const { cityRecord, builtinLaws, customLaws, profileMode, topic } = params;
  const legacyJur = cityRecord ? mapStateToLegacyJurisdiction(cityRecord.stateCode) : 'az_tempe';
  const focus = getProfileStatutoryFocus(profileMode);

  const cityCitations: LawCitation[] = cityRecord
    ? cityRecord.citations.map((c) => ({
        id: c.id,
        jurisdiction: legacyJur,
        topic: c.topic,
        citation: c.citation,
        title: `${cityRecord.cityName}, ${cityRecord.stateCode} · ${c.title}`,
        quote: c.quote,
        quoteType: c.quoteType || 'paraphrased_summary',
      }))
    : [];

  // Keep federal baseline + matching state laws (plus avoid duplicating Phoenix/Tempe order if city citations already cover it)
  const scopedBuiltins = builtinLaws.filter((l) => {
    if (l.jurisdiction === 'federal') return true;
    if (!cityRecord) return l.jurisdiction === 'az_tempe';
    if (cityRecord.stateCode === 'AZ' && l.jurisdiction === 'az_tempe') {
      // Only include generic AZ laws if not already represented by exact city citations
      return !cityCitations.some((cc) => cc.citation.includes('A.R.S.') && l.citation.includes('A.R.S.'));
    }
    return l.jurisdiction === legacyJur;
  });

  const combined = [...customLaws, focus.profileCitation, ...cityCitations, ...scopedBuiltins];
  const filtered = combined.filter((l) => topic === 'all' || l.topic === topic);

  // Rank laws matching the active profile's priority topics cleanly after custom & city orders
  const topicRank = (t: LawTopic) => {
    const idx = focus.priorityTopics.indexOf(t);
    return idx === -1 ? 99 : idx;
  };

  return [...filtered].sort((a, b) => {
    const isCustomA = a.jurisdiction === 'custom' ? 0 : a.id.startsWith('profile-') ? 1 : cityCitations.some((c) => c.id === a.id) ? 2 : 3;
    const isCustomB = b.jurisdiction === 'custom' ? 0 : b.id.startsWith('profile-') ? 1 : cityCitations.some((c) => c.id === b.id) ? 2 : 3;
    if (isCustomA !== isCustomB) return isCustomA - isCustomB;
    return topicRank(a.topic) - topicRank(b.topic);
  });
}

export function filterLaws(
  builtinLaws: LawCitation[],
  customLaws: LawCitation[],
  jurisdiction: JurisdictionCode,
  topic: 'all' | LawTopic
): LawCitation[] {
  const combined = [...customLaws, ...builtinLaws];
  return combined.filter((law) => {
    const matchesJur =
      jurisdiction === 'custom'
        ? law.jurisdiction === 'custom'
        : law.jurisdiction === jurisdiction ||
          law.jurisdiction === 'federal' ||
          law.jurisdiction === 'custom';
    const matchesTopic = topic === 'all' || law.topic === topic;
    return matchesJur && matchesTopic;
  });
}

export type LawPresetType = 'force_deescalate' | 'ada_stop' | 'observer_intervene';

export function applyLawPresetIds(visibleLaws: LawCitation[], presetType: LawPresetType): string[] {
  const ids = new Set<string>();
  if (presetType === 'force_deescalate') {
    visibleLaws
      .filter((l) => l.topic === 'force' || l.topic === 'intervene')
      .slice(0, 3)
      .forEach((l) => ids.add(l.id));
  } else if (presetType === 'ada_stop') {
    if (visibleLaws.some((l) => l.id === 'fed-ada-title2')) ids.add('fed-ada-title2');
    if (visibleLaws.some((l) => l.id === 'fed-riley')) ids.add('fed-riley');
    const localForce = visibleLaws.find((l) => l.jurisdiction !== 'federal' && l.topic === 'force');
    if (localForce) ids.add(localForce.id);
  } else if (presetType === 'observer_intervene') {
    if (visibleLaws.some((l) => l.id === 'fed-1st-record')) ids.add('fed-1st-record');
    if (visibleLaws.some((l) => l.id === 'fed-riley')) ids.add('fed-riley');
    const localIntervene = visibleLaws.find((l) => l.topic === 'intervene');
    if (localIntervene) ids.add(localIntervene.id);
  }
  return Array.from(ids);
}

export function formatBundledQuotePreview(selectedLaws: LawCitation[]): string {
  if (selectedLaws.length === 0) {
    return 'Select one or more statutes or policy summaries below (or tap a preset bundle above) to auto-generate a ready-to-display legal notice or timestamped incident log.';
  }
  return selectedLaws
    .map((l, i) => {
      if (l.quoteType === 'verbatim') {
        return `[${i + 1}] ${l.citation} [Verbatim]\n"${l.quote}"`;
      }
      if (l.jurisdiction === 'custom') {
        return `[${i + 1}] ${l.citation} [User-Entered Text]\n"${l.quote}"`;
      }
      return `[${i + 1}] ${l.citation} [Policy / Statutory Summary — Verify Official Text]\n${l.quote}`;
    })
    .join('\n\n');
}

export function formatIncidentLog(params: {
  selectedLaws: LawCitation[];
  location: string;
  badge: string;
  profileLabel: string;
  timestamp: string;
}): string {
  const { selectedLaws, location, badge, profileLabel, timestamp } = params;
  const loc = location.trim() || 'Not specified';
  const badgeClean = badge.trim() || 'Not specified';

  return [
    '=== DFTP LEGAL CITATION & INCIDENT LOG ===',
    `Timestamp: ${timestamp}`,
    `Active Profile Mode: ${profileLabel}`,
    `Location: ${loc}`,
    `Agency / Officer Badge #: ${badgeClean}`,
    '',
    'APPLICABLE STATUTES & POLICY SUMMARIES (REFERENCE ONLY — VERIFY OFFICIAL TEXT):',
    ...selectedLaws.map((l, idx) => {
      const formattedBody =
        l.quoteType === 'verbatim'
          ? `"${l.quote}"`
          : l.jurisdiction === 'custom'
            ? `[User-Entered] "${l.quote}"`
            : `[Summary] ${l.quote}`;
      return `\n${idx + 1}. ${l.citation} — ${l.title}\n   ${formattedBody}`;
    }),
    '',
    'DEVICE & RIGHTS PRESERVATION STATEMENT:',
    'Subject maintained sole physical possession of personal electronic device and did not consent to any warrantless search or seizure (Riley v. California, 573 U.S. 373).',
  ].join('\n');
}

export function evaluateWarrantChecks(
  checksState: Record<string, boolean>,
  requiredIds: string[]
): 'judicial' | 'administrative' {
  if (requiredIds.length === 0) return 'administrative';
  const allMet = requiredIds.every((id) => Boolean(checksState[id]));
  return allMet ? 'judicial' : 'administrative';
}

export function evaluateDoorstepWarrantStatus(params: {
  inspectionState: WarrantInspectionState;
  checksState: Record<string, boolean>;
  requiredIds: string[];
  warrantScope?: WarrantScopeType;
}): DoorstepWarrantStatus {
  if (params.inspectionState === 'cannot_verify') {
    return 'unverified';
  }
  const basic = evaluateWarrantChecks(params.checksState, params.requiredIds);
  if (basic === 'administrative') {
    return 'administrative';
  }
  if (params.warrantScope === 'arrest_third_party') {
    return 'third_party_insufficient';
  }
  if (params.warrantScope === 'search_warrant') {
    return 'judicial_search';
  }
  return 'judicial_arrest';
}

export function filterRightsGuides(guides: RightsGuide[], query: string): RightsGuide[] {
  const q = query.trim().toLowerCase();
  if (!q) return guides;
  return guides.filter((g) => {
    const i18nHay = g.i18n
      ? Object.values(g.i18n)
          .map((loc) => `${loc?.title || ''} ${loc?.tag || ''} ${loc?.summary || ''} ${(loc?.points || []).join(' ')}`)
          .join(' ')
      : '';
    return `${g.title} ${g.tag} ${g.summary} ${g.points.join(' ')} ${i18nHay}`
      .toLowerCase()
      .includes(q);
  });
}

export function buildPersonalCardContent(
  profile: UserProfile,
  modeMetadata: ModeMetadata
): FullscreenModalPayload {
  const sections: string[] = [];
  if (profile.name.trim()) sections.push(`Name: ${profile.name.trim()}`);
  if (profile.preferredLanguage?.trim()) {
    sections.push(`Qualified Interpreter Language Needed: ${profile.preferredLanguage.trim()}`);
  }
  if (profile.consulateContact?.trim()) {
    sections.push(`Consulate / Diplomatic Representative: ${profile.consulateContact.trim()}`);
  }
  if (Array.isArray(profile.methods) && profile.methods.length > 0) {
    sections.push(profile.methods.map((m) => `• ${m}`).join('\n'));
  }
  if (profile.attorney.trim()) sections.push(`Attorney / Legal Aid: ${profile.attorney.trim()}`);
  if (profile.contactName.trim() || profile.contactPhone.trim()) {
    sections.push(
      `Emergency Contact: ${profile.contactName.trim() || 'Contact'}${
        profile.contactPhone.trim() ? ` — ${profile.contactPhone.trim()}` : ''
      }`
    );
  }
  if (profile.notes.trim()) sections.push(`Notes: ${profile.notes.trim()}`);

  const body = sections.join('\n\n');
  const isImmigrant = profile.mode === 'immigrant_rights';
  return {
    badge: modeMetadata.badge,
    headline: modeMetadata.headline,
    body,
    enHeadline: modeMetadata.headline,
    enBody: body,
    legal: isImmigrant
      ? 'I invoke 5th Amendment silence, request a qualified spoken-language interpreter, an immigration/defense attorney, and immediate notification to my country’s consulate or diplomatic representative (Vienna Convention Art. 36; 8 C.F.R. § 236.1(e)), while keeping sole physical possession of this device.'
      : 'I am choosing to remain silent and maintaining sole possession of this device for visual display. Please respond on your own notepad or wait for counsel and any needed qualified interpreter.',
    urgent:
      profile.mode === 'rights_silence' ||
      profile.mode === 'immigrant_rights' ||
      profile.mode === 'ally_observer',
  };
}

export function resolveTtsLanguage(
  readingLang: LanguageCode,
  ttsAlwaysEnglish: boolean,
  forceEnglish = false
): string {
  if (forceEnglish || ttsAlwaysEnglish) {
    return 'en-US';
  }
  return LANGUAGES[readingLang]?.bcp47 || 'en-US';
}

export function validateCustomLawInput(input: {
  citation: string;
  title: string;
  quote: string;
}): { valid: boolean; error?: string } {
  if (!input.citation.trim()) {
    return { valid: false, error: 'Citation reference is required (e.g., Phoenix PD Order 1.5).' };
  }
  if (!input.title.trim()) {
    return { valid: false, error: 'Short title is required.' };
  }
  if (!input.quote.trim()) {
    return { valid: false, error: 'Policy quote or statutory text is required.' };
  }
  return { valid: true };
}

export function formatDurationClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatCourtTimestamp(
  date: Date,
  facing: CameraFacing
): { localLine: string; utcLine: string; filenameStamp: string } {
  const pad = (n: number) => String(n).padStart(2, '0');
  const yr = date.getFullYear();
  const mo = pad(date.getMonth() + 1);
  const da = pad(date.getDate());
  const hr = pad(date.getHours());
  const mi = pad(date.getMinutes());
  const se = pad(date.getSeconds());

  const offsetMinutes = -date.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const absOff = Math.abs(offsetMinutes);
  const offH = pad(Math.floor(absOff / 60));
  const offM = pad(absOff % 60);

  const camLabel = facing === 'user' ? 'FRONT CAM' : 'REAR CAM';
  const localLine = `${yr}-${mo}-${da} ${hr}:${mi}:${se} UTC${sign}${offH}:${offM} · ${camLabel}`;
  const utcLine = `UTC ${date.toISOString()}`;
  const filenameStamp = `${yr}${mo}${da}_${hr}${mi}${se}`;

  return { localLine, utcLine, filenameStamp };
}

export function bufferToHex(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function formatEvidenceSummary(evidence: RecordedEvidence): string {
  const isAudioOnly =
    evidence.mediaKind === 'audio' || (evidence.mimeType || '').toLowerCase().startsWith('audio/');
  if (isAudioOnly) {
    return [
      '=== DFTP COURT AUDIO EVIDENCE RECORD ===',
      `File: ${evidence.filename}`,
      'Capture Mode: Audio-Only Microphone Recording',
      `Recording Started (UTC): ${evidence.startedAtIso}`,
      `Recording Ended (UTC): ${evidence.endedAtIso}`,
      `Duration: ${formatDurationClock(evidence.durationSeconds)}`,
      `SHA-256 Digest: ${evidence.sha256}`,
      'Note: Timestamps reflect the local device system clock at capture time (not an external trusted timestamp authority). The SHA-256 digest verifies post-capture file integrity from finalization.',
    ].join('\n');
  }

  const camName = evidence.facing === 'user' ? 'Front Camera (user)' : 'Rear Camera (environment)';
  return [
    '=== DFTP COURT VIDEO EVIDENCE RECORD ===',
    `File: ${evidence.filename}`,
    `Camera Lens: ${camName}`,
    `Recording Started (UTC): ${evidence.startedAtIso}`,
    `Recording Ended (UTC): ${evidence.endedAtIso}`,
    `Duration: ${formatDurationClock(evidence.durationSeconds)}`,
    `SHA-256 Digest: ${evidence.sha256}`,
    'Note: Burned-in timestamps reflect the local device system clock at capture time (not an external trusted timestamp authority). The SHA-256 digest verifies post-capture file integrity from finalization.',
  ].join('\n');
}

export function extractDialablePhone(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const normalizeCandidate = (token: string, forcePlus = false): string | null => {
    const clean = token.trim();
    const digits = clean.replace(/\D/g, '');
    if (digits.length < 7 || digits.length > 15) return null;
    if (forcePlus || clean.startsWith('+')) {
      return `tel:+${digits}`;
    }
    return `tel:${digits}`;
  };

  // 1. Explicit international '+' phone token (e.g., "+1 (480) 555-1212", "Call (+1 480 555 0199)", "+44 (0) 20 7946 0958")
  const intlRegex = /(?:^|[\s,;:([—–-])(\+\d[\d().\s-]{5,22}\d)(?!\d)/g;
  for (const m of trimmed.matchAll(intlRegex)) {
    const href = normalizeCandidate(m[1], true);
    if (href) return href;
  }

  // 2a. 10-digit formatted domestic phone token (prioritized over bare 7-digit NXX-XXXX so suite numbers like "Suite 100-2000" do not preempt "(480) 555-0199")
  const domestic10Regex =
    /(?:\b1[\s.-]?)?(?:\(\d{3}\)|\b\d{3})[\s.-]?\d{3}[\s.-]\d{4}(?!\d)/g;
  for (const m of trimmed.matchAll(domestic10Regex)) {
    const href = normalizeCandidate(m[0], false);
    if (href) return href;
  }

  // 2b. Bare 7-digit formatted domestic phone token (e.g., "555-0199", "555.0199")
  const domestic7Regex = /\b\d{3}[-.]\d{4}(?!\d)/g;
  for (const m of trimmed.matchAll(domestic7Regex)) {
    const href = normalizeCandidate(m[0], false);
    if (href) return href;
  }

  // 3. Standalone contiguous 7-15 digit phone token (e.g., "4023481069", never merging separate tokens like "603" + "15" + "03301")
  const standaloneRegex = /\b\d{7,15}\b/g;
  for (const m of trimmed.matchAll(standaloneRegex)) {
    const href = normalizeCandidate(m[0], false);
    if (href) return href;
  }

  return null;
}

export function filterAccountabilityPrompts(
  prompts: AccountabilityPrompt[],
  context: 'questioning' | 'detained'
): AccountabilityPrompt[] {
  return prompts.filter((p) => p.context === context);
}

export function haversineMiles(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 3958.8; // Earth radius in miles
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function classifyLawyerPracticeArea(name: string, tagsText = ''): LawyerCategory {
  const hay = `${name} ${tagsText}`.toLowerCase();
  if (
    /\b(public defender|public defender's|legal aid|legal advocate|indigent defense|legal clinic|defender service|defender association|pro bono|community legal services)\b/.test(
      hay
    )
  ) {
    return 'public_defender';
  }
  if (/\b(immigra|asylum|deportation|removal defense|visa|naturalization|citizenship|consular)\b/.test(hay)) {
    return 'immigration';
  }
  if (/\b(personal injury|injury|accident|car crash|auto accident|wrongful death|slip and fall|malpractice|tort)\b/.test(hay)) {
    return 'personal_injury';
  }
  if (/\b(traffic|speeding|ticket|moving violation|suspended license|cdl|traffic court)\b/.test(hay)) {
    return 'traffic';
  }
  if (/\b(criminal|felony|misdemeanor|dui|dwi|defense|expungement|bail|arrest|defense attorney|defense lawyer)\b/.test(hay)) {
    return 'criminal_defense';
  }
  return 'general';
}

export function isLikelyLegalOffice(params: {
  name: string;
  osmClass?: string;
  osmType?: string;
  extratags?: Record<string, string | undefined>;
}): boolean {
  const name = params.name.trim();
  if (!name) return false;
  const lower = name.toLowerCase();
  if (/\b(traffic school|driving school|traffic systems|courthouse|police|sheriff|jail|prison|parking)\b/.test(lower)) {
    return false;
  }
  if (params.osmClass === 'office' && params.osmType === 'lawyer') {
    return true;
  }
  if (params.extratags?.office === 'lawyer' || Boolean(params.extratags?.lawyer)) {
    return true;
  }
  if (/\b(lawyer|lawyers|attorney|attorneys|law firm|law office|law offices|public defender|legal aid|legal advocate|legal clinic|legal services|defender|counsel|pllc|esq)\b/.test(lower)) {
    return true;
  }
  return false;
}

export function normalizeWebsiteUrl(raw?: string): string | undefined {
  if (!raw) return undefined;
  const first = raw.split(';')[0]?.trim();
  if (!first) return undefined;
  if (/^https?:\/\//i.test(first)) return first;
  if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(first)) return `https://${first}`;
  return undefined;
}

export function normalizePhoneDisplay(raw?: string): string | undefined {
  if (!raw) return undefined;
  const first = raw.split(';')[0]?.trim();
  if (!first) return undefined;
  const digits = first.replace(/\D/g, '');
  if (digits.length < 7) return undefined;
  return first;
}

export function getDefaultLocationForJurisdiction(jur: JurisdictionCode): string {
  switch (jur) {
    case 'az_tempe':
      return 'Phoenix, AZ';
    case 'ca':
      return 'Los Angeles, CA';
    case 'ny':
      return 'New York, NY';
    case 'tx':
      return 'Austin, TX';
    case 'federal':
    case 'custom':
    default:
      return 'Washington, DC';
  }
}

export interface UsStateMeta {
  code: string;
  name: string;
  majorCity: string;
  lat: number;
  lon: number;
}

export const US_STATES: UsStateMeta[] = [
  { code: 'AL', name: 'Alabama', majorCity: 'Birmingham', lat: 33.5186, lon: -86.8104 },
  { code: 'AK', name: 'Alaska', majorCity: 'Anchorage', lat: 61.2181, lon: -149.9003 },
  { code: 'AZ', name: 'Arizona', majorCity: 'Phoenix', lat: 33.4484, lon: -112.074 },
  { code: 'AR', name: 'Arkansas', majorCity: 'Little Rock', lat: 34.7465, lon: -92.2896 },
  { code: 'CA', name: 'California', majorCity: 'Los Angeles', lat: 34.0522, lon: -118.2437 },
  { code: 'CO', name: 'Colorado', majorCity: 'Denver', lat: 39.7392, lon: -104.9903 },
  { code: 'CT', name: 'Connecticut', majorCity: 'Hartford', lat: 41.7658, lon: -72.6734 },
  { code: 'DE', name: 'Delaware', majorCity: 'Wilmington', lat: 39.7447, lon: -75.5484 },
  { code: 'DC', name: 'District of Columbia', majorCity: 'Washington', lat: 38.9072, lon: -77.0369 },
  { code: 'FL', name: 'Florida', majorCity: 'Miami', lat: 25.7617, lon: -80.1918 },
  { code: 'GA', name: 'Georgia', majorCity: 'Atlanta', lat: 33.749, lon: -84.388 },
  { code: 'HI', name: 'Hawaii', majorCity: 'Honolulu', lat: 21.3069, lon: -157.8583 },
  { code: 'ID', name: 'Idaho', majorCity: 'Boise', lat: 43.615, lon: -116.2023 },
  { code: 'IL', name: 'Illinois', majorCity: 'Chicago', lat: 41.8781, lon: -87.6298 },
  { code: 'IN', name: 'Indiana', majorCity: 'Indianapolis', lat: 39.7684, lon: -86.1581 },
  { code: 'IA', name: 'Iowa', majorCity: 'Des Moines', lat: 41.5868, lon: -93.625 },
  { code: 'KS', name: 'Kansas', majorCity: 'Wichita', lat: 37.6872, lon: -97.3301 },
  { code: 'KY', name: 'Kentucky', majorCity: 'Louisville', lat: 38.2527, lon: -85.7585 },
  { code: 'LA', name: 'Louisiana', majorCity: 'New Orleans', lat: 29.9511, lon: -90.0715 },
  { code: 'ME', name: 'Maine', majorCity: 'Portland', lat: 43.6591, lon: -70.2568 },
  { code: 'MD', name: 'Maryland', majorCity: 'Baltimore', lat: 39.2904, lon: -76.6122 },
  { code: 'MA', name: 'Massachusetts', majorCity: 'Boston', lat: 42.3601, lon: -71.0589 },
  { code: 'MI', name: 'Michigan', majorCity: 'Detroit', lat: 42.3314, lon: -83.0458 },
  { code: 'MN', name: 'Minnesota', majorCity: 'Minneapolis', lat: 44.9778, lon: -93.265 },
  { code: 'MS', name: 'Mississippi', majorCity: 'Jackson', lat: 32.2988, lon: -90.1848 },
  { code: 'MO', name: 'Missouri', majorCity: 'St. Louis', lat: 38.627, lon: -90.1994 },
  { code: 'MT', name: 'Montana', majorCity: 'Billings', lat: 45.7833, lon: -108.5007 },
  { code: 'NE', name: 'Nebraska', majorCity: 'Omaha', lat: 41.2565, lon: -95.9345 },
  { code: 'NV', name: 'Nevada', majorCity: 'Las Vegas', lat: 36.1699, lon: -115.1398 },
  { code: 'NH', name: 'New Hampshire', majorCity: 'Manchester', lat: 42.9956, lon: -71.4548 },
  { code: 'NJ', name: 'New Jersey', majorCity: 'Newark', lat: 40.7357, lon: -74.1724 },
  { code: 'NM', name: 'New Mexico', majorCity: 'Albuquerque', lat: 35.0844, lon: -106.6504 },
  { code: 'NY', name: 'New York', majorCity: 'New York', lat: 40.7128, lon: -74.006 },
  { code: 'NC', name: 'North Carolina', majorCity: 'Charlotte', lat: 35.2271, lon: -80.8431 },
  { code: 'ND', name: 'North Dakota', majorCity: 'Fargo', lat: 46.8772, lon: -96.7898 },
  { code: 'OH', name: 'Ohio', majorCity: 'Columbus', lat: 39.9612, lon: -82.9988 },
  { code: 'OK', name: 'Oklahoma', majorCity: 'Oklahoma City', lat: 35.4676, lon: -97.5164 },
  { code: 'OR', name: 'Oregon', majorCity: 'Portland', lat: 45.5152, lon: -122.6784 },
  { code: 'PA', name: 'Pennsylvania', majorCity: 'Philadelphia', lat: 39.9526, lon: -75.1652 },
  { code: 'RI', name: 'Rhode Island', majorCity: 'Providence', lat: 41.824, lon: -71.4128 },
  { code: 'SC', name: 'South Carolina', majorCity: 'Columbia', lat: 34.0007, lon: -81.0348 },
  { code: 'SD', name: 'South Dakota', majorCity: 'Sioux Falls', lat: 43.546, lon: -96.7313 },
  { code: 'TN', name: 'Tennessee', majorCity: 'Nashville', lat: 36.1627, lon: -86.7816 },
  { code: 'TX', name: 'Texas', majorCity: 'Austin', lat: 30.2672, lon: -97.7431 },
  { code: 'UT', name: 'Utah', majorCity: 'Salt Lake City', lat: 40.7608, lon: -111.891 },
  { code: 'VT', name: 'Vermont', majorCity: 'Burlington', lat: 44.4759, lon: -73.2121 },
  { code: 'VA', name: 'Virginia', majorCity: 'Richmond', lat: 37.5407, lon: -77.436 },
  { code: 'WA', name: 'Washington', majorCity: 'Seattle', lat: 47.6062, lon: -122.3321 },
  { code: 'WV', name: 'West Virginia', majorCity: 'Charleston', lat: 38.3498, lon: -81.6326 },
  { code: 'WI', name: 'Wisconsin', majorCity: 'Milwaukee', lat: 43.0389, lon: -87.9065 },
  { code: 'WY', name: 'Wyoming', majorCity: 'Cheyenne', lat: 41.14, lon: -104.8202 },
];

export function findUsStateCode(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const upper = trimmed.toUpperCase();
  if (/^(WASHINGTON,?\s*D\.?C\.?|D\.?C\.?|DISTRICT OF COLUMBIA)$/i.test(trimmed)) {
    return 'DC';
  }
  const exactCode = US_STATES.find((s) => s.code === upper);
  if (exactCode) return exactCode.code;

  const exactName = US_STATES.find((s) => s.name.toLowerCase() === trimmed.toLowerCase());
  if (exactName) return exactName.code;

  // Look for ", ST" or " ST " abbreviation inside a formatted address/label
  const abbrMatch = trimmed.match(/(?:,\s*|\s)([A-Z]{2})(?:\s+\d{5})?(?:$|,)/);
  if (abbrMatch) {
    const byAbbr = US_STATES.find((s) => s.code === abbrMatch[1]);
    if (byAbbr) return byAbbr.code;
  }

  const lower = trimmed.toLowerCase();
  const byContainedName = [...US_STATES]
    .sort((a, b) => b.name.length - a.name.length)
    .find((s) => lower.includes(s.name.toLowerCase()));
  return byContainedName ? byContainedName.code : null;
}

export function mapJurisdictionToStateCode(
  jur: JurisdictionCode,
  locationLabel?: string
): string {
  const fromLabel = findUsStateCode(locationLabel);
  if (fromLabel) return fromLabel;
  switch (jur) {
    case 'az_tempe':
      return 'AZ';
    case 'ca':
      return 'CA';
    case 'ny':
      return 'NY';
    case 'tx':
      return 'TX';
    case 'federal':
    case 'custom':
    default:
      return 'DC';
  }
}

interface MunicipalNonEmergencyRule {
  cityPattern: RegExp;
  stateCode?: string;
  agencyName: string;
  phone: string;
  method: NonEmergencyInfo['method'];
}

const MUNICIPAL_NON_EMERGENCY_RULES: MunicipalNonEmergencyRule[] = [
  { cityPattern: /\btempe\b/i, stateCode: 'AZ', agencyName: 'Tempe Police Non-Emergency', phone: '(480) 350-8311', method: 'municipal_non_emergency' },
  { cityPattern: /\bphoenix\b/i, stateCode: 'AZ', agencyName: 'Phoenix Police Non-Emergency', phone: '(602) 262-6151', method: 'municipal_non_emergency' },
  { cityPattern: /\bscottsdale\b/i, stateCode: 'AZ', agencyName: 'Scottsdale Police Non-Emergency', phone: '(480) 312-5000', method: 'municipal_non_emergency' },
  { cityPattern: /\btucson\b/i, stateCode: 'AZ', agencyName: 'Tucson Police Non-Emergency', phone: '(520) 791-4444', method: 'municipal_non_emergency' },
  { cityPattern: /\blos angeles\b/i, stateCode: 'CA', agencyName: 'LAPD Non-Emergency Dispatch', phone: '(877) 275-5273', method: 'municipal_non_emergency' },
  { cityPattern: /\bsan francisco\b/i, stateCode: 'CA', agencyName: 'SFPD Non-Emergency Dispatch', phone: '(415) 553-0123', method: 'municipal_non_emergency' },
  { cityPattern: /\bsan diego\b/i, stateCode: 'CA', agencyName: 'San Diego Police Non-Emergency', phone: '(619) 531-2000', method: 'municipal_non_emergency' },
  { cityPattern: /\boakland\b/i, stateCode: 'CA', agencyName: 'Oakland Police Non-Emergency', phone: '(510) 777-3333', method: 'municipal_non_emergency' },
  { cityPattern: /\bnew york|manhattan|brooklyn|queens|bronx|staten island\b/i, stateCode: 'NY', agencyName: 'NYC 311 Non-Emergency / NYPD', phone: '311', method: 'city_311' },
  { cityPattern: /\baustin\b/i, stateCode: 'TX', agencyName: 'Austin 311 / APD Non-Emergency', phone: '311', method: 'city_311' },
  { cityPattern: /\bhouston\b/i, stateCode: 'TX', agencyName: 'Houston Police Non-Emergency', phone: '(713) 884-3131', method: 'municipal_non_emergency' },
  { cityPattern: /\bdallas\b/i, stateCode: 'TX', agencyName: 'Dallas Police Non-Emergency', phone: '(214) 744-4444', method: 'municipal_non_emergency' },
  { cityPattern: /\bsan antonio\b/i, stateCode: 'TX', agencyName: 'San Antonio Police Non-Emergency', phone: '(210) 207-7273', method: 'municipal_non_emergency' },
  { cityPattern: /\bchicago\b/i, stateCode: 'IL', agencyName: 'Chicago 311 Police Non-Emergency', phone: '311', method: 'city_311' },
  { cityPattern: /\bwashington\b/i, stateCode: 'DC', agencyName: 'DC 311 / MPD Non-Emergency', phone: '311', method: 'city_311' },
  { cityPattern: /\bseattle\b/i, stateCode: 'WA', agencyName: 'Seattle Police Non-Emergency', phone: '(206) 625-5011', method: 'municipal_non_emergency' },
  { cityPattern: /\bdenver\b/i, stateCode: 'CO', agencyName: 'Denver Police Non-Emergency', phone: '(720) 913-2000', method: 'municipal_non_emergency' },
  { cityPattern: /\bmiami\b/i, stateCode: 'FL', agencyName: 'Miami Police Non-Emergency', phone: '(305) 579-6111', method: 'municipal_non_emergency' },
  { cityPattern: /\batlanta\b/i, stateCode: 'GA', agencyName: 'Atlanta 311 Non-Emergency', phone: '311', method: 'city_311' },
  { cityPattern: /\bboston\b/i, stateCode: 'MA', agencyName: 'Boston 311 / BPD Non-Emergency', phone: '311', method: 'city_311' },
  { cityPattern: /\bphiladelphia\b/i, stateCode: 'PA', agencyName: 'Philly 311 Non-Emergency', phone: '311', method: 'city_311' },
  { cityPattern: /\bdetroit\b/i, stateCode: 'MI', agencyName: 'Detroit Police Non-Emergency', phone: '(313) 267-4600', method: 'municipal_non_emergency' },
  { cityPattern: /\bminneapolis\b/i, stateCode: 'MN', agencyName: 'Minneapolis 311 Non-Emergency', phone: '311', method: 'city_311' },
  { cityPattern: /\bportland\b/i, stateCode: 'OR', agencyName: 'Portland Police Non-Emergency', phone: '(503) 823-3333', method: 'municipal_non_emergency' },
  { cityPattern: /\blas vegas\b/i, stateCode: 'NV', agencyName: 'LVMPD Non-Emergency (311)', phone: '311', method: 'city_311' },
  { cityPattern: /\bbaltimore\b/i, stateCode: 'MD', agencyName: 'Baltimore 311 Non-Emergency', phone: '311', method: 'city_311' },
  { cityPattern: /\bcharlotte\b/i, stateCode: 'NC', agencyName: 'Charlotte-Mecklenburg 311', phone: '311', method: 'city_311' },
  { cityPattern: /\bcolumbus\b/i, stateCode: 'OH', agencyName: 'Columbus Police Non-Emergency', phone: '(614) 645-4545', method: 'municipal_non_emergency' },
  { cityPattern: /\bindianapolis\b/i, stateCode: 'IN', agencyName: 'IMPD Non-Emergency Dispatch', phone: '(317) 327-3811', method: 'municipal_non_emergency' },
  { cityPattern: /\bnashville\b/i, stateCode: 'TN', agencyName: 'Metro Nashville Police Non-Emergency', phone: '(615) 862-8600', method: 'municipal_non_emergency' },
  { cityPattern: /\bnew orleans\b/i, stateCode: 'LA', agencyName: 'NOPD Non-Emergency Dispatch', phone: '(504) 821-2222', method: 'municipal_non_emergency' },
];

const STATE_NON_EMERGENCY_FALLBACK: Record<string, { agencyName: string; phone: string }> = {
  AZ: { agencyName: 'Phoenix / Tempe Regional Non-Emergency', phone: '(602) 262-6151' },
  CA: { agencyName: 'California Municipal / CHP Non-Emergency', phone: '(800) 835-5247' },
  NY: { agencyName: 'NYC 311 / NYS Police Non-Emergency', phone: '311' },
  TX: { agencyName: 'Austin 311 / Texas DPS Non-Emergency', phone: '(512) 974-5000' },
  DC: { agencyName: 'DC 311 / MPD Non-Emergency', phone: '311' },
};

function sanitizeNonEmergencyDialHref(phone: string): string | null {
  const trimmed = phone.trim();
  if (!trimmed) return null;
  const digits = trimmed.replace(/\D/g, '');
  if (digits === '911' || digits.endsWith('911') && digits.length <= 4) return null;
  if (digits === '311') return 'tel:311';
  if (digits.length < 7) return null;
  return trimmed.startsWith('+') ? `tel:+${digits}` : `tel:${digits}`;
}

export function resolveNonEmergencyDispatch(params: {
  city?: string;
  county?: string;
  state?: string;
  jurisdiction?: JurisdictionCode;
  nearbyStationName?: string;
  nearbyStationPhone?: string;
}): NonEmergencyInfo {
  const jur = params.jurisdiction || 'az_tempe';
  const combinedLoc = [params.city, params.county, params.state].filter(Boolean).join(', ');
  const stateCode =
    findUsStateCode(params.state) || mapJurisdictionToStateCode(jur, combinedLoc);
  const stateMeta = US_STATES.find((s) => s.code === stateCode);
  const locationLabel =
    combinedLoc ||
    (jur === 'az_tempe'
      ? 'Tempe / Phoenix, AZ'
      : stateMeta
        ? `${stateMeta.majorCity}, ${stateMeta.code}`
        : 'United States');

  // 1. Prefer verified local police department phone from OSM nearby POI if valid & non-911
  if (params.nearbyStationName && params.nearbyStationPhone) {
    const cleanPhone = normalizePhoneDisplay(params.nearbyStationPhone);
    const dialHref = cleanPhone ? sanitizeNonEmergencyDialHref(cleanPhone) : null;
    if (cleanPhone && dialHref) {
      return {
        agencyName: params.nearbyStationName,
        phone: cleanPhone,
        dialHref,
        method: 'osm_police',
        locationLabel,
        stateCode,
        source: 'OpenStreetMap Nearby Police POI + Geolocation',
        note: 'Crowdsourced local police non-emergency number from OpenStreetMap matched to your coordinates (unverified — confirm before relying on it; never auto-dials 911).',
      };
    }
  }

  // 2. Match municipal non-emergency or 311 service
  const cityHay = params.city || params.county
    ? `${params.city || ''} ${params.county || ''}`.trim()
    : jur === 'az_tempe'
      ? 'Tempe'
      : '';
  const matchedRule = MUNICIPAL_NON_EMERGENCY_RULES.find(
    (r) => r.cityPattern.test(cityHay) && (!r.stateCode || r.stateCode === stateCode)
  );
  if (matchedRule) {
    const dialHref = sanitizeNonEmergencyDialHref(matchedRule.phone) || 'tel:311';
    return {
      agencyName: matchedRule.agencyName,
      phone: matchedRule.phone,
      dialHref,
      method: matchedRule.method,
      locationLabel,
      stateCode,
      source: 'Jurisdiction & Municipal Non-Emergency Registry',
      note:
        matchedRule.method === 'city_311'
          ? 'Connects to municipal 311 non-emergency city services & police non-emergency routing.'
          : 'Direct municipal police non-emergency dispatch line (never auto-dials 911).',
    };
  }

  // 3. Jurisdiction / State fallback
  const stateFallback = STATE_NON_EMERGENCY_FALLBACK[stateCode];
  if (stateFallback) {
    const dialHref = sanitizeNonEmergencyDialHref(stateFallback.phone) || 'tel:311';
    return {
      agencyName: stateFallback.agencyName,
      phone: stateFallback.phone,
      dialHref,
      method: stateFallback.phone === '311' ? 'city_311' : 'state_non_emergency',
      locationLabel,
      stateCode,
      source: 'State Jurisdiction Default',
      note: 'Tap "Use GPS #" for your exact local municipal police non-emergency number.',
    };
  }

  return {
    agencyName: `${stateMeta?.name || stateCode} Non-Emergency (311)`,
    phone: '311',
    dialHref: 'tel:311',
    method: 'city_311',
    locationLabel,
    stateCode,
    source: 'Municipal 311 Fallback',
    note: 'Connects to local 311 non-emergency services where supported, or tap "Use GPS #" to resolve your exact precinct non-emergency line.',
  };
}

