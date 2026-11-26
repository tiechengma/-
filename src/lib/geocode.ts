// 地理编码：地点自动补全（Photon）+ 逆地理编码（Nominatim）。
// 两者均为 OpenStreetMap 生态的开源免费服务，无需 API key，坐标用 WGS-84（美国无偏移）。

import { validLocation } from './locationValidation.ts';

export interface PlaceSuggestion {
  lat: number;
  lng: number;
  address: string;
  house?: string;
  street?: string;
  city?: string;
  postcode?: string;
}

function clean(parts: (string | undefined)[]): string {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of parts) {
    const s = (raw ?? '').trim();
    if (!s) continue;
    if (seen.has(s)) continue;
    seen.add(s);
    out.push(s);
  }
  return out.join(', ');
}

/** Photon autocomplete (komoot.io, no key). */
export async function searchPlaces(query: string, signal?: AbortSignal): Promise<PlaceSuggestion[]> {
  // Geocode the building; individual suites rarely have separate map entries.
  const q = query.trim().replace(/\s+(?:ste|suite|unit|apt)\.?\s+#?[a-z]?\d+[a-z]?\b/gi, '')
    .replace(/\b(\d{5})-\d{4}\b/g, '$1').replace(/\bRd\b\.?/gi, 'Road');
  if (!q) return [];
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal?.aborted) return [];
  signal?.addEventListener('abort', abort, { once: true });
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const lookup = (term: string) => fetch(
      `https://photon.komoot.io/api/?q=${encodeURIComponent(term)}&limit=5&lang=en`,
      { headers: { Accept: 'application/json' }, signal: controller.signal },
    );
    const res = await lookup(q);
    if (!res.ok) return [];
    let data = (await res.json()) as { features?: PhotonFeature[] };
    const building = q.replace(/,?\s+\d{5}$/, '');
    if (!data.features?.length && building !== q) {
      const retry = await lookup(building);
      if (retry.ok) data = await retry.json();
    }
    return (data.features ?? []).flatMap((f) => {
      const [lng, lat] = f.geometry?.coordinates ?? [];
      if (typeof lat !== 'number' || typeof lng !== 'number') return [];
      const p = f.properties ?? {};
      const street = [p.housenumber, p.street].filter(Boolean).join(' ');
      const city = p.city || p.town || p.village || p.county || '';
      const address = clean([p.name, street, city, p.state, p.postcode, p.country]);
      if (!validLocation({ lat, lng, address })) return [];
      return [{ lat, lng, address, house: p.housenumber, street: p.street, city, postcode: p.postcode }];
    });
  } catch {
    return [];
  } finally { clearTimeout(timeout); signal?.removeEventListener('abort', abort); }
}

interface PhotonFeature {
  geometry?: { coordinates?: number[] };
  properties?: {
    name?: string;
    street?: string;
    housenumber?: string;
    city?: string;
    town?: string;
    village?: string;
    county?: string;
    state?: string;
    country?: string;
    postcode?: string;
  };
}

/** Nominatim reverse geocode (OpenStreetMap, no key). 浏览器会自带 User-Agent。 */
export async function reverseGeocode(lat: number, lng: number): Promise<PlaceSuggestion | null> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=en`,
      { headers: { Accept: 'application/json' } },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { display_name?: string; lat?: string; lon?: string };
    if (!data || typeof data.display_name !== 'string') return null;
    return { lat: parseFloat(data.lat ?? ''), lng: parseFloat(data.lon ?? ''), address: data.display_name };
  } catch {
    return null;
  }
}
