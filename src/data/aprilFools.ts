/**
 * April Fools Parody Dataset — "DE FUND THE POLICE™ — Official Municipal Budget Un-Funder"
 *
 * Wholesome, sharp bureaucratic satire punching up at bloated municipal gadget
 * invoices and PR spin, paired with genuine Know-Your-Rights constitutional footnotes.
 */

export interface BoondoggleItem {
  id: string;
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
  birriaTacos: number;
  potholeKevins: number;
  therapyRetrievers: number;
  workingPrinters: number;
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
 * Six initial fictional municipal wish-list items totaling exactly $1,200,000.
 */
export const INITIAL_BOONDOGGLES: BoondoggleItem[] = [
  {
    id: 'tactical-robo-dog-aviators',
    title: 'Tactical Robo-Dog With Reflective Aviators',
    department: 'Canine Optics & Vibes Division',
    cost: 180_000,
    emoji: '🦾',
    pitch:
      'Barks in 4K UHD while intimidating stray leaf blowers on quiet cul-de-sacs. Requires a $42,000 annual "Sit & Stay Cloud Plus" subscription or it simply refuses to cross damp grass.',
    satireTag: 'Subscription-Locked Barkware',
  },
  {
    id: 'suburban-apc-cupholders',
    title: 'Suburban APC With Heated Four-Zone Cupholders',
    department: 'Cul-de-Sac Amphibious Readiness Unit',
    cost: 340_000,
    emoji: '🚙',
    pitch:
      'Essential 14-ton armored troop carrier for braving the Trader Joe’s parking lot on a Sunday afternoon. Gets 3 gallons per mile and keeps four grande oat lattes at a mission-ready 145°F.',
    satireTag: '0.3 MPG · Latte Defense',
  },
  {
    id: 'donut-recon-drone',
    title: 'Military-Grade Donut Recon Drone',
    department: 'Aerial Glaze & Pastry Intelligence',
    cost: 120_000,
    emoji: '🛸',
    pitch:
      'Thermal-infrared quadcopter capable of locking onto fresh yeast-raised crullers within a six-mile radius before briefing snacks get stale. Currently only certified over the breakroom microwave.',
    satireTag: 'Thermal Cruller Telemetry',
  },
  {
    id: 'laser-parking-ticket-cannon',
    title: 'Laser-Guided Parking Ticket Cannon',
    department: 'High-Velocity Curb Compliance Taskforce',
    cost: 210_000,
    emoji: '🎯',
    pitch:
      'Fires waterproof citations at Mach 0.4 from three blocks away the millisecond a meter hits 00:00. Occasionally staples a $45 fine onto passing golden retrievers and decorative yard flamingos.',
    satireTag: 'Sub-Millisecond Meter Justice',
  },
  {
    id: 'ai-jaywalking-cloud',
    title: 'AI-Powered Jaywalking Suspicion Cloud',
    department: 'Predictive Crosswalk Synergy Office',
    cost: 255_000,
    emoji: '☁️',
    pitch:
      'Proprietary machine-learning dashboard that flags pedestrians who "look mildly indecisive near a curb." Still cannot tell a skateboarder apart from a very confident Canada goose.',
    satireTag: '84% Goose False-Positive Rate',
  },
  {
    id: 'inflatable-tough-banner',
    title: '37-Ft Inflatable "Look How Tough We Are" Ribbon Banner',
    department: 'Municipal Aura & Press Conference Bureau',
    cost: 95_000,
    emoji: '🎈',
    pitch:
      'Wacky-waving tactical tube arch required behind every podium before announcing the recovery of two stolen patio chairs. Includes three full-time blower techs and a backup generator.',
    satireTag: 'High-PSI Podium Gravitas',
  },
];

export const NEWS_TICKER_HEADLINES: string[] = [
  'BREAKING: City Council approves $85,000 study to find out why nobody reads the $85,000 study.',
  'POTHOLE KEVIN UPDATE: Orange cone #14 celebrates three-year term as acting roundabout mayor.',
  'TECH WATCH: Tactical Robo-Dog refuses curb patrol until City buys $14,000 "Puddle DLC" patch.',
  'PRINTER MIRACLE: Central Library copier prints one PDF without summoning IT; mayor declares holiday.',
  'RADAR CALIBRATION: Laser ticket cannon cites 42 park squirrels for expired acorn permits.',
  'DRONE REPORT: Thermal pastry quadcopter grounded after mistaking warm sourdough for high-speed pursuit.',
  'AUDIT DESK: 94% of redacted budget lines found to cover typos on "Tactical Bagel Platter."',
  'K-9 VIBES UNIT: Therapy Golden Retriever "Barnaby" promoted to Chief Morale Officer after eating clipboard.',
  'CIVIC MATH: Canceling one inflatable podium arch funds 7,916 birria tacos and zero awkward pressers.',
  'BREAKING: Department unveils 19-foot commemorative scissors to celebrate cutting its own red tape.',
];

export const PRESS_TRANSLATIONS: PressTranslation[] = [
  {
    id: 'spin-community-corridor',
    dept: 'Office of Proactive Optics',
    officialSpin:
      'We are deploying an enhanced community-facing kinetic presence corridor to optimize neighborhood compliance.',
    unfilteredReality:
      'We parked the new 14-ton truck outside the taco festival so the lieutenant could shoot an Instagram Reel.',
    absurdityRating: '9.4 / 10 · Peak Acronym Fog',
  },
  {
    id: 'spin-asset-modernization',
    dept: 'Quartermaster Synergy Desk',
    officialSpin:
      'Legacy patrol assets require urgent multi-modal tactical modernization to counter emerging suburban complexities.',
    unfilteredReality:
      'The defense contractor bought us steakhouse sliders and teased us that our Segways looked "so 2019."',
    absurdityRating: '9.8 / 10 · Slider-Induced Procurement',
  },
  {
    id: 'spin-surplus-reallocation',
    dept: 'Budgetary Narrative Taskforce',
    officialSpin:
      'Zero taxpayer dollars were negatively impacted thanks to an agile inter-departmental surplus reallocation.',
    unfilteredReality:
      'We raided the library roof-repair fund at 11:58 PM before anyone scrolled to page 412 of the PDF.',
    absurdityRating: '10 / 10 · Wet Ceiling Energy',
  },
  {
    id: 'spin-sunlight-portal',
    dept: 'Bureau of Sunlight & Faxes',
    officialSpin:
      'In alignment with radical civic transparency, all equipment invoices are published on our modernized public portal.',
    unfilteredReality:
      'It is a single 48 MB upside-down fax scanned in 2007 with Ctrl+F disabled.',
    absurdityRating: '9.1 / 10 · Analog Firewall',
  },
];

export const WHEEL_OUTCOMES: WheelOutcome[] = [
  {
    id: 'vibes-too-mysterious',
    label: 'Vibes Too Mysterious',
    color: '#A3E635',
    excuse:
      '"Your sedan was traveling at the exact posted speed limit, which our manual flags as suspiciously well-behaved."',
    realityCheck:
      'Translation: It is 11:45 PM on a Tuesday and nobody has rolled a stop sign near the overtime zone yet.',
    seriousNote:
      '4th Amendment Fact: Officers need specific, articulable facts of a traffic violation or crime—not vague "vibes"—to justify a stop. Calmly ask: "Am I being detained, or am I free to leave?"',
  },
  {
    id: 'air-freshener-hazard',
    label: 'Air Freshener Crime',
    color: '#FBBF24',
    excuse:
      '"That pine-tree air freshener is obstructing 0.4% of your windshield’s tactical horizon."',
    realityCheck:
      'Translation: Classic pretext pull-over deployed when a driver uses every blinker flawlessly.',
    seriousNote:
      '4th Amendment Fact: Even during a minor equipment stop, you never have to agree to a vehicle search. State clearly and politely: "I do not consent to any searches."',
  },
  {
    id: 'plate-bulb-dim',
    label: 'Plate Light Dim-ish',
    color: '#22D3EE',
    excuse:
      '"Your rear license plate bulb appeared roughly 12% less radiant than a municipal stadium floodlight."',
    realityCheck:
      'Translation: A three-second bulb hunch stretched into a twenty-minute fishing expedition.',
    seriousNote:
      '5th Amendment Fact: When driving, provide license, registration, and insurance as required by state law, but you have the right to decline investigative questions like "Where are you coming from?"',
  },
  {
    id: 'suspicious-politeness',
    label: 'Too Polite At Crosswalk',
    color: '#FB7185',
    excuse:
      '"You waved a pedestrian across the street with overly diplomatic eye contact."',
    realityCheck:
      'Translation: Basic neighborhood courtesy is currently under review by the Overfunded Patrol Handbook.',
    seriousNote:
      '5th Amendment Fact: To protect your right to silence, invoke it unambiguously out loud: "I am invoking my 5th Amendment right to remain silent and I would like an attorney."',
  },
  {
    id: 'unlicensed-taco-aroma',
    label: 'Too Many Taco Bags',
    color: '#A3E635',
    excuse:
      '"Squad radar detected an unpermitted concentration of cilantro and slow-braised birria aroma."',
    realityCheck:
      'Translation: Someone skipped lunch and the Donut Recon Drone battery died over a culvert.',
    seriousNote:
      '4th Amendment Fact: Police cannot search closed bags, gloveboxes, or locked trunks without your consent, a valid warrant, or a narrow legal exception such as probable cause.',
  },
  {
    id: 'blinker-104ft-early',
    label: 'Blinker 104ft Early',
    color: '#FBBF24',
    excuse:
      '"Code requires signaling 100 feet before turning; my calibrated eyeball clocked you at 104 feet."',
    realityCheck:
      'Translation: Measuring asphalt distances using pure intuition and an iced espresso.',
    seriousNote:
      '4th Amendment Fact: Under Rodriguez v. United States, a routine traffic stop may not be stretched beyond the time reasonably needed to handle the ticket without independent reasonable suspicion.',
  },
  {
    id: 'checked-mirror-twice',
    label: 'Glanced At Mirror',
    color: '#22D3EE',
    excuse:
      '"You checked your rearview mirror twice, which our predictive cloud calls pre-parallel-parking anxiety."',
    realityCheck:
      'Translation: Literally performing the exact safety scan taught in Driver’s Ed.',
    seriousNote:
      '1st & 5th Amendment Fact: Passengers generally have the right to remain silent and calmly record roadside stops from inside the vehicle without interfering physically.',
  },
  {
    id: 'foreign-library-sticker',
    label: 'Wrong Zip Bumper',
    color: '#FB7185',
    excuse:
      '"Your bumper displays a library sticker from three zip codes away, triggering a Local Vibe Audit."',
    realityCheck:
      'Translation: Crossing a municipal boundary without wearing an official neighborhood lanyard.',
    seriousNote:
      'Real-World Reminder: Keep hands visible, stay calm, never physically resist, state search non-consent aloud, and switch back to the Rights tab in this app anytime for state-specific scripts.',
  },
];

export const RUBBER_STAMPS: readonly string[] = [
  'AUDIT APPROVED · NO HOVERBOARDS',
  'RETURN TO TACO ECONOMY',
  'VOID WHERE OVERFUNDED',
  'CERTIFIED POTHOLE KEVIN COMPLIANT',
  'FISCAL REALITY RESTORED',
];

export const RECEIPT_REMARKS: readonly string[] = [
  'REMARK: Quartermaster wept softly into a heated cupholder.',
  'REMARK: Library printer celebrated by spitting out 40 flawless duplex PDFs.',
  'REMARK: Robo-Dog has been reassigned to guard the neighborhood salsa bar.',
  'REMARK: Pothole Kevin received dental, vision, and a fresh reflective stripe.',
  'REMARK: Zero tear-gas budgets were harmed; 100% of funds smelled like birria.',
];

export const MILESTONE_TIERS: readonly MilestoneTier[] = [
  {
    pctMin: 0,
    label: 'Too Polite',
    badge: '🧤',
    quip: 'Zero boondoggles un-funded yet. The Quartermaster just ordered gold-plated tactical coasters.',
  },
  {
    pctMin: 1,
    label: 'Moderately Unruly Citizen',
    badge: '📣',
    quip: 'Nice cut! Someone at City Hall just dropped an oat-milk cortado onto a glossy drone brochure.',
  },
  {
    pctMin: 50,
    label: 'Pothole Kevin Coalition',
    badge: '🚧',
    quip: 'Over half the toy chest cleared! Pothole Kevin has been sworn in as Acting Vice Mayor of Curb Appeal.',
  },
  {
    pctMin: 100,
    label: 'COMPLETE TAXPAYER ENLIGHTENMENT',
    badge: '👑',
    quip: 'Total municipal clarity achieved! Every dime liberated now buys tacos, therapy pups, and jam-free printers.',
  },
];

/**
 * Maps liberated budget percentage (0–100+) into the four civic satire milestone tiers.
 */
export function getMilestoneTier(pct: number): MilestoneTier {
  const safePct = Number.isFinite(pct) ? pct : 0;
  if (safePct >= 100) return MILESTONE_TIERS[3];
  if (safePct >= 50) return MILESTONE_TIERS[2];
  if (safePct > 0) return MILESTONE_TIERS[1];
  return MILESTONE_TIERS[0];
}

const COMMUNITY_UNIT_COSTS = {
  birriaTaco: 12,
  potholeKevin: 1200,
  therapyRetriever: 3500,
  workingPrinter: 600,
} as const;

/**
 * Converts liberated municipal gadget dollars into equivalent everyday community goods.
 */
export function computeCommunityYield(savedDollars: number): CommunityYieldSummary {
  const safeSaved =
    Number.isFinite(savedDollars) && savedDollars > 0 ? Math.floor(savedDollars) : 0;

  const birriaTacos = Math.floor(safeSaved / COMMUNITY_UNIT_COSTS.birriaTaco);
  const potholeKevins = Math.floor(safeSaved / COMMUNITY_UNIT_COSTS.potholeKevin);
  const therapyRetrievers = Math.floor(safeSaved / COMMUNITY_UNIT_COSTS.therapyRetriever);
  const workingPrinters = Math.floor(safeSaved / COMMUNITY_UNIT_COSTS.workingPrinter);

  let headlineSummary: string;
  if (safeSaved === 0) {
    headlineSummary =
      'Zero dollars liberated yet — the Robo-Dog keeps its designer aviators.';
  } else if (birriaTacos === 0) {
    headlineSummary = `$${safeSaved.toLocaleString('en-US')} liberated — enough for guacamole upgrades and pure civic audacity.`;
  } else {
    headlineSummary = `$${safeSaved.toLocaleString('en-US')} freed = ${birriaTacos.toLocaleString('en-US')} birria tacos, ${potholeKevins.toLocaleString('en-US')} Pothole Kevins, ${therapyRetrievers.toLocaleString('en-US')} therapy golden retrievers, or ${workingPrinters.toLocaleString('en-US')} working library printers.`;
  }

  return {
    birriaTacos,
    potholeKevins,
    therapyRetrievers,
    workingPrinters,
    headlineSummary,
  };
}

function formatMoney(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return `$${safe.toLocaleString('en-US')}`;
}

/**
 * Builds a deterministic retro thermal taxpayer "Un-Receipt" suitable for clipboard copy or download.
 */
export function formatReceiptText(params: ReceiptFormatParams): string {
  const cleanAlias =
    params.alias.trim().slice(0, 42) || 'CONCERNED POTHOLE ENTHUSIAST';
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
    '   DE FUND THE POLICE™ · CIVIC AUDIT HQ   ',
    '    APRIL 1 EDITION · MUNICIPAL RECEIPT   ',
    '==========================================',
    `TAXPAYER ALIAS : ${cleanAlias.toUpperCase()}`,
    `BOONDOGGLES CUT: ${params.unFundedCount} ITEM(S)`,
    `CUSTOM ENTRIES : ${params.customItemsAdded} SUBMITTED`,
    '------------------------------------------',
    `TOTAL LIBERATED: ${formatMoney(savedDollars)}`,
    `TARGET BUDGET  : ${formatMoney(totalBudget)} (${pct}%)`,
    `CIVIC RANK     : ${tier.badge} ${tier.label}`,
    '------------------------------------------',
    'COMMUNITY REALLOCATION EQUIVALENT:',
    ` * Birria Tacos (@$12)         : ${params.yieldSummary.birriaTacos.toLocaleString('en-US')}`,
    ` * Working Printers (@$600)    : ${params.yieldSummary.workingPrinters.toLocaleString('en-US')}`,
    ` * Pothole Cones "Kevin" (@1.2k): ${params.yieldSummary.potholeKevins.toLocaleString('en-US')}`,
    ` * Therapy Retrievers (@$3.5k) : ${params.yieldSummary.therapyRetrievers.toLocaleString('en-US')}`,
    '------------------------------------------',
    `[STAMP: ${stamp}]`,
    remark,
    '==========================================',
    '   THANK YOU FOR FUNDING ACTUAL HUMANS.   ',
    '   PARODY MODE ONLY · REAL RIGHTS INSIDE. ',
    '==========================================',
  ];

  return lines.join('\n');
}
