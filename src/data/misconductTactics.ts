export type MisconductCategory =
  | 'stops'
  | 'searches'
  | 'coercion'
  | 'force_accountability';

export type MisconductSeverity = 'high' | 'critical';

export interface MisconductPrecedent {
  caseTitle: string;
  outcomeType: 'officer_fired' | 'court_award' | 'conviction_reversed' | 'criminal_conviction' | 'policy_injunction';
  outcomeBadge: string;
  summary: string;
}

export interface MisconductTactic {
  id: string;
  category: MisconductCategory;
  severity: MisconductSeverity;
  shortTitle: string;
  tacticSummary: string;
  spokenStatement: string;
  governingLaw: string;
  governingSummary: string;
  precedents: MisconductPrecedent[];
  evidenceHint: string;
}

export interface MisconductLogEntry {
  tacticId: string;
  checkedAtIso: string;
  spokenAtIso?: string;
  recordingOffsetSeconds?: number;
  recordingMode?: 'video' | 'audio';
  note?: string;
}

export interface ComplaintIncidentMetadata {
  agencyId: string;
  customAgencyName: string;
  customAgencyEmail: string;
  officerName: string;
  badgeNumber: string;
  patrolUnit: string;
  locationText: string;
  witnessInfo: string;
  complainantName: string;
  complainantContact: string;
  fileAnonymously: boolean;
  additionalNarrative: string;
}

export interface ComplaintAgencyTarget {
  id: string;
  cityKey?: string;
  stateCode?: string;
  name: string;
  division: string;
  portalUrl: string;
  secondaryPortalUrl?: string;
  secondaryPortalLabel?: string;
  email?: string;
  phone?: string;
  oversightNote: string;
}

export const MISCONDUCT_CATEGORY_META: {
  id: 'all' | MisconductCategory;
  label: string;
}[] = [
  { id: 'all', label: 'All Tactics' },
  { id: 'stops', label: 'Stops & ID' },
  { id: 'searches', label: 'Recording & Searches' },
  { id: 'coercion', label: 'Coercion & Dishonesty' },
  { id: 'force_accountability', label: 'Force & Accountability' },
];

export const COMPLAINT_AGENCIES: ComplaintAgencyTarget[] = [
  {
    id: 'az_phoenix',
    cityKey: 'az_phoenix',
    stateCode: 'AZ',
    name: 'Phoenix Police Department',
    division: 'Professional Standards Bureau (PSB) & Office of Accountability and Transparency (OAT)',
    portalUrl: 'https://www.phoenix.gov/police/resources/compliments-complaints',
    secondaryPortalUrl: 'https://www.phoenix.gov/accountability',
    secondaryPortalLabel: 'Phoenix Civilian Oversight (OAT)',
    email: 'oat@phoenix.gov',
    phone: '602-262-5080',
    oversightNote:
      'You may submit complaints to Phoenix PD PSB (602-262-5080) and/or copy the independent civilian Office of Accountability and Transparency (OAT, 602-262-6287, oat@phoenix.gov).',
  },
  {
    id: 'az_mesa',
    cityKey: 'az_mesa',
    stateCode: 'AZ',
    name: 'Mesa Police Department',
    division: 'Internal Affairs / Professional Standards (IAPro Portal)',
    portalUrl: 'https://www.mesaaz.gov/residents/police/police-services/internal-affairs/complaint-process',
    phone: '480-644-2211',
    oversightNote:
      'Mesa PD accepts online misconduct complaints, audio, and video attachments via its Internal Affairs process (anonymous filing supported).',
  },
  {
    id: 'az_tempe',
    cityKey: 'az_tempe',
    stateCode: 'AZ',
    name: 'Tempe Police Department',
    division: 'Professional Standards Unit (Internal Affairs)',
    portalUrl: 'https://www.tempe.gov/government/police/professional-standards',
    secondaryPortalUrl: 'https://www.tempe.gov/government/police/forms',
    secondaryPortalLabel: 'Tempe PD Forms & Complaints',
    email: 'InternalAffairs@tempe.gov',
    oversightNote:
      'Tempe PD Professional Standards handles external officer misconduct complaints online or by email at InternalAffairs@tempe.gov.',
  },
  {
    id: 'az_chandler',
    cityKey: 'az_chandler',
    stateCode: 'AZ',
    name: 'Chandler Police Department',
    division: 'Professional Standards / Internal Affairs',
    portalUrl: 'https://chandlerazpd.gov/',
    phone: '480-782-4130',
    oversightNote:
      'File personnel complaints directly with Chandler Police Department Professional Standards or call (480) 782-4130 to request an Internal Affairs intake supervisor.',
  },
  {
    id: 'azpost',
    stateCode: 'AZ',
    name: 'AZPOST (Arizona Peace Officer Standards & Training Board)',
    division: 'State Officer Compliance & Certification Revocation',
    portalUrl: 'https://post.az.gov/compliance',
    oversightNote:
      'AZPOST reviews serious misconduct, dishonesty, and criminal violations for statewide officer certification suspension or permanent revocation.',
  },
  {
    id: 'us_doj_crt',
    name: 'U.S. Department of Justice — Civil Rights Division',
    division: 'Federal Police Misconduct & Constitutional Violations Portal',
    portalUrl: 'https://civilrights.justice.gov/',
    oversightNote:
      'Report federal civil rights violations (18 U.S.C. § 242), ADA Title II denials, or systemic pattern-or-practice misconduct directly to the U.S. DOJ Civil Rights Division.',
  },
  {
    id: 'other_local',
    name: 'Other Local / State Police Agency',
    division: 'Internal Affairs / Professional Standards Division',
    portalUrl: 'https://civilrights.justice.gov/',
    oversightNote:
      'Enter your local agency name and Internal Affairs email below to generate a complete complaint packet, or escalate constitutional violations to the U.S. DOJ Civil Rights Division.',
  },
];

export const MISCONDUCT_TACTICS: MisconductTactic[] = [
  {
    id: 'prolonged_stop',
    category: 'stops',
    severity: 'high',
    shortTitle: 'Prolonging a Traffic Stop Without Reasonable Suspicion',
    tacticSummary:
      'Keeping you detained after the traffic mission is finished to wait for a K-9 unit, ask unrelated fishing questions, or pressure you into a search.',
    spokenStatement:
      'For the record, you appear to have prolonged this traffic stop beyond its original purpose without independent reasonable suspicion. Under Rodriguez versus United States, that is not permitted. Please conduct yourself in a manner becoming of an officer.',
    governingLaw: 'Rodriguez v. United States, 575 U.S. 348 (2015) · U.S. Const. Amend. IV',
    governingSummary:
      'Police may not extend an otherwise-completed traffic stop—even for a brief dog sniff—absent independent reasonable suspicion of a separate crime.',
    precedents: [
      {
        caseTitle: 'Rodriguez v. United States, 575 U.S. 348 (2015)',
        outcomeType: 'conviction_reversed',
        outcomeBadge: 'U.S. Supreme Court · Evidence Barred',
        summary:
          'Supreme Court held a 7–8 minute post-warning K-9 delay violated the Fourth Amendment absent independent reasonable suspicion, vacating the lower judgment.',
      },
      {
        caseTitle: 'Floyd v. City of New York, 959 F. Supp. 2d 540 (S.D.N.Y. 2013)',
        outcomeType: 'policy_injunction',
        outcomeBadge: 'Federal Injunction & Monitor',
        summary:
          'Federal court ruled suspicionless stop practices unconstitutional and imposed independent federal monitoring and body-worn camera reforms.',
      },
    ],
    evidenceHint: 'Note exact stop start time, when ticket/warning finished, and total delay minutes.',
  },
  {
    id: 'unlawful_id_demand',
    category: 'stops',
    severity: 'high',
    shortTitle: 'Demanding ID Without Reasonable Suspicion of a Crime',
    tacticSummary:
      'Threatening arrest for failing to identify yourself during a consensual encounter or while lawfully filming/walking without reasonable suspicion of a crime.',
    spokenStatement:
      'For the record, you appear to have demanded my identification without articulating reasonable suspicion that I committed, am committing, or am about to commit a crime. Under Brown versus Texas and Hiibel, that is not permitted. Please conduct yourself in a manner becoming of an officer.',
    governingLaw: 'Brown v. Texas, 443 U.S. 47 (1979) · Hiibel v. Sixth Judicial Dist. Ct., 542 U.S. 177 (2004) · A.R.S. § 13-2412',
    governingSummary:
      'Even in stop-and-identify states like Arizona (A.R.S. § 13-2412), officers must have reasonable suspicion of a crime before compelling your true full name during a non-driving detention.',
    precedents: [
      {
        caseTitle: 'Brown v. Texas, 443 U.S. 47 (1979)',
        outcomeType: 'conviction_reversed',
        outcomeBadge: 'Unanimous Supreme Court Reversal',
        summary:
          'U.S. Supreme Court unanimously overturned a failure-to-identify conviction where officers lacked reasonable suspicion of criminal activity.',
      },
      {
        caseTitle: 'Tempe PD / Trevonyae Cumpian (2020–2022)',
        outcomeType: 'officer_fired',
        outcomeBadge: '$300,000 Settlement · Certification Relinquished',
        summary:
          'Tempe paid $300,000 after Officer Ronald Kerzaya detained a hotel employee at gunpoint who did not match the suspect description; Kerzaya permanently relinquished his AZPOST certification in 2022.',
      },
    ],
    evidenceHint: 'Capture officer refusing to state what crime they reasonably suspect you of.',
  },
  {
    id: 'retaliatory_speech_stop',
    category: 'stops',
    severity: 'critical',
    shortTitle: 'Retaliating for Protected Speech, Criticism, or Exercising Silence',
    tacticSummary:
      'Escalating a detention, issuing pretext citations, or threatening arrest because you criticized the officer, cited rights, or remained silent.',
    spokenStatement:
      'For the record, you appear to have detained or threatened me in retaliation for protected First Amendment speech or exercising my right to remain silent. Under City of Houston versus Hill and Gonzalez versus Trevino, that is not permitted. Please conduct yourself in a manner becoming of an officer.',
    governingLaw: 'City of Houston v. Hill, 482 U.S. 451 (1987) · Lozman v. City of Riviera Beach, 585 U.S. 87 (2018) · Gonzalez v. Trevino, 602 U.S. 653 (2024)',
    governingSummary:
      'The First Amendment protects a significant amount of verbal criticism and challenge directed at police officers; retaliatory arrest or selective enforcement triggers § 1983 liability.',
    precedents: [
      {
        caseTitle: 'Lozman v. City of Riviera Beach, 585 U.S. 87 (2018)',
        outcomeType: 'court_award',
        outcomeBadge: '$875,000 Settlement · Supreme Court Win',
        summary:
          'City paid $875,000 after the Supreme Court ruled retaliatory arrest for criticizing local officials violates the First Amendment even where probable cause is asserted.',
      },
      {
        caseTitle: 'Gonzalez v. Trevino, 602 U.S. 653 (2024)',
        outcomeType: 'court_award',
        outcomeBadge: 'U.S. Supreme Court · Retaliation Claim Revived',
        summary:
          'Supreme Court held plaintiffs may prove retaliatory arrest using objective evidence that a statute is rarely enforced against similarly situated people.',
      },
    ],
    evidenceHint: 'Record exact officer words tying detention or citations to your speech or silence.',
  },
  {
    id: 'filming_interference',
    category: 'searches',
    severity: 'critical',
    shortTitle: 'Ordering You to Stop Filming or Blocking Public Recording',
    tacticSummary:
      'Telling you filming is illegal in public, shining a flashlight into your lens to block footage, stepping in front of your camera, or threatening to seize your phone.',
    spokenStatement:
      'For the record, you appear to have ordered me to stop recording or interfered with my filming of police activity in public. Under Fordyce versus City of Seattle and Glik versus Cunniffe, that is not permitted. Please conduct yourself in a manner becoming of an officer.',
    governingLaw: 'Fordyce v. City of Seattle, 55 F.3d 436 (9th Cir. 1995) · Askins v. U.S. DHS, 899 F.3d 1035 (9th Cir. 2018) · Glik v. Cunniffe, 655 F.3d 78 (1st Cir. 2011) · Irizarry v. Yehia, 38 F.4th 1282 (10th Cir. 2022)',
    governingSummary:
      'Openly recording police performing official duties in public from a safe, non-interfering distance is a clearly established First Amendment right.',
    precedents: [
      {
        caseTitle: 'Glik v. Cunniffe, 655 F.3d 78 (1st Cir. 2011)',
        outcomeType: 'court_award',
        outcomeBadge: '$170,000 Settlement · Qualified Immunity Denied',
        summary:
          'First Circuit denied qualified immunity to officers who arrested a bystander filming on Boston Common; Boston paid $170,000 in damages and fees.',
      },
      {
        caseTitle: 'Irizarry v. Yehia, 38 F.4th 1282 (10th Cir. 2022)',
        outcomeType: 'court_award',
        outcomeBadge: 'Qualified Immunity Denied',
        summary:
          'Tenth Circuit stripped qualified immunity from an officer who blocked a journalist camera, shone a flashlight into the lens, and drove toward bystanders recording a stop.',
      },
    ],
    evidenceHint: 'Keep recording safely from a clear distance and state calmly that you are not physically interfering.',
  },
  {
    id: 'warrantless_phone_search',
    category: 'searches',
    severity: 'critical',
    shortTitle: 'Demanding Unlocked Phone or Searching Digital Data Without a Warrant',
    tacticSummary:
      'Ordering you to hand over an unlocked phone, scroll through photos/messages, or surrender your passcode without a judge-signed warrant.',
    spokenStatement:
      'For the record, you appear to have demanded access to my unlocked phone or searched my digital data without a judicial warrant. Under Riley versus California, that is not permitted. Please conduct yourself in a manner becoming of an officer.',
    governingLaw: 'Riley v. California, 573 U.S. 373 (2014) · U.S. Const. Amends. IV & V · United States v. Brown, 125 F.4th 1186 (D.C. Cir. 2025)',
    governingSummary:
      'Officers generally must obtain a judicial warrant before searching digital contents of a cell phone, even incident to a lawful arrest.',
    precedents: [
      {
        caseTitle: 'Riley v. California, 573 U.S. 373 (2014)',
        outcomeType: 'conviction_reversed',
        outcomeBadge: '9–0 Supreme Court Ruling · Conviction Reversed',
        summary:
          'Supreme Court unanimously invalidated warrantless cell-phone searches incident to arrest, reversing the conviction and establishing nationwide warrant rules.',
      },
    ],
    evidenceHint: 'Keep phone locked with an alphanumeric passcode; never hand an unlocked phone to an officer.',
  },
  {
    id: 'warrantless_property_search',
    category: 'searches',
    severity: 'critical',
    shortTitle: 'Searching Person, Vehicle, or Belongings Without Consent or Probable Cause',
    tacticSummary:
      'Opening doors, trunks, backpacks, or pockets after you explicitly refused consent and where no judicial warrant or valid exception applies.',
    spokenStatement:
      'For the record, you appear to have searched my person, vehicle, or belongings without my consent, a judicial warrant, or probable cause. Under Bumper versus North Carolina and the Fourth Amendment, that is not permitted. Please conduct yourself in a manner becoming of an officer.',
    governingLaw: 'Bumper v. North Carolina, 391 U.S. 543 (1968) · Arizona v. Gant, 556 U.S. 332 (2009) · Florida v. Jardines, 569 U.S. 1 (2013)',
    governingSummary:
      'Mere acquiescence to a show of police authority is not consent, and vehicle searches incident to arrest are strictly limited once occupants are secured away from the passenger compartment.',
    precedents: [
      {
        caseTitle: 'Arizona v. Gant, 556 U.S. 332 (2009)',
        outcomeType: 'conviction_reversed',
        outcomeBadge: 'Arizona Supreme Court & SCOTUS Suppression',
        summary:
          'U.S. Supreme Court affirmed suppression of evidence from an unlawful Tucson police vehicle search after the handcuffed driver could not reach the car.',
      },
      {
        caseTitle: 'Bumper v. North Carolina, 391 U.S. 543 (1968)',
        outcomeType: 'conviction_reversed',
        outcomeBadge: 'U.S. Supreme Court · Coerced Consent Void',
        summary:
          'Supreme Court ruled consent obtained after an officer falsely claims authority to search is invalid and fruits of the search must be suppressed.',
      },
    ],
    evidenceHint: 'State "I do not consent to any search" clearly without physically obstructing the officer.',
  },
  {
    id: 'unlawful_frisk',
    category: 'searches',
    severity: 'high',
    shortTitle: 'Unlawful Frisk / Pat-Down Without Suspicion You Are Armed & Dangerous',
    tacticSummary:
      'Patting you down routinely without articulable facts suggesting a weapon, or squeezing/reaching into pockets after feeling no weapon.',
    spokenStatement:
      'For the record, you appear to have performed a pat-down or frisk without specific, articulable facts that I am armed and dangerous. Under Terry versus Ohio and Minnesota versus Dickerson, that is not permitted. Please conduct yourself in a manner becoming of an officer.',
    governingLaw: 'Terry v. Ohio, 392 U.S. 1 (1968) · Minnesota v. Dickerson, 508 U.S. 366 (1993)',
    governingSummary:
      'A Terry frisk requires reasonable suspicion that the person is armed and presently dangerous, and is strictly limited to patting outer clothing for weapons—not searching for contraband.',
    precedents: [
      {
        caseTitle: 'Minnesota v. Dickerson, 508 U.S. 366 (1993)',
        outcomeType: 'conviction_reversed',
        outcomeBadge: 'U.S. Supreme Court · Evidence Suppressed',
        summary:
          'Supreme Court held an officer exceeded Terry by manipulating a small non-weapon object inside a jacket pocket, barring the evidence.',
      },
    ],
    evidenceHint: 'Do not physically resist; keep hands visible and state non-consent clearly on audio.',
  },
  {
    id: 'warrantless_home_entry',
    category: 'searches',
    severity: 'critical',
    shortTitle: 'Pushing Into a Home or Using an Administrative Form Without a Judicial Warrant',
    tacticSummary:
      'Placing a foot in your doorway, demanding entry on an unsigned or ICE administrative form (I-200/I-205), or entering a third-party home without a judicial search warrant.',
    spokenStatement:
      'For the record, you appear to have attempted to enter my home without consent, exigent circumstances, or a judge-signed judicial warrant. Under Payton versus New York and Steagald versus United States, that is not permitted. Please conduct yourself in a manner becoming of an officer.',
    governingLaw: 'Payton v. New York, 445 U.S. 573 (1980) · Steagald v. United States, 451 U.S. 204 (1981) · Martin v. United States, No. 24-362 (2025)',
    governingSummary:
      'Warrantless entry into a home is presumptively unconstitutional; entering a third party’s residence requires a judicial search warrant absent consent or true exigency.',
    precedents: [
      {
        caseTitle: 'Anjanette Young v. City of Chicago (2021)',
        outcomeType: 'officer_fired',
        outcomeBadge: '$2.9M Settlement · Supervising Sergeant Fired',
        summary:
          'Chicago paid $2.9 million after an unlawful wrong-address home raid, and the Police Board fired supervising Sgt. Alex Wolinski (upheld by court).',
      },
      {
        caseTitle: 'Martin v. United States, No. 24-362 (June 2025, 9–0)',
        outcomeType: 'court_award',
        outcomeBadge: '9–0 Supreme Court · FTCA Raid Suit Revived',
        summary:
          'Unanimous Supreme Court abolished the Supremacy Clause as an affirmative defense in Federal Tort Claims Act wrong-house raid litigation.',
      },
    ],
    evidenceHint: 'Keep door closed; ask officers to slide any judge-signed warrant under the door or hold it to a window.',
  },
  {
    id: 'ignoring_silence_counsel',
    category: 'coercion',
    severity: 'critical',
    shortTitle: 'Continuing Questioning After Invoking Silence or Requesting a Lawyer',
    tacticSummary:
      'Pressuring you to keep talking, asking "informal" follow-up questions, or claiming "only guilty people ask for a lawyer" after you invoked silence/counsel.',
    spokenStatement:
      'For the record, you appear to have continued questioning me after I clearly invoked my right to remain silent and requested an attorney. Under Miranda versus Arizona and Edwards versus Arizona, that is not permitted. Please conduct yourself in a manner becoming of an officer.',
    governingLaw: 'Miranda v. Arizona, 384 U.S. 436 (1966) · Edwards v. Arizona, 451 U.S. 477 (1981) · Berghuis v. Thompkins, 560 U.S. 370 (2010)',
    governingSummary:
      'Once a person in custody unambiguously invokes the right to counsel, all police-initiated interrogation must immediately stop until an attorney is present.',
    precedents: [
      {
        caseTitle: 'Edwards v. Arizona, 451 U.S. 477 (1981)',
        outcomeType: 'conviction_reversed',
        outcomeBadge: 'Arizona Conviction Reversed by SCOTUS',
        summary:
          'U.S. Supreme Court reversed an Arizona conviction because officers resumed interrogation after the accused asked for an attorney, establishing the bright-line Edwards rule.',
      },
    ],
    evidenceHint: 'After stating this once, stop talking completely so you do not inadvertently re-initiate conversation.',
  },
  {
    id: 'coercive_threats_intimidation',
    category: 'coercion',
    severity: 'critical',
    shortTitle: 'Threatening Retaliation, Fabricated Charges, or Coercing Consent',
    tacticSummary:
      'Using profane threats, promising harsher/invented charges if you refuse a search, or threatening violence against a calm, compliant person.',
    spokenStatement:
      'For the record, you appear to have used threats, intimidation, or coercion to pressure me into waiving my constitutional rights. Under Bumper versus North Carolina and federal civil rights law, that is not permitted. Please conduct yourself in a manner becoming of an officer.',
    governingLaw: 'Bumper v. North Carolina, 391 U.S. 543 (1968) · Devereaux v. Abbey, 263 F.3d 1070 (9th Cir. 2001) (en banc) · 18 U.S.C. § 242',
    governingSummary:
      'Coerced waivers are legally void, and deliberately fabricating criminal accusations or willfully depriving rights under color of law triggers civil liability and federal criminal prosecution.',
    precedents: [
      {
        caseTitle: 'Phoenix PD / Dravon Ames & Iesha Harper (2019–2020)',
        outcomeType: 'officer_fired',
        outcomeBadge: 'Officer Fired · $475,000 Settlement',
        summary:
          'Phoenix Police Chief fired Officer Christopher Meyer after video captured aggressive threats and a leg sweep against a handcuffed driver; Phoenix paid $475,000.',
      },
    ],
    evidenceHint: 'Stay visibly calm with hands open; let audio capture the exact threat verbatim.',
  },
  {
    id: 'false_record_dishonesty',
    category: 'coercion',
    severity: 'critical',
    shortTitle: 'Making False Statements on Scene or Threatening a False Police Report',
    tacticSummary:
      'Yelling "stop resisting" while you are completely still, falsely claiming you struck or obstructed an officer, or inventing probable-cause facts for bodycam audio.',
    spokenStatement:
      'For the record, you appear to have misstated the facts of this encounter on the record. Under Giglio versus United States and federal obstruction law, lack of candor or falsifying official records is not permitted. Please conduct yourself in a manner becoming of an officer.',
    governingLaw: 'Giglio v. United States, 405 U.S. 150 (1972) · Brady v. Maryland, 373 U.S. 83 (1963) · Ludlum v. DOJ, 278 F.3d 1280 (Fed. Cir. 2002) · 18 U.S.C. § 1519',
    governingSummary:
      'Officer untruthfulness or falsifying incident reports destroys prosecutorial credibility (Brady/Giglio list), justifies removal for lack of candor (Ludlum), and is a federal felony under 18 U.S.C. § 1519.',
    precedents: [
      {
        caseTitle: 'United States v. Delgado, 168 F.4th 752 (5th Cir. Mar. 2026)',
        outcomeType: 'criminal_conviction',
        outcomeBadge: 'Federal Felony Conviction Affirmed (§ 242 & § 1519)',
        summary:
          'Fifth Circuit affirmed federal criminal convictions of an officer for willful excessive force and filing a false official report to cover up the encounter.',
      },
      {
        caseTitle: 'Ludlum v. DOJ, 278 F.3d 1280 (Fed. Cir. 2002)',
        outcomeType: 'officer_fired',
        outcomeBadge: 'Lack of Candor Discipline Standard',
        summary:
          'Established that administrative lack-of-candor charges do not require proving specific intent to deceive, supporting officer termination and Giglio impeachment.',
      },
    ],
    evidenceHint: 'Preserve SHA-256 timestamped video/audio proving your hands were visible and you were not resisting.',
  },
  {
    id: 'excessive_force_escalation',
    category: 'force_accountability',
    severity: 'critical',
    shortTitle: 'Escalating Aggression or Using Unnecessary Force Against Compliance',
    tacticSummary:
      'Drawing weapons, shoving, striking, tasing, or applying painful restraints against someone who is calm, unarmed, and posing no immediate physical threat.',
    spokenStatement:
      'For the record, you appear to have escalated aggression or used unnecessary physical force while I am complying peacefully. Under Graham versus Connor and Barnes versus Felix, your full conduct leading up to force is judged by the court. Please conduct yourself in a manner becoming of an officer.',
    governingLaw: 'Graham v. Connor, 490 U.S. 386 (1989) · Barnes v. Felix, 605 U.S. 73 (May 2025, 9–0) · U.S. Const. Amend. IV',
    governingSummary:
      'Courts evaluate force under objective reasonableness across the entire pre-escalation timeline (Barnes v. Felix, 2025)—officers cannot hide behind isolated "moment-of-threat" blinders.',
    precedents: [
      {
        caseTitle: 'Mesa PD / Daniel Shaver (2016–2022)',
        outcomeType: 'officer_fired',
        outcomeBadge: 'Officer Fired · $8,000,000 Settlement',
        summary:
          'Mesa PD fired Officer Philip Brailsford and the City of Mesa agreed to an $8 million wrongful-death settlement following contradictory commands and lethal force against a complying guest.',
      },
      {
        caseTitle: 'Phoenix PD / Muhammad Muhaymin Jr. (2021) & Chandler PD / Anthony Cano (2021)',
        outcomeType: 'court_award',
        outcomeBadge: '$5,000,000 (Phoenix) · $1,125,000 (Chandler)',
        summary:
          'Phoenix approved a $5 million settlement over prone restraint force during custody distress, and Chandler paid $1.125 million following a fatal bike-stop shooting.',
      },
    ],
    evidenceHint: 'Continuous pre-escalation video is critical under Barnes v. Felix (2025). Document injuries & witnesses immediately.',
  },
  {
    id: 'failure_to_intervene',
    category: 'force_accountability',
    severity: 'critical',
    shortTitle: 'Bystander Officer Failing to Intervene During Misconduct or Unlawful Force',
    tacticSummary:
      'Secondary or supervisory officers standing by and watching a colleague violate your rights or use excessive force without stepping in.',
    spokenStatement:
      'For the record, assisting officers present have an affirmative constitutional duty to intervene against unlawful force or civil rights violations. Under Byrd versus Brishke and United States versus Thao, failing to intervene is not permitted. Please conduct yourself in a manner becoming of an officer.',
    governingLaw: 'United States v. Koon, 34 F.3d 1416 (9th Cir. 1994) · Byrd v. Brishke, 466 F.2d 6 (7th Cir. 1972) · United States v. Thao, 76 F.4th 773 (8th Cir. 2023)',
    governingSummary:
      'Officers who observe a constitutional violation and have a realistic opportunity to intervene face independent civil liability (§ 1983) and federal criminal prosecution (18 U.S.C. § 242).',
    precedents: [
      {
        caseTitle: 'United States v. Thao, 76 F.4th 773 (8th Cir. 2023)',
        outcomeType: 'criminal_conviction',
        outcomeBadge: '42-Month Federal Prison Sentence Affirmed',
        summary:
          'Eighth Circuit affirmed federal civil rights convictions and 3.5-year federal prison sentence for a bystander officer who failed to intervene and showed deliberate indifference.',
      },
    ],
    evidenceHint: 'Record count, patrol unit numbers, and badge numbers of every bystander officer present.',
  },
  {
    id: 'bwc_tampering_obstruction',
    category: 'force_accountability',
    severity: 'critical',
    shortTitle: 'Turning Off, Muting, or Blocking a Body-Worn Camera / Destroying Evidence',
    tacticSummary:
      'Covering a body-worn camera lens, muting audio mid-stop, failing to activate mandatory recording, or attempting to delete footage from your device.',
    spokenStatement:
      'For the record, you appear to have muted, turned off, or obstructed a body-worn camera or evidence recording during an official encounter. Under department policy and federal evidence preservation law, that is not permitted. Please conduct yourself in a manner becoming of an officer.',
    governingLaw: '18 U.S.C. § 1519 · Fed. R. Civ. P. 37(e) (Spoliation) · Municipal Mandatory BWC Activation Policies',
    governingSummary:
      'Concealing or destroying evidence of official misconduct violates mandatory agency BWC orders, supports court spoliation sanctions, and can constitute federal obstruction under 18 U.S.C. § 1519.',
    precedents: [
      {
        caseTitle: 'United States v. Delgado, 168 F.4th 752 (5th Cir. 2026)',
        outcomeType: 'criminal_conviction',
        outcomeBadge: 'Federal § 1519 Obstruction Affirmed',
        summary:
          'Federal appellate court upheld criminal liability under 18 U.S.C. § 1519 where an officer concealed and falsified the official record of a use-of-force incident.',
      },
    ],
    evidenceHint: 'State the exact time you saw the BWC light go off or heard muting; your timestamp anchors BWC audit logs.',
  },
  {
    id: 'refusing_badge_id',
    category: 'force_accountability',
    severity: 'high',
    shortTitle: 'Refusing to Provide Name / Badge Number or Hiding Identification',
    tacticSummary:
      'Refusing to state name/badge number during an official encounter, covering nameplate/badge, or refusing to call a field supervisor when requested.',
    spokenStatement:
      'For the record, you appear to have refused to provide your name or badge number during an official law enforcement contact. Under departmental identification and conduct-unbecoming standards, that is not permitted. Please conduct yourself in a manner becoming of an officer.',
    governingLaw: 'Departmental Identification & Conduct Unbecoming Orders (Phoenix PD Ops. 3.13 · Mesa · Tempe · Chandler) · A.R.S. § 39-121',
    governingSummary:
      'Uniformed municipal officers are required by professional standards policies to identify themselves by name and badge number upon reasonable request when safe to do so.',
    precedents: [
      {
        caseTitle: 'DOJ June 2024 Phoenix Police Findings & OAT Oversight Standards',
        outcomeType: 'policy_injunction',
        outcomeBadge: 'DOJ Pattern-or-Practice Accountability Finding',
        summary:
          'DOJ highlighted supervisory review, transparent officer identification, and prompt Internal Affairs investigation as essential safeguards against recurring misconduct.',
      },
    ],
    evidenceHint: 'Note patrol car number, license plate, exact time, and street intersection so CAD logs identify the officer.',
  },
  {
    id: 'denying_medical_ada',
    category: 'force_accountability',
    severity: 'critical',
    shortTitle: 'Denying Urgent Medical Care, Disability (ADA), or Interpreter Accommodations',
    tacticSummary:
      'Ignoring breathing distress, injury, Deaf/Hard-of-Hearing communication needs, neurodivergent sensory distress, or requests for a qualified interpreter.',
    spokenStatement:
      'For the record, you appear to have denied requested medical attention, disability accommodations, or a qualified interpreter. Under Title Two of the Americans with Disabilities Act and the Fourteenth Amendment, that is not permitted. Please conduct yourself in a manner becoming of an officer.',
    governingLaw: 'ADA Title II (42 U.S.C. § 12132 · 28 C.F.R. § 35.160) · City of Revere v. Mass. Gen. Hosp., 463 U.S. 239 (1983) · Gordon v. County of Orange, 888 F.3d 1118 (9th Cir. 2018)',
    governingSummary:
      'Officers must provide prompt medical attention to injured or distressed detainees and effective communication accommodations for Deaf, disabled, or non-English-speaking individuals.',
    precedents: [
      {
        caseTitle: 'Phoenix PD / Tyron McAlpin (2024)',
        outcomeType: 'conviction_reversed',
        outcomeBadge: 'All Criminal Charges Dropped · Federal Suit Filed',
        summary:
          'Maricopa County prosecutors dismissed all charges against a deaf man with cerebral palsy after video showed officers punching and tasing him during a miscommunication.',
      },
      {
        caseTitle: 'Phoenix PD / Muhammad Muhaymin Jr. (2021)',
        outcomeType: 'court_award',
        outcomeBadge: '$5,000,000 Wrongful-Death Settlement',
        summary:
          'Phoenix approved a $5 million settlement after a man in mental-health distress died following prolonged prone restraint while crying out that he could not breathe.',
      },
    ],
    evidenceHint: 'Record explicit verbal requests for EMS, an interpreter, or ADA accommodations with exact timestamps.',
  },
];
