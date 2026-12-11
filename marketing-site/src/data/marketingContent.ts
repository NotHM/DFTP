export interface MobileScreenShot {
  id: string;
  label: string;
  title: string;
  summary: string;
  imageSrc: string;
  badge: string;
}

export interface FundingPillar {
  id: string;
  sharePercent: number;
  title: string;
  subtitle: string;
  description: string;
  examples: string[];
  accentClass: string;
}

export interface StageStep {
  id: string;
  number: string;
  name: string;
  threshold: string;
  actionSummary: string;
  screenId: string;
}

export interface PricingTier {
  id: string;
  name: string;
  priceDollars: number;
  cadence: string;
  badge?: string;
  tagline: string;
  features: string[];
  highlighted?: boolean;
}

export const MOBILE_SCREENS: MobileScreenShot[] = [
  {
    id: 'questioning',
    label: '5 Stages Guide',
    title: 'Real-Time Stage Escalation & Reasonable-Person Prompts',
    summary:
      'Know the exact legal line separating casual police questioning from detention, arrest, and formal charges — plus de-escalating, courtroom-clean questions.',
    imageSrc: '/screens/03-stage-1-questioning.png',
    badge: 'Offline Stage Navigator',
  },
  {
    id: 'arrested',
    label: 'Arrested Protocol',
    title: '1-Tap Arrested SOS, Address SMS & 15% Battery Auto-Encrypt',
    summary:
      'Immediately locks display touch controls, texts your lawyer and family with resolved street address + city, records video/audio, and encrypts the vault before your battery dies.',
    imageSrc: '/screens/10-detained-custody-arrested.png',
    badge: 'Custody Defense',
  },
  {
    id: 'warrants',
    label: 'ICE Warrants',
    title: 'Doorstep Judicial vs. Administrative ICE Warrant Verifier',
    summary:
      'Step-by-step doorway checklist that catches unsigned DHS/ICE Form I-200 or I-205 paperwork and surfaces bilingual Red Cards on a touch-locked screen.',
    imageSrc: '/screens/13-doorstep-warrants.png',
    badge: '4th Amendment & Vienna Art. 36',
  },
  {
    id: 'laws',
    label: '56-City Laws',
    title: '56-City Police Use-of-Force & Statutory Quote Builder',
    summary:
      'Curated federal, state, and municipal policy summaries across 56 U.S. cities with 1st Amendment recording protections and instant audio playback.',
    imageSrc: '/screens/14-laws-and-city-policies.png',
    badge: 'Geo-Aware Statutes',
  },
  {
    id: 'fullscreen',
    label: 'Silent Display',
    title: 'High-Contrast Touch-Locked Constitutional Assertion Card',
    summary:
      'Hold silently across a car window or custody counter without unlocking your phone (Riley v. California). 180-degree window flip built in.',
    imageSrc: '/screens/20-urgent-fullscreen-modal.png',
    badge: 'De-Escalation UI',
  },
  {
    id: 'voice',
    label: '272 Offline Voices',
    title: 'Pre-Cached Kokoro-82M Neural Voices & AES-256-GCM Vault',
    summary:
      'All 272 pre-written invocations run from compressed offline MP3 cache with zero internet needed — backed by password-gated hybrid encryption.',
    imageSrc: '/screens/18-settings-voice-and-vault.png',
    badge: 'Zero Cloud Dependency',
  },
];

export const FUNDING_PILLARS: FundingPillar[] = [
  {
    id: 'aclu',
    sharePercent: 40,
    title: 'ACLU & Constitutional Litigation Grants',
    subtitle: 'Challenging unlawful sweeps, warrantless searches & civil liberties erosion',
    description:
      'Allocated toward ACLU state & national civil-liberties defense funds backing precedent-setting Fourth, Fifth, and Sixth Amendment challenges.',
    examples: [
      'Warrantless smartphone & biometric compulsion litigation',
      'First Amendment police-accountability recording defense',
      'Statewide unconstitutional stop-and-ID injunctions',
    ],
    accentClass: 'from-lime-400/20 to-emerald-400/10 border-lime-400/40 text-lime-300',
  },
  {
    id: 'defenders',
    sharePercent: 35,
    title: 'Public Defenders & Rapid Legal Defense',
    subtitle: 'Putting counsel in the room before rights are waived under pressure',
    description:
      'Funds public defender fellowships, indigent defense investigative resources, interpreter access, and emergency arraignment support.',
    examples: [
      'Public defender investigator & trial-prep stipends',
      'Emergency immigration & consular defense hotlines',
      'Low-income bail & pretrial release legal clinics',
    ],
    accentClass: 'from-sky-400/20 to-indigo-400/10 border-sky-400/40 text-sky-300',
  },
  {
    id: 'accountability',
    sharePercent: 25,
    title: 'Civil Rights Lawsuits to Defund Police & ICE Abuses',
    subtitle: '42 U.S.C. § 1983 accountability suits & municipal divestment litigation',
    description:
      'Supports civil rights plaintiff litigation targeting wrongful detention, unlawful ICE detainers, excessive force, and bloated enforcement budgets.',
    examples: [
      '42 U.S.C. § 1983 excessive-force & unlawful detention claims',
      'Municipal ICE detainer & sanctuary-violation challenges',
      'Consent-decree monitoring & budget transparency actions',
    ],
    accentClass: 'from-rose-500/20 to-amber-500/10 border-rose-400/40 text-rose-300',
  },
];

export const STAGE_WALKTHROUGH: StageStep[] = [
  {
    id: 'questioning',
    number: '01',
    name: 'Questioning',
    threshold: 'Consensual Encounter',
    actionSummary:
      'One-tap spoken and fullscreen cards ask cleanly: "Am I being detained, or am I free to leave?" while preserving witness recording distance.',
    screenId: 'questioning',
  },
  {
    id: 'investigated',
    number: '02',
    name: 'Investigated',
    threshold: 'Reasonable Articulable Suspicion',
    actionSummary:
      'Guides you through duress-free refusal of searches, physical ID duties only where mandated by state law, and zero volunteered explanations.',
    screenId: 'laws',
  },
  {
    id: 'detained',
    number: '03',
    name: 'Detained',
    threshold: 'Terry Stop / Custody Threshold',
    actionSummary:
      'Activates courtroom checklists for Edwards silence invocation, unlawful-detention objection phrasing, and audio/video timestamp preservation.',
    screenId: 'fullscreen',
  },
  {
    id: 'arrested',
    number: '04',
    name: 'Arrested',
    threshold: 'Probable Cause & Physical Custody',
    actionSummary:
      'Locks phone touch input, texts lawyer & family exact street address + city, records until 15% battery, then encrypts your evidence vault.',
    screenId: 'arrested',
  },
  {
    id: 'charged',
    number: '05',
    name: 'Charged',
    threshold: 'Formal Arraignment & Defense',
    actionSummary:
      'Exports password-protected evidence clips with SHA-256 integrity hashes and connects you to state public defenders and free legal directories.',
    screenId: 'voice',
  },
];

export const CORE_FEATURES = [
  {
    title: '272 Pre-Cached Natural Voices',
    tag: 'Works in Airplane Mode',
    description:
      'Local Kokoro-82M MP3 voices speak firm constitutional statements aloud cleanly with one-tap pause/resume, falling back gracefully if muted or offline.',
  },
  {
    title: 'Doorstep ICE & Search Warrant Checker',
    tag: 'Immigrant & Occupant Defense',
    description:
      'Inspects judicial signature vs. DHS Form I-200/I-205 administrative paper on the spot, plus Vienna Convention Article 36 consular notice.',
  },
  {
    title: 'SHA-256 Evidence Recorder + 15% Battery Vault',
    tag: 'ECDH + AES-256-GCM',
    description:
      'Captures audio or front/rear video with live wall-clock overlay and hashes, automatically sealing documents & clips when battery drops to 15%.',
  },
  {
    title: '56-City Use-of-Force & Recording Statutes',
    tag: 'No Cloud Lookup Required',
    description:
      'Bundled federal baseline plus city-specific police duty-to-intervene and first-amendment recording citations ready anywhere without signal.',
  },
  {
    title: 'Legal Observer & Multilingual Modes',
    tag: '10 Languages Supported',
    description:
      'Defaults cleanly to Peaceful Legal Observer mode with dedicated profiles for Immigrant Consular Rights, 5th/6th Silence, or ADA/Deaf visual cards.',
  },
  {
    title: 'Zero Ads, Trackers, or Telemetry Sales',
    tag: 'On-Device Privacy First',
    description:
      'Personal cards, attorney numbers, family contacts, and vault IDs never leave your handset for analytics or ad targeting.',
  },
];

export const PRICING_PLANS: PricingTier[] = [
  {
    id: 'guardian',
    name: 'Single Guardian',
    priceDollars: 9.99,
    cadence: 'one-time purchase',
    tagline: 'Full offline mobile defense app on iOS, Android, or encrypted PWA install.',
    features: [
      'All 272 offline neural MP3 legal invocations',
      '5-Stage encounter & courtroom evidence checklists',
      '15% battery auto-lock & AES-256-GCM Evidence Vault',
      '56-city policy summaries & doorstep warrant checker',
      'Net proceeds routed 100% to ACLU, Public Defenders & § 1983 suits',
    ],
  },
  {
    id: 'sustainer',
    name: 'Defender Sustainer',
    priceDollars: 19,
    cadence: 'per year',
    badge: 'Most Funded Impact',
    highlighted: true,
    tagline: 'Ongoing civil-rights courtroom funding plus multi-device sync backups you control.',
    features: [
      'Everything in Single Guardian across personal devices',
      'Priority stateless statute & city-policy dataset updates',
      'Downloadable quarterly fund allocation ledger receipts',
      'Recurring annual contribution to ACLU & public defender fellowships',
      'Supports active 42 U.S.C. § 1983 litigation against Police & ICE abuse',
    ],
  },
  {
    id: 'collective',
    name: 'Observer Collective (5-Pack)',
    priceDollars: 39,
    cadence: 'one-time · 5 licenses',
    tagline: 'Built for legal-observer cohorts, mutual-aid canvassers, families & campus groups.',
    features: [
      '5 transferable mobile app / offline PWA activation passes',
      'Pre-configured Legal Observer & Immigrant defense profiles',
      'Shared municipal Know-Your-Rights pocket printables',
      'Maximizes direct per-seat civil-rights legal defense funding',
    ],
  },
];

export const FAQ_ITEMS = [
  {
    q: 'How are paid app revenues allocated to the ACLU, public defenders, and lawsuits?',
    a: 'All proceeds after mandatory app-store distribution or payment processing fees (~15% App Store / Google Play Small Business fee, or ~3% direct web card processing) are committed across three civil-rights buckets: 40% ACLU & constitutional litigation grants, 35% public defender and rapid legal defense support, and 25% strategic civil-rights lawsuits challenging unconstitutional policing and ICE abuses.',
  },
  {
    q: 'Is DFTP affiliated with or endorsed by the ACLU?',
    a: 'No. DFTP is an independent civil-rights software project and is not affiliated with, sponsored by, or officially endorsed by the American Civil Liberties Union (ACLU). Grant allocations represent DFTP’s independent revenue-routing commitment.',
  },
  {
    q: 'Why is DFTP a paid app instead of free with ads?',
    a: 'Free legal-tech apps rely on data brokers, ad networks, or venture investors — three things incompatible with privacy during police or ICE encounters. A straightforward upfront price funds continuous legal updates, eliminates tracking completely, and turns every download into direct courtroom backing.',
  },
  {
    q: 'Does the app still speak and unlock cards if police jam or cut mobile service?',
    a: 'Yes. All 272 English voice files, 56 city statute summaries, translated Red Cards, doorway warrant checks, and cryptographic vault tools work completely offline with zero network connection.',
  },
  {
    q: 'What does clicking “Download & Fund Defense” do before public App Store review finishes?',
    a: 'During pre-store rollout, selecting a plan shows your transparent proceeds-routing receipt and lets you launch or reserve the offline mobile PWA build directly without storing payment card numbers on this static marketing site.',
  },
];
