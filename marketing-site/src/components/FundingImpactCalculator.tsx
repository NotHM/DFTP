import React, { useState } from 'react';
import { ArrowUpRight, Calculator, Gavel, Landmark, ShieldCheck } from 'lucide-react';
import { FUNDING_PILLARS, PRICING_PLANS } from '../data/marketingContent';

interface FundingImpactCalculatorProps {
  onSelectPlan?: (planId: string) => void;
}

export const FundingImpactCalculator: React.FC<FundingImpactCalculatorProps> = ({
  onSelectPlan,
}) => {
  const [selectedPlanId, setSelectedPlanId] = useState<string>('guardian');
  const [licenses, setLicenses] = useState<number>(250);
  const [channel, setChannel] = useState<'store' | 'direct'>('store');

  const plan = PRICING_PLANS.find((p) => p.id === selectedPlanId) || PRICING_PLANS[0];
  const grossRevenue = plan.priceDollars * licenses;
  const feeRate = channel === 'store' ? 0.15 : 0.03;
  const platformFee = grossRevenue * feeRate;
  const netDefenseFund = grossRevenue - platformFee;

  const formatUsd = (val: number) =>
    val.toLocaleString('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: val >= 100 ? 0 : 2,
    });

  return (
    <section
      id="mission"
      className="py-16 sm:py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-12"
    >
      <div className="max-w-3xl space-y-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-lime-300/15 border border-lime-300/40 text-lime-300 text-xs font-extrabold uppercase tracking-wider">
          <Landmark className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>100% Net Proceeds to Civil Rights Defense</span>
        </div>
        <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-tight">
          Every paid download bankrolls courtroom accountability.
        </h2>
        <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
          DFTP collects zero venture dividends and runs zero ads. After mandatory app-store or
          card-processing fees, 100% of net expenses &amp; proceeds are routed toward the ACLU,
          overworked public defenders, and § 1983 lawsuits challenging Police and ICE abuses.
        </p>
      </div>

      {/* Interactive Impact Simulator */}
      <div className="rounded-3xl border border-slate-800 bg-slate-900/75 p-5 sm:p-8 shadow-2xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5">
          <div className="flex items-center gap-2.5">
            <span className="w-10 h-10 rounded-xl bg-lime-300 text-slate-950 inline-flex items-center justify-center shrink-0">
              <Calculator className="w-5 h-5" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-white">
                Interactive Proceeds Routing Calculator
              </h3>
              <p className="text-xs text-slate-400">
                Model net funding routed after payment-processor / store fees
              </p>
            </div>
          </div>

          <div
            role="group"
            aria-label="Distribution fee model"
            className="inline-flex p-1 rounded-xl bg-slate-950 border border-slate-800"
          >
            <button
              type="button"
              onClick={() => setChannel('store')}
              className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-extrabold transition-colors ${
                channel === 'store'
                  ? 'bg-lime-300 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              App Store / Play (~15% fee)
            </button>
            <button
              type="button"
              onClick={() => setChannel('direct')}
              className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-extrabold transition-colors ${
                channel === 'direct'
                  ? 'bg-lime-300 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Direct Web (~3% fee)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-5 space-y-5">
            <div className="space-y-2">
              <span className="block text-xs font-bold uppercase tracking-wider text-slate-400">
                Select Paid App Tier
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-2">
                {PRICING_PLANS.map((item) => {
                  const active = item.id === plan.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-testid={`calc-plan-${item.id}`}
                      onClick={() => setSelectedPlanId(item.id)}
                      className={`min-h-[44px] px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors ${
                        active
                          ? 'bg-lime-300/15 border-lime-300 text-white'
                          : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <span className="text-xs font-extrabold">{item.name}</span>
                      <span className="text-xs font-mono font-bold text-lime-300">
                        ${item.priceDollars}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="calc-licenses-range" className="font-bold text-slate-300">
                  Community Downloads Simulated
                </label>
                <span
                  data-testid="calc-licenses-value"
                  className="font-mono font-extrabold text-lime-300 text-sm tabular-nums"
                >
                  {licenses.toLocaleString('en-US')} downloads
                </span>
              </div>
              <input
                id="calc-licenses-range"
                type="range"
                min={1}
                max={2500}
                step={1}
                value={licenses}
                onChange={(e) => setLicenses(Number(e.target.value))}
                className="w-full accent-lime-300 cursor-pointer"
              />
              <div className="flex justify-between text-[11px] font-mono text-slate-400">
                <span>1 app (${plan.priceDollars})</span>
                <span>Net Defense Pool: {formatUsd(netDefenseFund)}</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3">
            {FUNDING_PILLARS.map((pillar) => {
              const amount = netDefenseFund * (pillar.sharePercent / 100);
              return (
                <article
                  key={pillar.id}
                  className={`rounded-2xl border bg-gradient-to-br p-4 space-y-2.5 ${pillar.accentClass}`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono font-extrabold px-2 py-0.5 rounded bg-slate-950/60">
                      {pillar.sharePercent}% share
                    </span>
                    <Gavel className="w-4 h-4 opacity-80 shrink-0" aria-hidden="true" />
                  </div>
                  <div
                    data-testid={`calc-amount-${pillar.id}`}
                    className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white tabular-nums"
                  >
                    {formatUsd(amount)}
                  </div>
                  <h4 className="text-xs sm:text-sm font-extrabold text-white leading-snug">
                    {pillar.title}
                  </h4>
                  <p className="text-[11px] text-slate-200/85 leading-relaxed">
                    {pillar.subtitle}
                  </p>
                </article>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800 text-xs text-slate-300">
          <div className="inline-flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-lime-300 shrink-0" aria-hidden="true" />
            <span>
              Gross: <strong className="text-white">{formatUsd(grossRevenue)}</strong> · Distribution
              fee: <strong className="text-white">{formatUsd(platformFee)}</strong> · Net Civil
              Rights Grant Pool:{' '}
              <strong data-testid="calc-net-total" className="text-lime-300">
                {formatUsd(netDefenseFund)}
              </strong>
            </span>
          </div>
          {onSelectPlan && (
            <button
              type="button"
              onClick={() => onSelectPlan(plan.id)}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-lime-300 hover:bg-lime-200 text-slate-950 text-xs font-extrabold transition-colors"
            >
              <span>Fund with {plan.name}</span>
              <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Three Legal Pillars Details */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {FUNDING_PILLARS.map((pillar) => (
          <div
            key={pillar.id}
            className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold text-lime-300">
                {pillar.sharePercent}% NET ALLOCATION
              </span>
            </div>
            <h3 className="text-lg font-extrabold text-white">{pillar.title}</h3>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              {pillar.description}
            </p>
            <ul className="space-y-1.5 pt-1 text-xs text-slate-300">
              {pillar.examples.map((ex, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="text-lime-300 font-bold" aria-hidden="true">
                    •
                  </span>
                  <span>{ex}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
};
