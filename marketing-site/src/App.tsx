import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Lock,
  Menu,
  Scale,
  Shield,
  ShieldAlert,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import {
  CORE_FEATURES,
  FAQ_ITEMS,
  PRICING_PLANS,
  STAGE_WALKTHROUGH,
} from './data/marketingContent';
import { FundingImpactCalculator } from './components/FundingImpactCalculator';
import { LicenseCheckoutModal } from './components/LicenseCheckoutModal';
import { PhoneShowcase } from './components/PhoneShowcase';

export default function App() {
  const [activeScreenId, setActiveScreenId] = useState<string>('questioning');
  const [activeStageId, setActiveStageId] = useState<string>('questioning');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [checkoutPlanId, setCheckoutPlanId] = useState<string | null>(null);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  const selectedStage =
    STAGE_WALKTHROUGH.find((s) => s.id === activeStageId) || STAGE_WALKTHROUGH[0];

  const handlePickStage = (stageId: string, screenId: string) => {
    setActiveStageId(stageId);
    setActiveScreenId(screenId);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Top Mission Strip */}
      <div className="bg-lime-300 text-slate-950 px-4 py-2 text-center text-[11px] sm:text-xs font-extrabold tracking-tight">
        PAID MOBILE APP · 100% OF NET PROCEEDS GO TO THE ACLU, PUBLIC DEFENDERS &amp; CIVIL RIGHTS
        LAWSUITS CHALLENGING POLICE &amp; ICE ABUSES
      </div>

      {/* Sticky Navigation */}
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <a
            href="#top"
            className="inline-flex items-center gap-2.5 text-white font-display font-extrabold text-lg tracking-tight shrink-0"
          >
            <span className="w-9 h-9 rounded-xl bg-lime-300 text-slate-950 inline-flex items-center justify-center">
              <Shield className="w-5 h-5" aria-hidden="true" />
            </span>
            <span>DFTP® Mobile</span>
          </a>

          <nav aria-label="Marketing navigation" className="hidden md:flex items-center gap-6 text-xs font-bold text-slate-300">
            <a href="#features" className="hover:text-white transition-colors py-2">
              Features
            </a>
            <a href="#stages" className="hover:text-white transition-colors py-2">
              5-Stage Defense
            </a>
            <a href="#mission" className="hover:text-white transition-colors py-2">
              Where Money Goes
            </a>
            <a href="#pricing" className="hover:text-white transition-colors py-2">
              Pricing
            </a>
            <a href="#faq" className="hover:text-white transition-colors py-2">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="nav-get-app-btn"
              onClick={() => setCheckoutPlanId('guardian')}
              className="hidden sm:inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-lime-300 hover:bg-lime-200 text-slate-950 text-xs font-extrabold transition-colors"
            >
              <span>Download App · $9.99</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden min-h-[44px] min-w-[44px] rounded-xl border border-slate-800 bg-slate-900 text-white inline-flex items-center justify-center"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-800 bg-slate-950 px-4 py-4 space-y-2">
            {[
              { href: '#features', label: 'Features' },
              { href: '#stages', label: '5-Stage Defense' },
              { href: '#mission', label: 'Where Money Goes (ACLU & Defenders)' },
              { href: '#pricing', label: 'Paid Pricing' },
              { href: '#faq', label: 'FAQ' },
            ].map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className="block min-h-[44px] px-3 py-2.5 rounded-xl text-sm font-bold text-slate-200 hover:bg-slate-900"
              >
                {link.label}
              </a>
            ))}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setCheckoutPlanId('guardian');
              }}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-lime-300 text-slate-950 text-sm font-extrabold"
            >
              Download App · $9.99
            </button>
          </div>
        )}
      </header>

      <main id="top">
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-slate-800/80">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[56rem] h-[30rem] rounded-full bg-lime-400/10 blur-3xl"
          />
          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex flex-wrap items-center gap-2 px-3.5 py-1.5 rounded-full border border-slate-700 bg-slate-900/90 text-xs font-bold text-slate-200">
                <Sparkles className="w-3.5 h-3.5 text-lime-300 shrink-0" aria-hidden="true" />
                <span>iOS · Android · 100% Offline Mobile Defense App</span>
              </div>

              <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-white leading-[1.05]">
                Protect your rights on the street.{' '}
                <span className="text-lime-300">Fund the lawsuits in court.</span>
              </h1>

              <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
                DFTP is an offline-first mobile rights toolkit built for traffic stops, doorstep
                ICE checks, detention, and arrest. Every paid app license sends{' '}
                <strong className="text-white">
                  100% of net proceeds toward the ACLU, public defenders, and civil-rights
                  litigation to defund unconstitutional Police &amp; ICE actions.
                </strong>
              </p>

              <div className="flex flex-col sm:flex-row gap-3 pt-1">
                <button
                  type="button"
                  data-testid="hero-buy-btn"
                  onClick={() => setCheckoutPlanId('guardian')}
                  className="min-h-[48px] px-6 py-3.5 rounded-2xl bg-lime-300 hover:bg-lime-200 text-slate-950 text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-[0_0_32px_rgba(190,242,100,0.28)] transition-all"
                >
                  <span>Get DFTP Mobile · $9.99</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>
                <a
                  href="#mission"
                  className="min-h-[48px] px-6 py-3.5 rounded-2xl border border-slate-700 bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <Scale className="w-4 h-4 text-lime-300 shrink-0" aria-hidden="true" />
                  <span>See Proceeds Allocation</span>
                </a>
              </div>

              {/* Hard Product Proofs */}
              <dl className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-800/80">
                <div>
                  <dt className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Offline Voices
                  </dt>
                  <dd className="text-xl sm:text-2xl font-extrabold text-white mt-0.5 tabular-nums">
                    272 MP3s
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    City Policies
                  </dt>
                  <dd className="text-xl sm:text-2xl font-extrabold text-white mt-0.5 tabular-nums">
                    56 Cities
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Auto-Encrypt
                  </dt>
                  <dd className="text-xl sm:text-2xl font-extrabold text-lime-300 mt-0.5 tabular-nums">
                    15% Battery
                  </dd>
                </div>
              </dl>
            </div>

            <div className="lg:col-span-6">
              <PhoneShowcase
                activeScreenId={activeScreenId}
                onSelectScreen={setActiveScreenId}
              />
            </div>
          </div>
        </section>

        {/* Interactive Funding Calculator + 3 Pillars */}
        <FundingImpactCalculator onSelectPlan={(id) => setCheckoutPlanId(id)} />

        {/* Interactive 5-Stage Walkthrough */}
        <section
          id="stages"
          className="border-y border-slate-800 bg-slate-900/40 py-16 sm:py-24 px-4 sm:px-6 lg:px-8"
        >
          <div className="max-w-7xl mx-auto space-y-8">
            <div className="max-w-2xl space-y-2">
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-lime-300">
                5 Legal Thresholds · Built With Litigator Precision
              </span>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-white">
                Guided calmly from questioning to custody — without self-incrimination.
              </h2>
              <p className="text-sm text-slate-300">
                Select any legal stage below to preview how DFTP frames your constitutional
                posture and syncs the mobile preview above.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 space-y-2.5">
                {STAGE_WALKTHROUGH.map((stage) => {
                  const active = stage.id === selectedStage.id;
                  return (
                    <button
                      key={stage.id}
                      type="button"
                      data-testid={`marketing-stage-${stage.id}`}
                      onClick={() => handlePickStage(stage.id, stage.screenId)}
                      className={`w-full text-left rounded-2xl border p-4 sm:p-5 transition-all flex items-start gap-4 ${
                        active
                          ? 'bg-lime-300 text-slate-950 border-lime-300 shadow-lg'
                          : 'bg-slate-950/80 text-white border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <span
                        className={`w-9 h-9 rounded-xl font-mono text-xs font-extrabold inline-flex items-center justify-center shrink-0 ${
                          active ? 'bg-slate-950 text-lime-300' : 'bg-slate-900 text-lime-300'
                        }`}
                      >
                        {stage.number}
                      </span>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-base font-extrabold">{stage.name}</span>
                          <span
                            className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded-full ${
                              active
                                ? 'bg-slate-950/15 text-slate-950'
                                : 'bg-slate-900 text-slate-300'
                            }`}
                          >
                            {stage.threshold}
                          </span>
                        </div>
                        <p
                          className={`text-xs sm:text-sm leading-relaxed ${
                            active ? 'text-slate-900 font-medium' : 'text-slate-300'
                          }`}
                        >
                          {stage.actionSummary}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="lg:col-span-5 rounded-3xl border border-slate-800 bg-slate-950 p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold text-lime-300">
                    STAGE {selectedStage.number} LIVE SCREEN
                  </span>
                  <span className="text-xs font-bold text-slate-400">390×844 Mobile UI</span>
                </div>
                <div className="rounded-2xl overflow-hidden border border-slate-800 bg-slate-900 aspect-[390/620]">
                  <img
                    src={
                      selectedStage.screenId === 'questioning'
                        ? '/screens/03-stage-1-questioning.png'
                        : selectedStage.screenId === 'laws'
                          ? '/screens/14-laws-and-city-policies.png'
                          : selectedStage.screenId === 'fullscreen'
                            ? '/screens/20-urgent-fullscreen-modal.png'
                            : selectedStage.screenId === 'arrested'
                              ? '/screens/10-detained-custody-arrested.png'
                              : '/screens/18-settings-voice-and-vault.png'
                    }
                    alt={`${selectedStage.name} mobile screen preview`}
                    className="w-full h-full object-cover object-top"
                  />
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {selectedStage.actionSummary}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Core Feature Architecture */}
        <section id="features" className="py-16 sm:py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-10">
          <div className="max-w-2xl space-y-2">
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-lime-300">
              Built for Zero-Signal Realities
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white">
              Everything required when your battery is at 15% and your signal is zero.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {CORE_FEATURES.map((feat, idx) => {
              const Icon =
                idx === 0
                  ? Volume2
                  : idx === 1
                    ? ShieldAlert
                    : idx === 2
                      ? Lock
                      : idx === 3
                        ? Scale
                        : Shield;
              return (
                <article
                  key={feat.title}
                  className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-3 hover:border-slate-700 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="w-10 h-10 rounded-xl bg-lime-300/15 border border-lime-300/30 text-lime-300 inline-flex items-center justify-center">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </span>
                    <span className="text-[11px] font-mono font-bold px-2.5 py-1 rounded-full bg-slate-950 border border-slate-800 text-slate-300">
                      {feat.tag}
                    </span>
                  </div>
                  <h3 className="text-lg font-extrabold text-white">{feat.title}</h3>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                    {feat.description}
                  </p>
                </article>
              );
            })}
          </div>
        </section>

        {/* Paid App Pricing */}
        <section
          id="pricing"
          className="border-t border-slate-800 bg-gradient-to-b from-slate-900/60 to-slate-950 py-16 sm:py-24 px-4 sm:px-6 lg:px-8"
        >
          <div className="max-w-7xl mx-auto space-y-10">
            <div className="max-w-2xl space-y-2">
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-lime-300">
                Honest Single-Purchase &amp; Sustainer Tiers
              </span>
              <h2 className="text-3xl sm:text-5xl font-extrabold text-white">
                Buy the shield. Fund the offense.
              </h2>
              <p className="text-sm sm:text-base text-slate-300">
                Every license directly supports ACLU impact litigation, public defenders, and § 1983
                suits challenging Police &amp; ICE overreach.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
              {PRICING_PLANS.map((tier) => (
                <article
                  key={tier.id}
                  className={`rounded-3xl border p-6 sm:p-7 flex flex-col justify-between space-y-6 ${
                    tier.highlighted
                      ? 'border-lime-300 bg-slate-900 shadow-[0_0_50px_rgba(190,242,100,0.12)]'
                      : 'border-slate-800 bg-slate-900/70'
                  }`}
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xl font-extrabold text-white">{tier.name}</h3>
                      {tier.badge && (
                        <span className="px-2.5 py-1 rounded-full bg-lime-300 text-slate-950 text-[11px] font-extrabold uppercase tracking-wider">
                          {tier.badge}
                        </span>
                      )}
                    </div>

                    <div className="flex items-baseline gap-2">
                      <span className="text-4xl font-extrabold text-white tabular-nums">
                        ${tier.priceDollars}
                      </span>
                      <span className="text-xs font-bold text-slate-400">{tier.cadence}</span>
                    </div>

                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                      {tier.tagline}
                    </p>

                    <ul className="space-y-2.5 pt-2 border-t border-slate-800 text-xs sm:text-sm text-slate-200">
                      {tier.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2.5">
                          <Check className="w-4 h-4 text-lime-300 shrink-0 mt-0.5" aria-hidden="true" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    data-testid={`pricing-select-${tier.id}`}
                    onClick={() => setCheckoutPlanId(tier.id)}
                    className={`w-full min-h-[46px] px-4 py-3 rounded-xl text-sm font-extrabold transition-colors inline-flex items-center justify-center gap-2 ${
                      tier.highlighted
                        ? 'bg-lime-300 hover:bg-lime-200 text-slate-950'
                        : 'bg-white hover:bg-slate-200 text-slate-950'
                    }`}
                  >
                    <span>Select {tier.name}</span>
                    <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </button>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto space-y-6">
          <h2 className="text-2xl sm:text-4xl font-extrabold text-white text-center">
            Frequently Asked Questions
          </h2>
          <div className="space-y-3">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div
                  key={item.q}
                  className="rounded-2xl border border-slate-800 bg-slate-900/60 overflow-hidden"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="w-full min-h-[52px] px-5 py-4 text-left flex items-center justify-between gap-4 text-sm sm:text-base font-extrabold text-white hover:bg-slate-900"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 shrink-0 text-lime-300 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-5 text-xs sm:text-sm text-slate-300 leading-relaxed border-t border-slate-800/80 pt-3">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* Honest Transparency & Independence Footer */}
      <footer className="border-t border-slate-800 bg-slate-950 px-4 sm:px-6 lg:px-8 py-12">
        <div className="max-w-7xl mx-auto space-y-4 text-xs text-slate-400">
          <div className="flex flex-wrap items-center justify-between gap-3 text-slate-200 font-bold">
            <span>DFTP® Civil Rights Defense Mobile App</span>
            <span>iOS · Android · Offline PWA</span>
          </div>
          <p className="leading-relaxed">
            <strong>Transparency &amp; Affiliation Disclosure:</strong> DFTP is an independent
            paid civil-rights utility app and is not affiliated with, sponsored by, or endorsed by
            the American Civil Liberties Union (ACLU) or any public defender agency. Net-proceeds
            allocations represent DFTP’s direct funding commitment after mandatory third-party
            distribution and payment-processing fees. Educational civic-rights information and
            user-selected statutory summaries do not constitute individualized legal advice or create
            an attorney-client relationship.
          </p>
        </div>
      </footer>

      <LicenseCheckoutModal
        planId={checkoutPlanId}
        onClose={() => setCheckoutPlanId(null)}
      />
    </div>
  );
}
