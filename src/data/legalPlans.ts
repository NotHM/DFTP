import type { MonthlyLegalPlan } from '../types';

export const MONTHLY_LEGAL_PLANS: MonthlyLegalPlan[] = [
  {
    id: 'turnsignl',
    name: 'TurnSignl (On-Demand Encounter Video)',
    monthlyPriceLabel: '$6.99 / mo',
    annualNote: 'or $60/yr ($99/yr Plus covers up to 5 loved ones + immigration calls)',
    bestFor: '24/7 live video-chat with a local attorney during traffic stops & police encounters',
    encounterFeatures: [
      'One-tap 24/7 connection to a vetted local attorney via live video during roadside stops or accidents',
      'Automatically records the stop securely so camera footage and legal counsel work together',
      'Free no-cost memberships available in pilot cities or for qualifying low-income households (<$40k/yr)',
    ],
    lowIncomeNote: 'Zero-cost community & income-qualified subscriptions offered directly through TurnSignl.',
    website: 'https://turnsignl.com/',
  },
  {
    id: 'legalshield',
    name: 'LegalShield Personal Legal Plans',
    monthlyPriceLabel: '$39.95 – $59.95 / mo',
    annualNote: 'Basic $39.95/mo · Advanced Family $49.95/mo · Premium $59.95/mo',
    bestFor: '24/7 emergency lawyer hotline, traffic ticket defense & unlimited legal consultations',
    encounterFeatures: [
      '24/7 emergency access to a provider law firm when detained, arrested, or involved in a serious incident',
      'Traffic ticket defense representation, license reinstatement help & moving-violation consultations',
      'Optional Trial Defense & Rideshare/Delivery add-ons; plan availability and terms vary by state',
    ],
    website: 'https://www.legalshield.com/',
  },
  {
    id: 'arag-metlife',
    name: 'ARAG / MetLife Legal Protection Plans',
    monthlyPriceLabel: '~$18 – $28 / mo',
    annualNote: 'Typically offered via employer benefits, unions, or associations',
    bestFor: 'Low payroll-deducted monthly coverage for traffic defense, warrants & civil disputes',
    encounterFeatures: [
      'Network attorney representation for traffic infractions, misdemeanor defense consultations & license restoration',
      'Covers phone/office consultations, document review, and local court appearances depending on tier',
      'Zero copays or hourly retainer shock for in-network covered matters',
    ],
    website: 'https://www.araglegal.com/',
  },
  {
    id: 'offtherecord',
    name: 'Off The Record (Pay-Per-Citation Ticket Defense)',
    monthlyPriceLabel: '$0 / mo (Flat per-case fee)',
    annualNote: 'Only pay when you receive a citation — fixed quote before hiring',
    bestFor: 'Fast, fixed-fee local traffic/speeding/moving-violation defense without a monthly retainer',
    encounterFeatures: [
      'Matches your exact jurisdiction citation with a local traffic defense lawyer',
      'Transparent flat upfront pricing with Money-Back Guarantee policy on eligible tickets',
      'Pairs with free 6th Amendment Public Defender eligibility checks if charged with jailable offenses',
    ],
    website: 'https://offtherecord.com/',
  },
];
