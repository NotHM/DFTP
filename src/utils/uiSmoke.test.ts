import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CameraEvidenceBar } from '../components/CameraEvidenceBar';
import { DocumentsSection } from '../components/DocumentsSection';
import { FullscreenModal } from '../components/FullscreenModal';
import { Header } from '../components/Header';
import { LeftMenuDrawer } from '../components/LeftMenuDrawer';
import { MisconductSection } from '../components/MisconductSection';
import { ProfileSwitcherModal } from '../components/ProfileSwitcherModal';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { SettingsSection } from '../components/SettingsSection';
import { DEFAULT_PREFS, DEFAULT_PROFILES } from '../data/profiles';
import { DEFAULT_COMPLAINT_METADATA } from './misconductComplaint';

test('All 8 M3 components render cleanly via SSR across standard, High Contrast, and RTL states', () => {
  const headerHtml = renderToStaticMarkup(
    React.createElement(Header, {
      activeTab: 'questioning',
      readingLang: 'es',
      highContrast: true,
      isLeftMenuOpen: false,
      facing: 'environment',
      isRecording: false,
      recordingMode: null,
      isStartingCamera: false,
      isStartingAudio: false,
      elapsedSeconds: 0,
      onSelectTab: () => {},
      onToggleLeftMenu: () => {},
      onOpenAlert: () => {},
      onToggleRecording: () => {},
      onToggleAudioRecording: () => {},
      onChangeFacing: () => {},
    })
  );
  assert.match(headerHtml, /h-14/);
  assert.match(headerHtml, /data-testid="court-audio-btn"/);
  assert.doesNotMatch(headerHtml, /hidden sm:inline/);

  const drawerHtml = renderToStaticMarkup(
    React.createElement(LeftMenuDrawer, {
      isOpen: true,
      activeTab: 'questioning',
      activeProfile: DEFAULT_PROFILES[0],
      readingLang: 'ar',
      highContrast: true,
      ttsAlwaysEnglish: true,
      isOnline: false,
      onClose: () => {},
      onChangeLanguage: () => {},
      onToggleContrast: () => {},
      onOpenProfileSwitcher: () => {},
      onSelectTab: () => {},
    })
  );
  assert.match(drawerHtml, /aria-modal="true"/);
  assert.match(drawerHtml, /Offline/);
  assert.doesNotMatch(drawerHtml, /Drawer View Navigation/);

  const modalHtml = renderToStaticMarkup(
    React.createElement(FullscreenModal, {
      payload: {
        badge: '5TH AMENDMENT',
        headline: 'I INVOKE SILENCE',
        body: 'Requesting counsel.',
        urgent: true,
        showLawyerHelp: true,
      },
      textScale: 'standard',
      readingLang: 'en',
      jurisdiction: 'az_tempe',
      showDeviceFooter: true,
      autoFlipModal: false,
      ttsAlwaysEnglish: true,
      onClose: () => {},
      onSpeak: () => {},
      onCopy: () => {},
      onConfigureAttorney: () => {},
    })
  );
  assert.match(modalHtml, /data-testid="touch-lock-btn"/);
  assert.match(modalHtml, /data-testid="modal-upl-notice"/);
  assert.match(modalHtml, /More Free Defenders &amp; Legal Aid/);

  const docsHtml = renderToStaticMarkup(
    React.createElement(DocumentsSection, {
      readingLang: 'en',
      highContrast: false,
      documents: [],
      storageError: 'Storage full (quota exceeded)',
      onAddDocument: () => true,
      onRemoveDocument: () => {},
      onClearAllDocuments: () => {},
      onOpenFullscreen: () => {},
      onShowToast: () => {},
    })
  );
  assert.match(docsHtml, /physical/);
  assert.match(docsHtml, /data-testid="upl-notice"/);
  assert.match(docsHtml, /role="alert"/);
  assert.doesNotMatch(docsHtml, /capture="environment"/);

  const settingsHtml = renderToStaticMarkup(
    React.createElement(SettingsSection, {
      readingLang: 'en',
      profiles: DEFAULT_PROFILES,
      activeProfile: DEFAULT_PROFILES[0],
      prefs: { ...DEFAULT_PREFS, highContrast: true },
      onSelectProfile: () => {},
      onCreateProfile: () => {},
      onSaveProfile: () => {},
      onDeleteProfile: () => {},
      onUpdatePrefs: () => {},
      onPreviewPersonalCard: () => {},
      onTestVoice: () => {},
      onShowToast: () => {},
    })
  );
  assert.match(settingsHtml, /Offline Voice Pack/);
  assert.match(settingsHtml, /data-testid="pref-ftp-mode"/);
  assert.doesNotMatch(settingsHtml, /Kokoro|ONNX|Local AI|HuggingFace/i);
  assert.doesNotMatch(settingsHtml, /bg-white text-slate-900/);

  const switcherHtml = renderToStaticMarkup(
    React.createElement(ProfileSwitcherModal, {
      isOpen: true,
      highContrast: true,
      profiles: DEFAULT_PROFILES,
      activeProfileId: DEFAULT_PROFILES[0].id,
      onSelect: () => {},
      onManage: () => {},
      onClose: () => {},
    })
  );
  assert.match(switcherHtml, /border-yellow-400/);

  const pwaHtml = renderToStaticMarkup(
    React.createElement(PWAInstallButton, { highContrast: true, variant: 'primary' })
  );
  assert.match(pwaHtml, /Get Mobile App/);

  const camHtml = renderToStaticMarkup(
    React.createElement(CameraEvidenceBar, {
      highContrast: false,
      facing: 'environment',
      isRecording: false,
      elapsedSeconds: 0,
      cameraError: null,
      hasAudio: false,
      latestEvidence: {
        id: 'ev-1',
        url: 'blob:demo',
        filename: 'clip.mp4',
        startedAtIso: '2026-11-28T00:00:00Z',
        endedAtIso: '2026-11-28T00:00:10Z',
        durationSeconds: 10,
        facing: 'environment',
        sha256: 'abc',
        mimeType: 'video/mp4',
        hasAudio: false,
      },
      savedClips: [],
      previewCanvasRef: { current: null },
      onStopRecording: () => {},
      onDismiss: () => {},
      onCopy: () => {},
    })
  );
  assert.match(camHtml, /Video-only \(microphone unavailable\/denied\)/);
  assert.match(camHtml, /Device-clock timestamps are not externally notarized/);

  const audioCamHtml = renderToStaticMarkup(
    React.createElement(CameraEvidenceBar, {
      highContrast: false,
      facing: 'environment',
      isRecording: false,
      recordingMode: null,
      elapsedSeconds: 0,
      cameraError: null,
      hasAudio: true,
      latestEvidence: {
        id: 'ev-audio-1',
        url: 'blob:audio-demo',
        filename: 'dftp_court_audio_demo.webm',
        startedAtIso: '2026-11-28T00:00:00Z',
        endedAtIso: '2026-11-28T00:00:12Z',
        durationSeconds: 12,
        facing: 'environment',
        sha256: 'def456',
        mimeType: 'audio/webm',
        mediaKind: 'audio',
        hasAudio: true,
      },
      savedClips: [],
      previewCanvasRef: { current: null },
      onStopRecording: () => {},
      onDismiss: () => {},
      onCopy: () => {},
    })
  );
  assert.match(audioCamHtml, /Court Audio Ready/);
  assert.match(audioCamHtml, /Download Audio/);
  assert.match(audioCamHtml, /<audio /);

  const misconductHtml = renderToStaticMarkup(
    React.createElement(MisconductSection, {
      readingLang: 'en',
      highContrast: false,
      entries: [
        {
          tacticId: 'filming_interference',
          checkedAtIso: '2026-12-11T22:15:00.000Z',
          recordingOffsetSeconds: 18,
          recordingMode: 'video',
        },
      ],
      metadata: DEFAULT_COMPLAINT_METADATA,
      isRecording: true,
      recordingMode: 'video',
      elapsedSeconds: 45,
      isStartingCamera: false,
      isStartingAudio: false,
      latestEvidence: null,
      savedClips: [],
      onToggleTactic: () => {},
      onMarkTacticSpoken: () => {},
      onUpdateEntryNote: () => {},
      onUpdateMetadata: () => {},
      onClearLog: () => {},
      onToggleRecording: () => {},
      onToggleAudioRecording: () => {},
      onOpenFullscreen: () => {},
      onToggleSpeak: () => {},
      onCopy: () => {},
      onShowToast: () => {},
    })
  );
  assert.match(misconductHtml, /Officer Misconduct Checklist/);
  assert.match(misconductHtml, /Speak on Record \(EN\)/);
  assert.match(misconductHtml, /Glik v\. Cunniffe/);
  assert.match(misconductHtml, /data-testid="complaint-filing-center"/);
  assert.match(misconductHtml, /data-testid="conduct-upl-notice"/);
  assert.doesNotMatch(misconductHtml, /Kokoro|ONNX|Local AI/i);
});
