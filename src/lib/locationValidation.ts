import type { Location } from '../types';

export function validLocation(value: unknown): value is Location {
  if (!value || typeof value !== 'object') return false;
  const loc = value as Location;
  return Number.isFinite(loc.lat) && Math.abs(loc.lat) <= 90 &&
    Number.isFinite(loc.lng) && Math.abs(loc.lng) <= 180 && typeof loc.address === 'string';
}

export const normalizedAddress = (text: string) => text.toLowerCase().replace(/[.'’,]/g, '').replace(/\bstreet\b/g, 'st')
  .replace(/\bavenue\b/g, 'ave').replace(/\broad\b/g, 'rd').replace(/\bboulevard\b/g, 'blvd').replace(/\s+/g, ' ').trim();

export interface AddressMatch extends Location {
  house?: string; street?: string; city?: string; postcode?: string;
}

/** Relative text relevance, not distance or a calibrated probability. */
export function rankAddressMatches<T extends AddressMatch>(address: string, candidates: T[]): T[] {
  const query = ` ${normalizedAddress(address)} `;
  const score = (p: T) => {
    let n = 0;
    if (p.house && query.includes(` ${normalizedAddress(p.house)} `)) n += 40;
    if (p.street && query.includes(` ${normalizedAddress(p.street)} `)) n += 40;
    if (p.city && query.includes(` ${normalizedAddress(p.city)} `)) n += 20;
    if (p.postcode && query.includes(` ${p.postcode} `)) n += 25;
    const tokens = normalizedAddress(address).split(' ').filter(Boolean);
    n += tokens.filter(token => ` ${normalizedAddress(p.address)} `.includes(` ${token} `)).length;
    return n;
  };
  return candidates.filter(validLocation).filter((p, i, all) => all.findIndex(other =>
    other.lat === p.lat && other.lng === p.lng && other.address === p.address) === i)
    .map((place, index) => ({ place, index, score: score(place) }))
    .sort((a, b) => b.score - a.score || a.index - b.index).slice(0, 5).map(item => item.place);
}

/** Require house + street and locality evidence; co-located tenants share an address pin. */
export function uniqueAddressMatch(address: string, candidates: AddressMatch[]): Location | undefined {
  const query = ` ${normalizedAddress(address)} `;
  const matches = candidates.filter(place => {
    if (!validLocation(place) || !place.house || !place.street) return false;
    const street = ` ${normalizedAddress(`${place.house} ${place.street}`)} `;
    const city = place.city && ` ${normalizedAddress(place.city)} `;
    const zip = place.postcode?.match(/^\d{5}\b/)?.[0];
    return query.includes(street) && (!!city && query.includes(city) || !!zip && query.includes(` ${zip} `));
  });
  const distinct = matches.filter((p, i) => matches.findIndex(other => other.lat === p.lat && other.lng === p.lng) === i);
  if (!distinct.length) return undefined;
  const first = distinct[0];
  // Multiple shops in one building must not replace the receipt's merchant name.
  // Distant results remain ambiguous and require the user's selection.
  if (distinct.some(place => {
    const dy = (place.lat - first.lat) * Math.PI / 180;
    const dx = (place.lng - first.lng) * Math.PI / 180 * Math.cos((place.lat + first.lat) * Math.PI / 360);
    return Math.hypot(dx, dy) * 6371000 > 50;
  })) return undefined;
  return {
    lat: distinct.reduce((sum, p) => sum + p.lat, 0) / distinct.length,
    lng: distinct.reduce((sum, p) => sum + p.lng, 0) / distinct.length,
    address: address.trim(),
  };
}
