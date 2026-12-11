import React, { useEffect, useState } from 'react';
import { Check, ExternalLink, ShieldCheck, Smartphone, X } from 'lucide-react';
import { FUNDING_PILLARS, PRICING_PLANS } from '../data/marketingContent';

interface LicenseCheckoutModalProps {
  planId: string | null;
  onClose: () => void;
}

export const LicenseCheckoutModal: React.FC<LicenseCheckoutModalProps> = ({
  planId,
  onClose,
}) => {
  const [platform, setPlatform] = useState<'ios' | 'android' | 'pwa'>('ios');
  const [email, setEmail] = useState('');
  const [reservedReceiptId, setReservedReceiptId] = useState<string | null>(null);

  useEffect(() => {
    setReservedReceiptId(null);
  }, [planId]);

  useEffect(() => {
    if (!planId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [planId, onClose]);

  if (!planId) return null;
  const plan = PRICING_PLANS.find((p) => p.id === planId) || PRICING_PLANS[0];
  const feeRate = platform === 'pwa' ? 0.03 : 0.15;
  const fee = plan.priceDollars * feeRate;
  const netFund = plan.priceDollars - fee;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const id = `DFTP-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    setReservedReceiptId(id);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-3xl border border-slate-700 bg-slate-900 text-slate-100 p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-lime-300">
              Paid Civic Defense License · Zero Ads
            </span>
            <h3 id="checkout-modal-title" className="text-xl font-extrabold text-white mt-0.5">
              {plan.name} — ${plan.priceDollars}{' '}
              <span className="text-xs font-medium text-slate-400">({plan.cadence})</span>
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close license checkout modal"
            className="min-h-[40px] min-w-[40px] rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 inline-flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Platform selector */}
        <div className="space-y-2">
          <span className="block text-xs font-bold text-slate-300">Select Mobile Platform</span>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'ios', label: 'iOS App Store' },
                { id: 'android', label: 'Google Play' },
                { id: 'pwa', label: 'Direct Web PWA' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPlatform(opt.id)}
                className={`min-h-[42px] px-2 py-2 rounded-xl border text-xs font-bold transition-colors ${
                  platform === opt.id
                    ? 'bg-lime-300 text-slate-950 border-lime-300'
                    : 'bg-slate-950 border-slate-700 text-slate-300 hover:border-slate-500'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Fund Routing Breakdown */}
        <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4 space-y-2 text-xs">
          <div className="font-extrabold text-white flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-lime-300 shrink-0" aria-hidden="true" />
            <span>Exact Proceeds Split (${netFund.toFixed(2)} Net Defense Grant)</span>
          </div>
          <div className="text-slate-400">
            Gross ${plan.priceDollars.toFixed(2)} −{' '}
            {platform === 'pwa' ? '3% Web Processing' : '15% App Store Fee'} (${fee.toFixed(2)})
          </div>
          <div className="space-y-1 pt-1">
            {FUNDING_PILLARS.map((pillar) => (
              <div key={pillar.id} className="flex justify-between text-slate-300">
                <span>
                  {pillar.sharePercent}% · {pillar.title}
                </span>
                <span className="font-mono font-bold text-lime-300">
                  ${((netFund * pillar.sharePercent) / 100).toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {!reservedReceiptId ? (
          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label htmlFor="license-email" className="block text-xs font-bold text-slate-300 mb-1">
                Email for Store Release Link &amp; Quarterly Grant Ledger Receipt (Optional)
              </label>
              <input
                id="license-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.org"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-lime-300"
              />
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Pre-release allocation pledge only — no credit card information is collected on this
              static site. You can also launch the local offline PWA immediately.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="submit"
                data-testid="reserve-license-submit"
                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-lime-300 hover:bg-lime-200 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
              >
                <Smartphone className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Reserve License &amp; Preview Receipt</span>
              </button>
              <a
                href="http://localhost:3000/?mode=serious"
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
              >
                <span>Open Live PWA</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </a>
            </div>
          </form>
        ) : (
          <div
            data-testid="license-receipt-box"
            className="rounded-2xl border border-emerald-400/50 bg-emerald-950/50 p-4 space-y-2 text-xs"
          >
            <div className="font-extrabold text-emerald-300 flex items-center gap-1.5">
              <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Allocation Pledge Logged · Ref {reservedReceiptId}</span>
            </div>
            <p className="text-slate-200 leading-relaxed">
              Selected tier: <strong>{plan.name}</strong> ({platform.toUpperCase()}) · Estimated{' '}
              <strong>${netFund.toFixed(2)}</strong> earmarked for ACLU grants, public defenders, and
              Police/ICE civil-rights accountability lawsuits.
              {email ? ` Release notification queued for ${email}.` : ''}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
