import assert from 'node:assert/strict';
import test from 'node:test';
import {
  COMPLAINT_AGENCIES,
  MISCONDUCT_TACTICS,
  type ComplaintIncidentMetadata,
  type MisconductLogEntry,
} from '../data/misconductTactics';
import type { RecordedEvidence } from '../types';
import {
  buildComplaintEmailHref,
  buildComplaintEvidenceJson,
  buildFormalComplaintPacket,
  DEFAULT_COMPLAINT_METADATA,
  deduplicateEvidenceClips,
  resolveAgencyForCityKey,
} from './misconductComplaint';

test('MISCONDUCT_TACTICS covers 16 verified tactics with on-record statements, governing law, and firing/award precedents', () => {
  assert.equal(MISCONDUCT_TACTICS.length, 16);
  const ids = new Set<string>();
  for (const tactic of MISCONDUCT_TACTICS) {
    assert.ok(!ids.has(tactic.id), `Duplicate tactic id: ${tactic.id}`);
    ids.add(tactic.id);
    assert.match(tactic.spokenStatement, /^For the record,/);
    assert.match(tactic.spokenStatement, /manner becoming of an officer\.$/);
    assert.ok(tactic.governingLaw.length > 10);
    assert.ok(tactic.precedents.length >= 1, `Expected precedent for ${tactic.id}`);
  }
  assert.ok(COMPLAINT_AGENCIES.some((a) => a.id === 'az_phoenix'));
  assert.ok(COMPLAINT_AGENCIES.some((a) => a.id === 'az_mesa'));
  assert.ok(COMPLAINT_AGENCIES.some((a) => a.id === 'az_tempe'));
  assert.ok(COMPLAINT_AGENCIES.some((a) => a.id === 'az_chandler'));
  assert.ok(COMPLAINT_AGENCIES.some((a) => a.id === 'azpost'));
  assert.ok(COMPLAINT_AGENCIES.some((a) => a.id === 'us_doj_crt'));
});

test('resolveAgencyForCityKey maps Phoenix, Mesa, Tempe, Chandler, other AZ, and non-AZ cities cleanly', () => {
  assert.equal(resolveAgencyForCityKey('az_phoenix').id, 'az_phoenix');
  assert.equal(resolveAgencyForCityKey('az_mesa').id, 'az_mesa');
  assert.equal(resolveAgencyForCityKey('az_tempe').id, 'az_tempe');
  assert.equal(resolveAgencyForCityKey('az_chandler').id, 'az_chandler');
  assert.equal(resolveAgencyForCityKey('az_scottsdale').id, 'azpost');
  assert.equal(resolveAgencyForCityKey('ca_sacramento').id, 'other_local');
});

test('buildFormalComplaintPacket includes timestamps, active recording offsets, SHA-256 media clips, and verified precedents', () => {
  const entries: MisconductLogEntry[] = [
    {
      tacticId: 'filming_interference',
      checkedAtIso: '2026-12-11T22:15:10.000Z',
      spokenAtIso: '2026-12-11T22:15:12.000Z',
      recordingOffsetSeconds: 42,
      recordingMode: 'video',
      note: 'Officer shone flashlight directly into lens from 6 feet away.',
    },
    {
      tacticId: 'excessive_force_escalation',
      checkedAtIso: '2026-12-11T22:16:05.000Z',
      recordingOffsetSeconds: 97,
      recordingMode: 'video',
    },
  ];
  const metadata: ComplaintIncidentMetadata = {
    ...DEFAULT_COMPLAINT_METADATA,
    agencyId: 'az_tempe',
    officerName: 'Ofc. J. Example',
    badgeNumber: '4821',
    patrolUnit: 'Unit 214',
    locationText: 'Mill Ave & University Dr, Tempe, AZ',
    witnessInfo: '2 sidewalk witnesses',
    fileAnonymously: true,
    additionalNarrative: 'I remained calm and kept both hands visible throughout the encounter.',
  };
  const clip: RecordedEvidence = {
    id: 'clip-1',
    url: 'blob:demo',
    filename: 'dftp-evidence-2026-12-11.webm',
    startedAtIso: '2026-12-11T22:14:28.000Z',
    endedAtIso: '2026-12-11T22:17:00.000Z',
    durationSeconds: 152,
    facing: 'environment',
    sha256: 'abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789',
    mimeType: 'video/webm',
    mediaKind: 'video',
  };

  const deduped = deduplicateEvidenceClips(clip, [clip]);
  assert.equal(deduped.length, 1);

  const packet = buildFormalComplaintPacket({
    entries,
    metadata,
    evidenceClips: deduped,
    generatedAtIso: '2026-12-11T22:20:00.000Z',
  });

  assert.match(packet, /Tempe Police Department/);
  assert.match(packet, /ANONYMOUS FILING REQUESTED/);
  assert.match(packet, /REC|Recording Offset: \+00:42/i);
  assert.match(packet, /Recording Offset: \+01:37/);
  assert.match(packet, /Verbal On-Record Notice Spoken At:/);
  assert.match(packet, /Glik v\. Cunniffe/);
  assert.match(packet, /\$170,000/);
  assert.match(packet, /Barnes v\. Felix/);
  assert.match(packet, /Daniel Shaver/);
  assert.match(packet, /dftp-evidence-2026-12-11\.webm/);
  assert.match(packet, /abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789/);
  assert.match(packet, /Fed\. R\. Civ\. P\. 37\(e\)/);

  const mailto = buildComplaintEmailHref({
    entries,
    metadata,
    evidenceClips: deduped,
  });
  assert.match(mailto, /^mailto:InternalAffairs%40tempe\.gov\?subject=/);
  assert.match(mailto, /4821/);

  const jsonRaw = buildComplaintEvidenceJson({
    entries,
    metadata,
    evidenceClips: deduped,
  });
  const parsed = JSON.parse(jsonRaw);
  assert.equal(parsed.schemaVersion, 'dftp-misconduct-complaint-v1');
  assert.equal(parsed.loggedViolations.length, 2);
  assert.equal(parsed.attachedMediaEvidence.length, 1);
  assert.equal(parsed.incident.complainantName, 'ANONYMOUS');
});
