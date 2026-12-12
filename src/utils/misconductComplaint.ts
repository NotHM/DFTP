import {
  COMPLAINT_AGENCIES,
  MISCONDUCT_TACTICS,
  type ComplaintAgencyTarget,
  type ComplaintIncidentMetadata,
  type MisconductLogEntry,
  type MisconductTactic,
} from '../data/misconductTactics';
import type { RecordedEvidence } from '../types';
import { formatDurationClock } from './logic';

const MISCONDUCT_ENTRIES_KEY = 'dftp_misconduct_entries_v1';
const MISCONDUCT_META_KEY = 'dftp_misconduct_meta_v1';

export const DEFAULT_COMPLAINT_METADATA: ComplaintIncidentMetadata = {
  agencyId: 'az_phoenix',
  customAgencyName: '',
  customAgencyEmail: '',
  officerName: '',
  badgeNumber: '',
  patrolUnit: '',
  locationText: '',
  witnessInfo: '',
  complainantName: '',
  complainantContact: '',
  fileAnonymously: false,
  additionalNarrative: '',
};

export function resolveAgencyForCityKey(cityKey?: string): ComplaintAgencyTarget {
  if (cityKey) {
    const exact = COMPLAINT_AGENCIES.find((a) => a.cityKey === cityKey);
    if (exact) return exact;
    if (cityKey.startsWith('az_')) {
      return COMPLAINT_AGENCIES.find((a) => a.id === 'azpost') || COMPLAINT_AGENCIES[0];
    }
    return COMPLAINT_AGENCIES.find((a) => a.id === 'other_local') || COMPLAINT_AGENCIES[0];
  }
  return COMPLAINT_AGENCIES[0];
}

export function getComplaintAgencyById(agencyId: string): ComplaintAgencyTarget {
  return (
    COMPLAINT_AGENCIES.find((a) => a.id === agencyId) ||
    COMPLAINT_AGENCIES[0]
  );
}

export function getTacticById(tacticId: string): MisconductTactic | undefined {
  return MISCONDUCT_TACTICS.find((t) => t.id === tacticId);
}

export function formatReadableTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  try {
    const local = date.toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    });
    return `${local} (UTC: ${date.toISOString()})`;
  } catch {
    return date.toISOString();
  }
}

export function deduplicateEvidenceClips(
  latestEvidence: RecordedEvidence | null,
  savedClips: RecordedEvidence[]
): RecordedEvidence[] {
  const map = new Map<string, RecordedEvidence>();
  if (latestEvidence) {
    map.set(latestEvidence.id, latestEvidence);
  }
  for (const clip of savedClips) {
    if (!map.has(clip.id)) {
      map.set(clip.id, clip);
    }
  }
  return Array.from(map.values()).sort((a, b) =>
    a.startedAtIso.localeCompare(b.startedAtIso)
  );
}

export function loadPersistedMisconductState(defaultCityKey?: string): {
  entries: MisconductLogEntry[];
  metadata: ComplaintIncidentMetadata;
} {
  const fallbackAgency = resolveAgencyForCityKey(defaultCityKey);
  const defaultMeta: ComplaintIncidentMetadata = {
    ...DEFAULT_COMPLAINT_METADATA,
    agencyId: fallbackAgency.id,
  };
  if (typeof window === 'undefined' || !window.localStorage) {
    return { entries: [], metadata: defaultMeta };
  }
  try {
    const rawEntries = window.localStorage.getItem(MISCONDUCT_ENTRIES_KEY);
    const rawMeta = window.localStorage.getItem(MISCONDUCT_META_KEY);
    const parsedEntries = rawEntries ? JSON.parse(rawEntries) : [];
    const validEntries: MisconductLogEntry[] = Array.isArray(parsedEntries)
      ? parsedEntries.filter(
          (item): item is MisconductLogEntry =>
            Boolean(item) &&
            typeof item.tacticId === 'string' &&
            typeof item.checkedAtIso === 'string' &&
            Boolean(getTacticById(item.tacticId))
        )
      : [];
    const parsedMeta = rawMeta ? JSON.parse(rawMeta) : null;
    const mergedMeta: ComplaintIncidentMetadata =
      parsedMeta && typeof parsedMeta === 'object'
        ? {
            ...defaultMeta,
            ...parsedMeta,
          }
        : defaultMeta;
    return { entries: validEntries, metadata: mergedMeta };
  } catch {
    return { entries: [], metadata: defaultMeta };
  }
}

export function savePersistedMisconductState(
  entries: MisconductLogEntry[],
  metadata: ComplaintIncidentMetadata
): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(MISCONDUCT_ENTRIES_KEY, JSON.stringify(entries));
    window.localStorage.setItem(MISCONDUCT_META_KEY, JSON.stringify(metadata));
  } catch {
    // Ignore storage quota / private mode failures
  }
}

export interface FormalComplaintPacketInput {
  entries: MisconductLogEntry[];
  metadata: ComplaintIncidentMetadata;
  evidenceClips: RecordedEvidence[];
  generatedAtIso?: string;
}

export function buildFormalComplaintPacket({
  entries,
  metadata,
  evidenceClips,
  generatedAtIso = new Date().toISOString(),
}: FormalComplaintPacketInput): string {
  const agency = getComplaintAgencyById(metadata.agencyId);
  const agencyDisplayName =
    metadata.agencyId === 'other_local' && metadata.customAgencyName.trim()
      ? metadata.customAgencyName.trim()
      : agency.name;

  const sortedEntries = [...entries].sort((a, b) =>
    a.checkedAtIso.localeCompare(b.checkedAtIso)
  );

  const lines: string[] = [
    '========================================================================',
    'FORMAL OFFICER MISCONDUCT COMPLAINT & EVIDENCE PRESERVATION NOTICE',
    '========================================================================',
    `Generated: ${formatReadableTimestamp(generatedAtIso)}`,
    `Target Agency: ${agencyDisplayName}`,
    `Division / Oversight: ${agency.division}`,
    ...(agency.portalUrl ? [`Official Filing Portal: ${agency.portalUrl}`] : []),
    ...(agency.phone ? [`Agency Hotline / Phone: ${agency.phone}`] : []),
    '',
    '1. INCIDENT & OFFICER IDENTIFICATION',
    '------------------------------------------------------------------------',
    `Location / Cross Streets: ${metadata.locationText.trim() || '[Not entered — specify street/city]'}`,
    `Officer Name(s): ${metadata.officerName.trim() || '[Refused / Unknown — identify via CAD/BWC logs]'}`,
    `Badge / Serial Number(s): ${metadata.badgeNumber.trim() || '[Refused / Unknown — identify via CAD/BWC logs]'}`,
    `Patrol Vehicle / Unit #: ${metadata.patrolUnit.trim() || '[Not entered]'}`,
    `Witnesses / Bystanders: ${metadata.witnessInfo.trim() || '[None listed]'}`,
    `Complainant: ${
      metadata.fileAnonymously
        ? 'ANONYMOUS FILING REQUESTED'
        : metadata.complainantName.trim() || '[Not provided]'
    }`,
    ...(!metadata.fileAnonymously && metadata.complainantContact.trim()
      ? [`Complainant Contact: ${metadata.complainantContact.trim()}`]
      : []),
    '',
    `2. CHRONOLOGICAL TIMESTAMPED MISCONDUCT LOG (${sortedEntries.length} TACTIC${sortedEntries.length === 1 ? '' : 'S'} LOGGED)`,
    '------------------------------------------------------------------------',
  ];

  if (sortedEntries.length === 0) {
    lines.push('No misconduct tactics checked yet.');
  } else {
    sortedEntries.forEach((entry, idx) => {
      const tactic = getTacticById(entry.tacticId);
      if (!tactic) return;
      const recMarker =
        typeof entry.recordingOffsetSeconds === 'number'
          ? ` | Active ${(entry.recordingMode || 'video').toUpperCase()} Recording Offset: +${formatDurationClock(entry.recordingOffsetSeconds)}`
          : '';
      lines.push(`[${idx + 1}] ${tactic.shortTitle.toUpperCase()}`);
      lines.push(`    Logged At: ${formatReadableTimestamp(entry.checkedAtIso)}${recMarker}`);
      if (entry.spokenAtIso) {
        lines.push(`    Verbal On-Record Notice Spoken At: ${formatReadableTimestamp(entry.spokenAtIso)}`);
      }
      lines.push(`    Governing Law: ${tactic.governingLaw}`);
      lines.push(`    On-Record Statement: "${tactic.spokenStatement}"`);
      if (entry.note && entry.note.trim()) {
        lines.push(`    Observer Note: ${entry.note.trim()}`);
      }
      lines.push('');
    });
  }

  if (metadata.additionalNarrative.trim()) {
    lines.push('3. ADDITIONAL FACTUAL NARRATIVE');
    lines.push('------------------------------------------------------------------------');
    lines.push(metadata.additionalNarrative.trim());
    lines.push('');
  }

  lines.push(
    `${metadata.additionalNarrative.trim() ? '4' : '3'}. ATTACHED AUDIO / VIDEO EVIDENCE MANIFEST (${evidenceClips.length} CLIP${evidenceClips.length === 1 ? '' : 'S'})`
  );
  lines.push('------------------------------------------------------------------------');
  if (evidenceClips.length === 0) {
    lines.push(
      'No in-app video/audio clips attached yet. Attach separate phone video, witness footage, or request agency BWC/dashcam.'
    );
  } else {
    evidenceClips.forEach((clip, idx) => {
      const kind = (clip.mediaKind || (clip.mimeType.startsWith('audio/') ? 'audio' : 'video')).toUpperCase();
      lines.push(
        `  (${idx + 1}) ${clip.filename} [${kind} · ${formatDurationClock(clip.durationSeconds)} · ${clip.mimeType}]`
      );
      lines.push(`      Started: ${formatReadableTimestamp(clip.startedAtIso)}`);
      lines.push(`      Ended:   ${formatReadableTimestamp(clip.endedAtIso)}`);
      lines.push(`      SHA-256 Integrity Hash: ${clip.sha256}`);
    });
  }
  lines.push('');

  const sectionNum = metadata.additionalNarrative.trim() ? 5 : 4;
  lines.push(`${sectionNum}. RELEVANT CASE LAW, ACCOUNTABILITY & CIVIL LIABILITY PRECEDENTS`);
  lines.push('------------------------------------------------------------------------');
  const seenPrecedents = new Set<string>();
  for (const entry of sortedEntries) {
    const tactic = getTacticById(entry.tacticId);
    if (!tactic) continue;
    lines.push(`• ${tactic.governingLaw}`);
    lines.push(`  Rule: ${tactic.governingSummary}`);
    for (const prec of tactic.precedents) {
      if (seenPrecedents.has(prec.caseTitle)) continue;
      seenPrecedents.add(prec.caseTitle);
      lines.push(`  - Precedent (${prec.outcomeBadge}): ${prec.caseTitle} — ${prec.summary}`);
    }
  }
  if (sortedEntries.length === 0) {
    lines.push('Check one or more officer tactics above to auto-populate controlling case law and documented outcomes.');
  }
  lines.push('');

  lines.push(`${sectionNum + 1}. FORMAL EVIDENCE PRESERVATION & PUBLIC RECORDS DEMAND`);
  lines.push('------------------------------------------------------------------------');
  lines.push(
    'Please immediately issue a litigation and administrative hold preserving ALL Body-Worn Camera (BWC) video/audio, in-car dashcam footage, Computer-Aided Dispatch (CAD) logs, radio transmissions, GPS/AVL vehicle telemetry, use-of-force reports, and supervisor review notes for the date, time, and location listed above (Fed. R. Civ. P. 37(e); Arizona Public Records Law A.R.S. § 39-121 where applicable).'
  );
  lines.push('');
  lines.push(
    'NOTICE: Compiled locally on-device with DFTP for educational and self-advocacy documentation (not formal legal advice). Retain a copy of this packet and all original media files for your attorney and oversight reviewers.'
  );

  return lines.join('\n');
}

export function buildComplaintEmailHref({
  entries,
  metadata,
  evidenceClips,
  generatedAtIso = new Date().toISOString(),
}: FormalComplaintPacketInput): string {
  const agency = getComplaintAgencyById(metadata.agencyId);
  const recipient =
    metadata.agencyId === 'other_local'
      ? metadata.customAgencyEmail.trim()
      : agency.email || '';
  const agencyDisplayName =
    metadata.agencyId === 'other_local' && metadata.customAgencyName.trim()
      ? metadata.customAgencyName.trim()
      : agency.name;

  const badgeSuffix = metadata.badgeNumber.trim()
    ? ` — Badge #${metadata.badgeNumber.trim()}`
    : '';
  const subject = `Formal Officer Misconduct Complaint & BWC Preservation Notice — ${agencyDisplayName}${badgeSuffix}`;
  const fullPacket = buildFormalComplaintPacket({
    entries,
    metadata,
    evidenceClips,
    generatedAtIso,
  });
  // Keep mailto body safely under ~1,800 chars for universal mail client compatibility
  const compactBody =
    fullPacket.length > 1800
      ? `${fullPacket.slice(0, 1650)}\n\n[Packet truncated for email link length — full timestamped complaint and ${evidenceClips.length} SHA-256 evidence clip(s) copied to clipboard / downloaded as .txt.]`
      : fullPacket;

  return `mailto:${encodeURIComponent(recipient)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(compactBody)}`;
}

export function buildComplaintEvidenceJson({
  entries,
  metadata,
  evidenceClips,
  generatedAtIso = new Date().toISOString(),
}: FormalComplaintPacketInput): string {
  const agency = getComplaintAgencyById(metadata.agencyId);
  const payload = {
    schemaVersion: 'dftp-misconduct-complaint-v1',
    generatedAtIso,
    targetAgency: {
      id: agency.id,
      name:
        metadata.agencyId === 'other_local' && metadata.customAgencyName.trim()
          ? metadata.customAgencyName.trim()
          : agency.name,
      division: agency.division,
      portalUrl: agency.portalUrl,
      email:
        metadata.agencyId === 'other_local'
          ? metadata.customAgencyEmail.trim() || undefined
          : agency.email,
      phone: agency.phone,
    },
    incident: {
      location: metadata.locationText.trim(),
      officerName: metadata.officerName.trim(),
      badgeNumber: metadata.badgeNumber.trim(),
      patrolUnit: metadata.patrolUnit.trim(),
      witnessInfo: metadata.witnessInfo.trim(),
      fileAnonymously: metadata.fileAnonymously,
      complainantName: metadata.fileAnonymously ? 'ANONYMOUS' : metadata.complainantName.trim(),
      complainantContact: metadata.fileAnonymously ? '' : metadata.complainantContact.trim(),
      additionalNarrative: metadata.additionalNarrative.trim(),
    },
    loggedViolations: entries.map((entry) => {
      const tactic = getTacticById(entry.tacticId);
      return {
        ...entry,
        shortTitle: tactic?.shortTitle,
        category: tactic?.category,
        severity: tactic?.severity,
        governingLaw: tactic?.governingLaw,
        spokenStatement: tactic?.spokenStatement,
        precedents: tactic?.precedents || [],
      };
    }),
    attachedMediaEvidence: evidenceClips.map((clip) => ({
      id: clip.id,
      filename: clip.filename,
      mediaKind: clip.mediaKind || (clip.mimeType.startsWith('audio/') ? 'audio' : 'video'),
      mimeType: clip.mimeType,
      startedAtIso: clip.startedAtIso,
      endedAtIso: clip.endedAtIso,
      durationSeconds: clip.durationSeconds,
      sha256: clip.sha256,
    })),
  };
  return JSON.stringify(payload, null, 2);
}
