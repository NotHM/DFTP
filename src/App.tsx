import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, ShieldAlert } from 'lucide-react';
import type {
  AppPreferences,
  ArrestedLocationFix,
  EmergencyVaultPublicConfig,
  Flashcard,
  FullscreenModalPayload,
  ImmigrantCard,
  JurisdictionCode,
  LanguageCode,
  LawCitation,
  PracticeArea,
  StoredDocument,
  TabName,
  UserProfile,
} from './types';
import { FLASHCARDS, IMMIGRANT_CARDS } from './data/flashcards';
import { I18N, LANGUAGES } from './data/languages';
import { MODE_METADATA } from './data/profiles';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { useCourtCamera } from './hooks/useCourtCamera';
import { useTtsPlayback } from './hooks/useTtsPlayback';
import { useTtsCacheSync } from './hooks/useTtsCacheSync';
import { buildPersonalCardContent, resolveTtsLanguage } from './utils/logic';
import {
  clearTtsPlaybackNotice,
  pauseNaturalSpeech,
  resumeNaturalSpeech,
  speakNaturalSpeech,
  stopNaturalSpeech,
  toggleCardSpeech,
} from './utils/naturalTts';
import {
  ARRESTED_LOCK_OVERLAY_BODY,
  ARRESTED_LOCK_OVERLAY_EN_BODY,
  ARRESTED_LOCK_OVERLAY_HEADLINE,
  SETTINGS_TEST_VOICE_PHRASE,
} from './utils/ttsCorpus';
import { copyTextSafely, loadPersistedState, savePersistedState } from './utils/storage';
import {
  clearAllStoredDocumentsAsync,
  loadStoredDocuments,
  loadStoredDocumentsAsync,
  saveStoredDocumentsAsync,
} from './utils/documentStorage';
import { loadPersistedEvidenceClips } from './utils/evidenceStorage';
import {
  clearEncryptedVaultRecordsAsync,
  clearVaultPublicConfig,
  decryptVaultRecordWithPrivateKey,
  encryptPayloadWithPublicKey,
  loadEncryptedVaultRecordsAsync,
  loadVaultLockedState,
  loadVaultPublicConfig,
  saveEncryptedVaultRecordsAsync,
  saveVaultLockedState,
  setupEmergencyVaultPassword,
  unlockVaultPrivateKey,
  type PersistedEncryptedVaultRecord,
} from './utils/vaultCrypto';
import {
  loadPersistedMisconductState,
  resolveAgencyForCityKey,
  savePersistedMisconductState,
} from './utils/misconductComplaint';
import type {
  ComplaintIncidentMetadata,
  MisconductLogEntry,
} from './data/misconductTactics';
import { Header } from './components/Header';
import { LeftMenuDrawer } from './components/LeftMenuDrawer';
import { CameraEvidenceBar } from './components/CameraEvidenceBar';
import { AprilFoolsHub } from './components/AprilFoolsHub';
import { MisconductSection } from './components/MisconductSection';
import { DocumentsSection, type DecryptedClipDownload } from './components/DocumentsSection';
import { QuestioningSection } from './components/QuestioningSection';
import { DetainedSection } from './components/DetainedSection';
import { LawsRightsSection } from './components/LawsRightsSection';
import { HelpSection } from './components/HelpSection';
import { SettingsSection } from './components/SettingsSection';
import { FullscreenModal } from './components/FullscreenModal';
import { ProfileSwitcherModal } from './components/ProfileSwitcherModal';
import { TtsPlaybackStatusBanner } from './components/TtsPlaybackStatusBanner';

export function doesLawModalContainPii(
  payload: Pick<FullscreenModalPayload, 'badge' | 'headline' | 'body'>,
  customLaws: LawCitation[]
): boolean {
  return (
    payload.badge === 'User-Entered Order' ||
    Boolean(payload.body?.includes('[User-Entered Text]')) ||
    customLaws.some(
      (cl) =>
        Boolean(cl.quote && payload.body?.includes(cl.quote)) ||
        Boolean(cl.title && payload.body?.includes(cl.title)) ||
        Boolean(cl.citation && payload.headline?.includes(cl.citation))
    )
  );
}

export default function App() {
  const initialState = useRef(loadPersistedState());
  const [profiles, setProfiles] = useState<UserProfile[]>(initialState.current.profiles);
  const [activeProfileId, setActiveProfileId] = useState<string>(
    initialState.current.activeProfileId
  );
  const [prefs, setPrefs] = useState<AppPreferences>(initialState.current.prefs);
  const [customLaws, setCustomLaws] = useState<LawCitation[]>(initialState.current.customLaws);
  const [documents, setDocuments] = useState<StoredDocument[]>(() => loadStoredDocuments());
  const documentsRef = useRef<StoredDocument[]>(documents);
  const docMutationQueueRef = useRef<Promise<void>>(Promise.resolve());
  const hasMutatedDocumentsRef = useRef(false);
  const [docStorageError, setDocStorageError] = useState<string | null>(null);
  const [selectedCityKey, setSelectedCityKey] = useState<string>(() => {
    try {
      return localStorage.getItem('dftp_selected_city_v1') || 'az_phoenix';
    } catch {
      return 'az_phoenix';
    }
  });

  const [activeTab, setActiveTab] = useState<TabName>(() => {
    const params = new URLSearchParams(
      typeof window !== 'undefined' ? window.location.search : ''
    );
    const hash = (typeof window !== 'undefined' ? window.location.hash : '').toLowerCase();
    if (['#audit', '#east-valley', '#valley-audit', '#dftp'].includes(hash)) {
      return 'april_fools';
    }
    if (['#conduct', '#misconduct', '#complaint'].includes(hash)) {
      return 'conduct';
    }
    if (params.get('autostart') === '1') return 'questioning';
    const tabParam = (params.get('tab') || '').toLowerCase();
    if (tabParam === 'cards') return 'help';
    if (['conduct', 'misconduct', 'complaint'].includes(tabParam)) return 'conduct';
    if (['audit', 'east_valley', 'valley_audit', 'valley'].includes(tabParam)) {
      return 'april_fools';
    }
    if (
      tabParam &&
      [
        'april_fools',
        'documents',
        'questioning',
        'detained',
        'conduct',
        'laws_rights',
        'help',
        'settings',
      ].includes(tabParam)
    ) {
      return tabParam as TabName;
    }
    return 'questioning';
  });

  const initialMisconduct = useRef(loadPersistedMisconductState(selectedCityKey));
  const [misconductEntries, setMisconductEntries] = useState<MisconductLogEntry[]>(
    initialMisconduct.current.entries
  );
  const [complaintMetadata, setComplaintMetadata] = useState<ComplaintIncidentMetadata>(
    initialMisconduct.current.metadata
  );

  const [helpJumpRequest, setHelpJumpRequest] = useState<{
    category: PracticeArea;
    seq: number;
  }>({ category: 'all', seq: 0 });
  const [arrestedJumpSeq, setArrestedJumpSeq] = useState(0);
  const [modalPayload, setModalPayload] = useState<FullscreenModalPayload | null>(null);
  const [modalContainsPii, setModalContainsPii] = useState(false);
  const [isSwitcherOpen, setIsSwitcherOpen] = useState(false);
  const [isLeftMenuOpen, setIsLeftMenuOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const isOnline = useOnlineStatus();
  const playbackSnap = useTtsPlayback();
  const cacheSync = useTtsCacheSync(true);

  const [vaultConfig, setVaultConfig] = useState<EmergencyVaultPublicConfig | null>(() =>
    loadVaultPublicConfig()
  );
  const [isVaultLocked, setIsVaultLocked] = useState<boolean>(() => loadVaultLockedState());
  const [encryptedCount, setEncryptedCount] = useState<number>(0);
  const [decryptedClips, setDecryptedClips] = useState<DecryptedClipDownload[]>([]);
  const decryptedClipUrlsRef = useRef<string[]>([]);

  const activeProfile =
    profiles.find((p) => p.id === activeProfileId) || profiles[0];

  const langDir = LANGUAGES[prefs.readingLang]?.dir || 'ltr';
  const appDict = I18N[prefs.readingLang] || I18N.en;

  useEffect(() => {
    savePersistedState({ profiles, activeProfileId, prefs, customLaws });
  }, [profiles, activeProfileId, prefs, customLaws]);

  const enqueueDocumentMutation = useCallback(
    <T,>(task: () => Promise<T>): Promise<T> => {
      const next = docMutationQueueRef.current.then(task, task);
      docMutationQueueRef.current = next.then(
        () => undefined,
        () => undefined
      );
      return next;
    },
    []
  );

  useEffect(() => {
    let active = true;
    void enqueueDocumentMutation(async () => {
      const loaded = await loadStoredDocumentsAsync();
      if (active && !hasMutatedDocumentsRef.current && loaded.length > 0) {
        documentsRef.current = loaded;
        setDocuments(loaded);
      }
    });
    return () => {
      active = false;
    };
  }, [enqueueDocumentMutation]);

  useEffect(() => {
    try {
      localStorage.setItem('dftp_selected_city_v1', selectedCityKey);
    } catch {
      // Ignore storage quota errors
    }
  }, [selectedCityKey]);

  useEffect(() => {
    savePersistedMisconductState(misconductEntries, complaintMetadata);
  }, [misconductEntries, complaintMetadata]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', prefs.highContrast);
  }, [prefs.highContrast]);

  useEffect(() => {
    document.documentElement.setAttribute('dir', langDir);
    document.documentElement.setAttribute('lang', prefs.readingLang || 'en');
  }, [langDir, prefs.readingLang]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.title =
        activeTab === 'april_fools'
          ? 'DFTP — East Valley Conduct & Expense Audit (PHX · Mesa · Tempe · Chandler)'
          : 'DFTP — Know Your Rights, Device-Safe Communication & Law Quoter';
    }
  }, [activeTab]);

  // Hidden Easter Egg triggers: URL hash (#audit / #east-valley) or Konami code
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const KONAMI = [
      'ArrowUp',
      'ArrowUp',
      'ArrowDown',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'ArrowLeft',
      'ArrowRight',
      'b',
      'a',
    ];
    let idx = 0;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (key === KONAMI[idx]) {
        idx += 1;
        if (idx === KONAMI.length) {
          idx = 0;
          setActiveTab('april_fools');
        }
      } else {
        idx = key === KONAMI[0] ? 1 : 0;
      }
    };
    const onHashChange = () => {
      const h = (window.location.hash || '').toLowerCase();
      if (['#audit', '#east-valley', '#valley-audit', '#dftp'].includes(h)) {
        setActiveTab('april_fools');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('hashchange', onHashChange);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('hashchange', onHashChange);
    };
  }, []);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2600);
  }, []);

  const courtCamera = useCourtCamera({ onShowToast: showToast });

  useEffect(() => {
    let active = true;
    void loadEncryptedVaultRecordsAsync().then((records) => {
      if (active) setEncryptedCount(records.length);
    });
    return () => {
      active = false;
      for (const u of decryptedClipUrlsRef.current) {
        try {
          URL.revokeObjectURL(u);
        } catch {
          // Ignore revoke error
        }
      }
      decryptedClipUrlsRef.current = [];
    };
  }, []);

  const stopSpeech = useCallback(() => {
    stopNaturalSpeech();
  }, []);

  const buildSpeechOptions = useCallback(
    (forceEnglish: boolean, containsPii: boolean, fallbackStandardText?: string) => {
      const targetLang = resolveTtsLanguage(
        prefs.readingLang,
        true,
        forceEnglish || true
      );
      return {
        targetLang,
        speechRate: prefs.speechRate || 0.95,
        ftpMode: Boolean(prefs.ftpMode),
        fallbackStandardText,
        containsPii,
        onStatus: (msg: string) => {
          showToast(msg);
        },
      };
    },
    [prefs.readingLang, prefs.speechRate, prefs.ftpMode, showToast]
  );

  const speakText = useCallback(
    (text: string, forceEnglish = true, containsPii = false, fallbackStandardText?: string) => {
      void speakNaturalSpeech(
        text,
        buildSpeechOptions(forceEnglish, containsPii, fallbackStandardText)
      );
    },
    [buildSpeechOptions]
  );

  const handleToggleCardSpeak = useCallback(
    (
      cardId: string,
      textOrSegments: string | string[],
      forceEnglish = true,
      containsPii = false,
      fallbackStandardText?: string
    ) => {
      void toggleCardSpeech(cardId, textOrSegments, {
        ...buildSpeechOptions(forceEnglish, containsPii, fallbackStandardText),
        playbackId: cardId,
      });
    },
    [buildSpeechOptions]
  );

  const handleCopy = useCallback(
    async (text: string, successMsg = 'Copied to clipboard.') => {
      const ok = await copyTextSafely(text);
      showToast(ok ? successMsg : 'Unable to copy automatically on this device.');
    },
    [showToast]
  );

  const handleSelectTab = (tab: TabName) => {
    setActiveTab(tab);
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const openCardModal = (
    card: Flashcard | ImmigrantCard,
    showLawyerHelp = false,
    forceUrgent = false
  ) => {
    const lang = prefs.readingLang;
    const localized =
      lang !== 'en' && card.i18n && card.i18n[lang] ? card.i18n[lang] : null;
    setModalContainsPii(false);
    setModalPayload({
      badge: card.badge,
      headline: localized ? localized.headline : card.headline,
      body: localized ? localized.body : card.body,
      enHeadline: card.headline,
      enBody: card.body,
      legal: card.legal,
      urgent: forceUrgent || card.accent === 'red',
      showLawyerHelp: showLawyerHelp || card.accent === 'red',
      attorneyContact: activeProfile.attorney,
    });
  };

  const openUrgentAlert = () => {
    const meta = MODE_METADATA[activeProfile.mode] || MODE_METADATA.ally_observer;
    const card =
      FLASHCARDS.find((c) => c.id === meta.urgentCardId) ||
      IMMIGRANT_CARDS.find((c) => c.id === meta.urgentCardId) ||
      FLASHCARDS[0];
    openCardModal(card, true, true);
  };

  const openPersonalCard = () => {
    const meta = MODE_METADATA[activeProfile.mode] || MODE_METADATA.ally_observer;
    const payload = buildPersonalCardContent(activeProfile, meta);
    const fallbackCard =
      FLASHCARDS.find((c) => c.id === meta.urgentCardId) ||
      IMMIGRANT_CARDS.find((c) => c.id === meta.urgentCardId) ||
      FLASHCARDS[0];
    setModalContainsPii(true);
    setModalPayload({
      ...payload,
      fallbackSpeakText: fallbackCard ? `${fallbackCard.headline}. ${fallbackCard.body}` : undefined,
      showLawyerHelp: true,
      attorneyContact: activeProfile.attorney,
    });
  };

  const handleChangeLanguage = (lang: LanguageCode) => {
    setPrefs((prev) => ({ ...prev, readingLang: lang }));
    const meta = LANGUAGES[lang];
    const ttsNote = prefs.ttsAlwaysEnglish && lang !== 'en' ? ' (TTS stays English)' : '';
    showToast(`Reading language: ${meta.name}${ttsNote}`);
  };

  const handleToggleContrast = () => {
    setPrefs((prev) => {
      const next = !prev.highContrast;
      showToast(next ? 'High Contrast Mode ON' : 'Standard Mode ON');
      return { ...prev, highContrast: next };
    });
  };

  const handleSelectProfile = (id: string) => {
    const target = profiles.find((p) => p.id === id);
    if (!target) return;
    setActiveProfileId(id);
    setIsSwitcherOpen(false);
    showToast(`Switched to: ${target.label}`);
  };

  const handleCreateProfile = () => {
    const newId = `prof-custom-${Date.now()}`;
    const nextProfile: UserProfile = {
      id: newId,
      label: `Custom Profile ${profiles.length + 1}`,
      mode: 'ally_observer',
      name: '',
      attorney: '',
      methods: [
        'I am invoking my 5th Amendment right to remain silent and 6th Amendment right to an attorney.',
        'I am unable to participate in full discussions without an attorney and, where applicable, a qualified interpreter.',
        'I do not consent to any search of my person, vehicle, belongings, or electronic device.',
      ],
      contactName: '',
      contactPhone: '',
      notes: '',
    };
    setProfiles((prev) => [...prev, nextProfile]);
    setActiveProfileId(newId);
    showToast('Created new profile — customize & save below.');
  };

  const handleSaveProfile = (updated: UserProfile) => {
    setProfiles((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    showToast('Active profile saved to this device.');
  };

  const handleDeleteProfile = (id: string) => {
    if (profiles.length <= 1) return;
    const remaining = profiles.filter((p) => p.id !== id);
    setProfiles(remaining);
    setActiveProfileId(remaining[0].id);
    showToast('Profile deleted.');
  };

  const handleAddDocument = useCallback(
    (doc: StoredDocument): Promise<boolean> =>
      enqueueDocumentMutation(async () => {
        hasMutatedDocumentsRef.current = true;
        const nextDocs = [doc, ...documentsRef.current];
        const res = await saveStoredDocumentsAsync(nextDocs);
        if (!res.ok) {
          const errMsg =
            res.error || 'Storage full (quota exceeded) — unable to save document locally.';
          setDocStorageError(errMsg);
          showToast(errMsg);
          return false;
        }
        documentsRef.current = nextDocs;
        setDocStorageError(null);
        setDocuments(nextDocs);
        showToast(`Stored "${doc.label}" locally on this device.`);
        return true;
      }),
    [enqueueDocumentMutation, showToast]
  );

  const handleRemoveDocument = useCallback(
    (id: string): Promise<void> =>
      enqueueDocumentMutation(async () => {
        hasMutatedDocumentsRef.current = true;
        const nextDocs = documentsRef.current.filter((d) => d.id !== id);
        const res = await saveStoredDocumentsAsync(nextDocs);
        if (!res.ok) {
          const errMsg = res.error || 'Unable to update stored documents.';
          setDocStorageError(errMsg);
          showToast(errMsg);
          return;
        }
        documentsRef.current = nextDocs;
        setDocStorageError(null);
        setDocuments(nextDocs);
        showToast('Stored document cleared.');
      }),
    [enqueueDocumentMutation, showToast]
  );

  const handleClearAllDocuments = useCallback(
    (): Promise<void> =>
      enqueueDocumentMutation(async () => {
        hasMutatedDocumentsRef.current = true;
        const res = await clearAllStoredDocumentsAsync();
        if (!res.ok) {
          const errMsg = res.error || 'Unable to clear stored documents.';
          setDocStorageError(errMsg);
          showToast(errMsg);
          return;
        }
        documentsRef.current = [];
        setDocStorageError(null);
        setDocuments([]);
        showToast('All stored documents cleared from this device.');
      }),
    [enqueueDocumentMutation, showToast]
  );

  const handleSetupVaultPassword = useCallback(
    async (password: string): Promise<boolean> => {
      try {
        const cfg = await setupEmergencyVaultPassword(password);
        setVaultConfig(cfg);
        showToast('Pre-Set Emergency Vault Password configured (ECDH + AES-256-GCM).');
        return true;
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Unable to save Pre-Set Emergency Password.'
        );
        return false;
      }
    },
    [showToast]
  );

  const handleClearVaultPassword = useCallback(() => {
    clearVaultPublicConfig();
    setVaultConfig(null);
    showToast('Pre-Set Emergency Vault encryption key cleared.');
  }, [showToast]);

  const handleFinalizeAndEncryptVault = useCallback(
    async ({
      reason,
      locationLog,
    }: {
      reason: 'battery_15' | 'manual_arrest';
      locationLog: ArrestedLocationFix[];
    }): Promise<number> => {
      const stoppedClip = await courtCamera.stopRecordingAndWait();
      setIsVaultLocked(true);
      saveVaultLockedState(true);

      const activeCfg = vaultConfig || loadVaultPublicConfig();
      if (!activeCfg) {
        showToast(
          'Vault view locked, but no Pre-Set Password was configured to encrypt clips/documents.'
        );
        return 0;
      }

      const envelopes: PersistedEncryptedVaultRecord[] = [];
      const persistedClips = await loadPersistedEvidenceClips();
      const seenClipIds = new Set<string>();

      for (const clip of persistedClips) {
        seenClipIds.add(clip.id);
        const bytes = new Uint8Array(await clip.blob.arrayBuffer());
        const isAudio =
          clip.mediaKind === 'audio' || (clip.mimeType || '').toLowerCase().startsWith('audio/');
        const env = await encryptPayloadWithPublicKey({
          plainBytes: bytes,
          kind: isAudio ? 'evidence_audio' : 'evidence_video',
          label: clip.filename,
          config: activeCfg,
          storeAsBlob: true,
          metadata: {
            filename: clip.filename,
            mimeType: clip.mimeType,
            mediaKind: isAudio ? 'audio' : 'video',
            startedAtIso: clip.startedAtIso,
            sha256: clip.sha256,
          },
        });
        envelopes.push(env);
      }

      if (stoppedClip && !seenClipIds.has(stoppedClip.id)) {
        const memBlob = courtCamera.getLatestClipBlob(stoppedClip.id);
        if (memBlob) {
          const bytes = new Uint8Array(await memBlob.arrayBuffer());
          const isAudio =
            stoppedClip.mediaKind === 'audio' ||
            (stoppedClip.mimeType || '').toLowerCase().startsWith('audio/');
          const env = await encryptPayloadWithPublicKey({
            plainBytes: bytes,
            kind: isAudio ? 'evidence_audio' : 'evidence_video',
            label: stoppedClip.filename,
            config: activeCfg,
            storeAsBlob: true,
            metadata: {
              filename: stoppedClip.filename,
              mimeType: stoppedClip.mimeType,
              mediaKind: isAudio ? 'audio' : 'video',
              startedAtIso: stoppedClip.startedAtIso,
              sha256: stoppedClip.sha256,
            },
          });
          envelopes.push(env);
        }
      }

      if (documentsRef.current.length > 0) {
        const docsBytes = new TextEncoder().encode(JSON.stringify(documentsRef.current));
        const docEnv = await encryptPayloadWithPublicKey({
          plainBytes: docsBytes,
          kind: 'document',
          label: `Stored Documents Snapshot (${documentsRef.current.length})`,
          config: activeCfg,
          metadata: { docCount: documentsRef.current.length },
        });
        envelopes.push(docEnv);
      }

      const logBytes = new TextEncoder().encode(
        JSON.stringify({
          reason,
          capturedAtIso: new Date().toISOString(),
          profileLabel: activeProfile.label,
          locations: locationLog,
        })
      );
      const logEnv = await encryptPayloadWithPublicKey({
        plainBytes: logBytes,
        kind: 'arrest_log',
        label: `Arrested Protocol Timeline (${locationLog.length} GPS fixes)`,
        config: activeCfg,
        metadata: { reason, locationCount: locationLog.length },
      });
      envelopes.push(logEnv);

      const saveRes = await saveEncryptedVaultRecordsAsync(envelopes);
      if (!saveRes.ok) {
        showToast(saveRes.error || 'Failed to persist encrypted vault records.');
        return 0;
      }

      const allEnc = await loadEncryptedVaultRecordsAsync();
      setEncryptedCount(allEnc.length);

      await courtCamera.clearSavedClips();
      await enqueueDocumentMutation(async () => {
        hasMutatedDocumentsRef.current = true;
        await clearAllStoredDocumentsAsync();
        documentsRef.current = [];
        setDocStorageError(null);
        setDocuments([]);
      });

      showToast(
        `Encrypted ${envelopes.length} item(s) with Pre-Set Password (AES-256-GCM) & wiped plaintext.`
      );
      return envelopes.length;
    },
    [activeProfile.label, courtCamera, enqueueDocumentMutation, showToast, vaultConfig]
  );

  const handleUnlockVault = useCallback(
    async (password: string): Promise<{ ok: boolean; error?: string }> => {
      const activeCfg = vaultConfig || loadVaultPublicConfig();
      if (!activeCfg) {
        setIsVaultLocked(false);
        saveVaultLockedState(false);
        return { ok: true };
      }

      try {
        const privateKey = await unlockVaultPrivateKey(password, activeCfg);
        const records = await loadEncryptedVaultRecordsAsync();
        const restoredDocs: StoredDocument[] = [];
        const newDecryptedClips: DecryptedClipDownload[] = [];

        for (const rec of records) {
          const decrypted = await decryptVaultRecordWithPrivateKey(rec, privateKey);
          if (rec.kind === 'document') {
            try {
              const parsed = JSON.parse(new TextDecoder().decode(decrypted.plaintext));
              if (Array.isArray(parsed)) {
                restoredDocs.push(...(parsed as StoredDocument[]));
              }
            } catch {
              // Ignore malformed archive JSON
            }
          } else if (rec.kind === 'evidence_video' || rec.kind === 'evidence_audio') {
            const isAudio =
              rec.kind === 'evidence_audio' ||
              rec.metadata?.mediaKind === 'audio' ||
              (typeof rec.metadata?.mimeType === 'string' &&
                rec.metadata.mimeType.toLowerCase().startsWith('audio/'));
            const mimeType =
              typeof rec.metadata?.mimeType === 'string' && rec.metadata.mimeType
                ? rec.metadata.mimeType
                : isAudio
                  ? 'audio/webm'
                  : 'video/webm';
            const filename =
              typeof rec.metadata?.filename === 'string' && rec.metadata.filename
                ? rec.metadata.filename
                : `${rec.label || 'decrypted-clip'}.webm`;
            const blobBytes = new Uint8Array(decrypted.plaintext.byteLength);
            blobBytes.set(decrypted.plaintext);
            const blob = new Blob([blobBytes], { type: mimeType });
            const url = URL.createObjectURL(blob);
            decryptedClipUrlsRef.current.push(url);
            newDecryptedClips.push({
              id: rec.id,
              label: rec.label,
              filename,
              url,
              sha256Verified: decrypted.sha256Verified,
              mimeType,
              mediaKind: isAudio ? 'audio' : 'video',
              encryptedAtIso: rec.encryptedAtIso,
            });
          }
        }

        if (restoredDocs.length > 0) {
          await enqueueDocumentMutation(async () => {
            hasMutatedDocumentsRef.current = true;
            const seenIds = new Set(documentsRef.current.map((d) => d.id));
            const merged = [
              ...documentsRef.current,
              ...restoredDocs.filter((d) => !seenIds.has(d.id)),
            ];
            const res = await saveStoredDocumentsAsync(merged);
            if (res.ok) {
              documentsRef.current = merged;
              setDocStorageError(null);
              setDocuments(merged);
            }
          });
        }

        if (newDecryptedClips.length > 0) {
          setDecryptedClips((prev) => [...newDecryptedClips, ...prev]);
        }

        await clearEncryptedVaultRecordsAsync();
        setEncryptedCount(0);
        setIsVaultLocked(false);
        saveVaultLockedState(false);
        showToast(
          `Vault unlocked: restored ${restoredDocs.length} doc(s) & ${newDecryptedClips.length} evidence clip(s).`
        );
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error ? err.message : 'Unable to unlock encrypted vault.',
        };
      }
    },
    [enqueueDocumentMutation, showToast, vaultConfig]
  );

  const handleOpenArrestedLockOverlay = useCallback(() => {
    setModalContainsPii(false);
    setModalPayload({
      badge: 'ARRESTED · TOUCH-LOCKED DISPLAY',
      headline: ARRESTED_LOCK_OVERLAY_HEADLINE,
      body: ARRESTED_LOCK_OVERLAY_BODY,
      enHeadline: ARRESTED_LOCK_OVERLAY_HEADLINE,
      enBody: ARRESTED_LOCK_OVERLAY_EN_BODY,
      legal:
        'U.S. Const. Amends. IV, V & VI (Riley v. California; Edwards v. Arizona; Berghuis v. Thompkins).',
      urgent: true,
      showLawyerHelp: true,
      attorneyContact: activeProfile.attorney,
      startTouchLocked: true,
    });
  }, [activeProfile.attorney]);

  const handleNavigateHelp = useCallback((category: PracticeArea = 'public_defender') => {
    setHelpJumpRequest((prev) => ({
      category,
      seq: prev.seq + 1,
    }));
    handleSelectTab('help');
  }, []);

  const handleNavigateStageTarget = useCallback(
    (target: 'questioning' | 'detained' | 'arrested' | 'laws_rights' | 'help') => {
      if (target === 'arrested') {
        setActiveTab('detained');
        setArrestedJumpSeq((n) => n + 1);
        return;
      }
      if (target === 'help') {
        handleNavigateHelp(
          activeProfile.mode === 'immigrant_rights' ? 'immigration' : 'public_defender'
        );
        return;
      }
      handleSelectTab(target);
    },
    [activeProfile.mode, handleNavigateHelp]
  );

  return (
    <div
      dir={langDir}
      className={`min-h-screen flex flex-col transition-colors ${
        prefs.highContrast ? 'bg-black text-yellow-300' : 'bg-slate-50 text-slate-900'
      }`}
    >
      <Header
        activeTab={activeTab}
        readingLang={prefs.readingLang}
        highContrast={prefs.highContrast}
        isLeftMenuOpen={isLeftMenuOpen}
        facing={courtCamera.facing}
        isRecording={courtCamera.isRecording}
        recordingMode={courtCamera.recordingMode}
        isStartingCamera={courtCamera.isStartingVideo}
        isStartingAudio={courtCamera.isStartingAudio}
        elapsedSeconds={courtCamera.elapsedSeconds}
        loggedMisconductCount={misconductEntries.length}
        onSelectTab={handleSelectTab}
        onToggleLeftMenu={() => setIsLeftMenuOpen((prev) => !prev)}
        onOpenAlert={openUrgentAlert}
        onToggleRecording={courtCamera.toggleRecording}
        onToggleAudioRecording={courtCamera.toggleAudioRecording}
        onChangeFacing={courtCamera.changeFacing}
      />

      <LeftMenuDrawer
        isOpen={isLeftMenuOpen}
        activeTab={activeTab}
        activeProfile={activeProfile}
        readingLang={prefs.readingLang}
        highContrast={prefs.highContrast}
        ttsAlwaysEnglish={prefs.ttsAlwaysEnglish}
        isOnline={isOnline}
        loggedMisconductCount={misconductEntries.length}
        onClose={() => setIsLeftMenuOpen(false)}
        onChangeLanguage={handleChangeLanguage}
        onToggleContrast={handleToggleContrast}
        onOpenProfileSwitcher={() => setIsSwitcherOpen(true)}
        onSelectTab={handleSelectTab}
      />

      <main
        dir={langDir}
        className="flex-1 min-w-0 max-w-6xl w-full mx-auto px-4 sm:px-6 pt-[72px] md:pt-24 pb-22 lg:pb-14"
      >
        {/* Hidden East Valley Audit Return Banner (shown ONLY when viewing the hidden page) */}
        {activeTab === 'april_fools' && (
          <section
            aria-label="East Valley Audit Navigation"
            className={`af-card mb-5 rounded-2xl overflow-hidden ${
              prefs.highContrast
                ? 'bg-neutral-950 text-yellow-200'
                : 'bg-lime-300 text-slate-950'
            }`}
          >
            <div className="af-hazard-bar h-2 w-full border-b-2 border-slate-950 dark:border-yellow-400" />
            <div className="p-3 sm:px-4 sm:py-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="text-xs sm:text-sm font-extrabold leading-snug">
                <span className="uppercase tracking-wide font-black">
                  EAST VALLEY CONDUCT &amp; EXPENSE AUDIT
                </span>
                {' · '}
                <span>{appDict.mode_af_prompt}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  data-testid="mode-switch-real-btn"
                  onClick={() => handleSelectTab('questioning')}
                  className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black border-2 transition-colors ${
                    prefs.highContrast
                      ? 'bg-yellow-400 text-black border-yellow-400 hover:bg-yellow-300'
                      : 'bg-blue-700 text-white border-slate-950 hover:bg-blue-800 shadow-[2px_2px_0px_#020617]'
                  }`}
                >
                  <span>{appDict.mode_switch_real}</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectTab('detained')}
                  className={`min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-extrabold border-2 transition-colors ${
                    prefs.highContrast
                      ? 'bg-neutral-900 text-yellow-300 border-yellow-400 hover:bg-neutral-800'
                      : 'bg-rose-600 text-white border-slate-950 hover:bg-rose-700 shadow-[2px_2px_0px_#020617]'
                  }`}
                >
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{appDict.nav_detained} SOS</span>
                </button>
              </div>
            </div>
          </section>
        )}

        <TtsPlaybackStatusBanner
          playback={playbackSnap}
          cacheSync={cacheSync}
          highContrast={prefs.highContrast}
          className="mb-3"
          onTogglePauseResume={() => {
            if (playbackSnap.status === 'playing') {
              pauseNaturalSpeech();
            } else if (playbackSnap.status === 'paused') {
              void resumeNaturalSpeech();
            }
          }}
          onStop={stopNaturalSpeech}
          onDismiss={clearTtsPlaybackNotice}
        />

        <CameraEvidenceBar
          highContrast={prefs.highContrast}
          facing={courtCamera.facing}
          isRecording={courtCamera.isRecording}
          recordingMode={courtCamera.recordingMode}
          elapsedSeconds={courtCamera.elapsedSeconds}
          cameraError={courtCamera.cameraError}
          errorMode={courtCamera.errorMode}
          latestEvidence={courtCamera.latestEvidence}
          hasAudio={courtCamera.hasAudio}
          savedClips={courtCamera.savedClips}
          previewCanvasRef={courtCamera.previewCanvasRef}
          onStopRecording={courtCamera.stopRecording}
          onDismiss={courtCamera.dismissEvidence}
          onDeleteSavedClip={(id) => void courtCamera.deleteSavedClip(id)}
          onClearSavedClips={() => void courtCamera.clearSavedClips()}
          onCopy={(txt, msg) => void handleCopy(txt, msg)}
        />

        {activeTab === 'april_fools' && (
          <AprilFoolsHub
            highContrast={prefs.highContrast}
            onSelectTab={handleSelectTab}
            onCopy={(txt, msg) => void handleCopy(txt, msg)}
            onShowToast={showToast}
          />
        )}

        {activeTab === 'documents' && (
          <DocumentsSection
            readingLang={prefs.readingLang}
            highContrast={prefs.highContrast}
            documents={documents}
            storageError={docStorageError}
            isVaultLocked={isVaultLocked}
            vaultConfig={vaultConfig}
            encryptedCount={encryptedCount}
            decryptedClips={decryptedClips}
            onUnlockVault={handleUnlockVault}
            onDismissDecryptedClips={() => {
              for (const u of decryptedClipUrlsRef.current) {
                try {
                  URL.revokeObjectURL(u);
                } catch {
                  // Ignore revoke error
                }
              }
              decryptedClipUrlsRef.current = [];
              setDecryptedClips([]);
            }}
            onAddDocument={handleAddDocument}
            onRemoveDocument={handleRemoveDocument}
            onClearAllDocuments={handleClearAllDocuments}
            onOpenFullscreen={(payload) => {
              setModalContainsPii(true);
              setModalPayload(payload);
            }}
            onToggleSpeak={handleToggleCardSpeak}
            onShowToast={showToast}
          />
        )}

        {activeTab === 'questioning' && (
          <QuestioningSection
            activeProfile={activeProfile}
            readingLang={prefs.readingLang}
            highContrast={prefs.highContrast}
            onOpenFlashcard={openCardModal}
            onOpenPersonalCard={openPersonalCard}
            onOpenFullscreen={(payload) => {
              setModalContainsPii(false);
              setModalPayload(payload);
            }}
            onToggleSpeak={(id, txt, forceEn) => handleToggleCardSpeak(id, txt, forceEn, false)}
            onNavigateStageTarget={handleNavigateStageTarget}
            onNavigateHelp={handleNavigateHelp}
            loggedMisconductCount={misconductEntries.length}
            onOpenConduct={() => handleSelectTab('conduct')}
          />
        )}

        {activeTab === 'conduct' && (
          <MisconductSection
            readingLang={prefs.readingLang}
            highContrast={prefs.highContrast}
            entries={misconductEntries}
            metadata={complaintMetadata}
            isRecording={courtCamera.isRecording}
            recordingMode={courtCamera.recordingMode}
            elapsedSeconds={courtCamera.elapsedSeconds}
            isStartingCamera={courtCamera.isStartingVideo}
            isStartingAudio={courtCamera.isStartingAudio}
            latestEvidence={courtCamera.latestEvidence}
            savedClips={courtCamera.savedClips}
            onToggleTactic={(tacticId) => {
              const nowIso = new Date().toISOString();
              setMisconductEntries((prev) => {
                const exists = prev.some((e) => e.tacticId === tacticId);
                if (exists) {
                  return prev.filter((e) => e.tacticId !== tacticId);
                }
                const entry: MisconductLogEntry = {
                  tacticId,
                  checkedAtIso: nowIso,
                  ...(courtCamera.isRecording
                    ? {
                        recordingOffsetSeconds: courtCamera.elapsedSeconds,
                        recordingMode: courtCamera.recordingMode || 'video',
                      }
                    : {}),
                };
                return [...prev, entry];
              });
            }}
            onMarkTacticSpoken={(tacticId) => {
              const nowIso = new Date().toISOString();
              setMisconductEntries((prev) => {
                const existing = prev.find((e) => e.tacticId === tacticId);
                if (existing) {
                  return prev.map((e) =>
                    e.tacticId === tacticId ? { ...e, spokenAtIso: nowIso } : e
                  );
                }
                return [
                  ...prev,
                  {
                    tacticId,
                    checkedAtIso: nowIso,
                    spokenAtIso: nowIso,
                    ...(courtCamera.isRecording
                      ? {
                          recordingOffsetSeconds: courtCamera.elapsedSeconds,
                          recordingMode: courtCamera.recordingMode || 'video',
                        }
                      : {}),
                  },
                ];
              });
              showToast('On-record statement spoken & timestamped in your complaint log.');
            }}
            onUpdateEntryNote={(tacticId, note) => {
              setMisconductEntries((prev) =>
                prev.map((e) => (e.tacticId === tacticId ? { ...e, note } : e))
              );
            }}
            onUpdateMetadata={(patch) => {
              setComplaintMetadata((prev) => ({ ...prev, ...patch }));
            }}
            onClearLog={() => {
              setMisconductEntries([]);
              showToast('Misconduct violation log cleared.');
            }}
            onToggleRecording={courtCamera.toggleRecording}
            onToggleAudioRecording={courtCamera.toggleAudioRecording}
            onOpenFullscreen={(payload) => {
              setModalContainsPii(false);
              setModalPayload(payload);
            }}
            onToggleSpeak={(id, txt, forceEn) => handleToggleCardSpeak(id, txt, forceEn, false)}
            onCopy={(txt, msg) => void handleCopy(txt, msg)}
            onShowToast={showToast}
          />
        )}

        {activeTab === 'detained' && (
          <DetainedSection
            activeProfile={activeProfile}
            readingLang={prefs.readingLang}
            highContrast={prefs.highContrast}
            isOnline={isOnline}
            isRecording={courtCamera.isRecording}
            elapsedSeconds={courtCamera.elapsedSeconds}
            vaultConfig={vaultConfig}
            isVaultLocked={isVaultLocked}
            encryptedCount={encryptedCount}
            arrestedJumpSeq={arrestedJumpSeq}
            onOpenFlashcard={openCardModal}
            onOpenPersonalCard={openPersonalCard}
            onOpenFullscreen={(payload) => {
              setModalContainsPii(false);
              setModalPayload(payload);
            }}
            onToggleSpeak={(id, txt, forceEn) => handleToggleCardSpeak(id, txt, forceEn, false)}
            onStartRecording={courtCamera.startRecording}
            onFinalizeAndEncryptVault={handleFinalizeAndEncryptVault}
            onLockTouchOverlay={handleOpenArrestedLockOverlay}
            onSetupVaultPassword={handleSetupVaultPassword}
            onOpenSettings={() => handleSelectTab('settings')}
            onNavigateStageTarget={handleNavigateStageTarget}
            onNavigateHelp={handleNavigateHelp}
            onShowToast={showToast}
          />
        )}

        {activeTab === 'laws_rights' && (
          <LawsRightsSection
            readingLang={prefs.readingLang}
            highContrast={prefs.highContrast}
            jurisdiction={prefs.jurisdiction}
            selectedCityKey={selectedCityKey}
            customLaws={customLaws}
            activeProfile={activeProfile}
            onChangeJurisdiction={(jur: JurisdictionCode) =>
              setPrefs((prev) => ({ ...prev, jurisdiction: jur }))
            }
            onSelectCityKey={(cityKey) => {
              setSelectedCityKey(cityKey);
              const matchedAgency = resolveAgencyForCityKey(cityKey);
              setComplaintMetadata((prev) =>
                prev.agencyId === 'other_local' && prev.customAgencyName.trim()
                  ? prev
                  : { ...prev, agencyId: matchedAgency.id }
              );
            }}
            onAddCustomLaw={(law) => {
              setCustomLaws((prev) => [law, ...prev]);
              showToast('Custom local order saved & added to Quote Builder.');
            }}
            onRemoveCustomLaw={(id) => {
              setCustomLaws((prev) => prev.filter((l) => l.id !== id));
              showToast('Custom citation removed.');
            }}
            onOpenFullscreen={(payload) => {
              setModalContainsPii(doesLawModalContainPii(payload, customLaws));
              setModalPayload(payload);
            }}
            onToggleSpeak={(id, txt, forceEn) => {
              const isCustomSpeech = Array.isArray(txt)
                ? txt.some((segment) =>
                    customLaws.some((c) => segment.includes(c.citation) && segment.includes(c.quote))
                  )
                : customLaws.some((c) => txt.includes(c.citation) && txt.includes(c.quote));
              handleToggleCardSpeak(id, txt, forceEn, isCustomSpeech);
            }}
            onCopy={(txt, msg) => void handleCopy(txt, msg)}
            onShowToast={showToast}
          />
        )}

        {activeTab === 'help' && (
          <HelpSection
            readingLang={prefs.readingLang}
            highContrast={prefs.highContrast}
            jurisdiction={prefs.jurisdiction}
            isOnline={isOnline}
            savedAttorney={activeProfile.attorney}
            consulateContact={activeProfile.consulateContact}
            isImmigrantMode={activeProfile.mode === 'immigrant_rights'}
            initialCategory={helpJumpRequest.category}
            initialCategorySeq={helpJumpRequest.seq}
            onSaveAttorney={(attorneyContact) => {
              setProfiles((prev) =>
                prev.map((p) =>
                  p.id === activeProfile.id ? { ...p, attorney: attorneyContact } : p
                )
              );
            }}
            onOpenSettings={() => handleSelectTab('settings')}
            onShowToast={showToast}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsSection
            readingLang={prefs.readingLang}
            profiles={profiles}
            activeProfile={activeProfile}
            prefs={prefs}
            vaultConfig={vaultConfig}
            onSelectProfile={handleSelectProfile}
            onCreateProfile={handleCreateProfile}
            onSaveProfile={handleSaveProfile}
            onDeleteProfile={handleDeleteProfile}
            onUpdatePrefs={(updated) => {
              setPrefs((prev) => ({ ...prev, ...updated }));
              showToast('Display & security settings updated.');
            }}
            onSetupVaultPassword={handleSetupVaultPassword}
            onClearVaultPassword={handleClearVaultPassword}
            onPreviewPersonalCard={openPersonalCard}
            onTestVoice={() =>
              speakText(SETTINGS_TEST_VOICE_PHRASE, true, false)
            }
            onShowToast={showToast}
          />
        )}
      </main>

      <FullscreenModal
        payload={modalPayload}
        textScale={prefs.textScale}
        readingLang={prefs.readingLang}
        jurisdiction={prefs.jurisdiction}
        showDeviceFooter={prefs.showDeviceFooter}
        autoFlipModal={prefs.autoFlipModal}
        ttsAlwaysEnglish={prefs.ttsAlwaysEnglish}
        containsPii={modalContainsPii}
        onClose={() => {
          setModalPayload(null);
          setModalContainsPii(false);
          stopSpeech();
        }}
        onToggleSpeak={handleToggleCardSpeak}
        onSpeak={speakText}
        onCopy={(txt) => void handleCopy(txt, 'Card text copied to clipboard.')}
        onConfigureAttorney={() => {
          setModalPayload(null);
          setModalContainsPii(false);
          stopSpeech();
          handleSelectTab('settings');
          showToast('Add your attorney phone number under Attorney / Legal Aid Contact.');
        }}
        onOpenLawyerSearch={() => {
          setModalPayload(null);
          setModalContainsPii(false);
          stopSpeech();
          handleNavigateHelp(
            activeProfile.mode === 'immigrant_rights' ? 'immigration' : 'public_defender'
          );
        }}
      />

      <ProfileSwitcherModal
        isOpen={isSwitcherOpen}
        highContrast={prefs.highContrast}
        profiles={profiles}
        activeProfileId={activeProfileId}
        onSelect={handleSelectProfile}
        onManage={() => handleSelectTab('settings')}
        onClose={() => setIsSwitcherOpen(false)}
      />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className={`pointer-events-none fixed inset-x-4 flex justify-center z-[60] ${
            modalPayload ? 'top-[116px] sm:top-[72px]' : 'bottom-18 lg:bottom-6'
          }`}
        >
          <div className="px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-bold shadow-xl border border-white/15 max-w-[min(92vw,28rem)] text-center leading-snug break-words">
            {toastMessage}
          </div>
        </div>
      )}
    </div>
  );
}
