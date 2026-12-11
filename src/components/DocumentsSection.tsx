import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  CreditCard,
  Download,
  Eye,
  EyeOff,
  FileCheck2,
  KeyRound,
  Lock,
  Maximize2,
  Plus,
  ShieldCheck,
  Trash2,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import type {
  DocumentType,
  EmergencyVaultPublicConfig,
  FullscreenModalPayload,
  LanguageCode,
  StoredDocument,
} from '../types';
import { I18N } from '../data/languages';
import { getItemPlaybackStatus, useTtsPlayback } from '../hooks/useTtsPlayback';
import {
  compressDocumentImageFile,
  DOCUMENT_TYPE_META,
  maskDocumentNumber,
} from '../utils/documentStorage';
import { DOCUMENT_DISPLAY_SPEAK_PHRASE } from '../utils/ttsCorpus';
import { SpeakPauseButton } from './SpeakPauseButton';

export interface DecryptedClipDownload {
  id: string;
  label: string;
  filename: string;
  url: string;
  sha256Verified: boolean;
  mimeType: string;
  mediaKind?: 'audio' | 'video';
  encryptedAtIso: string;
}

interface DocumentsSectionProps {
  readingLang: LanguageCode;
  highContrast: boolean;
  documents: StoredDocument[];
  storageError?: string | null;
  isVaultLocked?: boolean;
  vaultConfig?: EmergencyVaultPublicConfig | null;
  encryptedCount?: number;
  decryptedClips?: DecryptedClipDownload[];
  onUnlockVault?: (password: string) => Promise<{ ok: boolean; error?: string }>;
  onDismissDecryptedClips?: () => void;
  onAddDocument: (doc: StoredDocument) => boolean | void | Promise<boolean | void>;
  onRemoveDocument: (id: string) => void | Promise<void>;
  onClearAllDocuments: () => void | Promise<void>;
  onOpenFullscreen: (payload: FullscreenModalPayload) => void;
  onToggleSpeak?: (cardId: string, text: string, forceEnglish?: boolean, containsPii?: boolean) => void;
  onShowToast: (msg: string) => void;
}

const DOC_TYPES: DocumentType[] = [
  'drivers_license',
  'passport',
  'military_id',
  'green_card',
  'insurance',
  'registration',
  'other',
];

export const DocumentsSection: React.FC<DocumentsSectionProps> = ({
  readingLang,
  highContrast,
  documents,
  storageError,
  isVaultLocked = false,
  vaultConfig = null,
  encryptedCount = 0,
  decryptedClips = [],
  onUnlockVault,
  onDismissDecryptedClips,
  onAddDocument,
  onRemoveDocument,
  onClearAllDocuments,
  onOpenFullscreen,
  onToggleSpeak,
  onShowToast,
}) => {
  const dict = I18N[readingLang] || I18N.en;
  const playbackSnap = useTtsPlayback();
  const [unlockPassword, setUnlockPassword] = useState('');
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [isUnlocking, setIsUnlocking] = useState(false);
  const [docType, setDocType] = useState<DocumentType>('drivers_license');
  const [label, setLabel] = useState(DOCUMENT_TYPE_META.drivers_license.defaultLabel);
  const [docNumber, setDocNumber] = useState('');
  const [issuer, setIssuer] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [notes, setNotes] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState<string | undefined>(undefined);
  const [formError, setFormError] = useState<string | null>(null);

  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [cameraErr, setCameraErr] = useState<string | null>(null);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stopScannerCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setIsCameraOpen(false);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const handleSelectType = (nextType: DocumentType) => {
    const prevDefault = DOCUMENT_TYPE_META[docType].defaultLabel;
    setDocType(nextType);
    if (!label.trim() || label === prevDefault) {
      setLabel(DOCUMENT_TYPE_META[nextType].defaultLabel);
    }
  };

  const handleOpenCameraScan = async () => {
    setCameraErr(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraErr('Camera API is unavailable here. Use "Import / Photo Scan" below instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      setIsCameraOpen(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      setCameraErr(
        'Camera permission denied or no camera found. Tap "Import / Photo Scan" to attach an ID photo.'
      );
    }
  };

  const handleCaptureFrame = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      setCameraErr('Camera frame is not ready yet.');
      return;
    }
    const maxDim = 1280;
    const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    setImageDataUrl(dataUrl);
    stopScannerCamera();
    onShowToast('Document image captured into form — tap Store Document to save.');
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError(null);
    try {
      const compressed = await compressDocumentImageFile(file);
      setImageDataUrl(compressed);
      onShowToast('Document image ready — tap Store Document to save locally.');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to process image.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanLabel = label.trim();
    if (!cleanLabel) {
      setFormError('Enter a document label (for example, Arizona Driver License).');
      return;
    }
    if (!docNumber.trim() && !imageDataUrl && !notes.trim()) {
      setFormError('Scan/upload an image or enter a document number or reference note.');
      return;
    }
    setFormError(null);

    const nextDoc: StoredDocument = {
      id: `doc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      type: docType,
      label: cleanLabel,
      docNumber: docNumber.trim(),
      issuer: issuer.trim(),
      expiresAt: expiresAt.trim(),
      notes: notes.trim(),
      imageDataUrl,
      createdAtIso: new Date().toISOString(),
    };
    const saved = await onAddDocument(nextDoc);
    if (saved !== false) {
      setDocNumber('');
      setIssuer('');
      setExpiresAt('');
      setNotes('');
      setImageDataUrl(undefined);
      setLabel(DOCUMENT_TYPE_META[docType].defaultLabel);
    }
  };

  const handleDisplayDocFullscreen = (doc: StoredDocument) => {
    const meta = DOCUMENT_TYPE_META[doc.type];
    const details = [
      doc.issuer ? `Issued By: ${doc.issuer}` : '',
      doc.docNumber ? `ID / Policy #: ${doc.docNumber}` : '',
      doc.expiresAt ? `Expires: ${doc.expiresAt}` : '',
      doc.notes || '',
    ]
      .filter(Boolean)
      .join('\n');

    onOpenFullscreen({
      badge: `${meta.label} · Device-Safe View`,
      headline: doc.label,
      body: details || 'Scanned document presented for visual verification only.',
      enHeadline: doc.label,
      enBody: details || 'Scanned document presented for visual verification only.',
      legal:
        'Shown through screen while retaining sole physical possession of device (Riley v. California, 573 U.S. 373).',
      imageDataUrl: doc.imageDataUrl,
      urgent: false,
      showLawyerHelp: false,
      fallbackSpeakText: DOCUMENT_DISPLAY_SPEAK_PHRASE,
    });
  };

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleClearAllClick = () => {
    if (documents.length === 0) return;
    if (!confirmClearAll) {
      setConfirmClearAll(true);
      window.setTimeout(() => setConfirmClearAll(false), 5000);
      return;
    }
    setConfirmClearAll(false);
    void onClearAllDocuments();
  };

  const cardSurface = highContrast
    ? 'bg-neutral-950 border-2 border-yellow-400 text-white'
    : 'bg-white border border-slate-200 text-slate-900 shadow-sm';

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUnlockVault) return;
    setUnlockError(null);
    setIsUnlocking(true);
    try {
      const res = await onUnlockVault(unlockPassword);
      if (res.ok) {
        setUnlockPassword('');
      } else {
        setUnlockError(res.error || 'Incorrect Pre-Set Emergency Password.');
      }
    } finally {
      setIsUnlocking(false);
    }
  };

  if (isVaultLocked) {
    return (
      <section aria-labelledby="documents-heading" className="space-y-5">
        <div>
          <h2 id="documents-heading" className="text-2xl font-extrabold tracking-tight">
            {dict.documents_title}
          </h2>
          <p className={`text-sm mt-1 ${highContrast ? 'text-yellow-100' : 'text-slate-600'}`}>
            {dict.documents_subtitle}
          </p>
        </div>

        <form
          onSubmit={(e) => void handleUnlockSubmit(e)}
          data-testid="vault-locked-panel"
          className={`rounded-2xl p-5 sm:p-6 border-2 space-y-4 ${
            highContrast
              ? 'bg-neutral-950 border-yellow-400 text-white'
              : 'bg-slate-900 border-slate-700 text-white shadow-lg'
          }`}
        >
          <div className="flex items-start gap-3">
            <Lock className="w-6 h-6 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <div className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                Emergency Vault Locked · ECDH P-256 + AES-256-GCM
              </div>
              <h3 className="text-lg font-extrabold">
                Vault Locked ({encryptedCount} Encrypted Record{encryptedCount === 1 ? '' : 's'})
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Stored documents and court evidence clips are hidden and encrypted. Enter your Pre-Set Emergency Password to unlock and decrypt records back onto this device.
              </p>
            </div>
          </div>

          {unlockError && (
            <div
              role="alert"
              className="rounded-xl px-3.5 py-2.5 border border-red-400 bg-red-950 text-red-100 text-xs font-bold"
            >
              {unlockError}
            </div>
          )}

          {vaultConfig ? (
            <div className="flex flex-col sm:flex-row gap-2.5">
              <label htmlFor="vault-unlock-password" className="sr-only">
                Pre-Set Emergency Password
              </label>
              <input
                id="vault-unlock-password"
                data-testid="vault-unlock-password-input"
                type="password"
                value={unlockPassword}
                onChange={(e) => setUnlockPassword(e.target.value)}
                placeholder="Enter your Pre-Set Emergency Password..."
                className={`flex-1 min-h-[44px] px-3.5 py-2.5 rounded-xl border text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-400 ${
                  highContrast
                    ? 'bg-black border-yellow-400 text-yellow-200 placeholder:text-yellow-500/60'
                    : 'bg-slate-950 border-slate-600 text-white placeholder:text-slate-400'
                }`}
              />
              <button
                type="submit"
                data-testid="vault-unlock-submit-btn"
                disabled={isUnlocking}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs sm:text-sm font-extrabold whitespace-nowrap transition-colors"
              >
                <Unlock className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{isUnlocking ? 'Decrypting...' : 'Unlock & Decrypt Vault'}</span>
              </button>
            </div>
          ) : (
            <div
              className={`rounded-xl p-3.5 border flex flex-wrap items-center justify-between gap-3 text-xs ${
                highContrast
                  ? 'bg-black border-yellow-400 text-yellow-200'
                  : 'bg-white/10 border-white/20'
              }`}
            >
              <span>Vault was locked without a Pre-Set Password configured.</span>
              <button
                type="button"
                onClick={() => void onUnlockVault?.('')}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-lg bg-amber-400 text-slate-950 font-extrabold"
              >
                <Unlock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Unlock View</span>
              </button>
            </div>
          )}
        </form>
      </section>
    );
  }

  return (
    <section aria-labelledby="documents-heading" className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 id="documents-heading" className="text-2xl font-extrabold tracking-tight">
            {dict.documents_title}
          </h2>
          <p className={`text-sm mt-1 ${highContrast ? 'text-yellow-100' : 'text-slate-600'}`}>
            {dict.documents_subtitle}
          </p>
        </div>

        {documents.length > 0 && (
          <button
            type="button"
            data-testid="clear-all-docs-btn"
            onClick={handleClearAllClick}
            className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap shrink-0 transition-colors ${
              confirmClearAll
                ? 'bg-red-700 text-white hover:bg-red-800'
                : highContrast
                  ? 'border border-yellow-400 text-yellow-300 hover:bg-neutral-900'
                  : 'bg-red-50 hover:bg-red-100 border border-red-200 text-red-800'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              {confirmClearAll
                ? `Confirm Clear All (${documents.length})`
                : `Clear All Stored (${documents.length})`}
            </span>
          </button>
        )}
      </div>

      {/* Device-Only Privacy & Physical ID Legal Notice Banner */}
      <div
        className={`rounded-2xl px-3.5 py-2.5 border flex items-start gap-2.5 text-xs leading-relaxed ${
          highContrast
            ? 'bg-black border-yellow-400 text-yellow-200'
            : 'bg-blue-50 border-blue-200 text-blue-950'
        }`}
      >
        <ShieldCheck
          className={`w-4 h-4 shrink-0 mt-0.5 ${highContrast ? 'text-yellow-400' : 'text-blue-700'}`}
          aria-hidden="true"
        />
        <span>
          <strong>100% Local (IndexedDB):</strong> Never uploaded. Always carry an actual{' '}
          <strong>physical driver&rsquo;s license</strong> / Green Card (INA § 264(e)); digital photos are reference copies only.
        </span>
      </div>

      {storageError && (
        <div
          role="alert"
          className={`rounded-2xl px-4 py-3 border text-xs sm:text-sm font-bold ${
            highContrast
              ? 'bg-black border-2 border-yellow-400 text-yellow-300'
              : 'bg-red-50 border-red-300 text-red-900'
          }`}
        >
          {storageError}
        </div>
      )}

      {decryptedClips.length > 0 && (
        <div
          data-testid="decrypted-clips-panel"
          className={`rounded-2xl p-4 border space-y-3 ${
            highContrast
              ? 'bg-neutral-950 border-2 border-yellow-400 text-white'
              : 'bg-emerald-50 border-emerald-300 text-slate-900'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold">
              <KeyRound
                className={`w-4 h-4 shrink-0 ${highContrast ? 'text-yellow-400' : 'text-emerald-700'}`}
                aria-hidden="true"
              />
              <span>Decrypted Court Evidence Clips ({decryptedClips.length})</span>
            </div>
            {onDismissDecryptedClips && (
              <button
                type="button"
                onClick={onDismissDecryptedClips}
                className={`min-h-[40px] px-3 py-1 rounded-xl border text-xs font-bold ${
                  highContrast
                    ? 'border-yellow-400 text-yellow-300 hover:bg-neutral-900'
                    : 'border-emerald-400/60 hover:bg-emerald-100/60'
                }`}
              >
                Hide Restored Clips
              </button>
            )}
          </div>
          <div className="space-y-2">
            {decryptedClips.map((clip) => {
              const clipIsAudio =
                clip.mediaKind === 'audio' || clip.mimeType.toLowerCase().startsWith('audio/');
              return (
                <div
                  key={clip.id}
                  className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-xl p-3 border text-xs ${
                    highContrast
                      ? 'bg-black border-yellow-400/60 text-yellow-100'
                      : 'bg-white border-emerald-200 text-slate-900'
                  }`}
                >
                  <div className="min-w-0 flex-1 w-full space-y-1">
                    <div className="font-mono font-bold truncate">{clip.filename}</div>
                    <div className="text-[11px] opacity-80">
                      {clip.sha256Verified ? 'SHA-256 Verified ✓' : 'Decrypted'} ·{' '}
                      {new Date(clip.encryptedAtIso).toLocaleString()}
                    </div>
                    {clipIsAudio && (
                      <audio
                        controls
                        preload="metadata"
                        src={clip.url}
                        aria-label={`Play decrypted audio clip ${clip.filename}`}
                        className="w-full sm:max-w-sm h-9 mt-1"
                      />
                    )}
                  </div>
                  <a
                    href={clip.url}
                    download={clip.filename}
                    className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap ${
                      highContrast
                        ? 'bg-yellow-400 text-black hover:bg-yellow-300'
                        : 'bg-emerald-700 hover:bg-emerald-800 text-white'
                    }`}
                  >
                    <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{clipIsAudio ? 'Download Audio' : 'Download Video'}</span>
                  </a>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Stored Documents Grid (shown above form when populated so IDs are 1 tap away) */}
      {documents.length > 0 && (
        <div
          data-testid="stored-documents-grid"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
        >
          {documents.map((doc) => {
            const meta = DOCUMENT_TYPE_META[doc.type] || DOCUMENT_TYPE_META.other;
            const isRevealed = Boolean(revealedIds[doc.id]);

            return (
              <article
                key={doc.id}
                data-testid={`stored-doc-card-${doc.type}`}
                className={`rounded-2xl p-4 border flex flex-col justify-between gap-3 ${cardSurface}`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider ${
                        highContrast
                          ? 'bg-yellow-400 text-black'
                          : 'bg-blue-100 text-blue-900'
                      }`}
                    >
                      {meta.shortLabel}
                    </span>
                    {doc.expiresAt && (
                      <span
                        className={`text-[11px] font-bold ${
                          highContrast ? 'text-yellow-200' : 'text-slate-500'
                        }`}
                      >
                        Exp: {doc.expiresAt}
                      </span>
                    )}
                  </div>

                  <h3 className="text-base font-extrabold leading-snug">{doc.label}</h3>

                  {doc.imageDataUrl && (
                    <div
                      className={`rounded-xl overflow-hidden border aspect-[16/10] flex items-center justify-center ${
                        highContrast
                          ? 'border-yellow-400/70 bg-black'
                          : 'border-slate-200 bg-slate-100'
                      }`}
                    >
                      <img
                        src={doc.imageDataUrl}
                        alt={doc.label}
                        className="w-full h-full object-contain"
                      />
                    </div>
                  )}

                  <div className="space-y-1 text-xs">
                    {doc.docNumber && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold min-w-0 break-all">
                          # {isRevealed ? doc.docNumber : maskDocumentNumber(doc.docNumber)}
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleReveal(doc.id)}
                          className={`inline-flex items-center gap-1 min-h-[40px] px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 ${
                            highContrast
                              ? 'bg-neutral-900 text-yellow-300 border border-yellow-400/50'
                              : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                          }`}
                        >
                          {isRevealed ? (
                            <>
                              <EyeOff className="w-3 h-3" aria-hidden="true" />
                              <span>Hide</span>
                            </>
                          ) : (
                            <>
                              <Eye className="w-3 h-3" aria-hidden="true" />
                              <span>Reveal</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                    {doc.issuer && (
                      <div className={highContrast ? 'text-yellow-100' : 'text-slate-600'}>
                        Issuer: <strong>{doc.issuer}</strong>
                      </div>
                    )}
                    {doc.notes && (
                      <p className={highContrast ? 'text-yellow-100' : 'text-slate-600'}>
                        {doc.notes}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleDisplayDocFullscreen(doc)}
                    className={`col-span-2 inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-extrabold transition-colors ${
                      highContrast
                        ? 'bg-yellow-400 text-black hover:bg-yellow-300'
                        : 'bg-blue-700 hover:bg-blue-800 text-white'
                    }`}
                  >
                    <Maximize2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Show Full Screen</span>
                  </button>

                  {onToggleSpeak && (
                    <SpeakPauseButton
                      testId={`doc-speak-btn-${doc.id}`}
                      status={getItemPlaybackStatus(playbackSnap, `doc:${doc.id}`)}
                      highContrast={highContrast}
                      variant="subtle"
                      idleLabel="Speak"
                      onClick={() =>
                        onToggleSpeak(
                          `doc:${doc.id}`,
                          DOCUMENT_DISPLAY_SPEAK_PHRASE,
                          true,
                          false
                        )
                      }
                      className="justify-center"
                    />
                  )}

                  <button
                    type="button"
                    data-testid={`clear-doc-btn-${doc.id}`}
                    aria-label={`Clear ${doc.label}`}
                    onClick={() => void onRemoveDocument(doc.id)}
                    className={`inline-flex items-center justify-center gap-1 min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                      onToggleSpeak ? '' : 'col-span-2'
                    } ${
                      highContrast
                        ? 'border-yellow-400 text-yellow-300 hover:bg-neutral-900'
                        : 'border-red-200 bg-red-50 hover:bg-red-100 text-red-800'
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Clear</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Scan & Store Form */}
      <details
        open={documents.length === 0}
        className={`group rounded-2xl p-4 sm:p-5 border ${cardSurface}`}
      >
        <summary className="list-none cursor-pointer flex items-center justify-between gap-2 min-h-[40px]">
          <h3 className="text-base sm:text-lg font-extrabold flex items-center gap-2">
            <CreditCard
              className={`w-5 h-5 shrink-0 ${highContrast ? 'text-yellow-400' : 'text-blue-700'}`}
              aria-hidden="true"
            />
            <span>
              {documents.length > 0
                ? 'Add / Scan Another Identification or Insurance Card'
                : 'Scan or Store Identification / Insurance Card'}
            </span>
          </h3>
          <ChevronDown
            className={`w-4 h-4 shrink-0 transition-transform group-open:rotate-180 ${
              highContrast ? 'text-yellow-400' : 'text-slate-500'
            }`}
            aria-hidden="true"
          />
        </summary>

        <form
          onSubmit={(e) => void handleSaveDocument(e)}
          noValidate
          className="space-y-4 pt-3.5"
        >
          <div className="grid grid-cols-2 sm:flex w-full sm:w-auto items-center gap-2">
            <button
              type="button"
              data-testid="doc-camera-scan-btn"
              onClick={handleOpenCameraScan}
              className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-extrabold transition-colors ${
                highContrast
                  ? 'bg-yellow-400 text-black hover:bg-yellow-300'
                  : 'bg-slate-900 hover:bg-slate-800 text-white'
              }`}
            >
              <Camera className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Scan with Camera</span>
            </button>

            <button
              type="button"
              data-testid="doc-upload-scan-btn"
              onClick={() => fileInputRef.current?.click()}
              className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-colors ${
                highContrast
                  ? 'border-yellow-400 text-yellow-300 hover:bg-neutral-900'
                  : 'border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800'
              }`}
            >
              <Upload className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Import / Photo Scan</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileImport}
              className="sr-only"
              aria-label="Upload document scan photo"
            />
          </div>

          {cameraErr && (
            <div
              role="status"
              className={`rounded-xl px-3.5 py-2.5 border text-xs font-semibold ${
                highContrast
                  ? 'bg-black border-2 border-yellow-400 text-yellow-300'
                  : 'bg-amber-50 border-amber-200 text-amber-950'
              }`}
            >
              {cameraErr}
            </div>
          )}

          {isCameraOpen && (
            <div
              className={`rounded-2xl overflow-hidden border bg-black p-3 space-y-2.5 ${
                highContrast ? 'border-yellow-400' : 'border-slate-300'
              }`}
            >
              <div className="relative rounded-xl overflow-hidden bg-slate-900 max-h-72 flex items-center justify-center">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full max-h-72 object-contain"
                />
                <div className="pointer-events-none absolute inset-4 border-2 border-dashed border-amber-300/80 rounded-xl" />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-200">
                  Center card inside the frame, then tap Capture Scan.
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCaptureFrame}
                    className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold"
                  >
                    Capture Scan
                  </button>
                  <button
                    type="button"
                    onClick={stopScannerCamera}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          )}

          {imageDataUrl && (
            <div
              className={`flex flex-wrap items-center gap-3 rounded-xl p-3 border ${
                highContrast
                  ? 'border-2 border-yellow-400 bg-black text-yellow-100'
                  : 'border-emerald-200 bg-emerald-50/70 text-slate-900'
              }`}
            >
              <img
                src={imageDataUrl}
                alt="Scanned document preview"
                className={`w-24 h-16 object-cover rounded-lg border shrink-0 ${
                  highContrast ? 'border-yellow-400 bg-neutral-900' : 'border-emerald-300 bg-white'
                }`}
              />
              <div className="flex-1 min-w-[160px]">
                <div
                  className={`text-xs font-extrabold flex items-center gap-1.5 ${
                    highContrast ? 'text-yellow-300' : 'text-emerald-900'
                  }`}
                >
                  <FileCheck2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Document Scan Attached</span>
                </div>
                <p
                  className={`text-[11px] mt-0.5 ${
                    highContrast ? 'text-yellow-100' : 'text-emerald-800'
                  }`}
                >
                  Ready to store locally on this device.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setImageDataUrl(undefined)}
                aria-label="Remove attached scan image"
                className={`min-h-[40px] px-2.5 py-1 rounded-lg border text-xs font-bold inline-flex items-center gap-1 ${
                  highContrast
                    ? 'bg-neutral-950 border-yellow-400 text-yellow-300 hover:bg-neutral-900'
                    : 'bg-white border-slate-300 text-slate-700'
                }`}
              >
                <X className="w-3.5 h-3.5" />
                <span>Remove Photo</span>
              </button>
            </div>
          )}

          {formError && (
            <div
              role="alert"
              className={`rounded-xl border px-3.5 py-2.5 text-xs font-bold ${
                highContrast
                  ? 'bg-black border-2 border-yellow-400 text-yellow-300'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="doc-type-select" className="block text-xs font-bold mb-1">
                Document Type
              </label>
              <select
                id="doc-type-select"
                data-testid="doc-type-select"
                value={docType}
                onChange={(e) => handleSelectType(e.target.value as DocumentType)}
                className={`w-full min-w-0 max-w-full truncate min-h-[42px] px-3 py-2 rounded-xl border text-xs sm:text-sm font-bold focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                  highContrast
                    ? 'bg-black border-yellow-400 text-yellow-200'
                    : 'bg-slate-50 border-slate-300 text-slate-900'
                }`}
              >
                {DOC_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {DOCUMENT_TYPE_META[t].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="doc-number-input" className="block text-xs font-bold mb-1">
                Document / Policy # (Masked)
              </label>
              <input
                id="doc-number-input"
                data-testid="doc-number-input"
                type="text"
                value={docNumber}
                onChange={(e) => setDocNumber(e.target.value)}
                placeholder={DOCUMENT_TYPE_META[docType].placeholderNum}
                className={`w-full min-h-[42px] px-3 py-2 rounded-xl border text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                  highContrast
                    ? 'bg-black border-yellow-400 text-yellow-200'
                    : 'bg-slate-50 border-slate-300 text-slate-900'
                }`}
              />
            </div>

            <div>
              <label htmlFor="doc-label-input" className="block text-xs font-bold mb-1">
                Label / Card Name
              </label>
              <input
                id="doc-label-input"
                data-testid="doc-label-input"
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder={DOCUMENT_TYPE_META[docType].defaultLabel}
                className={`w-full min-h-[42px] px-3 py-2 rounded-xl border text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                  highContrast
                    ? 'bg-black border-yellow-400 text-yellow-200'
                    : 'bg-slate-50 border-slate-300 text-slate-900'
                }`}
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="doc-issuer-input" className="block text-xs font-bold mb-1">
                  Issuer / State
                </label>
                <input
                  id="doc-issuer-input"
                  type="text"
                  value={issuer}
                  onChange={(e) => setIssuer(e.target.value)}
                  placeholder="AZ / USA"
                  className={`w-full min-h-[42px] px-2.5 py-2 rounded-xl border text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                    highContrast
                      ? 'bg-black border-yellow-400 text-yellow-200'
                      : 'bg-slate-50 border-slate-300 text-slate-900'
                  }`}
                />
              </div>
              <div>
                <label htmlFor="doc-exp-input" className="block text-xs font-bold mb-1">
                  Expires
                </label>
                <input
                  id="doc-exp-input"
                  type="text"
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                  placeholder="MM/YYYY"
                  className={`w-full min-h-[42px] px-2.5 py-2 rounded-xl border text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                    highContrast
                      ? 'bg-black border-yellow-400 text-yellow-200'
                      : 'bg-slate-50 border-slate-300 text-slate-900'
                  }`}
                />
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end gap-3">
            <div className="flex-1">
              <label htmlFor="doc-notes-input" className="block text-xs font-bold mb-1">
                Optional Notes (VIN, Endorsements, Agent Phone)
              </label>
              <input
                id="doc-notes-input"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g., Vehicle VIN, Endorsements, Policy Agent phone"
                className={`w-full min-h-[42px] px-3 py-2 rounded-xl border text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                  highContrast
                    ? 'bg-black border-yellow-400 text-yellow-200'
                    : 'bg-slate-50 border-slate-300 text-slate-900'
                }`}
              />
            </div>

            <button
              type="submit"
              data-testid="doc-store-submit-btn"
              className={`inline-flex items-center justify-center gap-1.5 min-h-[42px] px-5 py-2 rounded-xl text-xs sm:text-sm font-extrabold whitespace-nowrap shrink-0 transition-colors ${
                highContrast
                  ? 'bg-yellow-400 text-black hover:bg-yellow-300'
                  : 'bg-blue-700 hover:bg-blue-800 text-white shadow-sm'
              }`}
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Store Document Locally</span>
            </button>
          </div>
        </form>
      </details>

      {documents.length === 0 && (
        <div
          data-testid="documents-empty-state"
          className={`rounded-2xl p-6 sm:p-7 border-2 border-dashed text-center space-y-2 ${
            highContrast
              ? 'bg-neutral-950 border-yellow-400 text-white'
              : 'bg-white/80 border-slate-300 text-slate-900'
          }`}
        >
          <div
            className={`w-10 h-10 rounded-xl mx-auto flex items-center justify-center ${
              highContrast ? 'bg-yellow-400 text-black' : 'bg-blue-50 text-blue-700'
            }`}
          >
            <CreditCard className="w-5 h-5" aria-hidden="true" />
          </div>
          <p className="text-sm font-extrabold">No documents stored on this device yet.</p>
          <p className={`text-xs max-w-xl mx-auto leading-relaxed ${highContrast ? 'text-yellow-100' : 'text-slate-600'}`}>
            Save a reference copy of your Insurance Card, Registration, Passport, Military ID,
            Green Card, or Driver&rsquo;s License above to show it through glass without handing over your phone.
          </p>
        </div>
      )}

      <p
        data-testid="upl-notice"
        className={`text-xs leading-relaxed text-center px-2 ${
          highContrast ? 'text-yellow-200' : 'text-slate-500'
        }`}
      >
        {dict.upl_short_notice}
      </p>
    </section>
  );
};
