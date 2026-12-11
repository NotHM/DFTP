import React, { useRef, useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useModalFocusTrap } from '../hooks/useModalFocusTrap';

interface PWAInstallButtonProps {
  highContrast?: boolean;
  variant?: 'primary' | 'compact';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  highContrast = false,
  variant = 'primary',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const guideCardRef = useRef<HTMLDivElement | null>(null);

  useModalFocusTrap(showGuide, guideCardRef, () => setShowGuide(false));

  if (isInstalled) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
          highContrast ? 'text-yellow-300' : 'text-emerald-700'
        }`}
      >
        Installed as App
      </span>
    );
  }

  const handleAction = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  const buttonClass =
    variant === 'compact'
      ? highContrast
        ? 'inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl border-2 border-yellow-400 bg-black text-yellow-300 hover:bg-neutral-900 text-xs font-bold whitespace-nowrap shrink-0 transition-colors'
        : 'inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-bold whitespace-nowrap shrink-0 transition-colors'
      : highContrast
        ? 'inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl border-2 border-yellow-400 bg-yellow-400 text-black text-sm font-bold whitespace-nowrap shrink-0 transition-transform active:scale-[0.98]'
        : 'inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-900 text-sm font-bold whitespace-nowrap shrink-0 transition-all active:scale-[0.98]';

  return (
    <>
      <button type="button" onClick={handleAction} className={buttonClass}>
        {isInstallable ? (
          <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
        ) : (
          <Smartphone className="w-4 h-4 shrink-0" aria-hidden="true" />
        )}
        <span>{isInstallable ? 'Install Mobile App' : 'Get Mobile App'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowGuide(false);
          }}
        >
          <div
            ref={guideCardRef}
            tabIndex={-1}
            className={`w-full max-w-md rounded-2xl p-6 shadow-xl border space-y-4 ${
              highContrast
                ? 'bg-neutral-950 border-2 border-yellow-400 text-yellow-100'
                : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 id="pwa-guide-title" className="text-lg font-extrabold tracking-tight">
                  Install DFTP on Your Device
                </h3>
                <p
                  className={`text-xs mt-1 ${
                    highContrast ? 'text-yellow-200' : 'text-slate-600'
                  }`}
                >
                  Works 100% offline with instant home-screen access.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install guide"
                className={`min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center ${
                  highContrast
                    ? 'bg-neutral-900 border border-yellow-400 text-yellow-300 hover:bg-neutral-800'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol
                className={`space-y-2.5 text-sm list-decimal ps-5 leading-relaxed ${
                  highContrast ? 'text-yellow-100' : 'text-slate-700'
                }`}
              >
                <li>
                  Tap the <strong>Share</strong> button in your iPhone or iPad Safari toolbar.
                </li>
                <li>
                  Scroll down and tap <strong>Add to Home Screen</strong>.
                </li>
                <li>
                  Tap <strong>Add</strong> — DFTP will open full-screen offline without browser bars.
                </li>
              </ol>
            ) : (
              <ol
                className={`space-y-2.5 text-sm list-decimal ps-5 leading-relaxed ${
                  highContrast ? 'text-yellow-100' : 'text-slate-700'
                }`}
              >
                <li>
                  Open your browser menu (Chrome, Edge, or Android browser) and choose{' '}
                  <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                </li>
                <li>
                  Once installed, all flashcards, Red Cards, pre-cached audio, and local law citations remain cached offline on your device.
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className={`w-full min-h-[44px] rounded-xl text-sm font-bold transition-colors ${
                highContrast
                  ? 'bg-yellow-400 text-black hover:bg-yellow-300'
                  : 'bg-slate-900 hover:bg-slate-800 text-white'
              }`}
            >
              Done
            </button>
          </div>
        </div>
      )}
    </>
  );
};
