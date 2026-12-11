import test from 'node:test';
import assert from 'node:assert/strict';
import crawledCityPoliciesRaw from '../data/crawledCityPolicies.json';
import {
  DETENTION_CHECKLIST,
  ENCOUNTER_STAGES,
  QUESTIONING_CHECKLIST,
} from '../data/encounterStages';
import type { CityPolicyCache } from '../types';
import {
  buildGroupSmsHref,
  buildSmsHref,
  formatArrestedSmsMessage,
  parseFamilyPhoneList,
  resolveNearestAddressOffline,
} from './arrestedProtocol';
import {
  decryptVaultRecordWithPrivateKey,
  encryptPayloadWithPublicKey,
  setupEmergencyVaultPassword,
  unlockVaultPrivateKey,
} from './vaultCrypto';
import {
  getTtsPlaybackSnapshot,
  pauseNaturalSpeech,
  resumeNaturalSpeech,
  stopNaturalSpeech,
  toggleCardSpeech,
} from './naturalTts';

test('Encounter stages dataset defines 5 ordered legal stages and unique Questioning/Detention checklists', () => {
  assert.deepEqual(
    ENCOUNTER_STAGES.map((s) => s.id),
    ['questioning', 'investigated', 'detained', 'arrested', 'charged']
  );
  for (const s of ENCOUNTER_STAGES) {
    assert.ok(s.threshold.length > 5);
    assert.ok(s.canLeave.length > 5);
    assert.ok(s.mustIdRule.length > 5);
    assert.ok(s.rules.length >= 3);
    assert.ok(s.spokenPhrase.length > 5);
  }

  assert.ok(QUESTIONING_CHECKLIST.length >= 6);
  assert.ok(DETENTION_CHECKLIST.length >= 6);
  const allIds = [...QUESTIONING_CHECKLIST, ...DETENTION_CHECKLIST].map((i) => i.id);
  assert.equal(new Set(allIds).size, allIds.length, 'Checklist IDs must be unique');
});

test('Arrested protocol helpers build lawyer/family SMS links with address, city & offline GPS fallback', () => {
  const familyList = parseFamilyPhoneList('(480) 555-0101', '602-555-0199, (480) 555-0101\nnot-a-phone');
  assert.deepEqual(familyList, ['(480) 555-0101', '602-555-0199']);

  const cache = crawledCityPoliciesRaw as unknown as CityPolicyCache;
  const offlineFix = resolveNearestAddressOffline({
    lat: 33.4484,
    lon: -112.074,
    cities: cache.cities,
    nowIso: '2026-11-28T22:00:00Z',
  });
  assert.equal(offlineFix.city, 'Phoenix');
  assert.equal(offlineFix.stateCode, 'AZ');
  assert.match(offlineFix.mapsUrl, /33\.44840,-112\.07400/);

  const smsBody = formatArrestedSmsMessage({
    location: offlineFix,
    userName: 'Jordan',
    attorneyContact: 'Legal Aid (480) 555-2000',
  });
  assert.match(smsBody, /Phoenix/);
  assert.match(smsBody, /Legal Aid \(480\) 555-2000/);

  const lawyerHref = buildSmsHref('Legal Aid (480) 555-2000', smsBody);
  assert.ok(lawyerHref && lawyerHref.startsWith('sms:4805552000?&body='));
  assert.match(decodeURIComponent(lawyerHref), /Phoenix/);

  const groupHref = buildGroupSmsHref(familyList, smsBody);
  assert.ok(groupHref && groupHref.startsWith('sms:4805550101,6025550199?&body='));
});

test('Emergency Vault hybrid crypto (ECDH-P256 + PBKDF2 + AES-GCM) encrypts without storing password and requires Pre-Set Password to decrypt', async () => {
  const g = globalThis as Record<string, unknown>;
  const origLs = g.localStorage;
  const store = new Map<string, string>();
  g.localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
    removeItem: (k: string) => store.delete(k),
    clear: () => store.clear(),
  };

  try {
    const secretPass = 'CorrectHorseBattery15!';
    const config = await setupEmergencyVaultPassword(secretPass, 5_000);
    const storedJson = JSON.stringify(config);
    assert.equal(storedJson.includes(secretPass), false, 'Plaintext password must NEVER be stored');

    const secretPayload = new TextEncoder().encode(
      JSON.stringify({ driverId: 'D12345678', secretVideoFrame: 'confidential-evidence' })
    );
    const envelope = await encryptPayloadWithPublicKey({
      plainBytes: secretPayload,
      kind: 'document',
      label: 'Sensitive Vault Snapshot',
      config,
      metadata: { count: 1 },
    });

    assert.equal(
      envelope.ciphertextB64.includes(Buffer.from('D12345678').toString('base64')),
      false,
      'Ciphertext must not contain unencrypted data'
    );

    await assert.rejects(
      () => unlockVaultPrivateKey('WrongPassword123', config),
      /Incorrect Pre-Set Emergency Password/
    );

    const privateKey = await unlockVaultPrivateKey(secretPass, config);
    const decrypted = await decryptVaultRecordWithPrivateKey(envelope, privateKey);
    assert.equal(decrypted.sha256Verified, true);
    assert.equal(new TextDecoder().decode(decrypted.plaintext), new TextDecoder().decode(secretPayload));
  } finally {
    g.localStorage = origLs;
  }
});

test('1-click toggleCardSpeech supports Speak -> Pause -> Resume -> Switch -> Idle transitions', async () => {
  const g = globalThis as Record<string, unknown>;
  const origAudio = g.Audio;
  const origWin = g.window;
  const origSynth = g.SpeechSynthesisUtterance;
  const origNav = g.navigator;

  const events: string[] = [];
  let lastAudio: {
    onplay: (() => void) | null;
    onended: (() => void) | null;
    pause: () => void;
    play: () => Promise<void>;
  } | null = null;

  class MockControllableAudio {
    src = '';
    defaultPlaybackRate = 1;
    playbackRate = 1;
    preservesPitch = true;
    onplay: (() => void) | null = null;
    onended: (() => void) | null = null;
    onerror: (() => void) | null = null;
    onpause: (() => void) | null = null;
    removeAttribute() {}
    load() {}
    pause() {
      events.push('audio.pause');
    }
    async play() {
      events.push('audio.play');
      lastAudio = this;
      this.onplay?.();
    }
  }

  let lastUtterance = null as {
    text: string;
    onend: (() => void) | null;
  } | null;

  const setLastUtterance = (utt: { text: string; onend: (() => void) | null }) => {
    lastUtterance = utt;
  };

  try {
    g.Audio = MockControllableAudio;
    g.SpeechSynthesisUtterance = class {
      text: string;
      lang = 'en-US';
      rate = 1;
      pitch = 1;
      voice: unknown = null;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(t: string) {
        this.text = t;
      }
    };
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      writable: true,
      value: { onLine: false },
    });
    g.window = {
      setTimeout,
      clearTimeout,
      speechSynthesis: {
        getVoices: () => [],
        cancel: () => events.push('synth.cancel'),
        pause: () => events.push('synth.pause'),
        resume: () => events.push('synth.resume'),
        speak: (utt: { text: string; onend: (() => void) | null }) => {
          events.push(`synth.speak:${utt.text}`);
          setLastUtterance(utt);
        },
      },
    };

    // With default ftpMode=false, uncached custom text must NOT invoke robot window.speechSynthesis
    const blocked = await toggleCardSpeech('card:blocked', 'Custom uncached phrase.', {
      targetLang: 'en-US',
      containsPii: true,
    });
    assert.equal(blocked.action, 'started');
    assert.equal(getTtsPlaybackSnapshot().status, 'idle');
    assert.equal(
      events.some((e) => e.startsWith('synth.speak:')),
      false,
      'Robot speechSynthesis.speak must remain blocked when FTP Mode is disabled'
    );

    // With ftpMode=true enabled in Settings, device speechSynthesis supports Speak -> Pause -> Resume -> Switch -> Idle
    const s1 = await toggleCardSpeech('card:silence', 'I invoke silence.', {
      targetLang: 'en-US',
      containsPii: true,
      ftpMode: true,
    });
    assert.equal(s1.action, 'started');
    assert.equal(getTtsPlaybackSnapshot().status, 'playing');
    assert.equal(getTtsPlaybackSnapshot().activeId, 'card:silence');

    const s2 = await toggleCardSpeech('card:silence', 'I invoke silence.', {
      targetLang: 'en-US',
      containsPii: true,
      ftpMode: true,
    });
    assert.equal(s2.action, 'paused');
    assert.equal(getTtsPlaybackSnapshot().status, 'paused');
    assert.ok(events.includes('synth.pause'));

    const s3 = await toggleCardSpeech('card:silence', 'I invoke silence.', {
      targetLang: 'en-US',
      containsPii: true,
      ftpMode: true,
    });
    assert.equal(s3.action, 'resumed');
    assert.equal(getTtsPlaybackSnapshot().status, 'playing');
    assert.ok(events.includes('synth.resume'));

    // Switching to another card interrupts and starts the new card
    const s4 = await toggleCardSpeech('card:other', 'I want an attorney.', {
      targetLang: 'en-US',
      containsPii: true,
      ftpMode: true,
    });
    assert.equal(s4.action, 'started');
    assert.equal(getTtsPlaybackSnapshot().activeId, 'card:other');
    assert.equal(getTtsPlaybackSnapshot().status, 'playing');

    lastUtterance?.onend?.();
    assert.equal(getTtsPlaybackSnapshot().status, 'idle');
    assert.equal(getTtsPlaybackSnapshot().activeId, null);

    // Explicitly exercise pause/resume helpers directly when idle
    assert.equal(pauseNaturalSpeech(), false);
    assert.equal(await resumeNaturalSpeech(), false);
    void lastAudio;
  } finally {
    stopNaturalSpeech();
    g.Audio = origAudio;
    g.window = origWin;
    g.SpeechSynthesisUtterance = origSynth;
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      writable: true,
      value: origNav,
    });
  }
});
