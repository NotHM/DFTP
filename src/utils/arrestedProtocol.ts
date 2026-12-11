import type { ArrestedLocationFix, CityPolicyRecord } from '../types';
import { extractDialablePhone, haversineMiles } from './logic';

export function parseFamilyPhoneList(
  primaryContactPhone: string,
  extraFamilyContacts = ''
): string[] {
  const candidates = [primaryContactPhone, ...extraFamilyContacts.split(/[,;\n]+/)]
    .map((s) => s.trim())
    .filter(Boolean);

  const uniqueByDigits = new Map<string, string>();
  for (const item of candidates) {
    const telHref = extractDialablePhone(item);
    if (!telHref) continue;
    const digitsKey = telHref.replace(/^tel:/, '');
    if (!uniqueByDigits.has(digitsKey)) {
      uniqueByDigits.set(digitsKey, item);
    }
  }
  return Array.from(uniqueByDigits.values());
}

export function buildSmsHref(rawContact: string, bodyText: string): string | null {
  const telHref = extractDialablePhone(rawContact);
  if (!telHref) return null;
  const recipient = telHref.replace(/^tel:/, '');
  return `sms:${recipient}?&body=${encodeURIComponent(bodyText)}`;
}

export function buildGroupSmsHref(recipients: string[], bodyText: string): string | null {
  const numbers: string[] = [];
  for (const raw of recipients) {
    const telHref = extractDialablePhone(raw);
    if (!telHref) continue;
    const num = telHref.replace(/^tel:/, '');
    if (num && !numbers.includes(num)) numbers.push(num);
  }
  if (numbers.length === 0) return null;
  return `sms:${numbers.join(',')}?&body=${encodeURIComponent(bodyText)}`;
}

export function resolveNearestAddressOffline(params: {
  lat: number;
  lon: number;
  cities: Record<string, CityPolicyRecord>;
  nowIso?: string;
}): ArrestedLocationFix {
  const { lat, lon, cities, nowIso = new Date().toISOString() } = params;
  const list = Object.values(cities || {});
  let best: CityPolicyRecord | null = null;
  let bestDist = Number.POSITIVE_INFINITY;

  for (const city of list) {
    const dist = haversineMiles(lat, lon, city.lat, city.lon);
    if (dist < bestDist) {
      bestDist = dist;
      best = city;
    }
  }

  const latStr = lat.toFixed(5);
  const lonStr = lon.toFixed(5);
  const city = best ? best.cityName : 'Unknown City';
  const stateCode = best ? best.stateCode : '';
  const mapsUrl = `https://maps.google.com/?q=${latStr},${lonStr}`;
  const streetAddress = best
    ? `GPS (${latStr}, ${lonStr}) ~${Math.round(bestDist)} mi from ${best.cityName} center`
    : `GPS (${latStr}, ${lonStr})`;
  const formattedAddress = best
    ? `${streetAddress}, ${city}, ${stateCode}`
    : `${streetAddress}`;

  return {
    lat,
    lon,
    streetAddress,
    city,
    stateCode,
    formattedAddress,
    mapsUrl,
    capturedAtIso: nowIso,
    source: 'Offline GPS Coordinates',
  };
}

export function formatArrestedSmsMessage(params: {
  location: ArrestedLocationFix | null;
  fallbackCityLabel?: string;
  userName?: string;
  attorneyContact?: string;
  consulateContact?: string;
  preferredLanguage?: string;
}): string {
  const {
    location,
    fallbackCityLabel,
    userName,
    attorneyContact,
    consulateContact,
    preferredLanguage,
  } = params;
  const timeLocal = new Date(location?.capturedAtIso || Date.now()).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
  const who = userName?.trim() ? `${userName.trim()} is` : 'I am';
  const placeLine = location
    ? `${location.formattedAddress} (${location.mapsUrl})`
    : fallbackCityLabel?.trim() || 'Location pending GPS fix';
  const attorneyPart = attorneyContact?.trim()
    ? ` My saved lawyer contact: ${attorneyContact.trim()}.`
    : '';
  const langPart = preferredLanguage?.trim()
    ? ` Requesting qualified interpreter (${preferredLanguage.trim()}).`
    : '';
  const consulatePart = consulateContact?.trim()
    ? ` Consulate/Diplomat: ${consulateContact.trim()}.`
    : '';

  return (
    `URGENT LEGAL ALERT (${timeLocal}): ${who} being detained/arrested at/near: ${placeLine}. ` +
    `Asserting 5th Amend. silence & right to counsel.${langPart}${consulatePart}${attorneyPart} Do not reply with sensitive details.`
  );
}
