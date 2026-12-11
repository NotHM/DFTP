/**
 * Hidden East Valley Civic Conduct & Expense Audit Dataset
 * Covers publicly documented police conduct, settlement, DOJ oversight, and municipal
 * budget/overtime issues across Phoenix, Mesa, Tempe, and Chandler, Arizona.
 */

export interface BoondoggleItem {
  id: string;
  city: 'Phoenix' | 'Mesa' | 'Tempe' | 'Chandler' | 'East Valley';
  title: string;
  department: string;
  cost: number;
  emoji: string;
  pitch: string;
  satireTag: string;
}

export interface PressTranslation {
  id: string;
  dept: string;
  officialSpin: string;
  unfilteredReality: string;
  absurdityRating: string;
}

export interface WheelOutcome {
  id: string;
  label: string;
  color: string;
  excuse: string;
  realityCheck: string;
  seriousNote: string;
}

export interface MilestoneTier {
  pctMin: number;
  label: string;
  badge: string;
  quip: string;
}

export interface CommunityYieldSummary {
  coolingCenters: number;
  valleyTeachers: number;
  crisisTeams: number;
  librarySeasons: number;
  headlineSummary: string;
}

export interface ReceiptFormatParams {
  alias: string;
  savedDollars: number;
  totalBudget: number;
  unFundedCount: number;
  yieldSummary: CommunityYieldSummary;
  customItemsAdded: number;
}

/**
 * Six documented Phoenix, Mesa, Tempe & Chandler conduct/liability & budget expense lines
 * totaling $65,000,000 in taxpayer impact.
 */
export const INITIAL_BOONDOGGLES: BoondoggleItem[] = [
  {
    id: 'phx-misconduct-settlements',
    city: 'Phoenix',
    title: 'Phoenix PD Misconduct & Wrongful-Death Settlements',
    department: 'City of Phoenix · Risk Pool & General Fund (Since 2016)',
    cost: 40_000_000,
    emoji: '⚖️',
    pitch:
      'Public records show Phoenix taxpayers have paid at least $40M in police misconduct and wrongful-death settlements since 2016 — even as the police budget topped $1B while parks, libraries, and arts programs faced budget cuts.',
    satireTag: 'Phoenix · $40M+ Payouts',
  },
  {
    id: 'phx-doj-probe-overhead',
    city: 'Phoenix',
    title: 'Phoenix DOJ Pattern-or-Practice Investigation Overhead',
    department: 'Phoenix PD · Federal Civil Rights Findings (June 2024)',
    cost: 10_000_000,
    emoji: '📂',
    pitch:
      'Following the June 2024 DOJ findings report citing excessive force, 1st Amendment violations, and unlawful property disposal, Phoenix reported over $10M in compliance costs ($8.6M staff hours compiling 180k docs & 22k bodycam videos + $1.6M outside counsel).',
    satireTag: 'Phoenix · DOJ Probe Tab',
  },
  {
    id: 'mesa-shaver-settlement',
    city: 'Mesa',
    title: 'Mesa PD Hotel-Hallway Shooting Settlement & Force Claims',
    department: 'City of Mesa · Liability Pool & $317M Annual PD Budget',
    cost: 8_000_000,
    emoji: '🏛️',
    pitch:
      'Mesa taxpayers funded an $8M wrongful-death settlement to the family of Daniel Shaver alongside additional excessive-force suits, while Mesa’s annual police budget climbed to ~$314M–$317M led by personnel and overtime increases.',
    satireTag: 'Mesa · $8M Settlement',
  },
  {
    id: 'tempe-crash-civil-rights',
    city: 'Tempe',
    title: 'Tempe PD Red-Light Cruiser Crash & Gunpoint Detention Payouts',
    department: 'City of Tempe · Municipal Risk Pool Amid Deficit Debates',
    cost: 2_400_000,
    emoji: '🚨',
    pitch:
      'Includes Tempe’s $2.1M settlement after a speeding officer ran a red light causing a stillbirth and $300,000 paid to a Black hotel employee held at gunpoint — billed to taxpayers while city leaders wrestle with ~$10M budget deficit choices.',
    satireTag: 'Tempe · $2.4M Liability',
  },
  {
    id: 'chandler-force-litigation',
    city: 'Chandler',
    title: 'Chandler PD Wrongful-Death Payout & Active Crisis-Force Claims',
    department: 'City of Chandler · Legal Settlements & Public Safety Reserve',
    cost: 1_125_000,
    emoji: '🧾',
    pitch:
      'Chandler paid $1,125,000 to settle the wrongful-death lawsuit for 17-year-old Anthony Cano, while taxpayers face ongoing multi-million-dollar lawsuits involving a fatal mental-health crisis shooting and mistaken-identity force.',
    satireTag: 'Chandler · $1.125M+ Claims',
  },
  {
    id: 'east-valley-overtime-risk',
    city: 'East Valley',
    title: 'East Valley Unchecked Overtime & Self-Insured Risk Surcharges',
    department: 'Phoenix · Mesa · Tempe · Chandler General Funds',
    cost: 3_475_000,
    emoji: '⏱️',
    pitch:
      'Recurring police overtime overruns and rising municipal liability insurance premiums across Phoenix, Mesa, Tempe, and Chandler draw straight from general-fund reserves needed for Valley heat relief, schools, and neighborhood roads.',
    satireTag: 'Valley-Wide · Overtime Drain',
  },
];

export const NEWS_TICKER_HEADLINES: string[] = [
  'PHOENIX AUDIT: June 2024 DOJ report documented systemic 1st/4th Amendment & excessive-force violations; city compliance tab topped $10M.',
  'PHOENIX BUDGET: Police allocations crossed $1 billion while city council trimmed millions from parks, libraries, and arts.',
  'MESA LEDGER: Annual police spending sits near $317M, with overtime and personnel hikes driving over half of new costs.',
  'MESA LIABILITY: Taxpayers paid $8M to settle the Daniel Shaver wrongful-death case alongside recurring excessive-force litigation.',
  'TEMPE RISK POOL: City paid $2.1M after a speeding cruiser ran a red light and $300k after an officer held a hotel worker at gunpoint.',
  'TEMPE DEFICIT WATCH: City council and police unions clash over ~$10M deficit cuts while overtime spending stays under scrutiny.',
  'CHANDLER COURTS: City paid $1.125M in the Anthony Cano fatal foot-pursuit settlement while fresh $10M crisis-response claims remain pending.',
  'VALLEY HEAT MATH: Reallocating $65M in misconduct payouts and overtime could fund 433 Valley heat-relief cooling centers or 1,000 teachers.',
];

export const PRESS_TRANSLATIONS: PressTranslation[] = [
  {
    id: 'spin-phoenix-doj',
    dept: 'Phoenix City Hall · PhxPD Budget & DOJ Response',
    officialSpin:
      'We remain deeply committed to community-centered modernization while prudently balancing general-fund priorities across municipal amenities.',
    unfilteredReality:
      'We spent $10M fighting and processing a federal civil-rights investigation, paid $40M+ in settlements since 2016, pushed the PD budget past $1B, and still cut parks and library funding.',
    absurdityRating: '9.7 / 10 · Billion-Dollar Spin',
  },
  {
    id: 'spin-mesa-overtime',
    dept: 'Mesa Municipal Budget · Mesa PD Personnel Desk',
    officialSpin:
      'Year-over-year public safety adjustments reflect essential operational readiness, retention packages, and dynamic shift coverage.',
    unfilteredReality:
      'Police spending hit ~$317M/year with overtime gobbling more than half of new outlays — on top of $8M+ in taxpayer-funded misconduct settlements.',
    absurdityRating: '9.4 / 10 · Overtime Fog',
  },
  {
    id: 'spin-tempe-risk',
    dept: 'Tempe Public Safety · Risk Management & Deficit Office',
    officialSpin:
      'Isolated field incidents have been resolved through standard municipal risk channels without compromising neighborhood fiscal stewardship.',
    unfilteredReality:
      'Taxpayers absorbed a $2.1M red-light cruiser crash payout and a $300k wrongful-gunpoint settlement right before getting told the city faces a ~$10M budget squeeze.',
    absurdityRating: '9.5 / 10 · Risk-Pool Acrobatics',
  },
  {
    id: 'spin-chandler-claims',
    dept: 'Chandler City Attorney · Public Safety Accountability',
    officialSpin:
      'Settlements represent business decisions to avoid protracted litigation costs and do not reflect systemic gaps in crisis-intervention protocols.',
    unfilteredReality:
      '$1.125M already paid out in the Anthony Cano shooting, with multi-million-dollar mental-health crisis and mistaken-identity force suits still queued up for Chandler taxpayers.',
    absurdityRating: '9.2 / 10 · Standard Non-Admission',
  },
];

export const WHEEL_OUTCOMES: WheelOutcome[] = [
  {
    id: 'phx-first-amendment',
    label: 'PHX Filming Line',
    color: '#A3E635',
    excuse:
      '"Step back three more blocks — your cell phone lens is interfering with our downtown sidewalk optics."',
    realityCheck:
      'Phoenix Context: The June 2024 DOJ report explicitly flagged Phoenix PD for retaliating against peaceful protesters and people recording in public.',
    seriousNote:
      '1st Amendment Fact: You have the right to openly record police performing public duties from a safe, non-interfering distance (Glik v. Cunniffe; Fields v. Philadelphia). Obey lawful safety perimeters calmly.',
  },
  {
    id: 'mesa-main-stop',
    label: 'Mesa Main St Stop',
    color: '#FBBF24',
    excuse:
      '"You looked briefly toward the light-rail platform — let me see everyone’s ID right now."',
    realityCheck:
      'Mesa Context: Broad fishing stops blur consensual questioning with Terry detentions when passengers do not ask if they are free to leave.',
    seriousNote:
      'Arizona Law (A.R.S. § 13-2412): You are only required to state your true full name if lawfully detained on reasonable suspicion of a crime — never during a purely consensual chat.',
  },
  {
    id: 'tempe-mill-patrol',
    label: 'Mill Ave Patrol',
    color: '#22D3EE',
    excuse:
      '"We received a vague call matching a dark hoodie near Mill Avenue — mind if we check your backpack?"',
    realityCheck:
      'Tempe Context: Tempe paid $300,000 after an officer held an innocent Black hotel worker at gunpoint based on a mistaken description.',
    seriousNote:
      '4th Amendment Fact: Never physically resist, keep hands visible, and clearly state on record: "I do not consent to any search of my person, bag, or phone."',
  },
  {
    id: 'chandler-tint-check',
    label: 'Chandler Tint Stop',
    color: '#FB7185',
    excuse:
      '"Your window tint looked borderline along Price Road — where are you coming from tonight?"',
    realityCheck:
      'Chandler Context: Equipment stops often pivot into rapid-fire investigative questions designed to extend the stop without new probable cause.',
    seriousNote:
      '4th & 5th Amendment Fact (Rodriguez v. U.S.): Provide license, registration, and proof of insurance when driving, then invoke silence on investigative questions. Police cannot prolong a ticket stop without independent reasonable suspicion.',
  },
  {
    id: 'us60-plate-light',
    label: 'US-60 Plate Bulb',
    color: '#A3E635',
    excuse:
      '"Your rear tag lamp looked a little dim passing Alma School — mind stepping out while we look around the trunk?"',
    realityCheck:
      'East Valley Corridor: Minor equipment stops on US-60 and Loop 101 routinely turn into consent-search requests.',
    seriousNote:
      '4th Amendment Fact: If ordered out of the car (Pennsylvania v. Mimms), step out calmly, close the door behind you, and state aloud: "I do not consent to any search of my vehicle or phone."',
  },
  {
    id: 'phx-unhoused-sweep',
    label: 'PHX Property Sweep',
    color: '#FBBF24',
    excuse:
      '"Leave your backpack on the curb for inspection while we clear this block."',
    realityCheck:
      'Phoenix DOJ Finding: Federal investigators found Phoenix PD unlawfully detained unhoused people and destroyed personal belongings without due process.',
    seriousNote:
      '4th & 14th Amendment Fact: Personal bags and devices retain constitutional protection against arbitrary seizure or destruction. Document badge numbers and state non-consent clearly.',
  },
  {
    id: 'tempe-noise-doorstep',
    label: 'Tempe Door Knock',
    color: '#22D3EE',
    excuse:
      '"Just open the front door for two seconds so we can step inside and clear a neighborhood call."',
    realityCheck:
      'Tempe / ASU Area: Officers often ask residents to step inside or hold the door open without a judge-signed warrant.',
    seriousNote:
      '4th Amendment Fact (Payton / Steagald): You do not have to open your door or consent to entry without a valid judge-signed judicial warrant. Ask them to slide any warrant under the door or hold it to a window.',
  },
  {
    id: 'valley-phone-handover',
    label: 'Phone Handover Ask',
    color: '#FB7185',
    excuse:
      '"Hand me your unlocked phone so I can verify your insurance card and clear this faster."',
    realityCheck:
      'Valley-Wide Trap: Once you hand over an unlocked device, officers may claim implied consent or view notifications and recordings.',
    seriousNote:
      '4th Amendment Fact (Riley v. California): Keep sole physical possession of your phone at all times. Display your screen behind glass or at a safe distance and use a passcode instead of biometrics.',
  },
];

export const RUBBER_STAMPS: readonly string[] = [
  'EAST VALLEY AUDIT LOGGED',
  'FUND HEAT RELIEF NOT PAYOUTS',
  'TAXPAYER ACCOUNTABILITY RECORD',
  'PUBLIC RECORD VERIFIED',
  'REALLOCATE TO VALLEY RESIDENTS',
];

export const RECEIPT_REMARKS: readonly string[] = [
  'REMARK: Phoenix parks and libraries should not shrink to cover misconduct payouts.',
  'REMARK: Mesa taxpayers deserve transparency before another overtime overrun.',
  'REMARK: Tempe risk-pool payouts belong in heat-relief and crisis-response budgets.',
  'REMARK: Chandler crisis calls need trained mental-health teams, not liability claims.',
  'REMARK: Every dollar audited stays on record for East Valley voters and council hearings.',
];

export const MILESTONE_TIERS: readonly MilestoneTier[] = [
  {
    pctMin: 0,
    label: 'Unexamined Ledger',
    badge: '📋',
    quip: 'Zero Valley liability or overtime lines audited yet. Slide any Phoenix, Mesa, Tempe, or Chandler line item below to see what taxpayers could fund instead.',
  },
  {
    pctMin: 1,
    label: 'East Valley Watchdog',
    badge: '🔎',
    quip: 'Audit underway — every dollar shifted out of misconduct payouts and overtime funds real Valley heat relief, teachers, and mobile crisis teams.',
  },
  {
    pctMin: 50,
    label: 'Maricopa Budget Hawk',
    badge: '🦅',
    quip: 'Over half of the $65M Valley conduct & expense ledger reallocated into schools, cooling centers, and non-police behavioral health teams.',
  },
  {
    pctMin: 100,
    label: 'FULL EAST VALLEY ACCOUNTABILITY',
    badge: '🏛️',
    quip: '100% of the $65M Phoenix, Mesa, Tempe & Chandler misconduct/overtime ledger reallocated into Valley community infrastructure.',
  },
];

/**
 * Maps reallocated budget percentage (0–100+) into the four East Valley civic audit tiers.
 */
export function getMilestoneTier(pct: number): MilestoneTier {
  const safePct = Number.isFinite(pct) ? pct : 0;
  if (safePct >= 100) return MILESTONE_TIERS[3];
  if (safePct >= 50) return MILESTONE_TIERS[2];
  if (safePct > 0) return MILESTONE_TIERS[1];
  return MILESTONE_TIERS[0];
}

const COMMUNITY_UNIT_COSTS = {
  coolingCenter: 150_000,
  valleyTeacher: 65_000,
  crisisTeam: 250_000,
  librarySeason: 12_000,
} as const;

/**
 * Converts reallocated Phoenix/Mesa/Tempe/Chandler conduct & expense dollars
 * into concrete East Valley community resources.
 */
export function computeCommunityYield(savedDollars: number): CommunityYieldSummary {
  const safeSaved =
    Number.isFinite(savedDollars) && savedDollars > 0 ? Math.floor(savedDollars) : 0;

  const coolingCenters = Math.floor(safeSaved / COMMUNITY_UNIT_COSTS.coolingCenter);
  const valleyTeachers = Math.floor(safeSaved / COMMUNITY_UNIT_COSTS.valleyTeacher);
  const crisisTeams = Math.floor(safeSaved / COMMUNITY_UNIT_COSTS.crisisTeam);
  const librarySeasons = Math.floor(safeSaved / COMMUNITY_UNIT_COSTS.librarySeason);

  let headlineSummary: string;
  if (safeSaved === 0) {
    headlineSummary =
      'Zero dollars reallocated yet — Phoenix, Mesa, Tempe & Chandler general funds still carry the full $65M conduct & expense tab.';
  } else if (librarySeasons === 0) {
    headlineSummary = `$${safeSaved.toLocaleString('en-US')} reallocated toward East Valley neighborhood heat-relief and community services.`;
  } else {
    headlineSummary = `$${safeSaved.toLocaleString('en-US')} reallocated = ${coolingCenters.toLocaleString('en-US')} Valley cooling centers, ${valleyTeachers.toLocaleString('en-US')} public school teacher salaries, ${crisisTeams.toLocaleString('en-US')} mobile crisis teams, or ${librarySeasons.toLocaleString('en-US')} neighborhood library seasons.`;
  }

  return {
    coolingCenters,
    valleyTeachers,
    crisisTeams,
    librarySeasons,
    headlineSummary,
  };
}

function formatMoney(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return `$${safe.toLocaleString('en-US')}`;
}

/**
 * Builds a deterministic East Valley Taxpayer Accountability Receipt for copy or PNG export.
 */
export function formatReceiptText(params: ReceiptFormatParams): string {
  const cleanAlias =
    params.alias.trim().slice(0, 42) || 'EAST VALLEY TAXPAYER';
  const totalBudget =
    Number.isFinite(params.totalBudget) && params.totalBudget > 0
      ? Math.round(params.totalBudget)
      : 0;
  const savedDollars =
    Number.isFinite(params.savedDollars) && params.savedDollars > 0
      ? Math.round(params.savedDollars)
      : 0;
  const pct =
    totalBudget > 0 ? Math.min(100, Math.round((savedDollars / totalBudget) * 100)) : 0;
  const tier = getMilestoneTier(pct);

  const seed = Math.abs(savedDollars + params.unFundedCount * 17 + params.customItemsAdded * 31);
  const stamp = RUBBER_STAMPS[seed % RUBBER_STAMPS.length];
  const remark = RECEIPT_REMARKS[seed % RECEIPT_REMARKS.length];

  const lines = [
    '==========================================',
    '  DFTP · EAST VALLEY CONDUCT & EXPENSE HQ ',
    '   PHOENIX · MESA · TEMPE · CHANDLER, AZ  ',
    '==========================================',
    `RESIDENT ALIAS : ${cleanAlias.toUpperCase()}`,
    `LINES AUDITED  : ${params.unFundedCount} ITEM(S)`,
    `CUSTOM ENTRIES : ${params.customItemsAdded} SUBMITTED`,
    '------------------------------------------',
    `REALLOCATED    : ${formatMoney(savedDollars)}`,
    `VALLEY LEDGER  : ${formatMoney(totalBudget)} (${pct}%)`,
    `AUDIT TIER     : ${tier.badge} ${tier.label}`,
    '------------------------------------------',
    'EAST VALLEY COMMUNITY EQUIVALENT:',
    ` * Cooling Centers (@$150k)   : ${params.yieldSummary.coolingCenters.toLocaleString('en-US')}`,
    ` * Valley Teachers (@$65k)    : ${params.yieldSummary.valleyTeachers.toLocaleString('en-US')}`,
    ` * Mobile Crisis Units (@250k): ${params.yieldSummary.crisisTeams.toLocaleString('en-US')}`,
    ` * Library Seasons (@$12k)    : ${params.yieldSummary.librarySeasons.toLocaleString('en-US')}`,
    '------------------------------------------',
    `[STAMP: ${stamp}]`,
    remark,
    '==========================================',
    '  PUBLIC RECORD SUMMARY · KNOW YOUR RIGHTS',
    '==========================================',
  ];

  return lines.join('\n');
}
