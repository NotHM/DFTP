import type {
  ArrestedLocationFix,
  CityPolicyCache,
  FreeLegalDirectory,
  LawyerCategory,
  LawyerListing,
  LawyerSearchResponse,
  PracticeArea,
  StateDirectoryResponse,
} from '../types';
import {
  findUsStateCode,
  resolveCityPolicyForContext,
  US_STATES,
} from './logic';

const STATIC_HOST_SUFFIXES = [
  '.github.io',
  '.gitlab.io',
  '.pages.dev',
  '.surge.sh',
  '.bitbucket.io',
];

let runtimeBackendUnavailable = false;

export function isLocalhostOrigin(): boolean {
  if (typeof window === 'undefined' || !window.location) return true;
  const host = (window.location.hostname || '').toLowerCase();
  return (
    host === '' ||
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '[::1]' ||
    host.endsWith('.local')
  );
}

/**
 * Returns true when running on a known static hosting provider (such as GitHub Pages)
 * or local file:// bundle where no Express `/api/*` backend exists.
 */
export function isKnownStaticHost(): boolean {
  if (typeof window === 'undefined' || !window.location) return false;
  const protocol = (window.location.protocol || '').toLowerCase();
  if (protocol === 'file:') return true;
  const host = (window.location.hostname || '').toLowerCase();
  if (!host) return false;
  return STATIC_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix));
}

export function shouldSkipBackendApi(): boolean {
  return isKnownStaticHost() || runtimeBackendUnavailable;
}

/**
 * Remember backend `/api/*` unavailability for the rest of the browser session
 * on non-localhost origins (e.g., custom CNAME static domains) so subsequent calls
 * avoid repeated 404/405 console noise. Localhost is excluded so dev servers and
 * mocked test suites keep hitting `/api/*` normally.
 */
export function markBackendApiUnavailable(): void {
  if (!isLocalhostOrigin()) {
    runtimeBackendUnavailable = true;
  }
}

export function resetBackendApiAvailabilityForTests(): void {
  runtimeBackendUnavailable = false;
}

const US_ZIP_PREFIX_TO_STATE: Array<[number, number, string]> = [
  [5, 5, 'NY'],
  [6, 9, 'PR'],
  [10, 27, 'MA'],
  [28, 29, 'RI'],
  [30, 38, 'NH'],
  [39, 49, 'ME'],
  [50, 59, 'VT'],
  [60, 69, 'CT'],
  [70, 89, 'NJ'],
  [100, 149, 'NY'],
  [150, 196, 'PA'],
  [197, 199, 'DE'],
  [200, 200, 'DC'],
  [201, 201, 'VA'],
  [202, 205, 'DC'],
  [206, 219, 'MD'],
  [220, 246, 'VA'],
  [247, 268, 'WV'],
  [270, 289, 'NC'],
  [290, 299, 'SC'],
  [300, 319, 'GA'],
  [320, 349, 'FL'],
  [350, 369, 'AL'],
  [370, 385, 'TN'],
  [386, 397, 'MS'],
  [398, 399, 'GA'],
  [400, 427, 'KY'],
  [430, 459, 'OH'],
  [460, 479, 'IN'],
  [480, 499, 'MI'],
  [500, 528, 'IA'],
  [530, 549, 'WI'],
  [550, 567, 'MN'],
  [570, 577, 'SD'],
  [580, 588, 'ND'],
  [590, 599, 'MT'],
  [600, 629, 'IL'],
  [630, 658, 'MO'],
  [660, 679, 'KS'],
  [680, 693, 'NE'],
  [700, 714, 'LA'],
  [716, 729, 'AR'],
  [730, 731, 'OK'],
  [733, 733, 'TX'],
  [734, 749, 'OK'],
  [750, 799, 'TX'],
  [800, 816, 'CO'],
  [820, 831, 'WY'],
  [832, 838, 'ID'],
  [840, 847, 'UT'],
  [850, 865, 'AZ'],
  [870, 884, 'NM'],
  [885, 885, 'TX'],
  [889, 898, 'NV'],
  [900, 961, 'CA'],
  [967, 968, 'HI'],
  [970, 979, 'OR'],
  [980, 994, 'WA'],
  [995, 999, 'AK'],
];

export function mapUsZipToStateCode(zipOrLocation: string): string | null {
  const zipMatch = (zipOrLocation || '').match(/\b(\d{5})(?:-\d{4})?\b/);
  if (!zipMatch) return null;
  const prefix = parseInt(zipMatch[1].slice(0, 3), 10);
  if (!Number.isFinite(prefix)) return null;
  for (const [start, end, stateCode] of US_ZIP_PREFIX_TO_STATE) {
    if (prefix >= start && prefix <= end) {
      return stateCode === 'PR' ? null : stateCode;
    }
  }
  return null;
}

export async function lookupUsZipLocation(
  zipCode: string
): Promise<{ city: string; stateCode: string; label: string; lat?: number; lon?: number } | null> {
  const clean = zipCode.trim().slice(0, 5);
  if (!/^\d{5}$/.test(clean) || typeof fetch !== 'function') return null;
  try {
    const res = await fetch(`https://api.zippopotam.us/us/${clean}`, {
      signal: AbortSignal.timeout(3500),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      places?: Array<{
        'place name'?: string;
        'state abbreviation'?: string;
        latitude?: string;
        longitude?: string;
      }>;
    };
    const place = json?.places?.[0];
    if (!place) return null;
    const city = (place['place name'] || '').trim();
    const stateCode = (place['state abbreviation'] || '').trim().toUpperCase();
    if (!city || !stateCode) return null;
    const lat = place.latitude ? parseFloat(place.latitude) : undefined;
    const lon = place.longitude ? parseFloat(place.longitude) : undefined;
    return {
      city,
      stateCode,
      label: `${city}, ${stateCode} ${clean}`,
      lat: Number.isFinite(lat) ? lat : undefined,
      lon: Number.isFinite(lon) ? lon : undefined,
    };
  } catch {
    return null;
  }
}

export async function reverseGeocodePublic(
  lat: number,
  lon: number
): Promise<Partial<ArrestedLocationFix> | null> {
  if (typeof fetch !== 'function') return null;
  try {
    const res = await fetch(
      `https://photon.komoot.io/reverse?lat=${encodeURIComponent(String(lat))}&lon=${encodeURIComponent(String(lon))}&limit=1`,
      { signal: AbortSignal.timeout(3500) }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as {
      features?: Array<{
        properties?: {
          housenumber?: string;
          street?: string;
          name?: string;
          city?: string;
          town?: string;
          county?: string;
          state?: string;
          postcode?: string;
        };
      }>;
    };
    const props = json?.features?.[0]?.properties;
    if (!props) return null;
    const street = [props.housenumber, props.street].filter(Boolean).join(' ').trim() || props.name || '';
    const city = (props.city || props.town || props.county || '').trim();
    const stateCode = findUsStateCode(props.state || '') || (props.state || '').trim();
    const formattedAddress = [street, city, [stateCode, props.postcode].filter(Boolean).join(' ')]
      .filter(Boolean)
      .join(', ');
    if (!formattedAddress) return null;
    return {
      streetAddress: street || formattedAddress,
      city: city || 'Unknown City',
      stateCode: stateCode || '',
      formattedAddress,
      mapsUrl: `https://maps.google.com/?q=${lat.toFixed(6)},${lon.toFixed(6)}`,
      source: 'OpenStreetMap Photon (Client)',
    };
  } catch {
    return null;
  }
}

function resolveStateFromInput(opts: {
  location: string;
  lat?: number;
  lon?: number;
  cityPolicies: CityPolicyCache;
  fallbackStateCode: string;
}): { stateCode: string; locationLabel: string; matchedCityName?: string } {
  const trimmed = (opts.location || '').trim();
  const cities = opts.cityPolicies?.cities || {};

  if (typeof opts.lat === 'number' && typeof opts.lon === 'number') {
    const nearest = resolveCityPolicyForContext({
      lat: opts.lat,
      lon: opts.lon,
      cityPolicies: cities,
    });
    if (nearest) {
      return {
        stateCode: nearest.stateCode,
        locationLabel: `${nearest.cityName}, ${nearest.stateCode}`,
        matchedCityName: nearest.cityName,
      };
    }
  }

  // 1. Direct state code or full state name match
  const explicitState = findUsStateCode(trimmed);
  if (explicitState) {
    return {
      stateCode: explicitState,
      locationLabel: trimmed,
    };
  }

  // 2. US 5-digit ZIP prefix match
  const zipState = mapUsZipToStateCode(trimmed);
  if (zipState) {
    const stateName = US_STATES.find((s) => s.code === zipState)?.name || zipState;
    return {
      stateCode: zipState,
      locationLabel: `${stateName} (ZIP ${trimmed.match(/\b\d{5}\b/)?.[0] || trimmed})`,
    };
  }

  // 3. Match any bundled city name (e.g., "Phoenix", "Tempe", "Austin")
  const lower = trimmed.toLowerCase();
  if (lower) {
    const matchedCity = Object.values(cities).find(
      (c) =>
        lower.includes(c.cityName.toLowerCase()) ||
        c.cityName.toLowerCase() === lower
    );
    if (matchedCity) {
      return {
        stateCode: matchedCity.stateCode,
        locationLabel: `${matchedCity.cityName}, ${matchedCity.stateCode}`,
        matchedCityName: matchedCity.cityName,
      };
    }
  }

  const fallbackName =
    US_STATES.find((s) => s.code === opts.fallbackStateCode)?.name || opts.fallbackStateCode;
  return {
    stateCode: opts.fallbackStateCode,
    locationLabel: trimmed || fallbackName,
  };
}

/**
 * Client-side legal directory search used on static hosts (GitHub Pages / offline PWA)
 * so ZIP, city, state, keyword, and practice-area filtering return immediate bundled results
 * with zero `/api/*` 404/405 errors.
 */
export async function searchBundledLegalDirectory(opts: {
  location: string;
  lat?: number;
  lon?: number;
  category: PracticeArea;
  query: string;
  isOnline: boolean;
  fallbackStateCode: string;
  stateDirectory: StateDirectoryResponse;
  cityPolicies: CityPolicyCache;
  freeDirectories: FreeLegalDirectory[];
}): Promise<LawyerSearchResponse & { resolvedStateCode: string }> {
  let effectiveLocation = (opts.location || '').trim();
  let zipResolvedState: string | null = null;
  const zipMatch = effectiveLocation.match(/^\d{5}(?:-\d{4})?$/);
  if (zipMatch && opts.isOnline) {
    const zipInfo = await lookupUsZipLocation(zipMatch[0]);
    if (zipInfo) {
      effectiveLocation = zipInfo.label;
      zipResolvedState = zipInfo.stateCode;
    }
  }

  const resolved = resolveStateFromInput({
    location: effectiveLocation,
    lat: opts.lat,
    lon: opts.lon,
    cityPolicies: opts.cityPolicies,
    fallbackStateCode: zipResolvedState || opts.fallbackStateCode || 'AZ',
  });
  const stateCode = zipResolvedState || resolved.stateCode;
  const stateEntry = opts.stateDirectory?.states?.[stateCode];
  const stateName =
    stateEntry?.stateName ||
    US_STATES.find((s) => s.code === stateCode)?.name ||
    stateCode;

  const matchingCities = Object.values(opts.cityPolicies?.cities || {}).filter(
    (c) => c.stateCode === stateCode
  );
  const primaryCity =
    matchingCities.find(
      (c) =>
        resolved.matchedCityName &&
        c.cityName.toLowerCase() === resolved.matchedCityName.toLowerCase()
    ) || matchingCities[0];
  const centerLat = opts.lat ?? primaryCity?.lat ?? 33.4484;
  const centerLon = opts.lon ?? primaryCity?.lon ?? -112.074;

  const listings: LawyerListing[] = [];

  if (stateEntry) {
    for (const office of stateEntry.publicDefenders || []) {
      listings.push({
        id: `bundled-pd-${office.id}`,
        name: office.name,
        category: 'public_defender',
        address: office.city
          ? `${office.city}, ${office.stateCode} · ${office.officeType}`
          : `${office.stateName} · ${office.officeType} (${office.sourceName})`,
        phone: office.phone,
        website: office.website,
        openingHours: office.description,
        lat: centerLat,
        lon: centerLon,
        source: office.sourceName || 'Bundled 50-State Directory',
      });
    }

    for (const firm of stateEntry.civilRightsFirms || []) {
      const cat: LawyerCategory =
        /immigration|consular|asylum|deportation/i.test(`${firm.name} ${firm.focus} ${firm.description}`)
          ? 'immigration'
          : 'criminal_defense';
      listings.push({
        id: `bundled-cr-${firm.id}`,
        name: firm.name,
        category: cat,
        address: firm.city
          ? `${firm.city}, ${firm.stateCode} · ${firm.focus}`
          : `${firm.stateName} · ${firm.focus}`,
        phone: firm.phone,
        website: firm.website,
        openingHours: firm.notableCase
          ? `Notable litigation: ${firm.notableCase}`
          : firm.description,
        lat: centerLat,
        lon: centerLon,
        source: firm.sourceName || 'Bundled Civil Rights Directory',
      });
    }
  }

  // Add state bar lawyer referral office from bundled city policies for general/traffic/PI/criminal defense
  if (primaryCity?.stateBarUrl) {
    listings.push({
      id: `bundled-bar-${stateCode}`,
      name: `${stateName} State Bar Lawyer Referral Service`,
      category:
        opts.category === 'traffic' ||
        opts.category === 'personal_injury' ||
        opts.category === 'criminal_defense'
          ? opts.category
          : 'general',
      address: `${primaryCity.cityName}, ${stateCode} · Official State Bar Licensed Attorney Referral`,
      website: primaryCity.stateBarUrl,
      openingHours: 'Verify licensed traffic, criminal defense, personal injury & immigration counsel',
      lat: centerLat,
      lon: centerLon,
      source: 'State Bar Directory',
    });
  }

  // When filtering for Immigration / Consular, include official EOIR & ImmigrationLawHelp entries
  if (opts.category === 'immigration' || /immig|ice|visa|asylum|consulat|deport/i.test(opts.query)) {
    listings.unshift(
      {
        id: `bundled-imm-eoir-${stateCode}`,
        name: `DOJ EOIR Free & Pro Bono Immigration Counsel (${stateName})`,
        category: 'immigration',
        address: `${stateName} · Official U.S. Department of Justice Pro Bono List`,
        website: 'https://www.justice.gov/eoir/list-pro-bono-legal-service-providers',
        openingHours: 'Official DOJ roster of free & pro bono removal defense counsel',
        lat: centerLat,
        lon: centerLon,
        source: 'DOJ EOIR',
      },
      {
        id: `bundled-imm-ilaw-${stateCode}`,
        name: `ImmigrationLawHelp.org Nonprofit Directory (${stateName})`,
        category: 'immigration',
        address: `${stateName} · Nonprofit Immigration Legal Aid Locator`,
        website: 'https://www.immigrationlawhelp.org/',
        openingHours: 'Free and low-cost nonprofit immigration legal programs by state & ZIP',
        lat: centerLat,
        lon: centerLon,
        source: 'ImmigrationLawHelp.org',
      }
    );
  }

  // Apply category + keyword filter cleanly with graceful fallback to all state listings
  const kw = (opts.query || '').trim().toLowerCase();
  let filtered = listings.filter((item) => {
    if (opts.category !== 'all' && item.category !== opts.category) {
      return false;
    }
    if (kw) {
      const hay = `${item.name} ${item.address} ${item.openingHours || ''}`.toLowerCase();
      return hay.includes(kw);
    }
    return true;
  });

  let generalFallbackUsed = false;
  if (filtered.length === 0 && listings.length > 0) {
    filtered = kw
      ? listings.filter((item) =>
          `${item.name} ${item.address} ${item.openingHours || ''}`.toLowerCase().includes(kw)
        )
      : listings;
    if (filtered.length === 0) {
      filtered = listings;
    }
    generalFallbackUsed = opts.category !== 'all';
  }

  return {
    locationLabel: resolved.locationLabel,
    center: { lat: centerLat, lon: centerLon },
    category: opts.category,
    query: opts.query,
    results: filtered,
    generalFallbackUsed,
    sourcesUsed: ['Bundled 50-State Directory (LawHelp, LSC, ACLU, State Bar)'],
    freeDirectories: opts.freeDirectories,
    resolvedStateCode: stateCode,
  };
}
