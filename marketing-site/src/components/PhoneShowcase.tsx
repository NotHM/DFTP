import React from 'react';
import { Smartphone } from 'lucide-react';
import { MOBILE_SCREENS, type MobileScreenShot } from '../data/marketingContent';

interface PhoneShowcaseProps {
  activeScreenId: string;
  onSelectScreen: (id: string) => void;
}

export const PhoneShowcase: React.FC<PhoneShowcaseProps> = ({
  activeScreenId,
  onSelectScreen,
}) => {
  const active: MobileScreenShot =
    MOBILE_SCREENS.find((s) => s.id === activeScreenId) || MOBILE_SCREENS[0];

  return (
    <div className="flex flex-col items-center gap-5 w-full">
      {/* Screen Switcher Tabs */}
      <div
        role="tablist"
        aria-label="DFTP mobile app screens"
        className="flex flex-wrap justify-center gap-1.5 max-w-md"
      >
        {MOBILE_SCREENS.map((screen) => {
          const isSelected = screen.id === active.id;
          return (
            <button
              key={screen.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              data-testid={`phone-tab-${screen.id}`}
              onClick={() => onSelectScreen(screen.id)}
              className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                isSelected
                  ? 'bg-lime-300 text-slate-950 border-lime-300 shadow-[0_0_24px_rgba(190,242,100,0.35)]'
                  : 'bg-slate-900/90 text-slate-300 border-slate-700 hover:border-slate-500 hover:text-white'
              }`}
            >
              {screen.label}
            </button>
          );
        })}
      </div>

      {/* Hardware Mockup Frame wrapping genuine 390x844 @2x capture */}
      <div className="relative mx-auto w-[285px] sm:w-[310px] rounded-[2.6rem] p-2.5 bg-gradient-to-b from-slate-700 via-slate-800 to-slate-900 shadow-[0_32px_90px_rgba(0,0,0,0.7)] border border-slate-600/80">
        <div className="relative rounded-[2.1rem] overflow-hidden bg-slate-950 border border-black aspect-[390/844]">
          <img
            src={active.imageSrc}
            alt={active.title}
            className="w-full h-full object-cover object-top select-none"
          />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-transparent p-3 pt-10">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-lime-300 text-slate-950 text-[10px] font-extrabold uppercase tracking-wider">
              <Smartphone className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>{active.badge}</span>
            </span>
          </div>
        </div>
      </div>

      {/* Caption */}
      <div className="max-w-sm text-center space-y-1 px-2">
        <h3 className="text-sm font-extrabold text-white">{active.title}</h3>
        <p className="text-xs text-slate-300 leading-relaxed">{active.summary}</p>
      </div>
    </div>
  );
};
