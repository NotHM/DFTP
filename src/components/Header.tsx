import React from 'react';
import {
  AlertTriangle,
  FileText,
  Gavel,
  LifeBuoy,
  Menu,
  MessageSquareText,
  Mic,
  Scale,
  ShieldAlert,
  Square,
  Video,
} from 'lucide-react';
import type { CameraFacing, EvidenceMediaKind, LanguageCode, TabName } from '../types';
import { I18N } from '../data/languages';
import { formatDurationClock } from '../utils/logic';

interface HeaderProps {
  activeTab: TabName;
  readingLang: LanguageCode;
  highContrast: boolean;
  isLeftMenuOpen: boolean;
  facing: CameraFacing;
  isRecording: boolean;
  recordingMode?: EvidenceMediaKind | null;
  isStartingCamera: boolean;
  isStartingAudio?: boolean;
  elapsedSeconds: number;
  loggedMisconductCount?: number;
  onSelectTab: (tab: TabName) => void;
  onToggleLeftMenu: () => void;
  onOpenAlert: () => void;
  onToggleRecording: () => void;
  onToggleAudioRecording?: () => void;
  onChangeFacing: (facing: CameraFacing) => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  readingLang,
  highContrast,
  isLeftMenuOpen,
  facing,
  isRecording,
  recordingMode = 'video',
  isStartingCamera,
  isStartingAudio = false,
  elapsedSeconds,
  loggedMisconductCount = 0,
  onSelectTab,
  onToggleLeftMenu,
  onOpenAlert,
  onToggleRecording,
  onToggleAudioRecording,
  onChangeFacing,
}) => {
  const dict = I18N[readingLang] || I18N.en;
  const isVideoRec = isRecording && (recordingMode ?? 'video') === 'video';
  const isAudioRec = isRecording && recordingMode === 'audio';

  const navLinks: { id: TabName; label: string; badgeCount?: number }[] = [
    { id: 'documents', label: dict.nav_documents },
    { id: 'questioning', label: dict.nav_questioning },
    { id: 'detained', label: dict.nav_detained },
    { id: 'conduct', label: dict.nav_conduct, badgeCount: loggedMisconductCount },
    { id: 'laws_rights', label: dict.nav_laws_rights },
    { id: 'help', label: dict.nav_help },
  ];

  const mobileNavItems: { id: TabName; label: string; icon: React.ReactNode; badgeCount?: number }[] = [
    {
      id: 'documents',
      label: dict.nav_documents,
      icon: <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'questioning',
      label: dict.nav_questioning,
      icon: <MessageSquareText className="w-4 h-4 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'detained',
      label: dict.nav_detained,
      icon: <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'conduct',
      label: dict.nav_conduct,
      icon: <Gavel className="w-4 h-4 shrink-0" aria-hidden="true" />,
      badgeCount: loggedMisconductCount,
    },
    {
      id: 'laws_rights',
      label: dict.nav_laws_rights,
      icon: <Scale className="w-4 h-4 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'help',
      label: dict.nav_help,
      icon: <LifeBuoy className="w-4 h-4 shrink-0" aria-hidden="true" />,
    },
  ];

  return (
    <>
      <header
        className={`fixed top-0 inset-x-0 z-40 h-14 md:h-16 backdrop-blur-md transition-colors ${
          highContrast
            ? 'bg-black border-b-2 border-yellow-400 text-yellow-300'
            : 'bg-white/95 border-b border-slate-200 text-slate-900'
        }`}
      >
        <div className="max-w-7xl mx-auto h-full px-1.5 sm:px-5 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-1 sm:gap-4">
          {/* Left: Brand & Left Menu Toggle */}
          <button
            type="button"
            onClick={onToggleLeftMenu}
            data-testid="left-menu-toggle"
            aria-label="Toggle DFTP left menu"
            aria-expanded={isLeftMenuOpen}
            aria-controls="dftp-left-drawer"
            className={`flex items-center gap-1 sm:gap-2 min-h-[40px] px-1.5 sm:px-2 py-1 rounded-xl text-xs sm:text-lg font-extrabold tracking-tight whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
              isLeftMenuOpen
                ? highContrast
                  ? 'bg-yellow-400 text-black'
                  : 'bg-blue-50 text-blue-800'
                : highContrast
                  ? 'hover:bg-neutral-900'
                  : 'hover:bg-slate-100'
            }`}
          >
            <Menu className="w-4 h-4 shrink-0 opacity-80" aria-hidden="true" />
            <span
              aria-hidden="true"
              className={`max-sm:hidden w-7 h-7 rounded-lg inline-flex items-center justify-center text-base leading-none shrink-0 shadow-xs ${
                highContrast
                  ? 'bg-yellow-400 text-black'
                  : 'bg-blue-700 text-white'
              }`}
            >
              🛡️
            </span>
            <span>DFTP</span>
          </button>

          {/* Center: Court Video + Audio Recording Buttons & Front/Rear Radios */}
          <div className="flex items-center justify-center gap-1 sm:gap-2 min-w-0">
            <button
              type="button"
              data-testid="court-camera-btn"
              onClick={onToggleRecording}
              disabled={isStartingCamera}
              aria-pressed={isVideoRec}
              title={
                isVideoRec
                  ? 'Stop recording court-timestamped video'
                  : 'Record video with burned-in court timestamps'
              }
              className={`inline-flex items-center gap-1 sm:gap-1.5 min-h-[40px] px-1.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-extrabold whitespace-nowrap shrink-0 transition-all active:scale-95 ${
                isVideoRec
                  ? 'bg-red-600 hover:bg-red-700 text-white shadow-sm ring-2 ring-red-300'
                  : highContrast
                    ? 'bg-yellow-400 text-black hover:bg-yellow-300'
                    : 'bg-slate-900 hover:bg-slate-800 text-white shadow-sm'
              }`}
            >
              {isVideoRec ? (
                <>
                  <Square className="w-3.5 h-3.5 shrink-0 fill-current" aria-hidden="true" />
                  <span className="font-mono tabular-nums">
                    <span className="max-sm:hidden">REC </span>
                    {formatDurationClock(elapsedSeconds)}
                  </span>
                </>
              ) : (
                <>
                  <Video className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{isStartingCamera ? 'Opening...' : 'Video'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              data-testid="court-audio-btn"
              onClick={onToggleAudioRecording}
              disabled={!onToggleAudioRecording || isStartingAudio}
              aria-pressed={isAudioRec}
              aria-label={
                isAudioRec
                  ? `Stop court audio recording (${formatDurationClock(elapsedSeconds)})`
                  : 'Start timestamped court audio recording'
              }
              title={
                isAudioRec
                  ? 'Stop recording timestamped court audio'
                  : 'Record audio-only evidence with court timestamps'
              }
              className={`inline-flex items-center gap-1 sm:gap-1.5 min-h-[40px] px-1.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-extrabold whitespace-nowrap shrink-0 transition-all active:scale-95 ${
                isAudioRec
                  ? 'bg-red-600 hover:bg-red-700 text-white shadow-sm ring-2 ring-red-300'
                  : highContrast
                    ? 'bg-neutral-900 border border-yellow-400 text-yellow-300 hover:bg-neutral-800'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-900 border border-slate-300 shadow-xs'
              }`}
            >
              {isAudioRec ? (
                <>
                  <Square className="w-3.5 h-3.5 shrink-0 fill-current" aria-hidden="true" />
                  <span className="font-mono tabular-nums">
                    <span className="max-sm:hidden">REC </span>
                    {formatDurationClock(elapsedSeconds)}
                  </span>
                </>
              ) : (
                <>
                  <Mic className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{isStartingAudio ? 'Opening...' : 'Audio'}</span>
                </>
              )}
            </button>

            <fieldset
              className={`inline-flex items-center p-0.5 rounded-xl border shrink-0 ${
                highContrast
                  ? 'bg-neutral-950 border-yellow-400'
                  : 'bg-slate-100 border-slate-300'
              }`}
            >
              <legend className="sr-only">Camera lens selection</legend>
              <label className="cursor-pointer">
                <input
                  type="radio"
                  name="camera-facing"
                  value="user"
                  checked={facing === 'user'}
                  onChange={() => onChangeFacing('user')}
                  className="sr-only peer"
                />
                <span
                  className={`inline-flex items-center justify-center min-h-[40px] px-1.5 sm:px-2.5 rounded-lg text-[10px] sm:text-xs font-bold whitespace-nowrap transition-colors ${
                    highContrast
                      ? 'text-yellow-200 peer-checked:bg-yellow-400 peer-checked:text-black'
                      : 'text-slate-600 hover:text-slate-900 peer-checked:bg-white peer-checked:text-blue-700 peer-checked:shadow-xs'
                  }`}
                >
                  Front
                </span>
              </label>
              <label className="cursor-pointer">
                <input
                  type="radio"
                  name="camera-facing"
                  value="environment"
                  checked={facing === 'environment'}
                  onChange={() => onChangeFacing('environment')}
                  className="sr-only peer"
                />
                <span
                  className={`inline-flex items-center justify-center min-h-[40px] px-1.5 sm:px-2.5 rounded-lg text-[10px] sm:text-xs font-bold whitespace-nowrap transition-colors ${
                    highContrast
                      ? 'text-yellow-200 peer-checked:bg-yellow-400 peer-checked:text-black'
                      : 'text-slate-600 hover:text-slate-900 peer-checked:bg-white peer-checked:text-blue-700 peer-checked:shadow-xs'
                  }`}
                >
                  Rear
                </span>
              </label>
            </fieldset>
          </div>

          {/* Right: 5 Desktop Views + Alert */}
          <div className="flex items-center gap-2 xl:gap-3.5 shrink-0">
            <nav
              aria-label="Primary Navigation"
              className="hidden lg:flex items-center gap-2 xl:gap-3.5 text-xs xl:text-sm font-semibold"
            >
              {navLinks.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`desktop-nav-${item.id}`}
                    onClick={() => onSelectTab(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`min-h-[40px] inline-flex items-center gap-1 py-1.5 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                      highContrast
                        ? isActive
                          ? 'border-yellow-400 text-yellow-300'
                          : 'border-transparent text-white hover:text-yellow-300'
                        : isActive
                          ? 'border-blue-700 text-blue-700'
                          : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
                    }`}
                  >
                    <span>{item.label}</span>
                    {Boolean(item.badgeCount && item.badgeCount > 0) && (
                      <span
                        className={`inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-extrabold ${
                          highContrast ? 'bg-yellow-400 text-black' : 'bg-rose-600 text-white'
                        }`}
                      >
                        {item.badgeCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            <button
              type="button"
              onClick={onOpenAlert}
              aria-label={dict.btn_alert}
              className="flex items-center gap-1 sm:gap-1.5 min-h-[40px] px-2 sm:px-3.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-extrabold whitespace-nowrap shrink-0 shadow-sm transition-transform active:scale-95"
            >
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="text-[11px] sm:text-sm">{dict.btn_alert}</span>
            </button>
          </div>
        </div>
      </header>

      <nav
        aria-label="Mobile Tab Navigation"
        className={`lg:hidden fixed bottom-0 inset-x-0 z-40 h-14 backdrop-blur-md transition-colors ${
          highContrast
            ? 'bg-black border-t-2 border-yellow-400'
            : 'bg-white/95 border-t border-slate-200 shadow-[0_-4px_20px_rgba(15,23,42,0.06)]'
        }`}
      >
        <div className="h-full grid grid-cols-6 px-1 py-0.5 gap-0.5">
          {mobileNavItems.map((item) => {
            const isSelected = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`mobile-nav-${item.id}`}
                onClick={() => onSelectTab(item.id)}
                aria-current={isSelected ? 'page' : undefined}
                className={`relative flex flex-col items-center justify-center rounded-xl text-[9px] sm:text-[11px] font-bold transition-colors min-h-[44px] min-w-0 ${
                  highContrast
                    ? isSelected
                      ? 'bg-yellow-400 text-black'
                      : 'text-white hover:text-yellow-300'
                    : isSelected
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.icon}
                {Boolean(item.badgeCount && item.badgeCount > 0) && (
                  <span
                    className={`absolute top-0.5 right-1 inline-flex items-center justify-center min-w-[15px] h-[15px] px-0.5 rounded-full text-[9px] font-extrabold ${
                      highContrast ? 'bg-yellow-400 text-black' : 'bg-rose-600 text-white'
                    }`}
                  >
                    {item.badgeCount}
                  </span>
                )}
                <span className="mt-0.5 leading-[1.1] text-center line-clamp-2 break-words max-w-full px-0.5">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
