export type LanguageCode = 'en' | 'es' | 'zh' | 'ar' | 'fr' | 'vi' | 'ko' | 'tl' | 'ru' | 'ht';

export type TabName =
  | 'april_fools'
  | 'documents'
  | 'questioning'
  | 'detained'
  | 'conduct'
  | 'laws_rights'
  | 'help'
  | 'settings';

export type CardScenario =
  | 'all'
  | 'car'
  | 'street'
  | 'home'
  | 'work'
  | 'medical'
  | 'ada'
  | 'observer';

export type DoorstepWarrantStatus =
  | 'unverified'
  | 'judicial_arrest'
  | 'judicial_search'
  | 'third_party_insufficient'
  | 'administrative';

export type WarrantInspectionState = 'cannot_verify' | 'readable';

export type WarrantScopeType = 'arrest_own_home' | 'arrest_third_party' | 'search_warrant';

export type QuoteType = 'verbatim' | 'paraphrased_summary';

export type DocumentType =
  | 'drivers_license'
  | 'passport'
  | 'military_id'
  | 'green_card'
  | 'insurance'
  | 'registration'
  | 'other';

export interface StoredDocument {
  id: string;
  type: DocumentType;
  label: string;
  docNumber: string;
  issuer: string;
  expiresAt: string;
  notes: string;
  imageDataUrl?: string;
  createdAtIso: string;
}

export type PracticeArea =
  | 'all'
  | 'traffic'
  | 'personal_injury'
  | 'criminal_defense'
  | 'public_defender'
  | 'immigration';

export type LawyerCategory = Exclude<PracticeArea, 'all'> | 'general';

export interface LawyerListing {
  id: string;
  name: string;
  category: LawyerCategory;
  address: string;
  city?: string;
  state?: string;
  postcode?: string;
  phone?: string;
  website?: string;
  openingHours?: string;
  distanceMiles?: number;
  lat: number;
  lon: number;
  source:
    | 'OpenStreetMap Nominatim'
    | 'Komoot Photon OSM'
    | 'Bundled 50-State Directory'
    | 'State Bar Directory'
    | 'DOJ EOIR'
    | 'ImmigrationLawHelp.org'
    | (string & {});
}

export interface FreeLegalDirectory {
  id: string;
  name: string;
  focus: string;
  description: string;
  url: string;
}

export interface LawyerSearchResponse {
  locationLabel: string;
  center: { lat: number; lon: number };
  category: PracticeArea;
  query: string;
  results: LawyerListing[];
  generalFallbackUsed: boolean;
  sourcesUsed: string[];
  freeDirectories: FreeLegalDirectory[];
}

export interface StatePublicDefenderEntry {
  id: string;
  stateCode: string;
  stateName: string;
  name: string;
  officeType: 'Public Defender' | 'State Legal Aid' | 'Indigent Defense';
  city?: string;
  phone?: string;
  website?: string;
  description: string;
  sourceName: string;
  sourceUrl: string;
}

export interface CivilRightsFirmEntry {
  id: string;
  stateCode: string;
  stateName: string;
  name: string;
  focus: 'Police Accountability' | 'Federal Litigation' | 'Police & Federal Civil Rights';
  notableCase?: string;
  city?: string;
  phone?: string;
  website?: string;
  description: string;
  sourceName: string;
  sourceUrl: string;
}

export interface StateDirectoryRecord {
  stateCode: string;
  stateName: string;
  publicDefenders: StatePublicDefenderEntry[];
  civilRightsFirms: CivilRightsFirmEntry[];
  crawledAtIso: string;
}

export interface StateDirectoryResponse {
  generatedAtIso: string;
  totalStates: number;
  totalDefenders: number;
  totalFirms: number;
  sources: string[];
  states: Record<string, StateDirectoryRecord>;
}

export interface NonEmergencyInfo {
  agencyName: string;
  phone: string;
  dialHref: string;
  method: 'osm_police' | 'municipal_non_emergency' | 'city_311' | 'state_non_emergency';
  locationLabel: string;
  stateCode: string;
  source: string;
  note: string;
}

export type CardCategory = 'questioning' | 'detained' | 'medical' | 'daily';

export type CardAccent = 'red' | 'amber' | 'blue' | 'emerald';

export type LawTopic = 'force' | 'intervene' | 'ada' | 'privacy';

export type JurisdictionCode = 'az_tempe' | 'federal' | 'ca' | 'ny' | 'tx' | 'custom';

export type UserMode =
  | 'rights_silence'
  | 'deaf_nonverbal'
  | 'deaf'
  | 'hoh'
  | 'nonverbal'
  | 'deafblind'
  | 'immigrant_rights'
  | 'ally_observer';

export type TextScale = 'standard' | 'large' | 'xlarge';

export type CameraFacing = 'user' | 'environment';

export interface AccountabilityPrompt {
  id: string;
  context: 'questioning' | 'detained';
  scenarios?: Exclude<CardScenario, 'all'>[];
  onlyModes?: UserMode[];
  tag: string;
  question: string;
  impact: string;
  legal: string;
  i18n?: Partial<
    Record<
      Exclude<LanguageCode, 'en'>,
      { tag?: string; question: string; impact: string }
    >
  >;
}

export interface QuickPhraseItem {
  id: string;
  en: string;
  onlyModes?: UserMode[];
  i18n: Record<Exclude<LanguageCode, 'en'>, string>;
}

export type EvidenceMediaKind = 'video' | 'audio';

export interface RecordedEvidence {
  id: string;
  url: string;
  filename: string;
  startedAtIso: string;
  endedAtIso: string;
  durationSeconds: number;
  facing: CameraFacing;
  sha256: string;
  mimeType: string;
  mediaKind?: EvidenceMediaKind;
}

export interface LanguageMeta {
  code: LanguageCode;
  name: string;
  dir: 'ltr' | 'rtl';
  bcp47: string;
}

export interface LocalizedText {
  headline: string;
  body: string;
}

export interface Flashcard {
  id: string;
  category: CardCategory;
  scenarios?: Exclude<CardScenario, 'all'>[];
  badge: string;
  accent: CardAccent;
  headline: string;
  body: string;
  legal: string;
  i18n?: Partial<Record<Exclude<LanguageCode, 'en'>, LocalizedText>>;
}

export interface ImmigrantCard {
  id: string;
  scenarios?: Exclude<CardScenario, 'all'>[];
  badge: string;
  accent: Exclude<CardAccent, 'emerald'>;
  headline: string;
  body: string;
  legal: string;
  i18n?: Partial<Record<Exclude<LanguageCode, 'en'>, LocalizedText>>;
}

export interface WarrantCheckItem {
  id: string;
  en: string;
  i18n: Partial<Record<Exclude<LanguageCode, 'en'>, string>>;
}

export interface ImmigrantTtsPhrase {
  en: string;
  i18n: Partial<Record<Exclude<LanguageCode, 'en'>, string>>;
}

export interface LawCitation {
  id: string;
  jurisdiction: JurisdictionCode;
  topic: LawTopic;
  citation: string;
  title: string;
  quote: string;
  quoteType?: QuoteType;
}

export interface RightsGuide {
  id: string;
  title: string;
  tag: string;
  summary: string;
  points: string[];
  i18n?: Partial<
    Record<
      Exclude<LanguageCode, 'en'>,
      { title: string; tag?: string; summary: string; points: string[] }
    >
  >;
}

export interface ModeMetadata {
  badge: string;
  headline: string;
  urgentCardId: string;
  tag: string;
}

export interface UserProfile {
  id: string;
  label: string;
  mode: UserMode;
  name: string;
  attorney: string;
  preferredLanguage?: string;
  consulateContact?: string;
  methods: string[];
  contactName: string;
  contactPhone: string;
  familyContacts?: string;
  notes: string;
}

export type EncounterStageId =
  | 'questioning'
  | 'investigated'
  | 'detained'
  | 'arrested'
  | 'charged';

export interface EncounterStageInfo {
  id: EncounterStageId;
  order: number;
  title: string;
  badge: string;
  threshold: string;
  canLeave: string;
  mustIdRule: string;
  summary: string;
  rules: string[];
  legalCitation: string;
  targetActionLabel: string;
  targetTab: 'questioning' | 'detained' | 'arrested' | 'laws_rights' | 'help';
  spokenPhrase: string;
}

export interface EncounterChecklistItem {
  id: string;
  stage: 'questioning' | 'detained';
  title: string;
  detail: string;
  legalTag: string;
}

export interface EmergencyVaultPublicConfig {
  keyId: string;
  algorithm: 'ECDH-P256-AES256GCM';
  publicJwk: JsonWebKey;
  wrappedPrivateKeyB64: string;
  saltB64: string;
  ivB64: string;
  iterations: number;
  configuredAtIso: string;
}

export type EncryptedVaultRecordKind = 'evidence_video' | 'evidence_audio' | 'document' | 'arrest_log';

export interface EncryptedVaultRecord {
  id: string;
  kind: EncryptedVaultRecordKind;
  label: string;
  keyId: string;
  ephemeralPublicJwk: JsonWebKey;
  ivB64: string;
  ciphertextB64: string;
  plaintextSha256: string;
  encryptedAtIso: string;
  metadata: Record<string, string | number | boolean | undefined>;
}

export interface ArrestedLocationFix {
  lat: number;
  lon: number;
  streetAddress: string;
  city: string;
  stateCode: string;
  formattedAddress: string;
  mapsUrl: string;
  capturedAtIso: string;
  source: string;
}

export type OnnxVoiceEngineId =
  | 'auto'
  | 'kokoro_phoneme'
  | 'kokoro_q4'
  | 'mms_tts_onnx';

export type KokoroVoiceId =
  | 'am_michael'
  | 'af_heart'
  | 'af_bella'
  | 'am_adam'
  | 'bm_george'
  | 'bf_emma';

export interface AppPreferences {
  highContrast: boolean;
  textScale: TextScale;
  speechRate: number;
  showDeviceFooter: boolean;
  autoFlipModal: boolean;
  jurisdiction: JurisdictionCode;
  readingLang: LanguageCode;
  ttsAlwaysEnglish: boolean;
  ftpMode?: boolean;
  ttsEngine: OnnxVoiceEngineId;
  ttsVoice: KokoroVoiceId;
}

export interface FullscreenModalPayload {
  badge: string;
  headline: string;
  body: string;
  enHeadline?: string;
  enBody?: string;
  legal?: string;
  urgent?: boolean;
  showLawyerHelp?: boolean;
  attorneyContact?: string;
  imageDataUrl?: string;
  startTouchLocked?: boolean;
  speakSegments?: string[];
  fallbackSpeakText?: string;
}

export type TtsTraceStage =
  | 'static_cache'
  | 'browser_cache'
  | 'backend_ai'
  | 'browser_kokoro_phoneme'
  | 'browser_transformers'
  | 'system_voice_fallback';

export interface TtsTraceEntry {
  traceId: string;
  timestampIso: string;
  key: string;
  rawPreview: string;
  naturalText: string;
  phonemes?: string;
  engine?: string;
  stage: TtsTraceStage;
  ok: boolean;
  durationMs: number;
  detail?: string;
  error?: string;
}

export interface TtsManifestEntry {
  key: string;
  file: string;
  rawText: string;
  naturalText: string;
  phonemes?: string;
  voice?: string;
  sampleRate: number;
  durationSec: number;
  bytes: number;
  model: string;
  generatedAtIso: string;
}

export interface TtsManifest {
  version: number;
  model: string;
  generatedAtIso: string;
  totalEntries: number;
  entries: Record<string, TtsManifestEntry>;
}

export interface CityPolicyCitation {
  id: string;
  topic: LawTopic;
  citation: string;
  title: string;
  quote: string;
  quoteType?: QuoteType;
}

export interface CityPolicyRecord {
  key: string;
  cityName: string;
  stateCode: string;
  stateName: string;
  isArizonaMetro: boolean;
  isStateCapital: boolean;
  lat: number;
  lon: number;
  departmentName: string;
  nonEmergencyPhone: string;
  policyPortalUrl: string;
  stateStatuteTitle: string;
  stateBarUrl: string;
  useOfForceSummary: string;
  dutyToIntervene: string;
  deescalationRule: string;
  citations: CityPolicyCitation[];
  sourceNote: string;
  crawledAtIso: string;
}

export interface CityPolicyCache {
  generatedAtIso: string;
  totalCities: number;
  totalStatesCovered: number;
  defaultCityKey: string;
  sources: string[];
  cities: Record<string, CityPolicyRecord>;
}

export interface MonthlyLegalPlan {
  id: string;
  name: string;
  monthlyPriceLabel: string;
  annualNote?: string;
  bestFor: string;
  encounterFeatures: string[];
  lowIncomeNote?: string;
  website: string;
}

