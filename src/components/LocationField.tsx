import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n';
import { reverseGeocode, searchPlaces, type PlaceSuggestion } from '../lib/geocode';
import type { Location } from '../types';
import { rankAddressMatches, validLocation } from '../lib/locationValidation';

export default function LocationField({ address, value, onTextChange, onMatch }: {
  address: string;
  value?: Location;
  onTextChange: (text: string) => void;
  onMatch: (location: Location) => void;
}) {
  const { t } = useI18n();
  const [matches, setMatches] = useState<PlaceSuggestion[]>([]);
  const [busy, setBusy] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState('');
  const generation = useRef(0);
  const reset = () => {
    generation.current++;
    setMatches([]); setSearched(false); setBusy(false); setError('');
  };
  useEffect(() => {
    reset();
    if (!address.trim() || validLocation(value)) return;
    const id = generation.current;
    const controller = new AbortController();
    setBusy(true);
    const timer = window.setTimeout(async () => {
      const result = await searchPlaces(address, controller.signal);
      if (id !== generation.current || controller.signal.aborted) return;
      setMatches(rankAddressMatches(address, result)); setSearched(true); setBusy(false);
    }, 500);
    return () => { window.clearTimeout(timer); controller.abort(); generation.current++; };
  }, [address, value]);
  useEffect(() => () => { generation.current++; }, []);
  const edit = (text: string) => { reset(); onTextChange(text); };
  const pick = (place: Location) => { reset(); onMatch(place); };
  const locate = () => {
    reset();
    if (!navigator.geolocation) { setError(t('loc.noGeo')); return; }
    const id = generation.current;
    setBusy(true);
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      if (id !== generation.current) return;
      const { latitude: lat, longitude: lng } = coords;
      const result = await reverseGeocode(lat, lng);
      if (id !== generation.current) return;
      pick(result ?? { lat, lng, address: `${lat.toFixed(5)}, ${lng.toFixed(5)}` });
    }, err => {
      if (id !== generation.current) return;
      setBusy(false); setError(t(err.code === 1 ? 'loc.denied' : 'loc.err'));
    }, { timeout: 15000 });
  };
  return <div className="space-y-2">
    <label htmlFor="entry-location" className="block text-xs text-gray-500">{t('form.location')}</label>
    <div className="flex gap-2">
      <input id="entry-location" value={address} onChange={e => edit(e.target.value)} placeholder={t('form.optional')} className="min-w-0 flex-1 rounded-lg border p-2 text-sm text-gray-800" />
      <button type="button" disabled={busy} onClick={locate} aria-label={t('loc.geolocate')} title={t('loc.geolocate')} className="min-h-11 min-w-11 rounded-lg border disabled:opacity-50">📍</button>
      {(address || value) && <button type="button" onClick={() => edit('')} aria-label={t('loc.clear')} title={t('loc.clear')} className="min-h-11 min-w-11 rounded-lg border">✕</button>}
    </div>
    <p className="text-xs text-gray-500">{t('loc.privacy')}</p>
    {busy && <p role="status" className="text-sm text-gray-500">{t('loc.searching')}</p>}
    {(address || value) && <p className={`text-xs ${value ? 'text-emerald-700' : 'text-gray-500'}`}>{t(value ? 'loc.matched' : 'loc.textOnly')}</p>}
    {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
    {searched && !matches.length && <p className="text-xs text-amber-700">{t('scan.noMatch')}</p>}
    {!!matches.length && <p className="text-sm font-medium">{t('loc.selectCandidate')}</p>}
    {matches.map((place, index) => <button type="button" key={index} onClick={() => pick(place)} className="block w-full rounded-lg border p-3 text-left text-sm"><span className="mb-1 block text-xs text-emerald-700">{t('loc.candidate', { rank: String(index + 1) })}</span>{place.address}</button>)}
  </div>;
}
