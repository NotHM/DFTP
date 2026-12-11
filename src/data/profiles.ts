import type { AppPreferences, ModeMetadata, UserMode, UserProfile } from '../types';

export const MODE_METADATA: Record<UserMode, ModeMetadata> = {
  rights_silence: {
    badge: '5th Amendment · Right to Silence & Counsel',
    headline: 'I AM EXERCISING MY 5TH AMENDMENT RIGHT TO REMAIN SILENT.',
    urgentCardId: 'silence-interpreter-stop',
    tag: '5th Amend. & Interpreter',
  },
  deaf_nonverbal: {
    badge: 'Deaf & Non-Verbal · ADA & 5th Amendment',
    headline: 'I AM DEAF / NON-VERBAL AND EXERCISING MY RIGHT TO REMAIN SILENT.',
    urgentCardId: 'deaf-ada-stop',
    tag: 'Deaf & Non-Verbal',
  },
  deaf: {
    badge: 'Deaf Communication & Rights Card',
    headline: 'I AM DEAF AND REQUEST A QUALIFIED INTERPRETER.',
    urgentCardId: 'deaf-ada-stop',
    tag: 'Deaf',
  },
  hoh: {
    badge: 'Hard of Hearing Notice',
    headline: 'I AM HARD OF HEARING. PLEASE USE CLEAR WRITTEN OR VISUAL NOTICE.',
    urgentCardId: 'deaf-ada-stop',
    tag: 'Hard of Hearing',
  },
  nonverbal: {
    badge: 'Non-Verbal / AAC & Sensory Notice',
    headline: 'I HAVE A SPEECH OR SENSORY DISABILITY AND COMMUNICATE VISUALLY.',
    urgentCardId: 'ada-sensory-neurodivergent',
    tag: 'Non-Verbal / Sensory',
  },
  deafblind: {
    badge: 'DeafBlind Accessibility Card',
    headline: 'I AM DEAFBLIND AND REQUIRE QUALIFIED ACCESSIBILITY ACCOMMODATION.',
    urgentCardId: 'deaf-ada-stop',
    tag: 'DeafBlind',
  },
  immigrant_rights: {
    badge: 'Immigrant Rights · Interpreter, Consulate & Counsel',
    headline: 'I REQUEST A QUALIFIED INTERPRETER, MY CONSULATE, AND AN ATTORNEY.',
    urgentCardId: 'imm-consulate-diplomat',
    tag: 'Immigrant Rights & Interpreter',
  },
  ally_observer: {
    badge: 'Legal Observer / 1st Amendment Card',
    headline: 'I AM A PEACEFUL LEGAL OBSERVER / ADVOCATE.',
    urgentCardId: 'observer-1st',
    tag: 'Legal Observer (Default)',
  },
};

export const PROFILE_METHOD_OPTIONS: { value: string; label: string; adaOnly?: boolean }[] = [
  {
    value: 'I am peacefully documenting/observing from a safe distance under the 1st Amendment.',
    label: '1st Amendment Legal Observer / Documentation Notice',
  },
  {
    value: 'I am invoking my 5th Amendment right to remain silent and 6th Amendment right to an attorney.',
    label: 'Invoke 5th Amend. Silence & 6th Amend. Counsel',
  },
  {
    value: 'I am unable to participate in full discussions without an attorney and, where applicable, a qualified interpreter.',
    label: 'Request Attorney & Qualified Interpreter (If Needed)',
  },
  {
    value: 'I request immediate notification and private access to my country’s consulate or diplomatic representative under Article 36 of the Vienna Convention.',
    label: 'Consulate / Diplomatic Representative Access (Vienna Convention Art. 36)',
  },
  {
    value: 'I do not consent to any search of my person, vehicle, belongings, or electronic device.',
    label: 'Assert 4th Amendment Non-Consent to Search',
  },
  {
    value: 'Please communicate in writing using your own separate pad and pen rather than taking my phone.',
    label: 'Separate Pad & Pen (Protect Device Privacy)',
  },
  {
    value: 'I require a qualified ASL / accessibility interpreter under the ADA before substantive questioning.',
    label: 'ADA Qualified ASL / Accessibility Interpreter',
    adaOnly: true,
  },
];

export const DEFAULT_PROFILES: UserProfile[] = [
  {
    id: 'prof-ally-default',
    label: 'Legal Observer / Ally (Default)',
    mode: 'ally_observer',
    name: '',
    attorney: '',
    methods: [
      'I am peacefully documenting/observing from a safe distance under the 1st Amendment.',
      'I am invoking my 5th Amendment right to remain silent and 6th Amendment right to an attorney.',
      'I do not consent to any search of my person, vehicle, belongings, or electronic device.',
    ],
    contactName: '',
    contactPhone: '',
    notes: 'I am peacefully documenting from a safe distance and asserting compliance with local Use of Force policies.',
  },
  {
    id: 'prof-silence-default',
    label: '5th Amendment Silence & Counsel',
    mode: 'rights_silence',
    name: '',
    attorney: '',
    methods: [
      'I am invoking my 5th Amendment right to remain silent and 6th Amendment right to an attorney.',
      'I am unable to participate in full discussions without an attorney and, where applicable, a qualified interpreter.',
      'I do not consent to any search of my person, vehicle, belongings, or electronic device.',
    ],
    contactName: '',
    contactPhone: '',
    notes: 'I am choosing to remain silent and communicate visually to de-escalate and preserve my rights.',
  },
  {
    id: 'prof-immigrant-default',
    label: 'Immigrant Rights · Interpreter & Consulate',
    mode: 'immigrant_rights',
    name: '',
    attorney: '',
    preferredLanguage: '',
    consulateContact: '',
    methods: [
      'I am unable to participate in full discussions without an attorney and, where applicable, a qualified interpreter.',
      'I request immediate notification and private access to my country’s consulate or diplomatic representative under Article 36 of the Vienna Convention.',
      'I am invoking my 5th Amendment right to remain silent and 6th Amendment right to an attorney.',
      'I do not consent to any search of my person, vehicle, belongings, or electronic device.',
    ],
    contactName: '',
    contactPhone: '',
    notes: 'Request qualified spoken-language interpreter, immediate Vienna Convention Art. 36 consulate/diplomat contact, and immigration/defense attorney before any questioning or signing.',
  },
  {
    id: 'prof-deaf-optional',
    label: 'Deaf / Non-Verbal (ADA Mode)',
    mode: 'deaf_nonverbal',
    name: '',
    attorney: '',
    methods: [
      'I require a qualified ASL / accessibility interpreter under the ADA before substantive questioning.',
      'Please communicate in writing using your own separate pad and pen rather than taking my phone.',
      'I am invoking my 5th Amendment right to remain silent and 6th Amendment right to an attorney.',
    ],
    contactName: '',
    contactPhone: '',
    notes: '',
  },
];

export const DEFAULT_PREFS: AppPreferences = {
  highContrast: false,
  textScale: 'standard',
  speechRate: 0.95,
  showDeviceFooter: true,
  autoFlipModal: false,
  jurisdiction: 'az_tempe',
  readingLang: 'en',
  ttsAlwaysEnglish: true,
  ftpMode: false,
  ttsEngine: 'auto',
  ttsVoice: 'am_michael',
};
