import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  CityPolicyCache,
  FreeLegalDirectory,
  JurisdictionCode,
  KokoroVoiceId,
  LawyerCategory,
  LawyerListing,
  LawyerSearchResponse,
  NonEmergencyInfo,
  OnnxVoiceEngineId,
  PracticeArea,
  StateDirectoryResponse,
  TtsTraceEntry,
} from './src/types.ts';
import {
  classifyLawyerPracticeArea,
  findUsStateCode,
  haversineMiles,
  isLikelyLegalOffice,
  normalizePhoneDisplay,
  normalizeWebsiteUrl,
  resolveCityPolicyForContext,
  resolveNonEmergencyDispatch,
} from './src/utils/logic.ts';
import { MONTHLY_LEGAL_PLANS } from './src/data/legalPlans.ts';
import { crawlStateDirectory } from './backend/crawler/crawlStateDirectory.ts';
import { crawlAllCityPolicies } from './backend/crawler/crawlCityPolicies.ts';
import {
  loadExistingTtsManifest,
  synthesizePhraseWithLocalAi,
  TTS_MODEL_ID,
  warmLocalTtsModel,
} from './backend/tts/generateTtsCache.ts';
import { createTtsBackendMonitor } from './backend/tts/ttsMonitor.ts';
import { fnv1aVoiceCacheKey, normalizeRawSpeechInput } from './src/utils/ttsProsody.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const USER_AGENT = 'DFTP-KnowYourRights/1.0 (civic legal help directory)';

const FREE_DIRECTORIES: FreeLegalDirectory[] = [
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

interface CacheEntry {
  expiresAt: number;
  data: LawyerSearchResponse;
}

const searchCache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 5 * 60 * 1000;

interface ResolvedCenter {
  lat: number;
  lon: number;
  label: string;
  source: string;
}

interface NominatimItem {
  osm_type?: string;
  osm_id?: number;
  lat: string;
  lon: string;
  name?: string;
  display_name?: string;
  class?: string;
  type?: string;
  address?: Record<string, string | undefined>;
  extratags?: Record<string, string | undefined>;
}

interface PhotonFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    osm_type?: string;
    osm_id?: number;
    name?: string;
    housenumber?: string;
    street?: string;
    city?: string;
    county?: string;
    state?: string;
    postcode?: string;
    countrycode?: string;
    osm_key?: string;
    osm_value?: string;
  };
}

async function fetchJson<T>(url: string, headers: Record<string, string> = {}, timeoutMs = 8000): Promise<T> {
  const res = await fetch(url, {
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'application/json',
      ...headers,
    },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} from ${new URL(url).hostname}`);
  }
  return (await res.json()) as T;
}

async function resolveLocationCenter(params: {
  location?: string;
  lat?: number;
  lon?: number;
}): Promise<ResolvedCenter | null> {
  const { location, lat, lon } = params;

  if (typeof lat === 'number' && typeof lon === 'number' && Number.isFinite(lat) && Number.isFinite(lon)) {
    try {
      const rev = await fetchJson<NominatimItem>(
        `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&lat=${lat}&lon=${lon}`
      );
      const city = rev.address?.city || rev.address?.town || rev.address?.village || rev.address?.county;
      const state = rev.address?.state;
      const label = [city, state].filter(Boolean).join(', ') || rev.display_name || `${lat.toFixed(3)}, ${lon.toFixed(3)}`;
      return { lat, lon, label, source: 'OpenStreetMap Nominatim' };
    } catch {
      return { lat, lon, label: `${lat.toFixed(3)}, ${lon.toFixed(3)}`, source: 'Device GPS' };
    }
  }

  const trimmed = (location || '').trim();
  if (!trimmed) return null;

  if (/^\d{5}$/.test(trimmed)) {
    try {
      const zipData = await fetchJson<{
        places?: Array<{
          'place name': string;
          longitude: string;
          latitude: string;
          'state abbreviation': string;
        }>;
      }>(`https://api.zippopotam.us/us/${trimmed}`);
      const place = zipData.places?.[0];
      if (place) {
        return {
          lat: parseFloat(place.latitude),
          lon: parseFloat(place.longitude),
          label: `${place['place name']}, ${place['state abbreviation']} ${trimmed}`,
          source: 'Zippopotam.us ZIP API',
        };
      }
    } catch {
      // Fall through to Nominatim
    }
  }

  try {
    const usResults = await fetchJson<NominatimItem[]>(
      `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=1&countrycodes=us&q=${encodeURIComponent(trimmed)}`
    );
    const first = usResults[0];
    if (first) {
      const city = first.address?.city || first.address?.town || first.address?.village || first.address?.county;
      const state = first.address?.state;
      return {
        lat: parseFloat(first.lat),
        lon: parseFloat(first.lon),
        label: [city, state].filter(Boolean).join(', ') || first.display_name || trimmed,
        source: 'OpenStreetMap Nominatim',
      };
    }

    const globalResults = await fetchJson<NominatimItem[]>(
      `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=1&q=${encodeURIComponent(trimmed)}`
    );
    const globalFirst = globalResults[0];
    if (globalFirst) {
      return {
        lat: parseFloat(globalFirst.lat),
        lon: parseFloat(globalFirst.lon),
        label: globalFirst.display_name || trimmed,
        source: 'OpenStreetMap Nominatim',
      };
    }
  } catch {
    return null;
  }

  return null;
}

function buildSearchTerms(category: PracticeArea, customQuery: string): {
  nominatimTerms: string[];
  photonTerms: string[];
} {
  const q = customQuery.trim();
  if (q) {
    return {
      nominatimTerms: [q, `${q} lawyer`],
      photonTerms: [q, 'lawyer'],
    };
  }

  switch (category) {
    case 'traffic':
      return {
        nominatimTerms: ['traffic', 'dui', 'lawyer'],
        photonTerms: ['traffic', 'dui', 'ticket'],
      };
    case 'personal_injury':
      return {
        nominatimTerms: ['injury', 'accident', 'lawyer'],
        photonTerms: ['injury', 'accident', 'car accident'],
      };
    case 'criminal_defense':
      return {
        nominatimTerms: ['criminal', 'defense', 'dui'],
        photonTerms: ['criminal', 'defense', 'felony'],
      };
    case 'public_defender':
      return {
        nominatimTerms: ['public defender', 'legal aid', 'legal'],
        photonTerms: ['public defender', 'legal aid', 'defender'],
      };
    case 'immigration':
      return {
        nominatimTerms: ['immigration lawyer', 'immigration attorney', 'legal aid'],
        photonTerms: ['immigration', 'asylum', 'legal aid'],
      };
    case 'all':
    default:
      return {
        nominatimTerms: ['lawyer', 'injury', 'criminal', 'legal'],
        photonTerms: ['injury', 'criminal', 'public defender', 'traffic'],
      };
  }
}

function formatNominatimAddress(item: NominatimItem): {
  address: string;
  city?: string;
  state?: string;
  postcode?: string;
} {
  const addr = item.address || {};
  const streetLine = [addr.house_number, addr.road].filter(Boolean).join(' ').trim();
  const city = addr.city || addr.town || addr.village || addr.suburb || addr.county;
  const state = addr.state;
  const postcode = addr.postcode;
  const formatted = [streetLine, city, [state, postcode].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  return {
    address: formatted || item.display_name || 'Address available in directory',
    city,
    state,
    postcode,
  };
}

function osmKey(osmType?: string, osmId?: number): string | null {
  if (!osmType || !osmId) return null;
  const prefix = osmType[0]?.toUpperCase();
  if (prefix !== 'N' && prefix !== 'W' && prefix !== 'R') return null;
  return `${prefix}${osmId}`;
}

function buildListingFromNominatim(
  item: NominatimItem,
  center: ResolvedCenter,
  source: LawyerListing['source']
): LawyerListing | null {
  const rawName = (item.name || item.address?.office || item.display_name?.split(',')[0] || '').trim();
  if (!isLikelyLegalOffice({ name: rawName, osmClass: item.class, osmType: item.type, extratags: item.extratags })) {
    return null;
  }

  const lat = parseFloat(item.lat);
  const lon = parseFloat(item.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;

  const distanceMiles = haversineMiles(center.lat, center.lon, lat, lon);
  if (distanceMiles > 120) return null;

  const tagsText = [
    item.extratags?.lawyer,
    item.extratags?.description,
    item.extratags?.['office:lawyer'],
    item.type,
  ]
    .filter(Boolean)
    .join(' ');

  const category = classifyLawyerPracticeArea(rawName, tagsText);
  const addrParts = formatNominatimAddress(item);
  const phone = normalizePhoneDisplay(item.extratags?.phone || item.extratags?.['contact:phone']);
  const website = normalizeWebsiteUrl(item.extratags?.website || item.extratags?.['contact:website'] || item.extratags?.url);

  return {
    id: osmKey(item.osm_type, item.osm_id) || `nom-${lat}-${lon}-${rawName.slice(0, 12)}`,
    name: rawName,
    category,
    address: addrParts.address,
    city: addrParts.city,
    state: addrParts.state,
    postcode: addrParts.postcode,
    phone,
    website,
    openingHours: item.extratags?.opening_hours,
    distanceMiles,
    lat,
    lon,
    source,
  };
}

async function searchLawyersAcrossFreeApis(params: {
  location?: string;
  lat?: number;
  lon?: number;
  category: PracticeArea;
  query: string;
}): Promise<LawyerSearchResponse | null> {
  const center = await resolveLocationCenter(params);
  if (!center) return null;

  const { nominatimTerms, photonTerms } = buildSearchTerms(params.category, params.query);
  const d = 0.42; // ~30-mile bounding box
  const viewbox = `${center.lon - d},${center.lat + d},${center.lon + d},${center.lat - d}`;

  const sourcesUsed = new Set<string>([center.source]);
  const byId = new Map<string, LawyerListing>();

  // Run Nominatim bounded viewbox searches + Photon location-biased searches in parallel
  const nominatimPromises = nominatimTerms.map((term) =>
    fetchJson<NominatimItem[]>(
      `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&extratags=1&limit=12&bounded=1&viewbox=${viewbox}&q=${encodeURIComponent(term)}`
    ).catch(() => [] as NominatimItem[])
  );

  const photonPromises = photonTerms.map((term) =>
    fetchJson<{ features?: PhotonFeature[] }>(
      `https://photon.komoot.io/api/?q=${encodeURIComponent(term)}&osm_tag=office:lawyer&lat=${center.lat}&lon=${center.lon}&limit=12`
    ).catch(() => ({ features: [] as PhotonFeature[] }))
  );

  const [nomBatches, photonBatches] = await Promise.all([
    Promise.all(nominatimPromises),
    Promise.all(photonPromises),
  ]);

  let usedNominatim = false;
  for (const batch of nomBatches) {
    if (batch.length > 0) usedNominatim = true;
    for (const item of batch) {
      const listing = buildListingFromNominatim(item, center, 'OpenStreetMap Nominatim');
      if (listing) {
        byId.set(listing.id, listing);
      }
    }
  }
  if (usedNominatim) sourcesUsed.add('OpenStreetMap Nominatim POI API');

  const photonIdsToLookup: string[] = [];
  const photonFallbackListings: LawyerListing[] = [];
  let usedPhoton = false;

  for (const batch of photonBatches) {
    const features = batch.features || [];
    if (features.length > 0) usedPhoton = true;
    for (const f of features) {
      const coords = f.geometry?.coordinates;
      const props = f.properties;
      if (!coords || !props?.name) continue;
      const [lon, lat] = coords;
      const dist = haversineMiles(center.lat, center.lon, lat, lon);
      if (dist > 120) continue;

      if (!isLikelyLegalOffice({ name: props.name, osmClass: props.osm_key, osmType: props.osm_value })) {
        continue;
      }

      const key = osmKey(props.osm_type, props.osm_id);
      if (key && !byId.has(key) && !photonIdsToLookup.includes(key) && photonIdsToLookup.length < 35) {
        photonIdsToLookup.push(key);
      }

      const street = [props.housenumber, props.street].filter(Boolean).join(' ').trim();
      const addr = [street, props.city, [props.state, props.postcode].filter(Boolean).join(' ')]
        .filter(Boolean)
        .join(', ');

      photonFallbackListings.push({
        id: key || `ph-${lat}-${lon}-${props.name.slice(0, 12)}`,
        name: props.name,
        category: classifyLawyerPracticeArea(props.name),
        address: addr || `${props.city || ''} ${props.state || ''}`.trim() || center.label,
        city: props.city,
        state: props.state,
        postcode: props.postcode,
        distanceMiles: dist,
        lat,
        lon,
        source: 'Komoot Photon OSM',
      });
    }
  }

  if (usedPhoton) sourcesUsed.add('Komoot Photon OpenStreetMap API');

  // Enrich Photon hits via Nominatim /lookup to recover phone numbers & websites
  if (photonIdsToLookup.length > 0) {
    try {
      const enriched = await fetchJson<NominatimItem[]>(
        `https://nominatim.openstreetmap.org/lookup?osm_ids=${photonIdsToLookup.join(',')}&format=json&extratags=1&addressdetails=1`
      );
      for (const item of enriched) {
        const listing = buildListingFromNominatim(item, center, 'Komoot Photon OSM');
        if (listing) {
          byId.set(listing.id, listing);
        }
      }
    } catch {
      // Fallback to un-enriched Photon entries if lookup fails
    }
  }

  for (const fallback of photonFallbackListings) {
    if (!byId.has(fallback.id)) {
      byId.set(fallback.id, fallback);
    }
  }

  // Deduplicate by normalized name + city
  const dedupedMap = new Map<string, LawyerListing>();
  for (const item of byId.values()) {
    const dedupeKey = `${item.name.toLowerCase().replace(/[^a-z0-9]/g, '')}:${(item.city || '').toLowerCase()}`;
    const existing = dedupedMap.get(dedupeKey);
    if (!existing) {
      dedupedMap.set(dedupeKey, item);
    } else {
      const existingScore = (existing.phone ? 2 : 0) + (existing.website ? 1 : 0);
      const nextScore = (item.phone ? 2 : 0) + (item.website ? 1 : 0);
      if (nextScore > existingScore) {
        dedupedMap.set(dedupeKey, item);
      }
    }
  }

  let allListings = Array.from(dedupedMap.values());
  if (params.query.trim()) {
    const ql = params.query.trim().toLowerCase();
    const matched = allListings.filter(
      (l) =>
        l.name.toLowerCase().includes(ql) ||
        l.address.toLowerCase().includes(ql) ||
        l.category.replace('_', ' ').includes(ql)
    );
    if (matched.length > 0) {
      allListings = matched;
    }
  }

  let generalFallbackUsed = false;
  let filtered: LawyerListing[];

  if (params.category === 'all') {
    filtered = allListings;
  } else {
    const exactMatches = allListings.filter((l) => {
      if (l.category === params.category) return true;
      if (params.category === 'traffic' && /\b(traffic|dui|dwi|ticket|speeding)\b/i.test(l.name)) {
        return true;
      }
      return false;
    });
    if (exactMatches.length > 0) {
      filtered = exactMatches;
    } else {
      // Include local general/nearby law offices clearly marked so rural/less-tagged towns still get real contacts
      filtered = allListings.slice(0, 12);
      generalFallbackUsed = filtered.length > 0;
    }
  }

  filtered.sort((a, b) => {
    const catRankA = a.category === params.category ? 0 : a.category !== 'general' ? 1 : 2;
    const catRankB = b.category === params.category ? 0 : b.category !== 'general' ? 1 : 2;
    if (catRankA !== catRankB) return catRankA - catRankB;

    const contactA = (a.phone ? 2 : 0) + (a.website ? 1 : 0);
    const contactB = (b.phone ? 2 : 0) + (b.website ? 1 : 0);
    if (contactA !== contactB) return contactB - contactA;

    return (a.distanceMiles ?? 999) - (b.distanceMiles ?? 999);
  });

  return {
    locationLabel: center.label,
    center: { lat: center.lat, lon: center.lon },
    category: params.category,
    query: params.query.trim(),
    results: filtered.slice(0, 24),
    generalFallbackUsed,
    sourcesUsed: Array.from(sourcesUsed),
    freeDirectories: FREE_DIRECTORIES,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'dftp-help-api' });
  });

  app.get('/api/reverse-geocode', async (req, res) => {
    try {
      const lat =
        typeof req.query.lat === 'string' && req.query.lat.trim() !== ''
          ? Number(req.query.lat)
          : NaN;
      const lon =
        typeof req.query.lon === 'string' && req.query.lon.trim() !== ''
          ? Number(req.query.lon)
          : NaN;

      if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
        res.status(400).json({ error: 'Valid lat and lon coordinates are required.' });
        return;
      }

      const rev = await fetchJson<NominatimItem>(
        `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&lat=${lat}&lon=${lon}`,
        {},
        5500
      );
      const addr = rev.address || {};
      const streetParts = [addr.house_number, addr.road].filter(Boolean);
      const streetAddress =
        streetParts.join(' ') ||
        addr.neighbourhood ||
        addr.suburb ||
        rev.name ||
        `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
      const city =
        addr.city || addr.town || addr.village || addr.municipality || addr.county || '';
      const state = addr.state || '';
      const isoCode = addr['ISO3166-2-lvl4'] || '';
      const stateCode = isoCode.startsWith('US-')
        ? isoCode.slice(3)
        : findUsStateCode(state) || '';
      const formattedAddress =
        [streetAddress, city, stateCode || state].filter(Boolean).join(', ') ||
        rev.display_name ||
        `${lat.toFixed(5)}, ${lon.toFixed(5)}`;

      res.json({
        lat,
        lon,
        streetAddress,
        city,
        state,
        stateCode,
        formattedAddress,
        mapsUrl: `https://maps.google.com/?q=${lat.toFixed(5)},${lon.toFixed(5)}`,
        source: 'OpenStreetMap Nominatim',
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Unable to reverse-geocode location.',
      });
    }
  });

  app.get('/api/lawyers/search', async (req, res) => {
    try {
      const location = typeof req.query.location === 'string' ? req.query.location : '';
      const query = typeof req.query.query === 'string' ? req.query.query : '';
      const rawCat = typeof req.query.category === 'string' ? req.query.category : 'all';
      const allowedCats: PracticeArea[] = [
        'all',
        'traffic',
        'personal_injury',
        'criminal_defense',
        'public_defender',
        'immigration',
      ];
      const category: PracticeArea = allowedCats.includes(rawCat as PracticeArea)
        ? (rawCat as PracticeArea)
        : 'all';

      const lat =
        typeof req.query.lat === 'string' && req.query.lat.trim() !== ''
          ? Number(req.query.lat)
          : undefined;
      const lon =
        typeof req.query.lon === 'string' && req.query.lon.trim() !== ''
          ? Number(req.query.lon)
          : undefined;

      if (!location.trim() && (lat === undefined || lon === undefined || !Number.isFinite(lat) || !Number.isFinite(lon))) {
        res.status(400).json({
          error: 'Please enter a city, state, or ZIP code, or use device location.',
          freeDirectories: FREE_DIRECTORIES,
        });
        return;
      }

      const cacheKey = JSON.stringify({
        location: location.trim().toLowerCase(),
        lat: lat !== undefined ? lat.toFixed(2) : undefined,
        lon: lon !== undefined ? lon.toFixed(2) : undefined,
        category,
        query: query.trim().toLowerCase(),
      });

      const cached = searchCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        res.json(cached.data);
        return;
      }

      const data = await searchLawyersAcrossFreeApis({
        location,
        lat,
        lon,
        category,
        query,
      });

      if (!data) {
        res.status(404).json({
          error: 'Could not locate that city or ZIP code. Try "City, ST" or a 5-digit U.S. ZIP.',
          freeDirectories: FREE_DIRECTORIES,
        });
        return;
      }

      searchCache.set(cacheKey, {
        expiresAt: Date.now() + CACHE_TTL_MS,
        data,
      });

      res.json(data);
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Unable to reach public lawyer directory APIs.',
        freeDirectories: FREE_DIRECTORIES,
      });
    }
  });

  const stateDirectoryPath = path.resolve(__dirname, 'backend/data/state-legal-directory.json');
  const frontendDirectoryPath = path.resolve(__dirname, 'src/data/crawledStateDirectory.json');
  let cachedStateDirectory: StateDirectoryResponse | null = null;
  let lastCrawlAtMs = 0;

  async function getStateDirectory(): Promise<StateDirectoryResponse> {
    if (cachedStateDirectory) return cachedStateDirectory;
    if (fs.existsSync(stateDirectoryPath)) {
      try {
        const raw = fs.readFileSync(stateDirectoryPath, 'utf8');
        cachedStateDirectory = JSON.parse(raw) as StateDirectoryResponse;
        return cachedStateDirectory;
      } catch {
        // Fall through to live crawl
      }
    }
    const crawled = await crawlStateDirectory();
    cachedStateDirectory = crawled;
    lastCrawlAtMs = Date.now();
    fs.mkdirSync(path.dirname(stateDirectoryPath), { recursive: true });
    fs.mkdirSync(path.dirname(frontendDirectoryPath), { recursive: true });
    const serialized = JSON.stringify(crawled, null, 2);
    fs.writeFileSync(stateDirectoryPath, serialized, 'utf8');
    fs.writeFileSync(frontendDirectoryPath, serialized, 'utf8');
    return crawled;
  }

  app.get('/api/state-directory', async (req, res) => {
    try {
      const directory = await getStateDirectory();
      const rawState = typeof req.query.state === 'string' ? req.query.state.trim() : '';
      if (rawState) {
        const code = findUsStateCode(rawState);
        if (!code || !directory.states[code]) {
          res.status(404).json({ error: 'Unknown U.S. state or jurisdiction.' });
          return;
        }
        res.json({
          ...directory,
          selectedState: directory.states[code],
        });
        return;
      }
      res.json(directory);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load state legal directory.',
      });
    }
  });

  app.post('/api/state-directory/refresh', async (_req, res) => {
    try {
      if (Date.now() - lastCrawlAtMs < 120_000 && cachedStateDirectory) {
        res.json(cachedStateDirectory);
        return;
      }
      const crawled = await crawlStateDirectory();
      cachedStateDirectory = crawled;
      lastCrawlAtMs = Date.now();
      fs.mkdirSync(path.dirname(stateDirectoryPath), { recursive: true });
      fs.mkdirSync(path.dirname(frontendDirectoryPath), { recursive: true });
      const serialized = JSON.stringify(crawled, null, 2);
      fs.writeFileSync(stateDirectoryPath, serialized, 'utf8');
      fs.writeFileSync(frontendDirectoryPath, serialized, 'utf8');
      res.json(crawled);
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Unable to refresh state legal directory crawl.',
      });
    }
  });

  const cityPolicyPath = path.resolve(__dirname, 'backend/data/city-policy-cache.json');
  const frontendCityPolicyPath = path.resolve(__dirname, 'src/data/crawledCityPolicies.json');
  let cachedCityPolicies: CityPolicyCache | null = null;
  let lastPolicyCrawlAtMs = 0;

  async function getCityPoliciesCache(): Promise<CityPolicyCache> {
    if (cachedCityPolicies) return cachedCityPolicies;
    if (fs.existsSync(cityPolicyPath)) {
      try {
        cachedCityPolicies = JSON.parse(fs.readFileSync(cityPolicyPath, 'utf8')) as CityPolicyCache;
        return cachedCityPolicies;
      } catch {
        // Fall through to live crawl
      }
    }
    const crawled = await crawlAllCityPolicies();
    cachedCityPolicies = crawled;
    lastPolicyCrawlAtMs = Date.now();
    fs.mkdirSync(path.dirname(cityPolicyPath), { recursive: true });
    fs.mkdirSync(path.dirname(frontendCityPolicyPath), { recursive: true });
    const serialized = JSON.stringify(crawled, null, 2);
    fs.writeFileSync(cityPolicyPath, serialized, 'utf8');
    fs.writeFileSync(frontendCityPolicyPath, serialized, 'utf8');
    return crawled;
  }

  app.get('/api/policies', async (req, res) => {
    try {
      const cache = await getCityPoliciesCache();
      const cityKey = typeof req.query.city === 'string' ? req.query.city.trim() : undefined;
      const locationLabel =
        typeof req.query.location === 'string' ? req.query.location.trim().slice(0, 120) : undefined;
      const lat =
        typeof req.query.lat === 'string' && req.query.lat.trim() !== ''
          ? Number(req.query.lat)
          : undefined;
      const lon =
        typeof req.query.lon === 'string' && req.query.lon.trim() !== ''
          ? Number(req.query.lon)
          : undefined;

      const selectedCity = resolveCityPolicyForContext({
        cityKey,
        lat: lat !== undefined && Number.isFinite(lat) ? lat : undefined,
        lon: lon !== undefined && Number.isFinite(lon) ? lon : undefined,
        locationLabel,
        cityPolicies: cache.cities,
      });

      res.json({
        ...cache,
        selectedCity,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to load municipal policy cache.',
      });
    }
  });

  app.post('/api/policies/refresh', async (_req, res) => {
    try {
      if (Date.now() - lastPolicyCrawlAtMs < 120_000 && cachedCityPolicies) {
        res.json(cachedCityPolicies);
        return;
      }
      const crawled = await crawlAllCityPolicies();
      cachedCityPolicies = crawled;
      lastPolicyCrawlAtMs = Date.now();
      fs.mkdirSync(path.dirname(cityPolicyPath), { recursive: true });
      fs.mkdirSync(path.dirname(frontendCityPolicyPath), { recursive: true });
      const serialized = JSON.stringify(crawled, null, 2);
      fs.writeFileSync(cityPolicyPath, serialized, 'utf8');
      fs.writeFileSync(frontendCityPolicyPath, serialized, 'utf8');
      res.json(crawled);
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Unable to refresh city policy cache.',
      });
    }
  });

  app.get('/api/legal-plans', (_req, res) => {
    res.json({
      plans: MONTHLY_LEGAL_PLANS,
      count: MONTHLY_LEGAL_PLANS.length,
    });
  });

  app.get('/api/non-emergency', async (req, res) => {
    try {
      const allowedJur: JurisdictionCode[] = ['az_tempe', 'federal', 'ca', 'ny', 'tx', 'custom'];
      const rawJur = typeof req.query.jurisdiction === 'string' ? req.query.jurisdiction : 'az_tempe';
      const jurisdiction: JurisdictionCode = allowedJur.includes(rawJur as JurisdictionCode)
        ? (rawJur as JurisdictionCode)
        : 'az_tempe';

      let city = typeof req.query.city === 'string' ? req.query.city.trim().slice(0, 80) : undefined;
      let county: string | undefined;
      let state = typeof req.query.state === 'string' ? req.query.state.trim().slice(0, 60) : undefined;
      let nearbyStationName: string | undefined;
      let nearbyStationPhone: string | undefined;

      const latRaw = typeof req.query.lat === 'string' ? Number(req.query.lat) : undefined;
      const lonRaw = typeof req.query.lon === 'string' ? Number(req.query.lon) : undefined;

      if (
        latRaw !== undefined &&
        lonRaw !== undefined &&
        Number.isFinite(latRaw) &&
        Number.isFinite(lonRaw) &&
        latRaw >= -90 &&
        latRaw <= 90 &&
        lonRaw >= -180 &&
        lonRaw <= 180
      ) {
        const d = 0.18;
        const vb = `${lonRaw - d},${latRaw + d},${lonRaw + d},${latRaw - d}`;
        const [rev, policeList] = await Promise.all([
          fetchJson<NominatimItem>(
            `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&lat=${latRaw}&lon=${lonRaw}`,
            {},
            6500
          ).catch(() => null),
          fetchJson<NominatimItem[]>(
            `https://nominatim.openstreetmap.org/search?format=json&extratags=1&addressdetails=1&limit=8&bounded=1&viewbox=${vb}&q=police`,
            {},
            6500
          ).catch(() => [] as NominatimItem[]),
        ]);

        if (rev?.address) {
          city = rev.address.city || rev.address.town || rev.address.village || city;
          county = rev.address.county;
          state = rev.address.state || state;
        }

        const nearestPoliceWithPhone = policeList
          .map((item) => {
            const pLat = parseFloat(item.lat);
            const pLon = parseFloat(item.lon);
            const dist =
              Number.isFinite(pLat) && Number.isFinite(pLon)
                ? haversineMiles(latRaw, lonRaw, pLat, pLon)
                : 999;
            const phone = normalizePhoneDisplay(
              item.extratags?.phone || item.extratags?.['contact:phone']
            );
            const name = (item.name || item.display_name?.split(',')[0] || '').trim();
            return { name, phone, dist, osmClass: item.class, osmType: item.type };
          })
          .filter(
            (p) =>
              p.name &&
              p.phone &&
              p.dist <= 15 &&
              (p.osmType === 'police' || /\bpolice|sheriff|constable|patrol\b/i.test(p.name))
          )
          .sort((a, b) => a.dist - b.dist)[0];

        if (nearestPoliceWithPhone) {
          nearbyStationName = nearestPoliceWithPhone.name;
          nearbyStationPhone = nearestPoliceWithPhone.phone;
        }
      }

      const info: NonEmergencyInfo = resolveNonEmergencyDispatch({
        city,
        county,
        state,
        jurisdiction,
        nearbyStationName,
        nearbyStationPhone,
      });

      res.json(info);
    } catch {
      res.json(resolveNonEmergencyDispatch({ jurisdiction: 'az_tempe' }));
    }
  });

  const ttsMonitor = createTtsBackendMonitor({
    autoRemediate: process.env.DFTP_TTS_AUTO_HEAL !== '0',
    persistToDisk: process.env.DFTP_TTS_PERSIST_ERRORS !== '0',
  });

  app.get('/api/tts/manifest', (_req, res) => {
    try {
      res.json(loadExistingTtsManifest({ filterMissingFiles: true }));
    } catch (err) {
      ttsMonitor.recordManifestError(
        err instanceof Error ? err.message : 'Unable to load TTS manifest.'
      );
      res.status(500).json({
        error: 'Unable to load voice manifest.',
      });
    }
  });

  app.post('/api/tts/synthesize', async (req, res) => {
    const startedAt = Date.now();
    const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!rawText || rawText.length > 2000) {
      res.status(400).json({
        error: 'Provide a non-empty speech string up to 2,000 characters.',
      });
      return;
    }

    const requestedLang =
      typeof req.body?.lang === 'string' && req.body.lang.trim()
        ? req.body.lang.trim().slice(0, 24)
        : 'en-US';

    const allowedEngines: OnnxVoiceEngineId[] = [
      'auto',
      'kokoro_phoneme',
      'kokoro_q4',
      'mms_tts_onnx',
    ];
    const requestedEngine = allowedEngines.includes(req.body?.engine as OnnxVoiceEngineId)
      ? (req.body.engine as OnnxVoiceEngineId)
      : 'auto';

    const allowedVoices: KokoroVoiceId[] = [
      'am_michael',
      'af_heart',
      'af_bella',
      'am_adam',
      'bm_george',
      'bf_emma',
    ];
    const requestedVoice = allowedVoices.includes(req.body?.voice as KokoroVoiceId)
      ? (req.body.voice as KokoroVoiceId)
      : 'am_michael';

    try {
      const { entry, wavBuffer, cacheHit, mimeType } = await synthesizePhraseWithLocalAi(rawText, {
        saveManifest: false,
        saveManifestToSrc: false,
        writeCacheFile: false,
        engine: requestedEngine,
        voice: requestedVoice,
        lang: requestedLang,
      });
      ttsMonitor.recordSynthesizeOutcome({
        traceId: `srv_${Date.now().toString(36)}`,
        key: entry.key,
        engine: entry.model || requestedEngine,
        ok: true,
        durationMs: Date.now() - startedAt,
        cacheHit,
      });
      res.setHeader('Content-Type', mimeType || 'audio/wav');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.setHeader('X-DFTP-TTS-Key', entry.key);
      res.setHeader('X-DFTP-TTS-Cache', cacheHit ? 'HIT' : 'MISS');
      res.setHeader('X-DFTP-TTS-Model', entry.model || TTS_MODEL_ID);
      if (entry.phonemes) {
        res.setHeader('X-DFTP-Phonemes', encodeURIComponent(entry.phonemes.slice(0, 400)));
      }
      res.send(Buffer.from(wavBuffer));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Local AI TTS synthesis failed.';
      const computedKey = fnv1aVoiceCacheKey(
        normalizeRawSpeechInput(rawText),
        requestedEngine,
        requestedVoice
      );
      ttsMonitor.recordSynthesizeOutcome({
        traceId: `srv_${Date.now().toString(36)}`,
        key: computedKey,
        engine: requestedEngine,
        ok: false,
        durationMs: Date.now() - startedAt,
        error: message,
      });
      res.status(500).json({ error: 'Voice generation temporarily unavailable.' });
    }
  });

  app.post('/api/tts/trace', (req, res) => {
    const body = req.body as Partial<TtsTraceEntry> | undefined;
    if (!body || typeof body.traceId !== 'string' || typeof body.stage !== 'string') {
      res.status(400).json({ error: 'Invalid trace payload.' });
      return;
    }
    ttsMonitor.recordClientTrace(body);
    res.json({ ok: true });
  });

  app.get('/api/tts/trace', (_req, res) => {
    const traces = ttsMonitor.getTraces();
    res.json({ count: traces.length, traces });
  });

  const publicTtsCacheDir = path.resolve(__dirname, 'public/tts-cache');
  app.use('/tts-cache', (req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      next();
      return;
    }
    let cleanRel = '';
    try {
      cleanRel = decodeURIComponent(req.path || '').replace(/^\/+/, '');
    } catch {
      res.status(400).end();
      return;
    }
    if (!cleanRel || cleanRel.includes('..')) {
      res.status(400).end();
      return;
    }
    const targetFile = path.resolve(publicTtsCacheDir, cleanRel);
    if (!targetFile.startsWith(publicTtsCacheDir + path.sep) || !fs.existsSync(targetFile)) {
      const assetKeyMatch = cleanRel.match(/^(tts_[0-9a-f]{16})(?:_[a-z0-9_]+)?\.(?:mp3|wav|m4a|ogg)$/i);
      if (assetKeyMatch?.[1]) {
        ttsMonitor.recordMissingStaticAssetRequest(assetKeyMatch[1]);
      }
      res.status(404).json({ error: 'Cached TTS audio not found.' });
      return;
    }
    if (targetFile.endsWith('.mp3')) {
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    } else if (targetFile.endsWith('.m4a')) {
      res.setHeader('Content-Type', 'audio/mp4');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    } else if (targetFile.endsWith('.ogg')) {
      res.setHeader('Content-Type', 'audio/ogg');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    } else if (targetFile.endsWith('.wav')) {
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    } else if (targetFile.endsWith('.json')) {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Cache-Control', 'no-cache');
    }
    res.sendFile(targetFile);
  });

  const httpServer = http.createServer(app);
  let viteServer: { close: () => Promise<void> } | null = null;

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const hmrEnabled = process.env.DISABLE_HMR !== 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: hmrEnabled ? { server: httpServer } : false,
        hmr: hmrEnabled,
      },
      appType: 'spa',
    });
    viteServer = vite;
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  let bootAuditTimer: ReturnType<typeof setTimeout> | null = null;
  let periodicAuditTimer: ReturnType<typeof setInterval> | null = null;
  let shuttingDown = false;
  const shutdown = async () => {
    if (shuttingDown) return;
    shuttingDown = true;
    if (bootAuditTimer) clearTimeout(bootAuditTimer);
    if (periodicAuditTimer) clearInterval(periodicAuditTimer);
    httpServer.closeAllConnections?.();
    await Promise.allSettled([
      new Promise<void>((resolve) => httpServer.close(() => resolve())),
      viteServer ? viteServer.close() : Promise.resolve(),
    ]);
    process.exit(0);
  };
  process.once('SIGTERM', () => void shutdown());
  process.once('SIGINT', () => void shutdown());

  const port =
    process.env.NODE_ENV === 'production' ? Number(process.env.PORT) || 3000 : 3000;
  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`DFTP server listening on http://0.0.0.0:${port}`);
    void warmLocalTtsModel();
    if (process.env.DFTP_SKIP_BOOT_AUDIT !== '1') {
      bootAuditTimer = setTimeout(() => {
        void ttsMonitor.runIntegrityAuditAndAutoHeal({
          healMissing: process.env.DFTP_TTS_AUTO_HEAL !== '0',
        });
      }, 400);
      bootAuditTimer.unref();

      periodicAuditTimer = setInterval(() => {
        void ttsMonitor.runIntegrityAuditAndAutoHeal({
          healMissing: process.env.DFTP_TTS_AUTO_HEAL !== '0',
        });
      }, 15 * 60 * 1000);
      periodicAuditTimer.unref();
    }
  });
}

startServer();
