import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FLASHCARDS,
  IMMIGRANT_CARDS,
  IMMIGRANT_TTS_PHRASES,
  OFFICER_ACCOUNTABILITY_PROMPTS,
  QUICK_PHRASES,
  QUICK_PHRASE_ITEMS,
  WARRANT_CHECKS,
} from '../data/flashcards';
import { BUILTIN_LAWS, RIGHTS_GUIDES } from '../data/laws';
import { I18N, LANGUAGES } from '../data/languages';
import { DEFAULT_PROFILES, MODE_METADATA } from '../data/profiles';
import crawledCityPoliciesRaw from '../data/crawledCityPolicies.json';
import { maskDocumentNumber } from './documentStorage';
import {
  applyLawPresetIds,
  bufferToHex,
  buildCityProfileLaws,
  buildPersonalCardContent,
  classifyLawyerPracticeArea,
  evaluateDoorstepWarrantStatus,
  evaluateWarrantChecks,
  extractDialablePhone,
  filterAccountabilityPrompts,
  filterCardsByScenario,
  filterFlashcards,
  filterLaws,
  filterPromptsByScenario,
  filterRightsGuides,
  findUsStateCode,
  formatBundledQuotePreview,
  formatCourtTimestamp,
  formatDurationClock,
  formatEvidenceSummary,
  formatIncidentLog,
  getDefaultLocationForJurisdiction,
  getProfileStatutoryFocus,
  haversineMiles,
  isCardVisibleForMode,
  isDeafOrAdaMode,
  isLikelyLegalOffice,
  mapJurisdictionToStateCode,
  normalizePhoneDisplay,
  normalizeWebsiteUrl,
  resolveCityPolicyForContext,
  resolveNonEmergencyDispatch,
  resolveTtsLanguage,
  US_STATES,
  validateCustomLawInput,
} from './logic';
import type { CityPolicyCache, LanguageCode, LawCitation } from '../types';

test('filterFlashcards filters by questioning, detained, medical, and search query', () => {
  const all = filterFlashcards(FLASHCARDS, 'all');
  assert.equal(all.length, FLASHCARDS.length);

  const questioning = filterFlashcards(FLASHCARDS, 'questioning');
  assert.ok(questioning.length >= 3);
  assert.ok(questioning.every((c) => c.category === 'questioning'));
  assert.ok(questioning.some((c) => c.id === 'silence-interpreter-stop'));

  const detained = filterFlashcards(FLASHCARDS, 'detained');
  assert.ok(detained.length >= 3);
  assert.ok(detained.every((c) => c.category === 'detained'));

  const medical = filterFlashcards(FLASHCARDS, 'medical');
  assert.ok(medical.length > 0);
  assert.ok(medical.every((c) => c.category === 'medical'));

  const search = filterFlashcards(FLASHCARDS, 'all', 'Riley');
  assert.ok(search.some((c) => c.id === 'questioning-no-search'));
});

test('filterLaws combines federal baseline with selected state/local jurisdiction and custom laws', () => {
  const customLaw: LawCitation = {
    id: 'custom-1',
    jurisdiction: 'custom',
    topic: 'force',
    citation: 'City Policy 1.0',
    title: 'Local Policy',
    quote: 'Must de-escalate first.',
  };

  const caLaws = filterLaws(BUILTIN_LAWS, [customLaw], 'ca', 'all');
  assert.ok(caLaws.some((l) => l.id === 'ca-pc-835a'));
  assert.ok(caLaws.some((l) => l.id === 'fed-graham'));
  assert.ok(caLaws.some((l) => l.id === 'custom-1'));
  assert.ok(!caLaws.some((l) => l.id === 'ny-pl-3530'));

  const customOnly = filterLaws(BUILTIN_LAWS, [customLaw], 'custom', 'all');
  assert.equal(customOnly.length, 1);
  assert.equal(customOnly[0].id, 'custom-1');
});

test('applyLawPresetIds selects expected citation bundles', () => {
  const azVisible = filterLaws(BUILTIN_LAWS, [], 'az_tempe', 'all');
  const forceBundle = applyLawPresetIds(azVisible, 'force_deescalate');
  assert.equal(forceBundle.length, 3);

  const adaBundle = applyLawPresetIds(azVisible, 'ada_stop');
  assert.ok(adaBundle.includes('fed-ada-title2'));
  assert.ok(adaBundle.includes('fed-riley'));

  const observerBundle = applyLawPresetIds(azVisible, 'observer_intervene');
  assert.ok(observerBundle.includes('fed-1st-record'));
  assert.ok(observerBundle.includes('az-tempe-intervene'));
});

test('evaluateWarrantChecks distinguishes ICE administrative form from judicial warrant', () => {
  const ids = WARRANT_CHECKS.map((c) => c.id);
  assert.equal(evaluateWarrantChecks({}, ids), 'administrative');
  assert.equal(
    evaluateWarrantChecks({ w_judge: false, w_court: true, w_address: true, w_date: true }, ids),
    'administrative'
  );
  assert.equal(
    evaluateWarrantChecks({ w_judge: true, w_court: true, w_address: true, w_date: true }, ids),
    'judicial'
  );
});

test('formatBundledQuotePreview and formatIncidentLog produce deterministic structured legal output', () => {
  const emptyPreview = formatBundledQuotePreview([]);
  assert.ok(emptyPreview.includes('Select one or more statutes'));

  const sample = BUILTIN_LAWS.slice(0, 2);
  const preview = formatBundledQuotePreview(sample);
  assert.ok(preview.includes('[1]'));
  assert.ok(preview.includes('[2]'));

  const log = formatIncidentLog({
    selectedLaws: sample,
    location: 'Mill Ave & University Dr',
    badge: 'Badge #4412',
    profileLabel: '5th Amendment & Interpreter (Default)',
    timestamp: '2026-11-28 08:15:00',
  });
  assert.ok(log.includes('Mill Ave & University Dr'));
  assert.ok(log.includes('Badge #4412'));
  assert.ok(log.includes('Riley v. California'));
});

test('filterRightsGuides matches guide titles and points', () => {
  assert.equal(filterRightsGuides(RIGHTS_GUIDES, '').length, RIGHTS_GUIDES.length);
  const vriMatches = filterRightsGuides(RIGHTS_GUIDES, 'VRI');
  assert.ok(vriMatches.some((g) => g.id === 'medical'));
});

test('buildPersonalCardContent defaults to Legal Observer without claiming deaf/mute and supports Immigrant consulate/interpreter', () => {
  assert.equal(DEFAULT_PROFILES[0].mode, 'ally_observer');
  assert.equal(isDeafOrAdaMode('ally_observer'), false);
  assert.equal(isDeafOrAdaMode('immigrant_rights'), false);
  assert.equal(isDeafOrAdaMode('deaf_nonverbal'), true);
  assert.equal(isCardVisibleForMode('deaf-ada-stop', 'ally_observer'), false);
  assert.equal(isCardVisibleForMode('deaf-ada-stop', 'deaf_nonverbal'), true);

  const observerProf = {
    ...DEFAULT_PROFILES[0],
    name: 'Alex Morgan',
    attorney: 'Public Defender (555-0199)',
  };
  const payload = buildPersonalCardContent(observerProf, MODE_METADATA[observerProf.mode]);
  assert.equal(
    payload.headline,
    'I AM A PEACEFUL LEGAL OBSERVER / ADVOCATE.'
  );
  assert.ok(!payload.headline.toLowerCase().includes('i am deaf'));
  assert.ok(payload.body.includes('Name: Alex Morgan'));
  assert.ok(payload.body.includes('Attorney / Legal Aid: Public Defender (555-0199)'));
  assert.equal(payload.urgent, true);

  const immProf = {
    ...DEFAULT_PROFILES.find((p) => p.mode === 'immigrant_rights')!,
    preferredLanguage: 'Spanish (Español)',
    consulateContact: 'Mexican Consulate (520) 623-7874',
  };
  const immPayload = buildPersonalCardContent(immProf, MODE_METADATA[immProf.mode]);
  assert.ok(immPayload.body.includes('Spanish (Español)'));
  assert.ok(immPayload.body.includes('Mexican Consulate (520) 623-7874'));
  assert.ok((immPayload.legal || '').includes('Vienna Convention Art. 36'));

  const deafOptional = DEFAULT_PROFILES.find((p) => p.id === 'prof-deaf-optional')!;
  const deafPayload = buildPersonalCardContent(deafOptional, MODE_METADATA[deafOptional.mode]);
  assert.equal(deafPayload.urgent, false);
});

test('resolveTtsLanguage defaults to en-US when ttsAlwaysEnglish is enabled', () => {
  assert.equal(resolveTtsLanguage('es', true, false), 'en-US');
  assert.equal(resolveTtsLanguage('ar', true, false), 'en-US');
  assert.equal(resolveTtsLanguage('es', false, false), 'es-US');
  assert.equal(resolveTtsLanguage('es', false, true), 'en-US');
});

test('validateCustomLawInput rejects blank/whitespace fields', () => {
  assert.equal(validateCustomLawInput({ citation: '   ', title: 'Test', quote: 'Quote' }).valid, false);
  assert.equal(validateCustomLawInput({ citation: 'Order 1', title: '', quote: 'Quote' }).valid, false);
  assert.equal(validateCustomLawInput({ citation: 'Order 1', title: 'Test', quote: '  ' }).valid, false);
  assert.equal(validateCustomLawInput({ citation: 'Order 1', title: 'Test', quote: 'Quote' }).valid, true);
});

test('court video helpers format timestamps, clock, SHA-256 hex, and evidence summary', () => {
  assert.equal(formatDurationClock(0), '00:00');
  assert.equal(formatDurationClock(65), '01:05');

  const d = new Date('2026-11-28T18:30:05.000Z');
  const stamp = formatCourtTimestamp(d, 'environment');
  assert.ok(stamp.localLine.includes('REAR CAM'));
  assert.equal(stamp.utcLine, 'UTC 2026-11-28T18:30:05.000Z');
  assert.match(stamp.filenameStamp, /^\d{8}_\d{6}$/);

  const frontStamp = formatCourtTimestamp(d, 'user');
  assert.ok(frontStamp.localLine.includes('FRONT CAM'));

  const buf = new Uint8Array([0, 15, 16, 255]).buffer;
  assert.equal(bufferToHex(buf), '000f10ff');

  const summary = formatEvidenceSummary({
    id: 'ev-1',
    url: 'blob:test',
    filename: 'dftp_court_rear_20261128_183005.webm',
    startedAtIso: '2026-11-28T18:30:05.000Z',
    endedAtIso: '2026-11-28T18:31:10.000Z',
    durationSeconds: 65,
    facing: 'environment',
    sha256: 'abc123',
    mimeType: 'video/webm',
  });
  assert.ok(summary.includes('DFTP COURT VIDEO EVIDENCE RECORD'));
  assert.ok(summary.includes('Rear Camera (environment)'));
  assert.ok(summary.includes('01:05'));
  assert.ok(summary.includes('SHA-256 Digest: abc123'));

  const audioSummary = formatEvidenceSummary({
    id: 'ev-audio-1',
    url: 'blob:audio',
    filename: 'dftp_court_audio_20261128_183005.webm',
    startedAtIso: '2026-11-28T18:30:05.000Z',
    endedAtIso: '2026-11-28T18:30:25.000Z',
    durationSeconds: 20,
    facing: 'environment',
    sha256: 'cafe1234',
    mimeType: 'audio/webm;codecs=opus',
    mediaKind: 'audio',
  });
  assert.ok(audioSummary.includes('DFTP COURT AUDIO EVIDENCE RECORD'));
  assert.ok(audioSummary.includes('Audio-Only Microphone Recording'));
  assert.ok(audioSummary.includes('SHA-256 Digest: cafe1234'));
});

test('extractDialablePhone parses valid phone numbers and rejects text without digits', () => {
  assert.equal(extractDialablePhone('Public Defender (555) 010-9999'), 'tel:5550109999');
  assert.equal(extractDialablePhone('+1 (480) 555-1212'), 'tel:+14805551212');
  assert.equal(extractDialablePhone('Ask for John Doe'), null);
  assert.equal(extractDialablePhone('   '), null);
});

test('T5-3: extractDialablePhone never concatenates digits from firm names, addresses, or ZIP codes', () => {
  assert.equal(
    extractDialablePhone('24/7 Legal Defense (480) 555-0199'),
    'tel:4805550199'
  );
  assert.equal(
    extractDialablePhone('603 Legal Aid (603) 224-3333'),
    'tel:6032243333'
  );
  assert.equal(
    extractDialablePhone('603 Legal Aid, 15 N Main St 03301'),
    null
  );
  assert.equal(
    extractDialablePhone('Legal Aid of Nebraska 4023481069'),
    'tel:4023481069'
  );
  assert.equal(
    extractDialablePhone('24/7 Defense +1-602-609-7000;+1-480-680-9126'),
    'tel:+16026097000'
  );
});

test('T5-14: extractDialablePhone prioritizes 10-digit numbers over 7-digit suite hyphens and preserves + in parens', () => {
  assert.equal(
    extractDialablePhone('Suite 100-2000 (480) 555-0199'),
    'tel:4805550199'
  );
  assert.equal(
    extractDialablePhone('Call (+1 480 555 0199)'),
    'tel:+14805550199'
  );
  assert.equal(
    extractDialablePhone('Tel:+1-480-555-0199'),
    'tel:+14805550199'
  );
  assert.equal(
    extractDialablePhone('+44 (0) 20 7946 0958'),
    'tel:+4402079460958'
  );
  assert.equal(
    extractDialablePhone('480-555-0199 ext. 123'),
    'tel:4805550199'
  );
  assert.equal(
    extractDialablePhone('Local Desk 555-0199'),
    'tel:5550199'
  );
});

test('filterAccountabilityPrompts returns context-specific officer accountability prompts', () => {
  const qPrompts = filterAccountabilityPrompts(OFFICER_ACCOUNTABILITY_PROMPTS, 'questioning');
  const dPrompts = filterAccountabilityPrompts(OFFICER_ACCOUNTABILITY_PROMPTS, 'detained');
  assert.ok(qPrompts.length >= 3);
  assert.ok(dPrompts.length >= 3);
  assert.ok(qPrompts.every((p) => p.context === 'questioning'));
  assert.ok(dPrompts.every((p) => p.context === 'detained'));
});

test('lawyer search helpers classify practice areas, filter non-law offices, normalize contacts, and compute distance', () => {
  assert.equal(classifyLawyerPracticeArea('Maricopa County Public Defender'), 'public_defender');
  assert.equal(classifyLawyerPracticeArea('Phoenix Accident & Injury Law Firm'), 'personal_injury');
  assert.equal(classifyLawyerPracticeArea('Ticket & Traffic Defense Group'), 'traffic');
  assert.equal(classifyLawyerPracticeArea('Davidson Criminal Defense & DUI'), 'criminal_defense');
  assert.equal(classifyLawyerPracticeArea('Borderland Immigration & Asylum Counsel'), 'immigration');
  assert.equal(classifyLawyerPracticeArea('Smith & Jones PLLC'), 'general');

  assert.equal(
    isLikelyLegalOffice({ name: 'Central Phoenix Traffic School', osmClass: 'amenity', osmType: 'driving_school' }),
    false
  );
  assert.equal(
    isLikelyLegalOffice({ name: 'RoadSafe Traffic Systems', osmClass: 'office', osmType: 'company' }),
    false
  );
  assert.equal(
    isLikelyLegalOffice({ name: 'Arizona Felony Defense Lawyer', osmClass: 'office', osmType: 'lawyer' }),
    true
  );
  assert.equal(
    isLikelyLegalOffice({ name: 'Maricopa County Office of the Legal Advocate', osmClass: 'office', osmType: 'government' }),
    true
  );

  assert.equal(
    normalizeWebsiteUrl('https://a.com/;https://b.com/'),
    'https://a.com/'
  );
  assert.equal(normalizeWebsiteUrl('lawfirm.org'), 'https://lawfirm.org');
  assert.equal(normalizePhoneDisplay('+1-602-609-7000;+1-480-680-9126'), '+1-602-609-7000');
  assert.equal(normalizePhoneDisplay('n/a'), undefined);

  const dist = haversineMiles(33.4484, -112.0741, 33.4255, -111.94);
  assert.ok(dist > 6 && dist < 10);
  assert.equal(getDefaultLocationForJurisdiction('ca'), 'Los Angeles, CA');
});

test('US_STATES and findUsStateCode cover all 50 states plus DC', () => {
  assert.equal(US_STATES.length, 51);
  assert.equal(findUsStateCode('Arizona'), 'AZ');
  assert.equal(findUsStateCode('Phoenix, AZ 85001'), 'AZ');
  assert.equal(findUsStateCode('Washington, D.C.'), 'DC');
  assert.equal(findUsStateCode('New York'), 'NY');
  assert.equal(mapJurisdictionToStateCode('az_tempe'), 'AZ');
  assert.equal(mapJurisdictionToStateCode('ca'), 'CA');
  assert.equal(mapJurisdictionToStateCode('custom', 'Denver, Colorado'), 'CO');
});

test('resolveNonEmergencyDispatch returns local OSM police or municipal non-emergency/311 and never 911', () => {
  const tempe = resolveNonEmergencyDispatch({ jurisdiction: 'az_tempe', city: 'Tempe', state: 'Arizona' });
  assert.equal(tempe.phone, '(480) 350-8311');
  assert.equal(tempe.dialHref, 'tel:4803508311');

  const nyc = resolveNonEmergencyDispatch({ jurisdiction: 'ny', city: 'New York', state: 'New York' });
  assert.equal(nyc.phone, '311');
  assert.equal(nyc.dialHref, 'tel:311');

  const osmMatched = resolveNonEmergencyDispatch({
    city: 'Scottsdale',
    state: 'Arizona',
    nearbyStationName: 'Scottsdale Police Station',
    nearbyStationPhone: '+1-480-312-2716',
  });
  assert.equal(osmMatched.method, 'osm_police');
  assert.equal(osmMatched.dialHref, 'tel:+14803122716');

  const reject911 = resolveNonEmergencyDispatch({
    city: 'Phoenix',
    state: 'Arizona',
    nearbyStationName: 'Bogus 911',
    nearbyStationPhone: '911',
  });
  assert.notEqual(reject911.dialHref, 'tel:911');
  assert.equal(reject911.phone, '(602) 262-6151');
});

test('scenario filters scope flashcards and accountability prompts for Car, Street, Home, and Work', () => {
  const carCards = filterCardsByScenario(FLASHCARDS, 'car');
  const homeCards = filterCardsByScenario(FLASHCARDS, 'home');
  const streetCards = filterCardsByScenario(FLASHCARDS, 'street');
  const workCards = filterCardsByScenario(FLASHCARDS, 'work');

  assert.ok(carCards.length > 0);
  assert.ok(homeCards.length > 0);
  assert.ok(streetCards.length > 0);
  assert.ok(workCards.length > 0);
  assert.ok(carCards.every((c) => !c.scenarios || c.scenarios.includes('car')));

  const carPrompts = filterPromptsByScenario(OFFICER_ACCOUNTABILITY_PROMPTS, 'questioning', 'car');
  assert.ok(carPrompts.length > 0);
  assert.ok(carPrompts.every((p) => p.context === 'questioning'));
});

test('56-city policy resolver defaults to Arizona Phoenix and adapts to GPS, Valley cities, capitals, and profile mode', () => {
  const cache = crawledCityPoliciesRaw as unknown as CityPolicyCache;
  assert.equal(cache.totalCities, 56);
  assert.equal(cache.totalStatesCovered, 51);
  assert.equal(cache.defaultCityKey, 'az_phoenix');

  for (const key of ['az_phoenix', 'az_tempe', 'az_mesa', 'az_chandler', 'az_gilbert', 'az_scottsdale']) {
    assert.ok(cache.cities[key], `Missing AZ metro city ${key}`);
  }

  const fallbackDefault = resolveCityPolicyForContext({ cityPolicies: cache.cities });
  assert.equal(fallbackDefault?.key, 'az_phoenix');

  const nearChandler = resolveCityPolicyForContext({
    lat: 33.3062,
    lon: -111.8413,
    cityPolicies: cache.cities,
  });
  assert.equal(nearChandler?.key, 'az_chandler');

  const sac = resolveCityPolicyForContext({
    locationLabel: 'Sacramento, CA',
    cityPolicies: cache.cities,
  });
  assert.equal(sac?.stateCode, 'CA');

  const adaFocus = getProfileStatutoryFocus('deaf_nonverbal');
  assert.equal(adaFocus.priorityTopics[0], 'ada');

  const adaLaws = buildCityProfileLaws({
    cityRecord: cache.cities['az_phoenix'],
    builtinLaws: BUILTIN_LAWS,
    customLaws: [],
    profileMode: 'deaf_nonverbal',
    topic: 'all',
  });
  assert.equal(adaLaws[0].id, 'profile-ada-focus');
});

test('maskDocumentNumber protects stored ID and policy numbers while leaving last 4 characters', () => {
  assert.equal(maskDocumentNumber(''), 'Not recorded');
  assert.equal(maskDocumentNumber('1234'), '••••');
  assert.equal(maskDocumentNumber('D12345678'), '•••••5678');
});

test('F1 Truthfulness: eliminates deaf/mute hedging and keeps nonverbal mode accurate', () => {
  const forbiddenRe = /may or may not be deaf|deaf,\s*mute|\bmudo\b|\bmuet\b|聋哑|أصم أو أبكم|\bcâm\b|\bpipi\b|\bнемым\b|\bbèbè\b/i;

  for (const card of [...FLASHCARDS, ...IMMIGRANT_CARDS]) {
    assert.ok(!forbiddenRe.test(card.headline), `Forbidden F1 text in ${card.id} headline`);
    assert.ok(!forbiddenRe.test(card.body), `Forbidden F1 text in ${card.id} body`);
    for (const [lang, loc] of Object.entries(card.i18n || {})) {
      assert.ok(!forbiddenRe.test(loc?.headline || ''), `Forbidden F1 text in ${card.id}.${lang}.headline`);
      assert.ok(!forbiddenRe.test(loc?.body || ''), `Forbidden F1 text in ${card.id}.${lang}.body`);
    }
  }

  assert.equal(MODE_METADATA.nonverbal.urgentCardId, 'ada-sensory-neurodivergent');
  assert.ok(!MODE_METADATA.nonverbal.headline.toLowerCase().includes('i am deaf'));
  const deafCard = FLASHCARDS.find((c) => c.id === 'deaf-ada-stop');
  assert.ok(deafCard && !deafCard.body.includes('For users selecting the optional'));
});

test('F2 Traffic Stop, Stop-and-Identify & Biometrics protections are present', () => {
  const traffic = FLASHCARDS.find((c) => c.id === 'car-traffic-stop');
  assert.ok(traffic);
  assert.ok(traffic.body.includes('PHYSICAL'));
  assert.ok(!traffic.body.includes('display stored copies from my Documents tab'));
  assert.ok(traffic.body.includes('A.R.S. § 13-2412'));
  assert.ok(traffic.legal.includes('Mimms'));

  const passenger = FLASHCARDS.find((c) => c.id === 'car-passenger-rights');
  assert.ok(passenger && passenger.legal.includes('Maryland v. Wilson'));

  const stopId = FLASHCARDS.find((c) => c.id === 'street-stop-and-id');
  assert.ok(stopId && stopId.category === 'questioning');
  assert.deepEqual(stopId.scenarios, ['car', 'street']);

  const passcode = FLASHCARDS.find((c) => c.id === 'detained-phone-passcode');
  assert.ok(passcode && /FaceID|biometrics/i.test(passcode.body));

  const policeGuide = RIGHTS_GUIDES.find((g) => g.id === 'police-all');
  assert.ok(policeGuide && policeGuide.points.some((p) => p.includes('A.R.S. § 13-2412')));
  assert.ok(policeGuide && policeGuide.points.some((p) => p.includes('Mimms / Wilson')));
  assert.ok(policeGuide && policeGuide.points.some((p) => p.includes('PHYSICAL driver’s license')));
});

test('F3 Doorstep Warrant Checker evaluates all 5 DoorstepWarrantStatus outcomes', () => {
  const ids = WARRANT_CHECKS.map((c) => c.id);
  const allChecked = { w_judge: true, w_court: true, w_address: true, w_date: true };

  assert.equal(
    evaluateDoorstepWarrantStatus({
      inspectionState: 'cannot_verify',
      checksState: allChecked,
      requiredIds: ids,
      warrantScope: 'search_warrant',
    }),
    'unverified'
  );
  assert.equal(
    evaluateDoorstepWarrantStatus({
      inspectionState: 'readable',
      checksState: { w_judge: false, w_court: true, w_address: true, w_date: true },
      requiredIds: ids,
      warrantScope: 'arrest_own_home',
    }),
    'administrative'
  );
  assert.equal(
    evaluateDoorstepWarrantStatus({
      inspectionState: 'readable',
      checksState: allChecked,
      requiredIds: ids,
      warrantScope: 'arrest_third_party',
    }),
    'third_party_insufficient'
  );
  assert.equal(
    evaluateDoorstepWarrantStatus({
      inspectionState: 'readable',
      checksState: allChecked,
      requiredIds: ids,
      warrantScope: 'search_warrant',
    }),
    'judicial_search'
  );
  assert.equal(
    evaluateDoorstepWarrantStatus({
      inspectionState: 'readable',
      checksState: allChecked,
      requiredIds: ids,
      warrantScope: 'arrest_own_home',
    }),
    'judicial_arrest'
  );
});

test('F4 Accountability Prompts are de-escalated and localized across all 10 languages', () => {
  const recPrompt = OFFICER_ACCOUNTABILITY_PROMPTS.find((p) => p.id === 'acc-1a-recording');
  assert.ok(recPrompt);
  assert.ok(!recPrompt.question.includes('illegal threat of violence'));
  assert.ok(recPrompt.scenarios?.includes('observer'));

  const edwards = OFFICER_ACCOUNTABILITY_PROMPTS.find((p) => p.id === 'acc-edwards-custody');
  assert.ok(edwards && edwards.impact.includes('STOP TALKING'));
  assert.ok(edwards.legal.includes('Berghuis v. Thompkins'));

  const custodyBadge = OFFICER_ACCOUNTABILITY_PROMPTS.find((p) => p.id === 'acc-custody-badge');
  assert.ok(custodyBadge && !custodyBadge.question.includes('are you claiming I must sign'));

  const nonEn = (Object.keys(LANGUAGES) as LanguageCode[]).filter((l) => l !== 'en');
  for (const prompt of OFFICER_ACCOUNTABILITY_PROMPTS) {
    for (const lang of nonEn) {
      const loc = prompt.i18n?.[lang];
      assert.ok(loc?.question?.trim(), `Missing ${lang} question on ${prompt.id}`);
      assert.ok(loc?.impact?.trim(), `Missing ${lang} impact on ${prompt.id}`);
    }
  }
});

test('F5 1st Amendment Recording & Workplace Private/Wiretap limits are covered', () => {
  const obs = FLASHCARDS.find((c) => c.id === 'observer-1st');
  assert.ok(obs && obs.category === 'daily');
  assert.ok(obs.scenarios?.includes('observer'));
  assert.ok(obs.body.includes('lawful safety perimeter'));
  assert.ok(obs.body.includes('Private property'));

  const work = FLASHCARDS.find((c) => c.id === 'work-private-area-rule');
  assert.ok(work && work.body.includes('employer or manager may consent'));

  const obsGuide = RIGHTS_GUIDES.find((g) => g.id === 'observer');
  assert.ok(obsGuide && obsGuide.points.some((p) => /two-party|all-party/i.test(p)));
  assert.ok(obsGuide && obsGuide.points.some((p) => /trespass/i.test(p)));
});

test('F6 Uncovered cards, medical/VRI, QUICK_PHRASES, and 10-language i18n coverage are complete', () => {
  assert.equal(FLASHCARDS.length, 23);
  for (const id of [
    'street-stop-and-id',
    'car-checkpoint-border',
    'car-dui-checkpoint',
    'minor-youth-stop',
    'ada-sensory-neurodivergent',
    'medical-emergency',
    'vri-not-working',
  ]) {
    assert.ok(FLASHCARDS.some((c) => c.id === id), `Missing flashcard ${id}`);
  }
  assert.ok(QUICK_PHRASES.length >= 6);
  assert.equal(QUICK_PHRASES.length, QUICK_PHRASE_ITEMS.length);

  const allLangs = Object.keys(LANGUAGES) as LanguageCode[];
  const nonEn = allLangs.filter((l) => l !== 'en');

  for (const card of [...FLASHCARDS, ...IMMIGRANT_CARDS]) {
    for (const lang of nonEn) {
      assert.ok(card.i18n?.[lang]?.headline?.trim(), `Missing ${lang} headline on ${card.id}`);
      assert.ok(card.i18n?.[lang]?.body?.trim(), `Missing ${lang} body on ${card.id}`);
    }
  }
  for (const check of WARRANT_CHECKS) {
    for (const lang of nonEn) {
      assert.ok(check.i18n[lang]?.trim(), `Missing ${lang} on warrant check ${check.id}`);
    }
  }
  for (const phrase of IMMIGRANT_TTS_PHRASES) {
    for (const lang of nonEn) {
      assert.ok(phrase.i18n[lang]?.trim(), `Missing ${lang} on TTS phrase "${phrase.en.slice(0, 20)}"`);
    }
  }
  for (const item of QUICK_PHRASE_ITEMS) {
    for (const lang of nonEn) {
      assert.ok(item.i18n[lang]?.trim(), `Missing ${lang} on quick phrase ${item.id}`);
    }
  }
  for (const guide of RIGHTS_GUIDES) {
    for (const lang of nonEn) {
      const loc = guide.i18n?.[lang];
      assert.ok(loc?.title?.trim(), `Missing ${lang} title on guide ${guide.id}`);
      assert.ok(loc?.summary?.trim(), `Missing ${lang} summary on guide ${guide.id}`);
      assert.ok(loc?.points && loc.points.length > 0, `Missing ${lang} points on guide ${guide.id}`);
    }
  }
  const enKeys = Object.keys(I18N.en);
  for (const lang of allLangs) {
    for (const key of enKeys) {
      assert.ok(
        I18N[lang][key as keyof typeof I18N.en]?.trim(),
        `Missing I18N.${lang}.${key}`
      );
    }
  }
});

test('F8 & F9 Quote honesty, non-verbatim laws_subtitle, evidence clock caveat, and unverified OSM label', () => {
  const summaryLaw: LawCitation = {
    id: 'sum-1',
    jurisdiction: 'federal',
    topic: 'force',
    citation: 'Graham v. Connor',
    title: 'Force Standard',
    quote: 'Summary of objective reasonableness.',
    quoteType: 'paraphrased_summary',
  };
  const verbatimLaw: LawCitation = {
    id: 'verb-1',
    jurisdiction: 'az_tempe',
    topic: 'force',
    citation: 'A.R.S. § 13-409',
    title: 'Exact Text',
    quote: 'Exact statutory language here.',
    quoteType: 'verbatim',
  };

  const preview = formatBundledQuotePreview([summaryLaw, verbatimLaw]);
  assert.ok(preview.includes('[Policy / Statutory Summary — Verify Official Text]'));
  assert.ok(!preview.includes('"Summary of objective reasonableness."'));
  assert.ok(preview.includes('[Verbatim]\n"Exact statutory language here."'));

  const log = formatIncidentLog({
    selectedLaws: [summaryLaw, verbatimLaw],
    location: 'Tempe, AZ',
    badge: '123',
    profileLabel: 'Default',
    timestamp: '2026-11-28 12:00:00',
  });
  assert.ok(log.includes('APPLICABLE STATUTES & POLICY SUMMARIES'));
  assert.ok(!log.includes('GENERAL ORDERS QUOTED'));
  assert.ok(log.includes('[Summary] Summary of objective reasonableness.'));
  assert.ok(log.includes('"Exact statutory language here."'));

  for (const lang of Object.keys(LANGUAGES) as LanguageCode[]) {
    assert.ok(!/verbatim/i.test(I18N[lang].laws_subtitle), `Unexpected verbatim claim in I18N.${lang}.laws_subtitle`);
  }

  const evidence = formatEvidenceSummary({
    id: 'ev-2',
    url: 'blob:test',
    filename: 'clip.mp4',
    startedAtIso: '2026-11-28T00:00:00Z',
    endedAtIso: '2026-11-28T00:00:10Z',
    durationSeconds: 10,
    facing: 'environment',
    sha256: 'deadbeef',
    mimeType: 'video/mp4',
  });
  assert.ok(evidence.includes('local device system clock'));
  assert.ok(evidence.includes('not an external trusted timestamp authority'));

  const osm = resolveNonEmergencyDispatch({
    city: 'Phoenix',
    state: 'Arizona',
    nearbyStationName: 'Phoenix PD Precinct',
    nearbyStationPhone: '(602) 262-6151',
  });
  assert.ok(osm.note.toLowerCase().includes('crowdsourced'));
  assert.ok(osm.note.toLowerCase().includes('unverified'));
  assert.ok(!osm.note.includes('Verified local police'));
});



