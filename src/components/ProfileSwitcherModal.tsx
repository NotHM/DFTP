import React, { useRef } from 'react';
import { X } from 'lucide-react';
import type { UserProfile } from '../types';
import { MODE_METADATA } from '../data/profiles';
import { useModalFocusTrap } from '../hooks/useModalFocusTrap';
import { isDeafOrAdaMode } from '../utils/logic';

interface ProfileSwitcherModalProps {
  isOpen: boolean;
  highContrast?: boolean;
  profiles: UserProfile[];
  activeProfileId: string;
  onSelect: (id: string) => void;
  onManage: () => void;
  onClose: () => void;
}

export const ProfileSwitcherModal: React.FC<ProfileSwitcherModalProps> = ({
  isOpen,
  highContrast = false,
  profiles,
  activeProfileId,
  onSelect,
  onManage,
  onClose,
}) => {
  const cardRef = useRef<HTMLDivElement | null>(null);
  useModalFocusTrap(isOpen, cardRef, onClose);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="switcher-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={cardRef}
        tabIndex={-1}
        className={`w-full max-w-md rounded-2xl shadow-2xl overflow-hidden border ${
          highContrast
            ? 'bg-neutral-950 border-2 border-yellow-400 text-yellow-100'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        <div
          className={`px-5 py-4 border-b flex items-center justify-between gap-3 ${
            highContrast ? 'border-yellow-400/50' : 'border-slate-200'
          }`}
        >
          <div>
            <h3 id="switcher-title" className="text-base font-extrabold">
              Switch Active User Mode
            </h3>
            <p className={`text-xs mt-0.5 ${highContrast ? 'text-yellow-200' : 'text-slate-500'}`}>
              Adapts personal cards &amp; urgent alerts immediately.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile switcher"
            className={`min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center ${
              highContrast
                ? 'bg-neutral-900 border border-yellow-400 text-yellow-300 hover:bg-neutral-800'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-2 max-h-80 overflow-y-auto">
          {(isDeafOrAdaMode(profiles.find((x) => x.id === activeProfileId)?.mode || 'ally_observer')
            ? profiles
            : profiles.filter((x) => !isDeafOrAdaMode(x.mode))
          ).map((p) => {
            const isActive = p.id === activeProfileId;
            const meta = MODE_METADATA[p.mode] || MODE_METADATA.ally_observer;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelect(p.id)}
                className={`w-full min-h-[44px] text-start p-3.5 rounded-xl border transition-colors flex items-center justify-between gap-3 ${
                  highContrast
                    ? isActive
                      ? 'border-2 border-yellow-400 bg-neutral-900 text-yellow-200'
                      : 'border-yellow-400/50 bg-black text-yellow-100 hover:bg-neutral-900'
                    : isActive
                      ? 'border-blue-700 bg-blue-50 text-slate-900'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-900'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-sm font-extrabold truncate">{p.label}</div>
                  <div
                    className={`text-xs mt-0.5 truncate ${
                      highContrast ? 'text-yellow-300/80' : 'text-slate-600'
                    }`}
                  >
                    {meta.headline}
                  </div>
                </div>
                <span
                  className={`text-xs font-bold shrink-0 ${
                    highContrast
                      ? isActive
                        ? 'text-yellow-400'
                        : 'text-yellow-200/80'
                      : isActive
                        ? 'text-blue-700'
                        : 'text-slate-500'
                  }`}
                >
                  {isActive ? 'Active' : 'Select'}
                </span>
              </button>
            );
          })}
        </div>

        <div
          className={`px-4 py-3 border-t flex justify-between items-center ${
            highContrast ? 'bg-black border-yellow-400/50' : 'bg-slate-50 border-slate-200'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              onClose();
              onManage();
            }}
            className={`min-h-[40px] text-xs font-bold hover:underline ${
              highContrast ? 'text-yellow-300' : 'text-blue-700'
            }`}
          >
            Manage &amp; Edit Profiles
          </button>
          <button
            type="button"
            onClick={onClose}
            className={`min-h-[40px] px-4 py-1.5 rounded-xl text-xs font-bold ${
              highContrast
                ? 'bg-yellow-400 text-black hover:bg-yellow-300'
                : 'bg-slate-200 hover:bg-slate-300 text-slate-800'
            }`}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
