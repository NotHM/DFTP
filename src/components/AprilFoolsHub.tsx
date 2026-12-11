import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  Newspaper,
  PlusCircle,
  RotateCcw,
  Scissors,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { TabName } from '../types';
import {
  computeCommunityYield,
  formatReceiptText,
  getMilestoneTier,
  INITIAL_BOONDOGGLES,
  NEWS_TICKER_HEADLINES,
  PRESS_TRANSLATIONS,
  RUBBER_STAMPS,
  WHEEL_OUTCOMES,
  type BoondoggleItem,
} from '../data/aprilFools';
import {
  playAprilFoolsSfx,
  SOUNDBOARD_ITEMS,
  type AprilFoolsSfxId,
} from '../utils/aprilFoolsAudio';

interface AprilFoolsHubProps {
  highContrast: boolean;
  onSelectTab: (tab: TabName) => void;
  onCopy: (txt: string, msg?: string) => void;
  onShowToast: (msg: string) => void;
}

interface BudgetEntry extends BoondoggleItem {
  remaining: number;
  isCustom?: boolean;
}

interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  color: string;
  rot: number;
  vrot: number;
}

function formatMoney(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return `$${safe.toLocaleString('en-US')}`;
}

function checkPrefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

function splitWheelLabel(label: string): [string, string] | [string] {
  const words = label.trim().split(/\s+/);
  if (words.length <= 1 || label.length <= 11) {
    return [label];
  }
  const mid = Math.ceil(words.length / 2);
  return [words.slice(0, mid).join(' '), words.slice(mid).join(' ')];
}

function wrapLines(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length > maxChars && current) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function buildInitialBudget(): BudgetEntry[] {
  return INITIAL_BOONDOGGLES.map((item) => ({
    ...item,
    remaining: item.cost,
    isCustom: false,
  }));
}

export const AprilFoolsHub: React.FC<AprilFoolsHubProps> = ({
  highContrast,
  onSelectTab,
  onCopy,
  onShowToast,
}) => {
  const [muted, setMuted] = useState(false);
  const [headlineIdx, setHeadlineIdx] = useState(0);
  const [lastSfxBlurb, setLastSfxBlurb] = useState<string>(
    'Tap any soundboard button below for East Valley civic audit cues.'
  );
  const [items, setItems] = useState<BudgetEntry[]>(() => buildInitialBudget());

  // Custom expense line-item form state
  const [customTitle, setCustomTitle] = useState('');
  const [customCost, setCustomCost] = useState('250000');
  const [customError, setCustomError] = useState<string | null>(null);

  // Press release translator state
  const [decodedMap, setDecodedMap] = useState<Record<string, boolean>>({});

  // Parody wheel state
  const [wheelOutcomeIdx, setWheelOutcomeIdx] = useState(0);
  const [wheelRotation, setWheelRotation] = useState(0);
  const [spinCount, setSpinCount] = useState(0);

  // Taxpayer receipt state
  const [alias, setAlias] = useState('');

  // Confetti canvas overlay
  const [confettiActive, setConfettiActive] = useState(false);
  const confettiCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const wasEnlightenedRef = useRef(false);

  // Derived budget math
  const totalBudget = useMemo(
    () => items.reduce((sum, item) => sum + item.cost, 0),
    [items]
  );
  const remainingDollars = useMemo(
    () => items.reduce((sum, item) => sum + item.remaining, 0),
    [items]
  );
  const savedDollars = Math.max(0, totalBudget - remainingDollars);
  const unFundedCount = useMemo(
    () => items.filter((item) => item.remaining === 0).length,
    [items]
  );
  const customItemsAdded = useMemo(
    () => items.filter((item) => item.isCustom).length,
    [items]
  );
  const rawPct = totalBudget > 0 ? (savedDollars / totalBudget) * 100 : 0;
  const displayPct =
    savedDollars <= 0
      ? 0
      : savedDollars >= totalBudget
        ? 100
        : Math.max(1, Math.min(99, Math.round(rawPct)));
  const remainingPct = Math.max(0, 100 - displayPct);

  const milestoneTier = useMemo(() => getMilestoneTier(rawPct), [rawPct]);
  const yieldSummary = useMemo(
    () => computeCommunityYield(savedDollars),
    [savedDollars]
  );

  const receiptText = useMemo(
    () =>
      formatReceiptText({
        alias,
        savedDollars,
        totalBudget,
        unFundedCount,
        yieldSummary,
        customItemsAdded,
      }),
    [alias, customItemsAdded, savedDollars, totalBudget, unFundedCount, yieldSummary]
  );

  // News ticker auto-cycle with clean teardown
  useEffect(() => {
    if (NEWS_TICKER_HEADLINES.length <= 1) return;
    if (checkPrefersReducedMotion()) return;
    const timerId = window.setInterval(() => {
      setHeadlineIdx((prev) => (prev + 1) % NEWS_TICKER_HEADLINES.length);
    }, 5500);
    return () => {
      window.clearInterval(timerId);
    };
  }, []);

  const triggerConfetti = useCallback(() => {
    if (checkPrefersReducedMotion()) return;
    setConfettiActive(true);
  }, []);

  // Trigger confetti celebration when crossing into 100% enlightenment
  useEffect(() => {
    const isComplete = totalBudget > 0 && savedDollars >= totalBudget;
    if (isComplete && !wasEnlightenedRef.current) {
      wasEnlightenedRef.current = true;
      triggerConfetti();
    } else if (!isComplete) {
      wasEnlightenedRef.current = false;
    }
  }, [savedDollars, totalBudget, triggerConfetti]);

  // Finite pointer-events-none canvas confetti burst
  useEffect(() => {
    if (!confettiActive) return;
    if (checkPrefersReducedMotion()) {
      setConfettiActive(false);
      return;
    }

    const canvas = confettiCanvasRef.current;
    if (!canvas) return;

    const width = typeof window !== 'undefined' && window.innerWidth ? window.innerWidth : 1280;
    const height = typeof window !== 'undefined' && window.innerHeight ? window.innerHeight : 800;
    canvas.width = width;
    canvas.height = height;

    const ctx = typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
    if (!ctx || typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') {
      setConfettiActive(false);
      return;
    }

    const colors = ['#a3e635', '#fbbf24', '#22d3ee', '#fb7185', '#f8fafc', '#020617'];
    const pieces: ConfettiPiece[] = Array.from({ length: 84 }, (_, idx) => ({
      x: (width * ((idx * 37) % 100)) / 100,
      y: -20 - ((idx * 19) % 140),
      vx: ((idx % 7) - 3) * 1.45,
      vy: 3.5 + (idx % 5) * 1.25,
      w: 8 + (idx % 4) * 3,
      h: 6 + (idx % 3) * 3,
      color: colors[idx % colors.length],
      rot: (idx * 0.4) % (Math.PI * 2),
      vrot: ((idx % 5) - 2) * 0.08,
    }));

    let rafId = 0;
    let frame = 0;
    let cancelled = false;

    const tick = () => {
      if (cancelled) return;
      frame += 1;

      if (typeof ctx.clearRect === 'function') {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }

      let anyVisible = false;
      for (const p of pieces) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.18;
        p.rot += p.vrot;
        if (p.y < canvas.height + 40) anyVisible = true;

        ctx.fillStyle = p.color;
        if (
          typeof ctx.save === 'function' &&
          typeof ctx.translate === 'function' &&
          typeof ctx.rotate === 'function' &&
          typeof ctx.restore === 'function'
        ) {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          if (typeof ctx.fillRect === 'function') {
            ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          }
          ctx.restore();
        } else if (typeof ctx.fillRect === 'function') {
          ctx.fillRect(p.x, p.y, p.w, p.h);
        }
      }

      if (frame < 110 && anyVisible) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        if (typeof ctx.clearRect === 'function') {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
        setConfettiActive(false);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      if (rafId && typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [confettiActive]);

  const handlePlaySfx = (id: AprilFoolsSfxId, blurb: string) => {
    playAprilFoolsSfx(id, muted);
    setLastSfxBlurb(blurb);
    onShowToast(muted ? `[Muted] ${blurb}` : blurb);
  };

  const handleUpdateRemaining = (id: string, nextRemaining: number) => {
    const target = items.find((item) => item.id === id);
    if (!target) return;
    const clamped = Math.max(0, Math.min(target.cost, Math.round(nextRemaining)));
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, remaining: clamped } : item))
    );
    if (clamped === 0 && target.remaining > 0) {
      playAprilFoolsSfx('stamp', muted);
      playAprilFoolsSfx('kaching', muted);
    }
  };

  const handleSlash25k = (id: string) => {
    const target = items.find((item) => item.id === id);
    if (!target || target.remaining === 0) return;
    const slashStep = target.cost >= 1_000_000 ? 250_000 : 25_000;
    const nextVal = Math.max(0, target.remaining - slashStep);
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, remaining: nextVal } : item))
    );
    if (nextVal === 0) {
      playAprilFoolsSfx('stamp', muted);
      playAprilFoolsSfx('kaching', muted);
      onShowToast(`REALLOCATED: ${target.title}!`);
    } else {
      playAprilFoolsSfx('whistle', muted);
    }
  };

  const handleToggleItemUnfunded = (id: string) => {
    const target = items.find((item) => item.id === id);
    if (!target) return;
    if (target.remaining === 0) {
      setItems((prev) =>
        prev.map((item) => (item.id === id ? { ...item, remaining: item.cost } : item))
      );
      playAprilFoolsSfx('whistle', muted);
      onShowToast(`Restored "${target.title}" to Valley ledger.`);
      return;
    }
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, remaining: 0 } : item))
    );
    playAprilFoolsSfx('stamp', muted);
    playAprilFoolsSfx('kaching', muted);
    onShowToast(`REALLOCATED: ${target.title}!`);
  };

  const handleUnfundAll = () => {
    setItems((prev) => prev.map((item) => ({ ...item, remaining: 0 })));
    playAprilFoolsSfx('airhorn', muted);
    triggerConfetti();
    onShowToast('100% EAST VALLEY ACCOUNTABILITY! Full $65M ledger reallocated!');
  };

  const handleResetBudget = () => {
    setItems(buildInitialBudget());
    setConfettiActive(false);
    setCustomError(null);
    playAprilFoolsSfx('whistle', muted);
    onShowToast('East Valley conduct & expense ledger reset to $65,000,000.');
  };

  const handleAddCustomBoondoggle = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = customTitle.trim();
    const numericCost = Number(customCost);

    if (!trimmedTitle) {
      setCustomError('Enter an East Valley expense or conduct line item first (e.g. Overtime Overrun).');
      return;
    }
    if (!Number.isFinite(numericCost) || numericCost <= 0) {
      setCustomError('Enter a valid positive dollar cost.');
      return;
    }

    const sanitizedCost = Math.max(1_000, Math.min(250_000_000, Math.round(numericCost)));
    const newEntry: BudgetEntry = {
      id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      city: 'East Valley',
      title: trimmedTitle,
      department: 'Resident-Submitted Valley Audit Line',
      cost: sanitizedCost,
      remaining: sanitizedCost,
      emoji: '🧾',
      pitch:
        'Flagged by an East Valley taxpayer for reallocation into Phoenix, Mesa, Tempe, and Chandler schools, cooling centers, and mobile crisis response.',
      satireTag: 'Custom Valley Audit',
      isCustom: true,
    };

    setItems((prev) => [newEntry, ...prev]);
    setCustomTitle('');
    setCustomCost('250000');
    setCustomError(null);
    playAprilFoolsSfx('stamp', muted);
    onShowToast(`Added "${trimmedTitle}" (${formatMoney(sanitizedCost)}) to the Valley audit!`);
  };

  const handleToggleTranslation = (id: string) => {
    setDecodedMap((prev) => ({ ...prev, [id]: !prev[id] }));
    playAprilFoolsSfx('stamp', muted);
  };

  const handleSpinWheel = () => {
    const count = WHEEL_OUTCOMES.length;
    const randomStep = 1 + Math.floor(Math.random() * (count - 1));
    const nextIdx = (wheelOutcomeIdx + randomStep) % count;
    const sliceDeg = 360 / count;
    const currentMod = ((wheelRotation % 360) + 360) % 360;
    const targetMod = (360 - nextIdx * sliceDeg) % 360;
    const deltaMod = (targetMod - currentMod + 360) % 360;
    const nextRot = wheelRotation + 1440 + deltaMod;

    setWheelOutcomeIdx(nextIdx);
    setWheelRotation(nextRot);
    setSpinCount((n) => n + 1);
    playAprilFoolsSfx('whistle', muted);
  };

  const handleDownloadPngReceipt = () => {
    if (typeof document === 'undefined') {
      onShowToast('PNG export is only available in browser sessions.');
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 1100;
    const ctx = typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
    if (!ctx) {
      onShowToast('Canvas PNG export is unavailable on this device.');
      return;
    }

    try {
      // Neo-brutalist card backdrop
      ctx.fillStyle = '#a3e635';
      ctx.fillRect(0, 0, 800, 1100);

      // Offset shadow + border + thermal paper sheet
      ctx.fillStyle = '#020617';
      ctx.fillRect(46, 46, 720, 1020);
      ctx.fillStyle = '#020617';
      ctx.fillRect(34, 34, 720, 1020);
      ctx.fillStyle = '#fefce8';
      ctx.fillRect(42, 42, 704, 1004);

      // Top dark banner
      ctx.fillStyle = '#020617';
      ctx.fillRect(42, 42, 704, 146);

      // Hazard bar divider
      for (let x = 42; x < 746; x += 32) {
        ctx.fillStyle = ((x - 42) / 32) % 2 === 0 ? '#fbbf24' : '#1e293b';
        ctx.fillRect(x, 188, Math.min(32, 746 - x), 16);
      }

      // Header typography
      ctx.fillStyle = '#bef264';
      ctx.font = 'bold 28px monospace';
      ctx.fillText('DFTP · EAST VALLEY AUDIT HQ', 70, 96);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 19px monospace';
      ctx.fillText('PHOENIX · MESA · TEMPE · CHANDLER LEDGER', 70, 134);

      ctx.fillStyle = '#fde047';
      ctx.font = '15px monospace';
      ctx.fillText(`ISSUED: ${new Date().toLocaleDateString('en-US')} · AZ CONDUCT & EXPENSE RECEIPT`, 70, 166);

      // Taxpayer details
      const cleanAlias = (alias.trim().slice(0, 42) || 'EAST VALLEY TAXPAYER').toUpperCase();
      ctx.fillStyle = '#020617';
      ctx.font = 'bold 18px monospace';
      ctx.fillText(`RESIDENT ALIAS : ${cleanAlias}`, 70, 252);
      ctx.fillText(`LINES AUDITED  : ${unFundedCount} / ${items.length} (${displayPct}%)`, 70, 286);
      ctx.fillText(`CUSTOM ENTRIES : ${customItemsAdded} SUBMITTED`, 70, 320);

      // Highlighted total box
      ctx.fillStyle = '#ecfccb';
      ctx.fillRect(70, 350, 648, 128);
      if (typeof ctx.strokeRect === 'function') {
        ctx.strokeStyle = '#020617';
        ctx.lineWidth = 3;
        ctx.strokeRect(70, 350, 648, 128);
      }
      ctx.fillStyle = '#3f6212';
      ctx.font = 'bold 16px monospace';
      ctx.fillText('TOTAL VALLEY CONDUCT & EXPENSE LEDGER REALLOCATED', 92, 384);
      ctx.fillStyle = '#020617';
      ctx.font = 'bold 46px monospace';
      ctx.fillText(formatMoney(savedDollars), 92, 438);
      ctx.font = 'bold 16px monospace';
      ctx.fillText(`TIER: ${milestoneTier.badge} ${milestoneTier.label}`, 92, 466);

      // Community yield lines
      ctx.fillStyle = '#020617';
      ctx.font = 'bold 20px monospace';
      ctx.fillText('EAST VALLEY REINVESTMENT EQUIVALENT:', 70, 528);

      ctx.font = '18px monospace';
      const yieldLines = [
        `• Heat-Relief Cooling Centers (@$150k): ${yieldSummary.coolingCenters.toLocaleString('en-US')}`,
        `• Valley Public Teachers (@$65k)      : ${yieldSummary.valleyTeachers.toLocaleString('en-US')}`,
        `• Mobile Crisis Teams (@$250k)        : ${yieldSummary.crisisTeams.toLocaleString('en-US')}`,
        `• Neighborhood Library Seasons (@$12k): ${yieldSummary.librarySeasons.toLocaleString('en-US')}`,
      ];
      yieldLines.forEach((line, idx) => {
        ctx.fillText(line, 74, 568 + idx * 36);
      });

      // Rubber stamp box
      const seed = Math.abs(savedDollars + unFundedCount * 17 + customItemsAdded * 31);
      const stampText = RUBBER_STAMPS[seed % RUBBER_STAMPS.length];

      if (
        typeof ctx.save === 'function' &&
        typeof ctx.translate === 'function' &&
        typeof ctx.rotate === 'function' &&
        typeof ctx.restore === 'function'
      ) {
        ctx.save();
        ctx.translate(490, 795);
        ctx.rotate(-0.1);
        ctx.fillStyle = '#dc2626';
        if (typeof ctx.strokeRect === 'function') {
          ctx.strokeStyle = '#dc2626';
          ctx.lineWidth = 4;
          ctx.strokeRect(-200, -34, 400, 68);
        }
        ctx.font = 'bold 22px monospace';
        ctx.fillText('AUDITED!', -180, -4);
        ctx.font = 'bold 13px monospace';
        ctx.fillText(stampText.slice(0, 32), -180, 20);
        ctx.restore();
      } else {
        ctx.fillStyle = '#dc2626';
        ctx.font = 'bold 24px monospace';
        ctx.fillText(`[STAMP: ${stampText}]`, 70, 780);
      }

      // Constitutional note footer
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(70, 880, 648, 126);
      ctx.fillStyle = '#bef264';
      ctx.font = 'bold 16px monospace';
      ctx.fillText('EAST VALLEY AUDIT · KNOW YOUR RIGHTS OFFLINE 24/7', 92, 916);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '14px monospace';
      const noteLines = wrapLines(
        'Arizona A.R.S. 13-2412 & 4th/5th Amendments: Never consent to searches, ask if you are free to leave, and invoke silence + counsel aloud.',
        68
      );
      noteLines.slice(0, 3).forEach((line, idx) => {
        ctx.fillText(line, 92, 948 + idx * 22);
      });

      const dataUrl = typeof canvas.toDataURL === 'function' ? canvas.toDataURL('image/png') : '';
      if (!dataUrl) {
        onShowToast('Unable to encode PNG receipt on this browser.');
        return;
      }

      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = 'dftp-valley-audit-receipt.png';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      playAprilFoolsSfx('kaching', muted);
      onShowToast('Downloaded dftp-valley-audit-receipt.png!');
    } catch {
      onShowToast('Unable to export PNG receipt in this environment.');
    }
  };

  const activeWheelOutcome = WHEEL_OUTCOMES[wheelOutcomeIdx] || WHEEL_OUTCOMES[0];
  const currentHeadline =
    NEWS_TICKER_HEADLINES[headlineIdx % NEWS_TICKER_HEADLINES.length] || '';

  const cardSurface = highContrast
    ? 'bg-neutral-950 text-yellow-200'
    : 'bg-white text-slate-950';
  const subtleText = highContrast ? 'text-yellow-100/90' : 'text-slate-700';

  return (
    <div className="min-w-0 max-w-full overflow-x-hidden space-y-6">
      {/* Confetti overlay canvas (pointer-events-none, guarded against reduced motion & SSR) */}
      {confettiActive && (
        <canvas
          ref={confettiCanvasRef}
          aria-hidden="true"
          className="fixed inset-0 z-50 pointer-events-none w-full h-full"
        />
      )}

      {/* 1. Poster Hero + News Ticker + Comedy Soundboard */}
      <section
        data-testid="af-soundboard"
        className={`af-card rounded-2xl overflow-hidden ${
          highContrast ? 'bg-black text-yellow-300' : 'bg-lime-300 text-slate-950'
        }`}
      >
        <div className="af-hazard-bar h-3.5 w-full border-b-2 border-slate-950 dark:border-yellow-400" />

        <div className="p-4 sm:p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
            <div className="space-y-2 min-w-0">
              <div className="inline-flex flex-wrap items-center gap-2">
                <span
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-black uppercase tracking-wider border-2 ${
                    highContrast
                      ? 'bg-yellow-400 text-black border-yellow-400'
                      : 'bg-slate-950 text-lime-300 border-slate-950'
                  }`}
                >
                  EAST VALLEY HIDDEN AUDIT
                </span>
                <span
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-black uppercase tracking-wider border-2 ${
                    highContrast
                      ? 'bg-neutral-900 text-yellow-200 border-yellow-400'
                      : 'bg-amber-300 text-slate-950 border-slate-950'
                  }`}
                >
                  PHOENIX · MESA · TEMPE · CHANDLER
                </span>
              </div>

              <h1
                id="april-fools-heading"
                className="text-2xl sm:text-4xl font-black tracking-tight uppercase leading-[1.08] text-balance"
              >
                DE FUND THE POLICE™ · EAST VALLEY CONDUCT &amp; EXPENSE AUDIT
              </h1>

              <p
                className={`text-sm sm:text-base font-semibold leading-snug max-w-3xl ${
                  highContrast ? 'text-yellow-100' : 'text-slate-900'
                }`}
              >
                Track publicly documented police misconduct payouts, DOJ probe costs, and budget
                overtime pressures across Phoenix, Mesa, Tempe, and Chandler — and see what those
                taxpayer dollars could fund in Valley heat relief, schools, and crisis care instead.
              </p>
            </div>

            <button
              type="button"
              data-testid="af-sfx-mute-btn"
              aria-pressed={muted}
              onClick={() => {
                const next = !muted;
                setMuted(next);
                onShowToast(next ? 'Comedy SFX muted.' : 'Comedy SFX unmuted!');
              }}
              className={`min-h-[40px] shrink-0 inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl text-xs font-extrabold border-2 transition-transform active:translate-x-[1px] active:translate-y-[1px] ${
                muted
                  ? highContrast
                    ? 'bg-neutral-900 text-yellow-300 border-yellow-400'
                    : 'bg-white text-slate-900 border-slate-950 shadow-[2px_2px_0px_#020617]'
                  : highContrast
                    ? 'bg-yellow-400 text-black border-yellow-400'
                    : 'bg-slate-950 text-lime-300 border-slate-950 shadow-[2px_2px_0px_#020617]'
              }`}
            >
              {muted ? (
                <VolumeX className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>{muted ? 'SFX Muted (Unmute)' : 'SFX Live (Mute)'}</span>
            </button>
          </div>

          {/* News Ticker */}
          <div
            className={`rounded-xl border-2 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              highContrast
                ? 'bg-neutral-950 border-yellow-400 text-yellow-200'
                : 'bg-slate-950 border-slate-950 text-amber-300'
            }`}
          >
            <div className="flex items-start sm:items-center gap-2.5 min-w-0">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-black uppercase tracking-wider shrink-0">
                <Newspaper className="w-3 h-3 shrink-0" aria-hidden="true" />
                Wire {headlineIdx + 1}/{NEWS_TICKER_HEADLINES.length}
              </span>
              <p className="text-xs sm:text-sm font-bold leading-snug break-words min-w-0">
                {currentHeadline}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setHeadlineIdx((prev) => (prev + 1) % NEWS_TICKER_HEADLINES.length)
              }
              className={`min-h-[40px] shrink-0 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold border-2 transition-colors ${
                highContrast
                  ? 'bg-yellow-400 text-black border-yellow-400 hover:bg-yellow-300'
                  : 'bg-amber-300 text-slate-950 border-amber-200 hover:bg-amber-200'
              }`}
            >
              <span>Next Headline</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </button>
          </div>

          {/* Comedy Soundboard */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-black uppercase tracking-wider">
                Civic Audit Soundboard (Web Audio Synth)
              </span>
              <span
                className={`text-xs font-semibold ${
                  highContrast ? 'text-yellow-100' : 'text-slate-900'
                }`}
              >
                {lastSfxBlurb}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              {SOUNDBOARD_ITEMS.map((sfx) => (
                <button
                  key={sfx.id}
                  type="button"
                  data-testid={`af-sfx-${sfx.id}`}
                  onClick={() => handlePlaySfx(sfx.id, sfx.blurb)}
                  className={`min-h-[44px] w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-extrabold border-2 text-left transition-transform active:translate-x-[1px] active:translate-y-[1px] ${
                    highContrast
                      ? 'bg-neutral-900 text-yellow-300 border-yellow-400 hover:bg-neutral-800'
                      : 'bg-white text-slate-950 border-slate-950 hover:bg-amber-100 shadow-[3px_3px_0px_#020617]'
                  }`}
                >
                  <span aria-hidden="true" className="text-base leading-none shrink-0">
                    {sfx.emoji}
                  </span>
                  <span className="leading-tight break-words">{sfx.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 2. Live Municipal Treasury Odometer & Split Meter */}
      <section
        data-testid="af-odometer-card"
        className={`af-card rounded-2xl p-4 sm:p-6 space-y-5 ${cardSurface}`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`text-xs font-black uppercase tracking-wider ${
                  highContrast ? 'text-yellow-300' : 'text-slate-600'
                }`}
              >
                East Valley Taxpayer Ledger Odometer
              </span>
              <span
                data-testid="af-milestone-badge"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-black border-2 ${
                  highContrast
                    ? 'bg-yellow-400 text-black border-yellow-400'
                    : 'bg-lime-300 text-slate-950 border-slate-950'
                }`}
              >
                <span aria-hidden="true">{milestoneTier.badge}</span>
                <span>{milestoneTier.label}</span>
              </span>
            </div>

            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <div className="text-3xl sm:text-5xl font-black font-mono tabular-nums tracking-tight">
                {formatMoney(savedDollars)}
              </div>
              <div className={`text-sm sm:text-base font-extrabold tabular-nums ${subtleText}`}>
                reallocated of {formatMoney(totalBudget)} ({displayPct}%)
              </div>
            </div>

            <p className={`text-xs sm:text-sm font-semibold ${subtleText}`}>
              {milestoneTier.quip}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              data-testid="af-unfund-all-btn"
              onClick={handleUnfundAll}
              className={`min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-black border-2 transition-transform active:translate-x-[1px] active:translate-y-[1px] ${
                highContrast
                  ? 'bg-yellow-400 text-black border-yellow-400 hover:bg-yellow-300'
                  : 'bg-lime-400 text-slate-950 border-slate-950 hover:bg-lime-300 shadow-[3px_3px_0px_#020617]'
              }`}
            >
              <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Reallocate All!</span>
            </button>

            <button
              type="button"
              data-testid="af-reset-budget-btn"
              onClick={handleResetBudget}
              className={`min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold border-2 transition-transform active:translate-x-[1px] active:translate-y-[1px] ${
                highContrast
                  ? 'bg-neutral-900 text-yellow-300 border-yellow-400 hover:bg-neutral-800'
                  : 'bg-slate-100 text-slate-950 border-slate-950 hover:bg-slate-200 shadow-[3px_3px_0px_#020617]'
              }`}
            >
              <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Reset Ledger</span>
            </button>
          </div>
        </div>

        {/* Stacked Split Progress Meter */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold tabular-nums">
            <span>
              Unchecked Liability &amp; Overtime Tab: {formatMoney(remainingDollars)} ({remainingPct}%)
            </span>
            <span>
              East Valley Community Fund: {formatMoney(savedDollars)} ({displayPct}%)
            </span>
          </div>
          <div
            role="progressbar"
            aria-label="East Valley budget reallocation meter"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={displayPct}
            className="w-full h-7 rounded-xl border-2 border-slate-950 dark:border-yellow-400 overflow-hidden flex bg-slate-900"
          >
            <div
              className="af-hazard-bar h-full transition-all duration-300"
              style={{ width: `${remainingPct}%` }}
            />
            <div
              className={`h-full transition-all duration-300 ${
                highContrast ? 'bg-yellow-400' : 'bg-lime-400'
              }`}
              style={{ width: `${displayPct}%` }}
            />
          </div>
        </div>

        {/* Real-time Community Yield Cards */}
        <div className="space-y-2">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              {
                emoji: '❄️',
                label: 'Cooling Centers (@ $150k)',
                value: yieldSummary.coolingCenters,
              },
              {
                emoji: '🍎',
                label: 'Valley Teachers (@ $65k)',
                value: yieldSummary.valleyTeachers,
              },
              {
                emoji: '🩺',
                label: 'Crisis Teams (@ $250k)',
                value: yieldSummary.crisisTeams,
              },
              {
                emoji: '📚',
                label: 'Library Seasons (@ $12k)',
                value: yieldSummary.librarySeasons,
              },
            ].map((stat) => (
              <div
                key={stat.label}
                className={`rounded-xl border-2 p-3 ${
                  highContrast
                    ? 'bg-black border-yellow-400 text-yellow-200'
                    : 'bg-amber-50 border-slate-950 text-slate-950'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-extrabold">
                  <span aria-hidden="true">{stat.emoji}</span>
                  <span className="truncate">{stat.label}</span>
                </div>
                <div className="mt-1 text-2xl font-black font-mono tabular-nums">
                  {stat.value.toLocaleString('en-US')}
                </div>
              </div>
            ))}
          </div>
          <p className={`text-xs font-bold ${subtleText}`}>
            {yieldSummary.headlineSummary}
          </p>
        </div>
      </section>

      {/* 3. Interactive Line-Item Un-Funder Grid + Custom Boondoggle Adder */}
      <section data-testid="af-line-items" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight uppercase">
              Phoenix · Mesa · Tempe · Chandler Ledger ({unFundedCount}/{items.length} Audited)
            </h2>
            <p className={`text-xs sm:text-sm font-semibold ${subtleText}`}>
              Slide any Valley conduct settlement, DOJ probe cost, or overtime line item to see the
              direct community reinvestment tradeoff.
            </p>
          </div>
        </div>

        {/* Custom Expense Line-Item Form */}
        <form
          data-testid="af-custom-form"
          onSubmit={handleAddCustomBoondoggle}
          className={`af-card rounded-2xl p-4 space-y-3 ${
            highContrast ? 'bg-neutral-950 text-yellow-200' : 'bg-amber-100 text-slate-950'
          }`}
        >
          <div className="text-xs font-black uppercase tracking-wider flex items-center gap-1.5">
            <PlusCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Log Another Phoenix, Mesa, Tempe or Chandler Expense Item</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[1fr_170px_auto] gap-3 items-end">
            <div className="min-w-0">
              <label
                htmlFor="af-custom-title"
                className="block text-xs font-extrabold mb-1"
              >
                Valley Expense or Conduct Line Item
              </label>
              <input
                id="af-custom-title"
                type="text"
                value={customTitle}
                onChange={(e) => {
                  setCustomTitle(e.target.value);
                  if (customError) setCustomError(null);
                }}
                placeholder="e.g. Mesa PD Overtime Overrun or Tempe Legal Settlement"
                className={`w-full min-h-[44px] px-3 py-2 rounded-xl border-2 text-sm font-bold focus:outline-none focus:ring-2 ${
                  highContrast
                    ? 'bg-black border-yellow-400 text-yellow-200 placeholder:text-yellow-500/70 focus:ring-yellow-300'
                    : 'bg-white border-slate-950 text-slate-950 placeholder:text-slate-400 focus:ring-blue-600'
                }`}
              />
            </div>

            <div>
              <label
                htmlFor="af-custom-cost"
                className="block text-xs font-extrabold mb-1"
              >
                Taxpayer Cost ($)
              </label>
              <input
                id="af-custom-cost"
                type="number"
                min={1000}
                step={1000}
                value={customCost}
                onChange={(e) => {
                  setCustomCost(e.target.value);
                  if (customError) setCustomError(null);
                }}
                className={`w-full min-h-[44px] px-3 py-2 rounded-xl border-2 text-sm font-mono font-bold tabular-nums focus:outline-none focus:ring-2 ${
                  highContrast
                    ? 'bg-black border-yellow-400 text-yellow-200 focus:ring-yellow-300'
                    : 'bg-white border-slate-950 text-slate-950 focus:ring-blue-600'
                }`}
              />
            </div>

            <button
              type="submit"
              className={`min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-black border-2 whitespace-nowrap transition-transform active:translate-x-[1px] active:translate-y-[1px] ${
                highContrast
                  ? 'bg-yellow-400 text-black border-yellow-400 hover:bg-yellow-300'
                  : 'bg-slate-950 text-lime-300 border-slate-950 hover:bg-slate-800 shadow-[3px_3px_0px_#020617]'
              }`}
            >
              Add Line Item
            </button>
          </div>

          {customError && (
            <div
              role="alert"
              className={`text-xs font-extrabold px-3 py-2 rounded-lg border ${
                highContrast
                  ? 'bg-red-950 border-yellow-400 text-yellow-200'
                  : 'bg-rose-50 border-rose-500 text-rose-800'
              }`}
            >
              {customError}
            </div>
          )}
        </form>

        {/* Line-item cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((item) => {
            const isUnfunded = item.remaining === 0;
            const itemSaved = item.cost - item.remaining;
            const itemYield = computeCommunityYield(itemSaved > 0 ? itemSaved : item.cost);
            const sliderStep = item.cost < 5000 ? 1 : 1000;

            return (
              <article
                key={item.id}
                data-testid={`af-line-card-${item.id}`}
                className={`af-card relative overflow-hidden rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4 ${cardSurface}`}
              >
                {/* Crimson AUDITED! Slam Stamp */}
                {isUnfunded && (
                  <div
                    aria-label="Item stamped AUDITED"
                    className="af-stamp-badge pointer-events-none select-none absolute top-4 right-4 z-10 px-3 py-1 rounded-lg border-4 border-rose-600 bg-rose-600/95 text-white font-black text-sm sm:text-base tracking-widest uppercase shadow-md"
                  >
                    AUDITED!
                  </div>
                )}

                <div className="space-y-2.5 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="inline-flex flex-wrap items-center gap-1.5 min-w-0">
                      <span aria-hidden="true" className="text-2xl leading-none shrink-0">
                        {item.emoji}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider border ${
                          highContrast
                            ? 'bg-neutral-900 border-yellow-400 text-yellow-300'
                            : 'bg-slate-100 border-slate-950 text-slate-900'
                        }`}
                      >
                        {item.satireTag}
                      </span>
                    </div>
                  </div>

                  <div>
                    <div
                      className={`text-[11px] font-extrabold uppercase tracking-wider ${
                        highContrast ? 'text-yellow-300' : 'text-slate-600'
                      }`}
                    >
                      {item.department}
                    </div>
                    <h3 className="text-base sm:text-lg font-black leading-snug mt-0.5 break-words">
                      {item.title}
                    </h3>
                  </div>

                  <p className={`text-xs sm:text-sm leading-relaxed ${subtleText}`}>
                    {item.pitch}
                  </p>
                </div>

                <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-yellow-400/30">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 tabular-nums">
                    <div>
                      <span className="text-xs font-extrabold uppercase opacity-75">
                        Remaining:{' '}
                      </span>
                      <span className="text-lg sm:text-xl font-black font-mono">
                        {formatMoney(item.remaining)}
                      </span>
                    </div>
                    <div className="text-xs font-extrabold">
                      Original: {formatMoney(item.cost)} · Slashed: {formatMoney(itemSaved)}
                    </div>
                  </div>

                  <div>
                    <input
                      type="range"
                      min={0}
                      max={item.cost}
                      step={sliderStep}
                      value={item.remaining}
                      aria-label={`Remaining budget for ${item.title}`}
                      onChange={(e) =>
                        handleUpdateRemaining(item.id, Number(e.target.value))
                      }
                      className="w-full min-h-[44px] accent-lime-500 cursor-pointer"
                    />
                  </div>

                  {/* Unit conversion summary */}
                  <div
                    className={`rounded-xl px-3 py-2 text-xs font-bold border ${
                      isUnfunded
                        ? highContrast
                          ? 'bg-black border-yellow-400 text-yellow-300'
                          : 'bg-lime-100 border-lime-500 text-slate-950'
                        : highContrast
                          ? 'bg-neutral-900 border-yellow-400/40 text-yellow-200'
                          : 'bg-slate-50 border-slate-300 text-slate-700'
                    }`}
                  >
                    {itemSaved > 0
                      ? `Reallocated: ${itemYield.valleyTeachers.toLocaleString('en-US')} Valley teacher salaries or ${itemYield.coolingCenters.toLocaleString('en-US')} heat-relief cooling centers.`
                      : `Reallocating this funds ${itemYield.valleyTeachers.toLocaleString('en-US')} Valley teacher salaries or ${itemYield.crisisTeams.toLocaleString('en-US')} mobile crisis teams.`}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={isUnfunded}
                      onClick={() => handleSlash25k(item.id)}
                      className={`min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-extrabold border-2 transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
                        highContrast
                          ? 'bg-neutral-900 text-yellow-300 border-yellow-400 hover:bg-neutral-800'
                          : 'bg-amber-200 text-slate-950 border-slate-950 hover:bg-amber-300'
                      }`}
                    >
                      <Scissors className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{item.cost >= 1_000_000 ? '-$250k' : '-$25k'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleItemUnfunded(item.id)}
                      className={`min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-black border-2 transition-colors ${
                        isUnfunded
                          ? highContrast
                            ? 'bg-neutral-900 text-yellow-300 border-yellow-400 hover:bg-neutral-800'
                            : 'bg-white text-slate-950 border-slate-950 hover:bg-slate-100'
                          : highContrast
                            ? 'bg-yellow-400 text-black border-yellow-400 hover:bg-yellow-300'
                            : 'bg-rose-600 text-white border-slate-950 hover:bg-rose-700'
                      }`}
                    >
                      <span>{isUnfunded ? 'Restore Item' : 'Reallocate Entire Line'}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* 4. Press Release vs. Unfiltered Reality Translator */}
      <section data-testid="af-translator" className="space-y-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black tracking-tight uppercase">
            East Valley City Hall Spin vs. Public Record Translator
          </h2>
          <p className={`text-xs sm:text-sm font-semibold ${subtleText}`}>
            Tap “Decode Spin” on Phoenix, Mesa, Tempe, and Chandler press statements to view the
            underlying settlement and budget numbers.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {PRESS_TRANSLATIONS.map((entry, idx) => {
            const isDecoded = Boolean(decodedMap[entry.id]);
            return (
              <article
                key={entry.id}
                className={`af-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4 ${
                  isDecoded
                    ? highContrast
                      ? 'bg-black text-yellow-300'
                      : 'bg-lime-100 text-slate-950'
                    : cardSurface
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-black uppercase tracking-wider">
                      {entry.dept}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-black border ${
                        highContrast
                          ? 'bg-neutral-900 border-yellow-400 text-yellow-300'
                          : 'bg-amber-200 border-slate-950 text-slate-950'
                      }`}
                    >
                      {entry.absurdityRating}
                    </span>
                  </div>

                  <div
                    className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${
                      isDecoded
                        ? 'bg-rose-600 text-white'
                        : highContrast
                          ? 'bg-yellow-400 text-black'
                          : 'bg-slate-950 text-white'
                    }`}
                  >
                    {isDecoded ? 'Unfiltered Civic Reality' : 'Official PR Spin'}
                  </div>

                  <p className="text-sm sm:text-base font-bold leading-relaxed">
                    “{isDecoded ? entry.unfilteredReality : entry.officialSpin}”
                  </p>
                </div>

                <button
                  type="button"
                  data-testid={`af-translate-btn-${idx}`}
                  aria-pressed={isDecoded}
                  onClick={() => handleToggleTranslation(entry.id)}
                  className={`min-h-[44px] w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-black border-2 transition-colors ${
                    isDecoded
                      ? highContrast
                        ? 'bg-neutral-900 text-yellow-300 border-yellow-400 hover:bg-neutral-800'
                        : 'bg-white text-slate-950 border-slate-950 hover:bg-slate-100'
                      : highContrast
                        ? 'bg-yellow-400 text-black border-yellow-400 hover:bg-yellow-300'
                        : 'bg-slate-950 text-lime-300 border-slate-950 hover:bg-slate-800'
                  }`}
                >
                  <span>{isDecoded ? 'Show Official Spin' : 'Decode Spin'}</span>
                </button>
              </article>
            );
          })}
        </div>
      </section>

      {/* 5. "Why Did I Get Pulled Over?" Parody Wheel */}
      <section
        data-testid="af-wheel-section"
        className={`af-card rounded-2xl p-4 sm:p-6 space-y-5 ${cardSurface}`}
      >
        <div className="space-y-1">
          <h2 className="text-xl sm:text-2xl font-black tracking-tight uppercase">
            East Valley Pretext-Stop Reality Wheel (PHX · Mesa · Tempe · Chandler)
          </h2>
          <p className={`text-xs sm:text-sm font-semibold ${subtleText}`}>
            Spin for common Valley roadside and doorstep scenarios paired with exact Arizona
            statutes and U.S. Constitutional protections.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6 items-center">
          <div className="flex flex-col items-center gap-4">
            {/* Wheel + top needle */}
            <div className="relative w-full max-w-[300px] aspect-square flex items-center justify-center overflow-hidden p-2">
              {/* Top needle pointer */}
              <div
                aria-hidden="true"
                className="absolute top-0 left-1/2 -translate-x-1/2 z-20 w-0 h-0 border-l-[12px] border-r-[12px] border-t-[22px] border-l-transparent border-r-transparent border-t-rose-600 drop-shadow-[0_2px_0_#020617]"
              />

              <svg
                viewBox="0 0 300 300"
                className="w-full h-full drop-shadow-[0_4px_0_#020617]"
                role="img"
                aria-label="Why Did I Get Pulled Over 8-slice parody wheel"
                style={{
                  transform: `rotate(${wheelRotation}deg)`,
                  transition: 'transform 3.2s cubic-bezier(0.12, 0.8, 0.2, 1)',
                }}
              >
                <circle cx="150" cy="150" r="144" fill="#020617" />
                {WHEEL_OUTCOMES.map((outcome, idx) => {
                  const sliceAngle = 360 / WHEEL_OUTCOMES.length;
                  const startDeg = idx * sliceAngle - sliceAngle / 2 - 90;
                  const endDeg = idx * sliceAngle + sliceAngle / 2 - 90;
                  const startRad = (startDeg * Math.PI) / 180;
                  const endRad = (endDeg * Math.PI) / 180;
                  const r = 138;
                  const x1 = 150 + r * Math.cos(startRad);
                  const y1 = 150 + r * Math.sin(startRad);
                  const x2 = 150 + r * Math.cos(endRad);
                  const y2 = 150 + r * Math.sin(endRad);
                  const pathD = `M 150 150 L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;
                  const midDeg = idx * sliceAngle - 90;
                  const lines = splitWheelLabel(outcome.label);

                  return (
                    <g key={outcome.id}>
                      <path
                        d={pathD}
                        fill={outcome.color}
                        stroke="#020617"
                        strokeWidth="2.5"
                      />
                      <g transform={`rotate(${midDeg}, 150, 150)`}>
                        <text
                          x="236"
                          y="150"
                          fill="#020617"
                          fontSize="8.5"
                          fontWeight="800"
                          textAnchor="middle"
                          dominantBaseline="middle"
                        >
                          {lines.length === 1 ? (
                            lines[0]
                          ) : (
                            <>
                              <tspan x="236" dy="-4">
                                {lines[0]}
                              </tspan>
                              <tspan x="236" dy="11">
                                {lines[1]}
                              </tspan>
                            </>
                          )}
                        </text>
                      </g>
                    </g>
                  );
                })}
                <circle
                  cx="150"
                  cy="150"
                  r="30"
                  fill="#020617"
                  stroke="#f8fafc"
                  strokeWidth="3"
                />
                <text
                  x="150"
                  y="153"
                  fill="#bef264"
                  fontSize="11"
                  fontWeight="900"
                  textAnchor="middle"
                >
                  DFTP
                </text>
              </svg>
            </div>

            <button
              type="button"
              data-testid="af-wheel-spin-btn"
              onClick={handleSpinWheel}
              className={`min-h-[48px] w-full max-w-[300px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-black uppercase tracking-wide border-2 transition-transform active:translate-x-[1px] active:translate-y-[1px] ${
                highContrast
                  ? 'bg-yellow-400 text-black border-yellow-400 hover:bg-yellow-300'
                  : 'bg-lime-400 text-slate-950 border-slate-950 hover:bg-lime-300 shadow-[4px_4px_0px_#020617]'
              }`}
            >
              <span>Spin The Wheel</span>
            </button>
          </div>

          {/* Live Wheel Result Card */}
          <div
            data-testid="af-wheel-result"
            aria-live="polite"
            className={`rounded-2xl border-2 p-4 sm:p-5 space-y-3.5 ${
              highContrast
                ? 'bg-black border-yellow-400 text-yellow-200'
                : 'bg-amber-50 border-slate-950 text-slate-950'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className="px-2.5 py-1 rounded-lg text-xs font-black uppercase border-2 border-slate-950 text-slate-950"
                style={{ backgroundColor: activeWheelOutcome.color }}
              >
                {activeWheelOutcome.label}
              </span>
              <span className="text-xs font-mono font-bold opacity-80">
                {spinCount > 0 ? `Spin #${spinCount}` : 'Ready to Spin'}
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-black uppercase tracking-wider opacity-75">
                Common Valley Stop Scenario
              </div>
              <p className="text-base sm:text-lg font-black leading-snug">
                {activeWheelOutcome.excuse}
              </p>
              <p className={`text-xs sm:text-sm font-bold ${subtleText}`}>
                {activeWheelOutcome.realityCheck}
              </p>
            </div>

            <div
              className={`rounded-xl border-2 p-3.5 space-y-2 ${
                highContrast
                  ? 'bg-neutral-950 border-yellow-400 text-yellow-200'
                  : 'bg-blue-50 border-blue-900 text-slate-950'
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-blue-800 dark:text-yellow-300">
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Real Constitutional Footnote</span>
              </div>
              <p className="text-xs sm:text-sm font-semibold leading-relaxed">
                {activeWheelOutcome.seriousNote}
              </p>
              <button
                type="button"
                onClick={() => onSelectTab('questioning')}
                className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold border-2 transition-colors ${
                  highContrast
                    ? 'bg-yellow-400 text-black border-yellow-400 hover:bg-yellow-300'
                    : 'bg-blue-700 text-white border-blue-950 hover:bg-blue-800'
                }`}
              >
                <span>Open Real Know-Your-Rights Cards</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Official Taxpayer Un-Receipt & Canvas PNG Exporter */}
      <section
        data-testid="af-receipt-studio"
        className={`af-card rounded-2xl p-4 sm:p-6 space-y-4 ${cardSurface}`}
      >
        <div className="space-y-1">
          <h2 className="text-xl sm:text-2xl font-black tracking-tight uppercase">
            East Valley Taxpayer Accountability Receipt Studio
          </h2>
          <p className={`text-xs sm:text-sm font-semibold ${subtleText}`}>
            Personalize your Phoenix / Mesa / Tempe / Chandler audit summary, copy it cleanly, or
            export a crisp 800×1100 PNG receipt.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.15fr] gap-5 items-start">
          <div className="space-y-4">
            <div>
              <label
                htmlFor="af-receipt-alias"
                className="block text-xs font-extrabold uppercase tracking-wider mb-1.5"
              >
                Resident Alias (Printed On Receipt)
              </label>
              <input
                id="af-receipt-alias"
                data-testid="af-receipt-alias-input"
                type="text"
                maxLength={42}
                value={alias}
                onChange={(e) => setAlias(e.target.value)}
                placeholder="East Valley Taxpayer"
                className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl border-2 text-sm font-bold focus:outline-none focus:ring-2 ${
                  highContrast
                    ? 'bg-black border-yellow-400 text-yellow-200 placeholder:text-yellow-500/70 focus:ring-yellow-300'
                    : 'bg-white border-slate-950 text-slate-950 placeholder:text-slate-400 focus:ring-blue-600'
                }`}
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                data-testid="af-receipt-copy-btn"
                onClick={() =>
                  onCopy(receiptText, 'East Valley Audit Receipt copied to clipboard!')
                }
                className={`min-h-[44px] flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-black border-2 transition-transform active:translate-x-[1px] active:translate-y-[1px] ${
                  highContrast
                    ? 'bg-neutral-900 text-yellow-300 border-yellow-400 hover:bg-neutral-800'
                    : 'bg-white text-slate-950 border-slate-950 hover:bg-slate-100 shadow-[3px_3px_0px_#020617]'
                }`}
              >
                <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Copy Receipt Text</span>
              </button>

              <button
                type="button"
                data-testid="af-receipt-download-btn"
                onClick={handleDownloadPngReceipt}
                className={`min-h-[44px] flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-black border-2 transition-transform active:translate-x-[1px] active:translate-y-[1px] ${
                  highContrast
                    ? 'bg-yellow-400 text-black border-yellow-400 hover:bg-yellow-300'
                    : 'bg-lime-400 text-slate-950 border-slate-950 hover:bg-lime-300 shadow-[3px_3px_0px_#020617]'
                }`}
              >
                <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Download PNG Receipt</span>
              </button>
            </div>

            <div
              className={`rounded-xl border p-3 text-xs font-semibold flex items-start gap-2 ${
                highContrast
                  ? 'bg-black border-yellow-400/50 text-yellow-200'
                  : 'bg-slate-100 border-slate-300 text-slate-700'
              }`}
            >
              <Check className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-yellow-300" aria-hidden="true" />
              <span>
                100% client-side East Valley civic receipt generator: zero tracking, zero network
                requests, and full offline Know Your Rights cards one tap away.
              </span>
            </div>
          </div>

          {/* Thermal Paper Receipt Preview inside overflow-hidden wrapper */}
          <div className="overflow-hidden rounded-2xl border-2 border-slate-950 dark:border-yellow-400 bg-slate-200 dark:bg-neutral-900 p-3 sm:p-4">
            <div data-testid="af-receipt-preview" className="af-receipt-edge">
              <div
                className={`px-3 sm:px-4 py-4 ${
                  highContrast
                    ? 'bg-zinc-950 text-yellow-200'
                    : 'bg-[#fefce8] text-slate-950'
                }`}
              >
                <pre className="whitespace-pre-wrap break-words font-mono text-[11px] sm:text-xs leading-relaxed m-0">
                  {receiptText}
                </pre>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
