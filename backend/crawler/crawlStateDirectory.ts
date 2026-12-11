import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  CivilRightsFirmEntry,
  StateDirectoryRecord,
  StateDirectoryResponse,
  StatePublicDefenderEntry,
} from '../../src/types.ts';
import {
  findUsStateCode,
  normalizePhoneDisplay,
  normalizeWebsiteUrl,
  US_STATES,
} from '../../src/utils/logic.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const USER_AGENT = 'DFTP-KnowYourRights/1.0 (civic legal directory crawler)';

const PRIVATE_IP_OR_LOCAL =
  /^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.|\[::1\])/i;

function isSafeExternalHttpUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (PRIVATE_IP_OR_LOCAL.test(parsed.hostname)) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n)))
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchText(url: string, timeoutMs = 10000): Promise<string> {
  const safe = isSafeExternalHttpUrl(url);
  if (!safe) throw new Error(`Blocked unsafe URL: ${url}`);
  const res = await fetch(safe, {
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'text/html,application/json;q=0.9,*/*;q=0.8',
    },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${safe}`);
  }
  return await res.text();
}

async function fetchJson<T>(url: string, timeoutMs = 10000): Promise<T> {
  const safe = isSafeExternalHttpUrl(url);
  if (!safe) throw new Error(`Blocked unsafe URL: ${url}`);
  const res = await fetch(safe, {
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${safe}`);
  }
  return (await res.json()) as T;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runPool<T>(items: T[], concurrency: number, worker: (item: T) => Promise<void>): Promise<void> {
  let idx = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (idx < items.length) {
      const current = items[idx++];
      await worker(current);
    }
  });
  await Promise.all(runners);
}

interface AcluAffiliateRaw {
  id: number;
  link?: string;
  title?: { rendered?: string };
  acf?: {
    name?: string;
    website?: string;
    phone_number?: string;
    address?: string;
    state_name?: string;
    abbreviation?: string;
  };
}

interface AcluCaseRaw {
  id: number;
  link?: string;
  title?: { rendered?: string };
  acf?: {
    status?: string;
    summary?: string;
    state_territory_affiliate?: number[] | number;
    'co-counsel'?: string;
  };
}

function extractFirstCleanPhone(html: string): string | undefined {
  // 1. Prefer explicit href="tel:..." links first
  for (const telMatch of html.matchAll(/href=["']tel:([^"']+)["']/gi)) {
    const raw = telMatch[1]?.trim() || '';
    const digits = raw.replace(/\D/g, '');
    const national = digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits;
    if (/^[2-9]\d{2}[2-9]\d{6}$/.test(national) && !/^(000|123|555|800000|999)/.test(national)) {
      return normalizePhoneDisplay(raw);
    }
  }

  // 2. Fallback to visible text (strip script/style/svg and HTML tags to avoid CSS/SVG/date numbers)
  const visible = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<[^>]+>/g, ' ');

  const matches = [
    ...visible.matchAll(/(\+?1[-.\s]?)?(?:\([2-9]\d{2}\)\s*|[2-9]\d{2}[-.\s])[2-9]\d{2}[-.\s]\d{4}\b/g),
  ];
  for (const m of matches) {
    const raw = m[0]?.trim() || '';
    const digits = raw.replace(/\D/g, '');
    const national = digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits;
    if (/^[2-9]\d{2}[2-9]\d{6}$/.test(national) && !/^(000|123|555)/.test(national)) {
      return normalizePhoneDisplay(raw);
    }
  }
  return undefined;
}

function cleanPageTitle(html: string): string | undefined {
  const raw = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
  if (!raw) return undefined;
  const decoded = decodeHtmlEntities(raw);
  return decoded.split('|')[0]?.split('—')[0]?.trim() || decoded;
}

export async function crawlStateDirectory(): Promise<StateDirectoryResponse> {
  const crawledAtIso = new Date().toISOString();
  const sources = new Set<string>();
  const states: Record<string, StateDirectoryRecord> = {};

  for (const st of US_STATES) {
    states[st.code] = {
      stateCode: st.code,
      stateName: st.name,
      publicDefenders: [],
      civilRightsFirms: [],
      crawledAtIso,
    };
  }

  // 1. Crawl LawHelp.org state directory + visit each state portal for live title & phone
  console.log('[crawler] 1/5 Crawling LawHelp.org state directory...');
  try {
    const lhHtml = await fetchText('https://www.lawhelp.org/find-help/');
    sources.add('LawHelp.org State Directory');
    const stateOptions = [
      ...lhHtml.matchAll(/<option[^>]+value="(https?:\/\/[^"]+)"[^>]*>([^<]+)<\/option>/gi),
    ];
    const portals: { stateCode: string; stateName: string; url: string }[] = [];
    for (const m of stateOptions) {
      const url = normalizeWebsiteUrl(m[1]);
      const label = decodeHtmlEntities(m[2]);
      const code = findUsStateCode(label);
      if (url && code && states[code]) {
        portals.push({ stateCode: code, stateName: states[code].stateName, url });
      }
    }

    await runPool(portals, 6, async (portal) => {
      let pageTitle = `${portal.stateName} Legal Aid Portal`;
      let phone: string | undefined;
      try {
        const html = await fetchText(portal.url, 6500);
        const extractedTitle = cleanPageTitle(html);
        if (extractedTitle && extractedTitle.length > 4 && !/403|404|cloudflare|just a moment/i.test(extractedTitle)) {
          pageTitle = extractedTitle;
        }
        phone = extractFirstCleanPhone(html);
      } catch {
        // Keep base portal URL verified from LawHelp.org directory
      }

      states[portal.stateCode].publicDefenders.push({
        id: `lh-${portal.stateCode.toLowerCase()}`,
        stateCode: portal.stateCode,
        stateName: portal.stateName,
        name: pageTitle,
        officeType: 'State Legal Aid',
        phone,
        website: portal.url,
        description: `Official ${portal.stateName} state legal aid & free counsel referral portal indexed via LawHelp.org.`,
        sourceName: 'LawHelp.org',
        sourceUrl: 'https://www.lawhelp.org/find-help/',
      });
    });
  } catch (err) {
    console.warn('[crawler] LawHelp.org warning:', err instanceof Error ? err.message : err);
  }

  // 2. Crawl LSC.gov Federally Funded Legal Aid Grantees per state
  console.log('[crawler] 2/5 Crawling LSC.gov Our Grantees by state...');
  try {
    const lscHtml = await fetchText('https://www.lsc.gov/grants/our-grantees', 12000);
    sources.add('Legal Services Corporation (LSC.gov)');
    const blocks = lscHtml.split('paragraph--type--accordion-item');
    for (const block of blocks.slice(1)) {
      const rawTitle = block.match(/field--name-field-plain-title[^>]*>([\s\S]*?)<\/div>/i)?.[1];
      const stateName = rawTitle ? decodeHtmlEntities(rawTitle.replace(/<[^>]+>/g, ' ')) : '';
      const code = findUsStateCode(stateName);
      if (!code || !states[code]) continue;

      const links = [...block.matchAll(/<li>\s*<a href="([^"]+)">([^<]+)<\/a>/gi)];
      for (const linkMatch of links.slice(0, 3)) {
        const relPath = linkMatch[1]?.trim();
        const orgName = decodeHtmlEntities(linkMatch[2] || '');
        if (!orgName || /state totals/i.test(orgName)) continue;
        const profileUrl = relPath.startsWith('http') ? relPath : `https://www.lsc.gov${relPath}`;
        states[code].publicDefenders.push({
          id: `lsc-${code.toLowerCase()}-${orgName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 28)}`,
          stateCode: code,
          stateName: states[code].stateName,
          name: orgName,
          officeType: /defender/i.test(orgName) ? 'Public Defender' : 'State Legal Aid',
          website: profileUrl,
          description: `LSC-funded civil legal aid provider serving eligible residents in ${states[code].stateName}.`,
          sourceName: 'Legal Services Corporation (LSC.gov)',
          sourceUrl: 'https://www.lsc.gov/grants/our-grantees',
        });
      }
    }
  } catch (err) {
    console.warn('[crawler] LSC.gov warning:', err instanceof Error ? err.message : err);
  }

  // 3. Crawl Wikipedia & OSM Nominatim for State/County Public Defender Offices
  console.log('[crawler] 3/5 Crawling Wikipedia & OpenStreetMap for Public Defender offices...');
  try {
    sources.add('Wikipedia Public Defender Index');
    sources.add('OpenStreetMap Nominatim');
    await runPool(US_STATES, 3, async (st) => {
      try {
        const searchTerm = `"${st.name}" "Public Defender"`;
        const wikiRes = await fetchJson<{
          query?: { search?: Array<{ title: string; snippet: string }> };
        }>(
          `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
            searchTerm
          )}&srlimit=4&format=json`,
          7000
        );
        const match = (wikiRes.query?.search || []).find((item) => {
          const t = item.title.toLowerCase();
          return (
            (t.includes('public defender') || t.includes('legal aid') || t.includes('indigent defense')) &&
            (t.includes(st.name.toLowerCase()) ||
              t.includes(st.majorCity.toLowerCase()) ||
              item.snippet.toLowerCase().includes(st.name.toLowerCase())) &&
            !/film|tv series|politician/i.test(t)
          );
        });

        if (match) {
          let officialSite: string | undefined;
          try {
            const extData = await fetchJson<{
              parse?: { extlinks?: Array<Record<string, string>> };
            }>(
              `https://en.wikipedia.org/w/api.php?action=parse&page=${encodeURIComponent(
                match.title
              )}&prop=extlinks&format=json`,
              6000
            );
            const extUrls = (extData.parse?.extlinks || [])
              .map((obj) => Object.values(obj)[0])
              .filter(Boolean);
            officialSite = extUrls.find((u) =>
              /\.(gov|org)(\/|$)/i.test(u) &&
              !/wikipedia|wikimedia|archive\.org|twitter|facebook|youtube|nytimes|washingtonpost/i.test(u)
            );
          } catch {
            // Optional official link extraction
          }
          const wikiUrl = `https://en.wikipedia.org/wiki/${encodeURIComponent(
            match.title.replace(/ /g, '_')
          )}`;
          states[st.code].publicDefenders.unshift({
            id: `wiki-pd-${st.code.toLowerCase()}`,
            stateCode: st.code,
            stateName: st.name,
            name: match.title,
            officeType: 'Public Defender',
            city: st.majorCity,
            website: normalizeWebsiteUrl(officialSite) || wikiUrl,
            description: `Public defender office / indigent criminal defense agency serving ${st.name}.`,
            sourceName: 'Wikipedia / Public Agency Records',
            sourceUrl: wikiUrl,
          });
        }
      } catch {
        // Continue remaining states
      }

      // Query OSM Nominatim around the state's major city for local Public Defender POIs
      try {
        const d = 0.45;
        const vb = `${st.lon - d},${st.lat + d},${st.lon + d},${st.lat - d}`;
        const nomRes = await fetchJson<
          Array<{
            name?: string;
            display_name?: string;
            address?: { city?: string; town?: string; county?: string };
            extratags?: Record<string, string | undefined>;
          }>
        >(
          `https://nominatim.openstreetmap.org/search?format=json&extratags=1&addressdetails=1&limit=3&bounded=1&viewbox=${vb}&q=${encodeURIComponent(
            'Public Defender'
          )}`,
          6500
        );
        for (const item of nomRes) {
          const name = (item.name || item.display_name?.split(',')[0] || '').trim();
          if (!name || !/defender|indigent|legal aid/i.test(name)) continue;
          const phone = normalizePhoneDisplay(item.extratags?.phone || item.extratags?.['contact:phone']);
          const web = normalizeWebsiteUrl(item.extratags?.website || item.extratags?.['contact:website']);
          states[st.code].publicDefenders.unshift({
            id: `osm-pd-${st.code.toLowerCase()}-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24)}`,
            stateCode: st.code,
            stateName: st.name,
            name,
            officeType: 'Public Defender',
            city: item.address?.city || item.address?.town || item.address?.county || st.majorCity,
            phone,
            website: web,
            description: `Public defender office verified in OpenStreetMap for ${st.name}.`,
            sourceName: 'OpenStreetMap Nominatim',
            sourceUrl: 'https://nominatim.openstreetmap.org/',
          });
        }
      } catch {
        // Optional OSM lookup
      }
      await sleep(160);
    });
  } catch (err) {
    console.warn('[crawler] Wiki/OSM PD warning:', err instanceof Error ? err.message : err);
  }

  // 4. Crawl ACLU Affiliates & ACLU Police/Federal Cases (every state + DC)
  console.log('[crawler] 4/5 Crawling ACLU Affiliates & Police/Federal Litigation Cases...');
  const acluByAffiliateId = new Map<number, { stateCode: string; name: string }>();
  const acluCaseMap = new Map<number, { title: string; link: string }[]>();

  try {
    const affiliates = await fetchJson<AcluAffiliateRaw[]>(
      'https://www.aclu.org/wp-json/wp/v2/affiliate_info?per_page=100',
      12000
    );
    sources.add('ACLU Affiliate & Litigation API');

    for (const aff of affiliates) {
      const code =
        findUsStateCode(aff.acf?.abbreviation) ||
        findUsStateCode(aff.acf?.state_name) ||
        findUsStateCode(aff.title?.rendered);
      if (!code || !states[code]) continue;

      const affName = decodeHtmlEntities(aff.acf?.name || `ACLU of ${states[code].stateName}`);
      acluByAffiliateId.set(aff.id, { stateCode: code, name: affName });

      const cityLine = aff.acf?.address?.split(/\r?\n/).find((line) => /,\s*[A-Z]{2}\b/.test(line));
      const city = cityLine?.split(',')[0]?.trim();

      states[code].civilRightsFirms.push({
        id: `aclu-${code.toLowerCase()}-${aff.id}`,
        stateCode: code,
        stateName: states[code].stateName,
        name: affName,
        focus: 'Police & Federal Civil Rights',
        city: city || US_STATES.find((s) => s.code === code)?.majorCity,
        phone: normalizePhoneDisplay(aff.acf?.phone_number),
        website: normalizeWebsiteUrl(aff.acf?.website) || aff.link,
        description: `Statewide civil rights legal organization litigating Fourth/First Amendment police misconduct, unlawful detention, and federal agency lawsuits in ${states[code].stateName}.`,
        sourceName: 'ACLU Legal Affiliates API',
        sourceUrl: aff.link || 'https://www.aclu.org/affiliates',
      });
    }

    // Fetch ACLU police & federal cases to attach real litigation citations per state affiliate
    for (let page = 1; page <= 4; page++) {
      try {
        const cases = await fetchJson<AcluCaseRaw[]>(
          `https://www.aclu.org/wp-json/wp/v2/case?per_page=100&page=${page}`,
          10000
        );
        if (!Array.isArray(cases) || cases.length === 0) break;
        for (const c of cases) {
          const title = decodeHtmlEntities(c.title?.rendered || '');
          const summary = decodeHtmlEntities((c.acf?.summary || '').replace(/<[^>]+>/g, ' '));
          if (
            !/police|officer|sheriff|trooper|detention|arrest|ice|cbp|border|fbi|dhs|1983|bivens|excessive force|federal/i.test(
              `${title} ${summary}`
            )
          ) {
            continue;
          }
          const rawAffs = Array.isArray(c.acf?.state_territory_affiliate)
            ? c.acf?.state_territory_affiliate
            : typeof c.acf?.state_territory_affiliate === 'number'
              ? [c.acf.state_territory_affiliate]
              : [];
          for (const affId of rawAffs) {
            const list = acluCaseMap.get(affId) || [];
            if (c.link && title && list.length < 3) {
              list.push({ title, link: c.link });
              acluCaseMap.set(affId, list);
            }
          }
        }
      } catch {
        break;
      }
      await sleep(120);
    }

    for (const [affId, info] of acluByAffiliateId.entries()) {
      const matchedCases = acluCaseMap.get(affId);
      if (matchedCases && matchedCases.length > 0) {
        const entry = states[info.stateCode]?.civilRightsFirms.find(
          (f) => f.id === `aclu-${info.stateCode.toLowerCase()}-${affId}`
        );
        if (entry) {
          entry.notableCase = matchedCases[0].title;
          entry.sourceUrl = matchedCases[0].link;
        }
      }
    }
  } catch (err) {
    console.warn('[crawler] ACLU API warning:', err instanceof Error ? err.message : err);
  }

  // 5. Crawl University of Michigan Civil Rights Litigation Clearinghouse
  //    for Policing (case_type=5039) & Border/Federal cases across states
  console.log('[crawler] 5/5 Crawling Civil Rights Litigation Clearinghouse (Policing & Federal cases)...');
  try {
    sources.add('Civil Rights Litigation Clearinghouse (U-M Law)');
    const orgsHtml = await fetchText('https://clearinghouse.net/attorney-orgs', 12000);
    const orgNames = [...orgsHtml.matchAll(/<a[^>]+href="(\/search\/case\/\?attorney_orgs=\d+)"[^>]*>([\s\S]*?)<\/a>/gi)]
      .map((m) => ({
        href: `https://clearinghouse.net${m[1]}`,
        name: decodeHtmlEntities(m[2].replace(/<[^>]+>/g, ' ')),
      }))
      .filter((o) => o.name && !/ACLU Affiliates \(any\)|ACLU National/i.test(o.name));

    const casePaths = new Set<string>();
    for (const listUrl of [
      'https://clearinghouse.net/search/case/?case_type=5039',
      'https://clearinghouse.net/search/case/?case_type=5039&page=2',
      'https://clearinghouse.net/search/case/?case_type=5039&page=3',
      'https://clearinghouse.net/search/case/?case_type=5039&page=4',
      'https://clearinghouse.net/search/case/?case_type=5043',
      'https://clearinghouse.net/search/case/?case_type=5054',
    ]) {
      try {
        const html = await fetchText(listUrl, 10000);
        for (const m of html.matchAll(/href="(\/case\/\d+\/)"/gi)) {
          casePaths.add(m[1]);
        }
      } catch {
        // Continue pagination
      }
      await sleep(150);
    }

    const sampledCases = Array.from(casePaths).slice(0, 48);
    await runPool(sampledCases, 4, async (casePath) => {
      try {
        const html = await fetchText(`https://clearinghouse.net${casePath}`, 9000);
        const titleRaw = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] || '';
        const caseTitle = decodeHtmlEntities(titleRaw.replace(/<[^>]+>/g, ' ').replace(/^Case:\s*/i, ''));
        const cdIdx = html.indexOf('Case Details');
        const detailsText = cdIdx > -1 ? html.slice(cdIdx, cdIdx + 1800).replace(/<[^>]+>/g, ' ') : '';
        const stateMatch = detailsText.match(/State\s*\/\s*Territory:\s*([A-Za-z .]+)/i)?.[1]?.trim();
        const stateCode = findUsStateCode(stateMatch);
        if (!stateCode || !states[stateCode]) return;

        // Match plaintiff organizations / firms mentioned in Case Summary or Attorney Organizations
        const summaryIdx = html.indexOf('Case Summary');
        const summaryHtml = summaryIdx > -1 ? html.slice(summaryIdx, summaryIdx + 6000) : html;
        const summaryText = decodeHtmlEntities(summaryHtml.replace(/<[^>]+>/g, ' '));

        const matchedOrg = orgNames.find(
          (o) => o.name.length > 6 && summaryText.includes(o.name)
        );

        // Also check Attorney for Plaintiff names
        const pIdx = html.indexOf('Attorney for Plaintiff');
        const dIdx = html.indexOf('Attorney for Defendant', pIdx > -1 ? pIdx : 0);
        const plaintiffBlock =
          pIdx > -1
            ? decodeHtmlEntities(
                html
                  .slice(pIdx, dIdx > pIdx ? dIdx : pIdx + 900)
                  .replace(/<[^>]+>/g, ' ')
                  .replace(/^Attorney for Plaintiff/i, '')
              )
            : '';

        const isFederal = /United States|U\.S\.|DHS|ICE|CBP|FBI|Federal|Noem|Biden|Trump|Barr|Sessions/i.test(
          caseTitle
        );
        const focus: CivilRightsFirmEntry['focus'] = isFederal
          ? 'Police & Federal Civil Rights'
          : 'Police Accountability';

        if (matchedOrg) {
          states[stateCode].civilRightsFirms.unshift({
            id: `ch-org-${stateCode.toLowerCase()}-${matchedOrg.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24)}`,
            stateCode,
            stateName: states[stateCode].stateName,
            name: matchedOrg.name,
            focus,
            notableCase: caseTitle,
            website: matchedOrg.href,
            description: `Civil rights litigation counsel documented in ${states[stateCode].stateName} police/federal accountability filings (${caseTitle}).`,
            sourceName: 'Civil Rights Litigation Clearinghouse',
            sourceUrl: `https://clearinghouse.net${casePath}`,
          });
        } else if (plaintiffBlock.length > 6 && !/For PACER/i.test(plaintiffBlock)) {
          const firstCounsel = plaintiffBlock
            .split(/\([A-Za-z ]+\)/)[0]
            ?.replace(/^[^A-Za-z]+/, '')
            .trim();
          if (
            firstCounsel &&
            /^[A-Za-z][A-Za-z .,'-]{4,58}$/.test(firstCounsel) &&
            !/^Attorney for/i.test(firstCounsel)
          ) {
            states[stateCode].civilRightsFirms.push({
              id: `ch-atty-${stateCode.toLowerCase()}-${casePath.replace(/\D/g, '')}`,
              stateCode,
              stateName: states[stateCode].stateName,
              name: `${firstCounsel} (Plaintiff Civil Rights Counsel)`,
              focus,
              notableCase: caseTitle,
              website: `https://clearinghouse.net${casePath}`,
              description: `Plaintiff civil rights counsel in documented ${states[stateCode].stateName} litigation (${caseTitle}).`,
              sourceName: 'Civil Rights Litigation Clearinghouse',
              sourceUrl: `https://clearinghouse.net${casePath}`,
            });
          }
        }
      } catch {
        // Skip failed individual case fetch
      }
    });
  } catch (err) {
    console.warn('[crawler] Clearinghouse warning:', err instanceof Error ? err.message : err);
  }

  // Deduplicate and verify coverage across all 50 states + DC
  let totalDefenders = 0;
  let totalFirms = 0;

  for (const st of US_STATES) {
    const rec = states[st.code];

    const dedupeDef = new Map<string, StatePublicDefenderEntry>();
    for (const entry of rec.publicDefenders) {
      const k = entry.name.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (!dedupeDef.has(k)) {
        dedupeDef.set(k, entry);
      } else {
        const existing = dedupeDef.get(k)!;
        if (!existing.phone && entry.phone) existing.phone = entry.phone;
        if (!existing.website && entry.website) existing.website = entry.website;
      }
    }
    rec.publicDefenders = Array.from(dedupeDef.values()).slice(0, 6);

    const dedupeFirm = new Map<string, CivilRightsFirmEntry>();
    for (const entry of rec.civilRightsFirms) {
      const k = entry.name.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (!dedupeFirm.has(k)) {
        dedupeFirm.set(k, entry);
      } else {
        const existing = dedupeFirm.get(k)!;
        if (!existing.notableCase && entry.notableCase) existing.notableCase = entry.notableCase;
        if (!existing.phone && entry.phone) existing.phone = entry.phone;
      }
    }
    rec.civilRightsFirms = Array.from(dedupeFirm.values()).slice(0, 6);

    totalDefenders += rec.publicDefenders.length;
    totalFirms += rec.civilRightsFirms.length;
  }

  return {
    generatedAtIso: crawledAtIso,
    totalStates: US_STATES.length,
    totalDefenders,
    totalFirms,
    sources: Array.from(sources),
    states,
  };
}

async function main() {
  const result = await crawlStateDirectory();

  const missingDef = Object.values(result.states).filter((s) => s.publicDefenders.length === 0);
  const missingFirm = Object.values(result.states).filter((s) => s.civilRightsFirms.length === 0);

  console.log(
    `[crawler] Completed: ${result.totalStates} states/DC, ${result.totalDefenders} public defender/aid entries, ${result.totalFirms} civil rights litigation entries.`
  );
  if (missingDef.length > 0) {
    console.warn('[crawler] Missing public defenders in:', missingDef.map((m) => m.stateCode));
  }
  if (missingFirm.length > 0) {
    console.warn('[crawler] Missing civil rights firms in:', missingFirm.map((m) => m.stateCode));
  }

  const backendOut = path.resolve(__dirname, '../data/state-legal-directory.json');
  const frontendOut = path.resolve(__dirname, '../../src/data/crawledStateDirectory.json');
  fs.mkdirSync(path.dirname(backendOut), { recursive: true });
  fs.mkdirSync(path.dirname(frontendOut), { recursive: true });

  const json = JSON.stringify(result, null, 2);
  fs.writeFileSync(backendOut, json, 'utf8');
  fs.writeFileSync(frontendOut, json, 'utf8');
  console.log(`[crawler] Wrote ${backendOut} and ${frontendOut}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  main().catch((err) => {
    console.error('[crawler] Fatal error:', err);
    process.exit(1);
  });
}
