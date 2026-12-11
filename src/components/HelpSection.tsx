import React, { useCallback, useEffect, useState } from 'react';
import {
  BookmarkCheck,
  Car,
  ChevronDown,
  ExternalLink,
  Gavel,
  Globe,
  HeartHandshake,
  Loader2,
  MapPin,
  Navigation,
  PhoneCall,
  Scale,
  Search,
  ShieldAlert,
  WifiOff,
} from 'lucide-react';
import type {
  CityPolicyCache,
  FreeLegalDirectory,
  JurisdictionCode,
  LanguageCode,
  LawyerCategory,
  LawyerListing,
  LawyerSearchResponse,
  MonthlyLegalPlan,
  PracticeArea,
  StateDirectoryResponse,
} from '../types';
import { I18N } from '../data/languages';
import { MONTHLY_LEGAL_PLANS } from '../data/legalPlans';
import crawledDirectoryFallback from '../data/crawledStateDirectory.json';
import crawledCityPoliciesRaw from '../data/crawledCityPolicies.json';
import {
  extractDialablePhone,
  findUsStateCode,
  getDefaultLocationForJurisdiction,
  mapJurisdictionToStateCode,
  US_STATES,
} from '../utils/logic';
import {
  markBackendApiUnavailable,
  searchBundledLegalDirectory,
  shouldSkipBackendApi,
} from '../utils/staticHost';

const CITY_POLICY_CACHE = crawledCityPoliciesRaw as unknown as CityPolicyCache;

interface HelpSectionProps {
  readingLang: LanguageCode;
  highContrast: boolean;
  jurisdiction: JurisdictionCode;
  isOnline: boolean;
  savedAttorney: string;
  consulateContact?: string;
  isImmigrantMode?: boolean;
  initialCategory?: PracticeArea;
  initialCategorySeq?: number;
  onSaveAttorney: (attorneyContact: string) => void;
  onOpenSettings: () => void;
  onShowToast: (msg: string) => void;
}

const OFFLINE_FREE_DIRECTORIES: FreeLegalDirectory[] = [
  {
    id: 'lawhelp',
    name: 'LawHelp.org',
    focus: 'Free State Legal Aid & Self-Help',
    description:
      'State-by-state locator for nonprofit legal aid offices, court forms, and free defense referrals.',
    url: 'https://www.lawhelp.org/find-help/',
  },
  {
    id: 'lsc',
    name: 'Legal Services Corporation (LSC.gov)',
    focus: 'Federally Funded Legal Aid',
    description:
      'Official federal directory of LSC-funded local legal aid clinics serving low-income residents.',
    url: 'https://www.lsc.gov/about-lsc/what-legal-aid/get-legal-help',
  },
  {
    id: 'nlada',
    name: 'NLADA Public Defender Network',
    focus: 'Public Defenders & Indigent Defense',
    description:
      'National Legal Aid & Defender Association resources for county and state public defender offices.',
    url: 'https://www.nlada.org/defender-resources',
  },
  {
    id: 'aba',
    name: 'ABA Free Legal Answers',
    focus: 'Free Online Attorney Q&A',
    description:
      'American Bar Association virtual legal clinic matching qualifying users with volunteer licensed attorneys.',
    url: 'https://abafreelegalanswers.org/',
  },
];

const IMMIGRATION_CONSULAR_DIRECTORIES: FreeLegalDirectory[] = [
  {
    id: 'eoir-pro-bono',
    name: 'DOJ EOIR Free & Pro Bono Immigration Counsel',
    focus: 'U.S. Immigration Court Pro Bono List',
    description:
      'Official Department of Justice state-by-state roster of non-profit and pro bono legal providers for detained and non-detained cases.',
    url: 'https://www.justice.gov/eoir/list-pro-bono-legal-service-providers',
  },
  {
    id: 'immigrationlawhelp',
    name: 'ImmigrationLawHelp.org',
    focus: 'Nonprofit Immigration Legal Aid Directory',
    description:
      'Searchable directory of over 1,000 free and low-cost nonprofit immigration legal services programs across all 50 states.',
    url: 'https://www.immigrationlawhelp.org/',
  },
  {
    id: 'usembassy-consulates',
    name: 'U.S. Embassies & Foreign Consulates Directory',
    focus: 'Consular Notification & Diplomat Access',
    description:
      'Locate foreign embassies and consulates in the United States and assert Vienna Convention Art. 36 right to consular assistance.',
    url: 'https://www.usembassy.gov/',
  },
  {
    id: 'aila-lawyer',
    name: 'AILA Immigration Lawyer Referral',
    focus: 'Immigration Attorneys & Asylum/Removal Counsel',
    description:
      'American Immigration Lawyers Association directory to locate licensed immigration and removal defense lawyers.',
    url: 'https://www.ailalawyer.com/',
  },
];

const PRACTICE_AREAS: { id: PracticeArea; label: string; icon: React.ReactNode }[] = [
  { id: 'all', label: 'All Lawyers', icon: <Scale className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> },
  { id: 'traffic', label: 'Traffic', icon: <Car className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> },
  {
    id: 'personal_injury',
    label: 'Personal Injury',
    icon: <HeartHandshake className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
  },
  {
    id: 'criminal_defense',
    label: 'Criminal Defense',
    icon: <Gavel className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
  },
  {
    id: 'public_defender',
    label: 'Public Defenders',
    icon: <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
  },
  {
    id: 'immigration',
    label: 'Immigration / Consular',
    icon: <Globe className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
  },
];

const CATEGORY_LABELS: Record<LawyerCategory, string> = {
  traffic: 'Traffic / DUI',
  personal_injury: 'Personal Injury',
  criminal_defense: 'Criminal Defense',
  public_defender: 'Public Defender / Legal Aid',
  immigration: 'Immigration & Consular',
  general: 'Local Law Office',
};

export const HelpSection: React.FC<HelpSectionProps> = ({
  readingLang,
  highContrast,
  jurisdiction,
  isOnline,
  savedAttorney,
  consulateContact,
  isImmigrantMode = false,
  initialCategory = 'all',
  initialCategorySeq = 0,
  onSaveAttorney,
  onOpenSettings,
  onShowToast,
}) => {
  const dict = I18N[readingLang] || I18N.en;
  const [locationInput, setLocationInput] = useState(() =>
    getDefaultLocationForJurisdiction(jurisdiction)
  );
  const [keywordInput, setKeywordInput] = useState('');
  const [category, setCategory] = useState<PracticeArea>(initialCategory);
  const [isLoading, setIsLoading] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [usingBundledSearch, setUsingBundledSearch] = useState(false);
  const [data, setData] = useState<LawyerSearchResponse | null>(null);
  const [stateDirectory, setStateDirectory] = useState<StateDirectoryResponse>(
    () => crawledDirectoryFallback as StateDirectoryResponse
  );
  const [selectedStateCode, setSelectedStateCode] = useState<string>(() =>
    mapJurisdictionToStateCode(jurisdiction)
  );
  const [legalPlans, setLegalPlans] = useState<MonthlyLegalPlan[]>(MONTHLY_LEGAL_PLANS);

  useEffect(() => {
    setCategory(initialCategory);
  }, [initialCategory, initialCategorySeq]);

  useEffect(() => {
    if (!isOnline || shouldSkipBackendApi()) return;
    let active = true;
    fetch('/api/state-directory')
      .then((res) => {
        if (res.status === 404 || res.status === 405) {
          markBackendApiUnavailable();
          return null;
        }
        const ct = res.headers.get('content-type') || '';
        return res.ok && ct.includes('application/json') ? res.json() : null;
      })
      .then((json) => {
        if (active && json && json.states) {
          setStateDirectory(json as StateDirectoryResponse);
        }
      })
      .catch(() => {
        // Keep bundled offline crawled state directory fallback
      });
    fetch('/api/legal-plans')
      .then((res) => {
        if (res.status === 404 || res.status === 405) {
          markBackendApiUnavailable();
          return null;
        }
        const ct = res.headers.get('content-type') || '';
        return res.ok && ct.includes('application/json') ? res.json() : null;
      })
      .then((json) => {
        if (active && Array.isArray(json?.plans) && json.plans.length > 0) {
          setLegalPlans(json.plans as MonthlyLegalPlan[]);
        }
      })
      .catch(() => {
        // Keep static bundled monthly legal plans fallback
      });
    return () => {
      active = false;
    };
  }, [isOnline]);

  const runSearch = useCallback(
    async (opts: {
      location?: string;
      lat?: number;
      lon?: number;
      nextCategory?: PracticeArea;
      query?: string;
    }) => {
      const cat = opts.nextCategory ?? category;
      const loc = opts.location ?? locationInput;
      const q = opts.query ?? keywordInput;

      const executeBundledSearch = async () => {
        const bundled = await searchBundledLegalDirectory({
          location: loc,
          lat: opts.lat,
          lon: opts.lon,
          category: cat,
          query: q,
          isOnline,
          fallbackStateCode: selectedStateCode || mapJurisdictionToStateCode(jurisdiction),
          stateDirectory,
          cityPolicies: CITY_POLICY_CACHE,
          freeDirectories: OFFLINE_FREE_DIRECTORIES,
        });
        setUsingBundledSearch(true);
        setErrorMsg(null);
        setData(bundled);
        if (bundled.resolvedStateCode) {
          setSelectedStateCode(bundled.resolvedStateCode);
        }
        if (opts.lat !== undefined && bundled.locationLabel) {
          setLocationInput(bundled.locationLabel);
        }
      };

      if (!isOnline) {
        setErrorMsg(null);
        onShowToast(dict.help_offline_notice);
        return;
      }

      setIsLoading(true);
      setErrorMsg(null);
      try {
        if (shouldSkipBackendApi()) {
          await executeBundledSearch();
          return;
        }

        const params = new URLSearchParams();
        params.set('category', cat);
        if (q.trim()) params.set('query', q.trim());
        if (opts.lat !== undefined && opts.lon !== undefined) {
          params.set('lat', String(opts.lat));
          params.set('lon', String(opts.lon));
        } else {
          params.set('location', loc.trim());
        }

        const res = await fetch(`/api/lawyers/search?${params.toString()}`);
        const ct = res.headers.get('content-type') || '';
        if (res.status === 404 || res.status === 405 || !ct.includes('application/json')) {
          markBackendApiUnavailable();
          await executeBundledSearch();
          return;
        }
        const json = await res.json();
        if (!res.ok) {
          setUsingBundledSearch(false);
          setErrorMsg(json.error || 'Could not load legal directories.');
          if (Array.isArray(json.freeDirectories)) {
            setData((prev) =>
              prev
                ? { ...prev, results: [], freeDirectories: json.freeDirectories }
                : null
            );
          }
          return;
        }
        setUsingBundledSearch(false);
        setData(json as LawyerSearchResponse);
        const detectedState = findUsStateCode(json.locationLabel);
        if (detectedState) {
          setSelectedStateCode(detectedState);
        }
        if (opts.lat !== undefined && json.locationLabel) {
          setLocationInput(json.locationLabel);
        }
      } catch {
        setUsingBundledSearch(false);
        setErrorMsg(
          isOnline
            ? 'Unable to reach the free legal directory APIs right now. Use the bundled 50-state & free national directories below.'
            : dict.help_offline_notice
        );
      } finally {
        setIsLoading(false);
      }
    },
    [
      category,
      dict.help_offline_notice,
      isOnline,
      jurisdiction,
      keywordInput,
      locationInput,
      onShowToast,
      selectedStateCode,
      stateDirectory,
    ]
  );

  useEffect(() => {
    if (!isOnline) return;
    const targetLocation =
      locationInput.trim() || getDefaultLocationForJurisdiction(jurisdiction);
    if (!locationInput.trim()) {
      setLocationInput(targetLocation);
    }
    void runSearch({
      location: targetLocation,
      nextCategory: initialCategory,
    });
    // Only auto-run on initial mount or when Urgent Alert jumps in with a category (while online)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCategory, initialCategorySeq, isOnline]);

  const handleSelectCategory = (nextCat: PracticeArea) => {
    setCategory(nextCat);
    if (isOnline) {
      void runSearch({ nextCategory: nextCat });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runSearch({});
  };

  const handleUseMyLocation = () => {
    if (!isOnline) {
      onShowToast(dict.help_offline_notice);
      return;
    }
    if (!navigator.geolocation) {
      onShowToast('Geolocation is not supported in this browser.');
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsLocating(false);
        void runSearch({
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
        });
      },
      () => {
        setIsLocating(false);
        onShowToast('Location permission denied — enter your city or ZIP code instead.');
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  const handleSaveLawyer = (lawyer: LawyerListing) => {
    const contactValue = lawyer.phone ? `${lawyer.name} ${lawyer.phone}` : lawyer.name;
    onSaveAttorney(contactValue);
    onShowToast(`Saved "${lawyer.name}" to your Urgent Alert lawyer button.`);
  };

  const directories = data?.freeDirectories || OFFLINE_FREE_DIRECTORIES;
  const results = data?.results || [];

  const categoryBadgeStyle = (cat: LawyerCategory) => {
    if (highContrast) return 'bg-yellow-400 text-black';
    switch (cat) {
      case 'public_defender':
        return 'bg-emerald-100 text-emerald-900 border border-emerald-200';
      case 'criminal_defense':
        return 'bg-red-100 text-red-900 border border-red-200';
      case 'traffic':
        return 'bg-amber-100 text-amber-900 border border-amber-200';
      case 'personal_injury':
        return 'bg-blue-100 text-blue-900 border border-blue-200';
      case 'immigration':
        return 'bg-purple-100 text-purple-900 border border-purple-200';
      case 'general':
      default:
        return 'bg-slate-100 text-slate-800 border border-slate-200';
    }
  };

  return (
    <section aria-labelledby="help-heading" className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 id="help-heading" className="text-2xl font-extrabold tracking-tight">
            {dict.help_title}
          </h2>
          <p className={`text-sm mt-1 ${highContrast ? 'text-yellow-100' : 'text-slate-600'}`}>
            {dict.help_subtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          className={`inline-flex items-center gap-1.5 min-h-[40px] max-w-full px-3.5 py-2 rounded-xl text-xs font-extrabold transition-colors ${
            highContrast
              ? 'bg-yellow-400 text-black hover:bg-yellow-300'
              : 'bg-slate-900 hover:bg-slate-800 text-white shadow-sm'
          }`}
        >
          <BookmarkCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="max-w-[230px] sm:max-w-xs truncate">
            {savedAttorney ? `Saved: ${savedAttorney}` : 'Save My Lawyer'}
          </span>
        </button>
      </div>

      {!isOnline && (
        <div
          data-testid="help-offline-banner"
          role="status"
          className={`rounded-2xl p-3.5 sm:p-4 border flex items-start gap-3 text-xs sm:text-sm font-semibold ${
            highContrast
              ? 'bg-neutral-950 border-2 border-yellow-400 text-yellow-200'
              : 'bg-blue-50 border-blue-200 text-blue-950'
          }`}
        >
          <WifiOff className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{dict.help_offline_notice}</span>
        </div>
      )}

      {/* Search Controls & Practice Area Filter */}
      <details
        open={isOnline}
        className={`group rounded-2xl p-4 sm:p-5 border ${
          highContrast
            ? 'bg-neutral-950 border-2 border-yellow-400 text-white'
            : 'bg-white border-slate-200 text-slate-900 shadow-sm'
        }`}
      >
        <summary className="list-none cursor-pointer flex items-center justify-between gap-2 min-h-[40px] text-xs sm:text-sm font-extrabold">
          <span className="inline-flex items-center gap-2">
            <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              Live Legal Directory Search{' '}
              {!isOnline ? '(Unavailable Offline — Use Cached 50-State List Below)' : ''}
            </span>
          </span>
          <ChevronDown
            className="w-4 h-4 shrink-0 transition-transform group-open:rotate-180"
            aria-hidden="true"
          />
        </summary>

        <form onSubmit={handleSubmit} className="space-y-3.5 pt-3">
          <div className="grid grid-cols-1 md:grid-cols-[1fr_1fr_auto_auto] gap-2.5">
            <div>
              <label htmlFor="help-location-input" className="block text-xs font-bold mb-1">
                City, State or ZIP Code
              </label>
              <div className="relative">
                <MapPin
                  className={`w-4 h-4 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none ${
                    highContrast ? 'text-yellow-400' : 'text-slate-400'
                  }`}
                  aria-hidden="true"
                />
                <input
                  id="help-location-input"
                  type="text"
                  value={locationInput}
                  onChange={(e) => setLocationInput(e.target.value)}
                  placeholder="e.g., Phoenix, AZ or 85281"
                  className={`w-full min-h-[42px] ps-9 pe-3 py-2 rounded-xl border text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                    highContrast
                      ? 'bg-black border-yellow-400 text-yellow-200 placeholder:text-yellow-500/60'
                      : 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400'
                  }`}
                />
              </div>
            </div>

            <div>
              <label htmlFor="help-keyword-input" className="block text-xs font-bold mb-1">
                Keyword (Optional)
              </label>
              <div className="relative">
                <Search
                  className={`w-4 h-4 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none ${
                    highContrast ? 'text-yellow-400' : 'text-slate-400'
                  }`}
                  aria-hidden="true"
                />
                <input
                  id="help-keyword-input"
                  type="text"
                  value={keywordInput}
                  onChange={(e) => setKeywordInput(e.target.value)}
                  placeholder="DUI, speeding, car accident, felony..."
                  className={`w-full min-h-[42px] ps-9 pe-3 py-2 rounded-xl border text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                    highContrast
                      ? 'bg-black border-yellow-400 text-yellow-200 placeholder:text-yellow-500/60'
                      : 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400'
                  }`}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 md:contents gap-2.5">
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={handleUseMyLocation}
                  disabled={isLocating || isLoading}
                  className={`w-full md:w-auto inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-bold whitespace-nowrap transition-colors ${
                    highContrast
                      ? 'bg-black border-yellow-400 text-yellow-300 hover:bg-neutral-900'
                      : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800'
                  }`}
                >
                  {isLocating ? (
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                  ) : (
                    <Navigation className="w-4 h-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>Use GPS</span>
                </button>
              </div>

              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={isLoading}
                  className={`w-full md:w-auto inline-flex items-center justify-center gap-1.5 min-h-[42px] px-5 py-2 rounded-xl text-xs sm:text-sm font-extrabold whitespace-nowrap transition-colors ${
                    highContrast
                      ? 'bg-yellow-400 text-black hover:bg-yellow-300'
                      : 'bg-blue-700 hover:bg-blue-800 text-white shadow-sm'
                  }`}
                >
                  {isLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                  ) : (
                    <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>Search</span>
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 min-w-0 max-w-full">
            <div
              className={`inline-flex flex-wrap items-center gap-1 p-1 rounded-xl border max-w-full ${
                highContrast ? 'bg-black border-yellow-400' : 'bg-slate-100 border-slate-200'
              }`}
              role="tablist"
              aria-label="Legal practice area filter"
            >
              {PRACTICE_AREAS.map((area) => {
                const selected = category === area.id;
                return (
                  <button
                    key={area.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => handleSelectCategory(area.id)}
                    className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-extrabold whitespace-nowrap transition-colors ${
                      highContrast
                        ? selected
                          ? 'bg-yellow-400 text-black'
                          : 'text-yellow-300 hover:bg-neutral-900'
                        : selected
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {area.icon}
                    <span>{area.label}</span>
                  </button>
                );
              })}
            </div>

            {data && (
              <span className={`text-xs font-semibold ${highContrast ? 'text-yellow-200' : 'text-slate-500'}`}>
                Showing {results.length}{' '}
                {usingBundledSearch
                  ? 'bundled state & public legal directory'
                  : 'crowdsourced public directory'}{' '}
                listing{results.length === 1 ? '' : 's'} near{' '}
                <strong>{data.locationLabel}</strong>{' '}
                (
                {usingBundledSearch
                  ? 'static offline-ready directory — confirm bar status & hours directly'
                  : dict.osm_unverified_notice}
                )
              </span>
            )}
          </div>
        </form>
      </details>

      {data?.generalFallbackUsed && (
        <div
          className={`rounded-2xl px-4 py-3 border text-xs sm:text-sm font-medium ${
            highContrast
              ? 'bg-neutral-950 border-yellow-400 text-yellow-100'
              : 'bg-amber-50 border-amber-200 text-amber-950'
          }`}
        >
          {usingBundledSearch ? (
            <>
              Showing statewide bar referral, public defender, and civil rights offices for{' '}
              <strong>{data.locationLabel}</strong> — use the State Bar referral link or national directories below to filter by specialty.
            </>
          ) : (
            <>
              Few offices in <strong>{data.locationLabel}</strong> explicitly tag that specialty in OpenStreetMap, so nearby general law offices are shown below—call to confirm representation or check the free public defender directories at the bottom.
            </>
          )}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className={`rounded-2xl p-4 border text-sm font-semibold ${
            highContrast
              ? 'bg-neutral-950 border-2 border-yellow-400 text-yellow-200'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {errorMsg}
        </div>
      )}

      {/* Results Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className={`rounded-2xl p-5 border animate-pulse space-y-3 ${
                highContrast
                  ? 'bg-neutral-950 border-yellow-400/40'
                  : 'bg-white border-slate-200'
              }`}
            >
              <div
                className={`h-4 w-28 rounded ${highContrast ? 'bg-yellow-400/20' : 'bg-slate-200/70'}`}
              />
              <div
                className={`h-5 w-3/4 rounded ${highContrast ? 'bg-yellow-400/25' : 'bg-slate-200/80'}`}
              />
              <div
                className={`h-4 w-full rounded ${highContrast ? 'bg-yellow-400/15' : 'bg-slate-200/60'}`}
              />
              <div
                className={`h-9 w-full rounded-xl ${highContrast ? 'bg-yellow-400/15' : 'bg-slate-200/60'}`}
              />
            </div>
          ))}
        </div>
      ) : results.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 [&>*:last-child:nth-child(odd)]:md:col-span-2 lg:[&>*:last-child:nth-child(odd)]:col-span-1">
          {results.map((item) => {
            const dialHref = item.phone ? extractDialablePhone(item.phone) : null;
            const isSaved = Boolean(savedAttorney && savedAttorney.includes(item.name));

            return (
              <article
                key={item.id}
                className={`min-w-0 rounded-2xl p-5 border flex flex-col justify-between gap-4 transition-all ${
                  highContrast
                    ? 'bg-neutral-950 border-2 border-yellow-400 text-white'
                    : 'bg-white border-slate-200 text-slate-900 shadow-sm hover:border-slate-300 hover:shadow-md'
                }`}
              >
                <div className="space-y-2.5 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center px-2.5 py-1 rounded-lg text-[11px] font-extrabold uppercase tracking-wide ${categoryBadgeStyle(
                        item.category
                      )}`}
                    >
                      {CATEGORY_LABELS[item.category]}
                    </span>
                    {item.distanceMiles !== undefined && (
                      <span
                        className={`text-xs font-bold tabular-nums shrink-0 ${
                          highContrast ? 'text-yellow-200' : 'text-slate-500'
                        }`}
                      >
                        {item.distanceMiles} mi
                      </span>
                    )}
                  </div>

                  <h3 className="text-base sm:text-lg font-extrabold leading-snug break-words">{item.name}</h3>

                  <p
                    className={`text-xs leading-relaxed break-words ${
                      highContrast ? 'text-yellow-100' : 'text-slate-600'
                    }`}
                  >
                    {item.address}
                  </p>

                  {item.openingHours && (
                    <p
                      className={`text-[11px] font-semibold ${
                        highContrast ? 'text-yellow-300' : 'text-slate-500'
                      }`}
                    >
                      Hours: {item.openingHours}
                    </p>
                  )}
                </div>

                <div className="space-y-2 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {dialHref && item.phone && (
                      <a
                        href={dialHref}
                        className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition-colors ${
                          highContrast
                            ? 'bg-yellow-400 text-black'
                            : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        }`}
                      >
                        <PhoneCall className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{item.phone}</span>
                      </a>
                    )}

                    {item.website && (
                      <a
                        href={item.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap border transition-colors ${
                          highContrast
                            ? 'border-yellow-400 text-yellow-300 hover:bg-neutral-900'
                            : 'border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800'
                        }`}
                      >
                        <span>Website</span>
                        <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                      </a>
                    )}

                    <button
                      type="button"
                      onClick={() => handleSaveLawyer(item)}
                      className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
                        isSaved
                          ? 'bg-blue-700 text-white'
                          : highContrast
                            ? 'bg-black border border-yellow-400 text-yellow-300 hover:bg-neutral-900'
                            : 'bg-slate-900 hover:bg-slate-800 text-white'
                      }`}
                    >
                      <BookmarkCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{isSaved ? 'Saved' : 'Save as My Lawyer'}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        isOnline &&
        !errorMsg && (
          <div
            className={`rounded-2xl p-6 border text-center space-y-2 ${
              highContrast
                ? 'bg-neutral-950 border-yellow-400 text-yellow-100'
                : 'bg-white border-slate-200 text-slate-600'
            }`}
          >
            <p className="text-sm font-bold">
              No matching offices found for that filter in this location.
            </p>
            <p className="text-xs">
              Try switching to <strong>All Lawyers</strong>, searching a nearby major city, or using the free national directories below.
            </p>
          </div>
        )
      )}

      {(isImmigrantMode || category === 'immigration') && (
        <div
          data-testid="help-immigration-consular-card"
          className={`rounded-2xl p-4 sm:p-5 border-2 space-y-3 ${
            highContrast
              ? 'bg-neutral-950 border-yellow-400 text-white'
              : 'bg-red-50/50 border-red-200 text-slate-900'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-extrabold flex items-center gap-2">
                <Globe
                  className={`w-4 h-4 shrink-0 ${highContrast ? 'text-yellow-400' : 'text-red-700'}`}
                  aria-hidden="true"
                />
                <span>Immigration Legal Aid, Interpreters &amp; Consulate Notification</span>
              </h3>
              <p className={`text-xs mt-0.5 ${highContrast ? 'text-yellow-100' : 'text-slate-700'}`}>
                Request a qualified spoken-language interpreter, free EOIR immigration counsel, and immediate contact with your consulate / diplomatic mission (Vienna Convention Art. 36).
                {consulateContact?.trim() ? ` Saved Consulate: ${consulateContact.trim()}.` : ''}
              </p>
            </div>
            {consulateContact?.trim() && extractDialablePhone(consulateContact) && (
              <a
                href={extractDialablePhone(consulateContact) || undefined}
                className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-extrabold ${
                  highContrast
                    ? 'bg-yellow-400 text-black'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                }`}
              >
                <PhoneCall className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Call Consulate</span>
              </a>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {IMMIGRATION_CONSULAR_DIRECTORIES.map((item) => (
              <a
                key={item.id}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className={`rounded-xl p-3 border min-h-[44px] flex items-start justify-between gap-2 transition-colors ${
                  highContrast
                    ? 'bg-black border-yellow-400/70 text-yellow-200 hover:bg-neutral-900'
                    : 'bg-white border-red-200 hover:border-red-400 text-slate-900'
                }`}
              >
                <div className="space-y-0.5 min-w-0">
                  <div
                    className={`text-[10px] font-extrabold uppercase tracking-wider ${
                      highContrast ? 'text-yellow-400' : 'text-red-700'
                    }`}
                  >
                    {item.focus}
                  </div>
                  <div className="text-xs sm:text-sm font-extrabold">{item.name}</div>
                  <p className={`text-xs leading-snug ${highContrast ? 'text-yellow-100' : 'text-slate-600'}`}>
                    {item.description}
                  </p>
                </div>
                <ExternalLink className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              </a>
            ))}
          </div>
        </div>
      )}

      {/* Crawled 50-State + DC Public Defenders & Police/Federal Accountability Firms */}
      {(() => {
        const activeStateRecord =
          stateDirectory.states?.[selectedStateCode] ||
          stateDirectory.states?.[mapJurisdictionToStateCode(jurisdiction)];
        const stateDefenders = activeStateRecord?.publicDefenders || [];
        const stateFirms = activeStateRecord?.civilRightsFirms || [];
        const matchedStatePolicy = Object.values(CITY_POLICY_CACHE.cities || {}).find(
          (c) => c.stateCode === selectedStateCode
        );

        return (
          <div
            data-testid="state-crawled-directory"
            className={`rounded-2xl p-5 sm:p-6 border space-y-5 ${
              highContrast
                ? 'bg-neutral-950 border-2 border-yellow-400 text-white'
                : 'bg-white border-slate-200 text-slate-900 shadow-sm'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-lg sm:text-xl font-extrabold tracking-tight">
                  50-State Public Defenders &amp; Police/Federal Accountability Counsel
                </h3>
                <p
                  className={`text-xs sm:text-sm mt-1 ${
                    highContrast ? 'text-yellow-100' : 'text-slate-600'
                  }`}
                >
                  Cached across {stateDirectory.totalStates} U.S. states &amp; DC: public defender &amp; legal aid offices, state use-of-force statutes, official State Bar links, and civil rights firms with documented suits against police or federal agencies.
                </p>
              </div>

              <div className="w-full sm:w-auto min-w-0 shrink-0">
                <label htmlFor="state-directory-select" className="block text-[11px] font-bold mb-1">
                  Select State / DC
                </label>
                <select
                  id="state-directory-select"
                  data-testid="state-directory-select"
                  value={selectedStateCode}
                  onChange={(e) => setSelectedStateCode(e.target.value)}
                  className={`w-full sm:w-auto max-w-full min-w-0 truncate min-h-[42px] px-3 py-2 rounded-xl border text-xs sm:text-sm font-bold cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                    highContrast
                      ? 'bg-black border-yellow-400 text-yellow-300'
                      : 'bg-slate-50 border-slate-300 text-slate-900'
                  }`}
                >
                  {US_STATES.map((st) => (
                    <option key={st.code} value={st.code}>
                      {st.name} ({st.code})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {matchedStatePolicy && (() => {
              const nonEmergHref = extractDialablePhone(matchedStatePolicy.nonEmergencyPhone);
              return (
                <div
                  className={`rounded-xl p-3 border flex flex-wrap items-center justify-between gap-2.5 text-xs ${
                    highContrast
                      ? 'bg-black border-yellow-400/70 text-yellow-100'
                      : 'bg-slate-50 border-slate-200 text-slate-800'
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="font-extrabold">
                      {matchedStatePolicy.stateName} · {matchedStatePolicy.departmentName}:
                    </span>
                    {nonEmergHref ? (
                      <a
                        href={nonEmergHref}
                        className={`inline-flex items-center gap-1 min-h-[40px] px-2.5 py-1 rounded-lg font-extrabold ${
                          highContrast
                            ? 'bg-yellow-400 text-black'
                            : 'bg-blue-100 hover:bg-blue-200 text-blue-900'
                        }`}
                      >
                        <PhoneCall className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>{matchedStatePolicy.nonEmergencyPhone}</span>
                      </a>
                    ) : (
                      <span>{matchedStatePolicy.nonEmergencyPhone}</span>
                    )}
                  </div>
                  <a
                    href={matchedStatePolicy.stateBarUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg font-extrabold whitespace-nowrap shrink-0 border ${
                      highContrast
                        ? 'border-yellow-400 text-yellow-300'
                        : 'bg-white border-slate-300 text-blue-800 hover:bg-blue-50'
                    }`}
                  >
                    <span>{matchedStatePolicy.stateCode} State Bar Referral</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </a>
                </div>
              );
            })()}

            {(() => {
              const renderDirectoryCard = (opts: {
                id: string;
                badge: string;
                name: string;
                city?: string;
                stateCode: string;
                notableCase?: string;
                description: string;
                phone?: string;
                website?: string;
                websiteLabel: string;
                sourceName: string;
                cardBorderClass: string;
                badgeClass: string;
              }) => {
                const dial = opts.phone ? extractDialablePhone(opts.phone) : null;
                const isSaved = Boolean(savedAttorney && savedAttorney.includes(opts.name));
                return (
                  <article
                    key={opts.id}
                    className={`rounded-xl p-3.5 border space-y-2 ${opts.cardBorderClass}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span
                          className={`inline-block text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded ${opts.badgeClass}`}
                        >
                          {opts.badge}
                        </span>
                        <h5 className="text-sm font-extrabold mt-1 leading-snug">{opts.name}</h5>
                      </div>
                      {opts.city && (
                        <span
                          className={`text-[11px] font-semibold shrink-0 ${
                            highContrast ? 'text-yellow-200' : 'text-slate-500'
                          }`}
                        >
                          {opts.city}, {opts.stateCode}
                        </span>
                      )}
                    </div>

                    {opts.notableCase && (
                      <div
                        className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold ${
                          highContrast
                            ? 'bg-black border border-yellow-400/50 text-yellow-200'
                            : 'bg-slate-100 text-slate-800'
                        }`}
                      >
                        Documented Filing: {opts.notableCase}
                      </div>
                    )}

                    <p
                      className={`text-xs leading-relaxed ${
                        highContrast ? 'text-yellow-100' : 'text-slate-600'
                      }`}
                    >
                      {opts.description}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      {dial && opts.phone && (
                        <a
                          href={dial}
                          className={`inline-flex items-center gap-1 min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-extrabold ${
                            highContrast
                              ? 'bg-yellow-400 text-black'
                              : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          }`}
                        >
                          <PhoneCall className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>{opts.phone}</span>
                        </a>
                      )}

                      {opts.website && (
                        <a
                          href={opts.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`inline-flex items-center gap-1 min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold border ${
                            highContrast
                              ? 'border-yellow-400 text-yellow-300'
                              : 'border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800'
                          }`}
                        >
                          <span>{opts.websiteLabel}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                        </a>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          const val = opts.phone ? `${opts.name} ${opts.phone}` : opts.name;
                          onSaveAttorney(val);
                          onShowToast(`Saved "${opts.name}" to your Urgent Alert lawyer button.`);
                        }}
                        className={`inline-flex items-center gap-1 min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold ${
                          isSaved
                            ? 'bg-blue-700 text-white'
                            : highContrast
                              ? 'bg-black border border-yellow-400 text-yellow-300'
                              : 'bg-slate-900 hover:bg-slate-800 text-white'
                        }`}
                      >
                        <BookmarkCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>{isSaved ? 'Saved' : 'Save as My Lawyer'}</span>
                      </button>
                    </div>

                    <div
                      className={`text-[10px] ${
                        highContrast ? 'text-yellow-300/70' : 'text-slate-400'
                      }`}
                    >
                      Source: {opts.sourceName}
                    </div>
                  </article>
                );
              };

              return (
                <div className="grid grid-cols-1 lg:grid-cols-2 lg:items-start gap-4">
                  {/* Column 1: Public Defender & Free Indigent Defense */}
                  <div
                    className={`rounded-2xl p-4 border space-y-3 ${
                      highContrast
                        ? 'bg-black border-yellow-400/70'
                        : 'bg-emerald-50/50 border-emerald-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-sm sm:text-base font-extrabold flex items-center gap-2">
                        <ShieldAlert
                          className={`w-4 h-4 shrink-0 ${
                            highContrast ? 'text-yellow-300' : 'text-emerald-700'
                          }`}
                          aria-hidden="true"
                        />
                        <span>Public Defenders &amp; Free Legal Aid</span>
                      </h4>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold ${
                          highContrast
                            ? 'bg-yellow-400 text-black'
                            : 'bg-emerald-100 text-emerald-900'
                        }`}
                      >
                        {stateDefenders.length} in {selectedStateCode}
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {stateDefenders.map((def) =>
                        renderDirectoryCard({
                          id: def.id,
                          badge: def.officeType,
                          name: def.name,
                          city: def.city,
                          stateCode: def.stateCode,
                          description: def.description,
                          phone: def.phone,
                          website: def.website,
                          websiteLabel: 'Official Site',
                          sourceName: def.sourceName,
                          cardBorderClass: highContrast
                            ? 'bg-neutral-950 border-yellow-400/50 text-white'
                            : 'bg-white border-emerald-100 text-slate-900',
                          badgeClass: highContrast
                            ? 'bg-yellow-400 text-black'
                            : 'bg-emerald-100 text-emerald-900',
                        })
                      )}
                    </div>
                  </div>

                  {/* Column 2: Civil Rights Firms & Counsel Suing Police / Federal Government */}
                  <div
                    className={`rounded-2xl p-4 border space-y-3 ${
                      highContrast
                        ? 'bg-black border-yellow-400/70'
                        : 'bg-blue-50/50 border-blue-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-sm sm:text-base font-extrabold flex items-center gap-2">
                        <Gavel
                          className={`w-4 h-4 shrink-0 ${
                            highContrast ? 'text-yellow-300' : 'text-blue-700'
                          }`}
                          aria-hidden="true"
                        />
                        <span>Counsel Suing Police &amp; Federal Agencies</span>
                      </h4>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold ${
                          highContrast
                            ? 'bg-yellow-400 text-black'
                            : 'bg-blue-100 text-blue-900'
                        }`}
                      >
                        {stateFirms.length} in {selectedStateCode}
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {stateFirms.map((firm) =>
                        renderDirectoryCard({
                          id: firm.id,
                          badge: firm.focus,
                          name: firm.name,
                          city: firm.city,
                          stateCode: firm.stateCode,
                          notableCase: firm.notableCase,
                          description: firm.description,
                          phone: firm.phone,
                          website: firm.website,
                          websiteLabel: 'Practice / Case Record',
                          sourceName: firm.sourceName,
                          cardBorderClass: highContrast
                            ? 'bg-neutral-950 border-yellow-400/50 text-white'
                            : 'bg-white border-blue-100 text-slate-900',
                          badgeClass: highContrast
                            ? 'bg-yellow-400 text-black'
                            : 'bg-blue-100 text-blue-900',
                        })
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        );
      })()}

      {/* Low Monthly-Fee Legal Protection & On-Demand Encounter Services */}
      <details
        data-testid="monthly-legal-plans-section"
        className={`group rounded-2xl p-4 sm:p-5 border ${
          highContrast
            ? 'bg-neutral-950 border-2 border-yellow-400 text-white'
            : 'bg-white border-slate-200 text-slate-900 shadow-sm'
        }`}
      >
        <summary className="list-none cursor-pointer flex items-center justify-between gap-3 min-h-[40px]">
          <div>
            <h3 className="text-base sm:text-lg font-extrabold tracking-tight">
              Low-Cost Monthly Legal Plans &amp; Roadside Apps ({legalPlans.length})
            </h3>
            <p className={`text-xs mt-0.5 ${highContrast ? 'text-yellow-100' : 'text-slate-600'}`}>
              Optional subscription &amp; traffic-ticket apps for 24/7 hotline defense (non-endorsed).
            </p>
          </div>
          <ChevronDown
            className="w-4 h-4 shrink-0 transition-transform group-open:rotate-180"
            aria-hidden="true"
          />
        </summary>

        <div className="space-y-4 pt-3.5">
          <div
            data-testid="legal-plans-disclosure"
            className={`rounded-xl p-3 border text-xs leading-relaxed font-semibold ${
              highContrast
                ? 'bg-black border-2 border-yellow-400 text-yellow-200'
                : 'bg-slate-100 border-slate-300 text-slate-800'
            }`}
          >
            {dict.non_endorsement_notice}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 [&>*:last-child:nth-child(odd)]:md:col-span-2">
            {legalPlans.map((plan) => (
              <article
                key={plan.id}
                data-testid={`legal-plan-${plan.id}`}
                className={`rounded-2xl p-4 border flex flex-col justify-between gap-3 ${
                  highContrast
                    ? 'bg-black border-yellow-400/70 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-md text-xs font-extrabold ${
                        highContrast ? 'bg-yellow-400 text-black' : 'bg-blue-700 text-white'
                      }`}
                    >
                      {plan.monthlyPriceLabel}
                    </span>
                    {plan.annualNote && (
                      <span
                        className={`text-[11px] font-semibold ${
                          highContrast ? 'text-yellow-200' : 'text-slate-500'
                        }`}
                      >
                        {plan.annualNote}
                      </span>
                    )}
                  </div>

                  <h4 className="text-base font-extrabold leading-snug">{plan.name}</h4>
                  <p
                    className={`text-xs font-semibold ${
                      highContrast ? 'text-yellow-100' : 'text-slate-700'
                    }`}
                  >
                    {plan.bestFor}
                  </p>

                  <ul
                    className={`space-y-1 text-xs leading-relaxed list-disc ps-4 ${
                      highContrast ? 'text-yellow-100' : 'text-slate-600'
                    }`}
                  >
                    {plan.encounterFeatures.map((feat) => (
                      <li key={feat}>{feat}</li>
                    ))}
                  </ul>

                  {plan.lowIncomeNote && (
                    <div
                      className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold ${
                        highContrast
                          ? 'bg-neutral-900 text-yellow-300'
                          : 'bg-emerald-50 border border-emerald-200 text-emerald-900'
                      }`}
                    >
                      {plan.lowIncomeNote}
                    </div>
                  )}
                </div>

                <div className="pt-1">
                  <a
                    href={plan.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-colors ${
                      highContrast
                        ? 'bg-yellow-400 text-black hover:bg-yellow-300'
                        : 'bg-slate-900 hover:bg-slate-800 text-white'
                    }`}
                  >
                    <span>Compare Plan &amp; Terms</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </a>
                </div>
              </article>
            ))}
          </div>
        </div>
      </details>

      {/* Free Public Defender & Legal Aid National Directories */}
      <div
        className={`rounded-2xl p-4 sm:p-5 border space-y-3.5 ${
          highContrast
            ? 'bg-neutral-950 border-2 border-yellow-400 text-white'
            : 'bg-slate-900 border-slate-800 text-white'
        }`}
      >
        <div>
          <h3 className="text-base sm:text-lg font-extrabold flex items-center gap-2">
            <Scale
              className={`w-5 h-5 shrink-0 ${highContrast ? 'text-yellow-400' : 'text-amber-300'}`}
              aria-hidden="true"
            />
            <span>Free Public Defenders, Legal Aid &amp; Bar Referrals</span>
          </h3>
          <p className={`text-xs mt-0.5 ${highContrast ? 'text-yellow-100' : 'text-slate-300'}`}>
            If detained or unable to afford counsel for jailable charges, invoke your 6th Amendment right to appointed defense.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {directories.map((dir) => (
            <a
              key={dir.id}
              href={dir.url}
              target="_blank"
              rel="noopener noreferrer"
              className={`rounded-xl min-h-[44px] border p-3.5 flex items-start justify-between gap-3 transition-colors ${
                highContrast
                  ? 'bg-black hover:bg-neutral-900 border-yellow-400/60'
                  : 'bg-white/10 hover:bg-white/15 border-white/15'
              }`}
            >
              <div className="space-y-1">
                <div
                  className={`text-xs font-extrabold uppercase tracking-wider ${
                    highContrast ? 'text-yellow-400' : 'text-amber-300'
                  }`}
                >
                  {dir.focus}
                </div>
                <div className="text-sm font-extrabold text-white">{dir.name}</div>
                <p
                  className={`text-xs leading-relaxed ${
                    highContrast ? 'text-yellow-100' : 'text-slate-200'
                  }`}
                >
                  {dir.description}
                </p>
              </div>
              <ExternalLink
                className={`w-4 h-4 shrink-0 mt-1 ${
                  highContrast ? 'text-yellow-400' : 'text-amber-300'
                }`}
                aria-hidden="true"
              />
            </a>
          ))}
        </div>
      </div>

      <p
        className={`text-xs text-center leading-relaxed px-2 ${
          highContrast ? 'text-yellow-200' : 'text-slate-500'
        }`}
      >
        Public directory sources ({data?.sourcesUsed.join(', ') || 'OpenStreetMap Nominatim, Komoot Photon & Zippopotam.us'}) for informational use only — no endorsement or attorney-client relationship.
      </p>
    </section>
  );
};
