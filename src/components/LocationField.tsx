import { useRef, useState } from 'react';
import { useI18n } from '../i18n';
import { reverseGeocode, searchPlaces, type PlaceSuggestion } from '../lib/geocode';
import type { Location } from '../types';

interface Props {
  value?: Location;
  onChange: (loc: Location | undefined) => void;
}

export default function LocationField({ value, onChange }: Props) {
  const { t } = useI18n();
  const [query, setQuery] = useState(value?.address ?? '');
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const [err, setErr] = useState('');
  const timer = useRef<number | null>(null);
  const seq = useRef(0);

  const runSearch = (q: string) => {
    const id = ++seq.current;
    searchPlaces(q).then((res) => {
      if (id !== seq.current) return;
      setSuggestions(res);
      setOpen(res.length > 0);
    });
  };

  const onInput = (q: string) => {
    setQuery(q);
    // 手动改字后，若与已选地址不一致则清空坐标，避免地址与坐标错配。
    if (q !== value?.address) onChange(undefined);
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => runSearch(q), 300);
  };

  const pick = (s: PlaceSuggestion) => {
    onChange({ lat: s.lat, lng: s.lng, address: s.address });
    setQuery(s.address);
    setSuggestions([]);
    setOpen(false);
  };

  const locate = () => {
    if (!navigator.geolocation) {
      setErr(t('loc.noGeo'));
      return;
    }
    setLocating(true);
    setErr('');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        try {
          const rev = await reverseGeocode(latitude, longitude);
          if (rev) {
            onChange(rev);
            setQuery(rev.address);
          } else {
            const addr = `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
            onChange({ lat: latitude, lng: longitude, address: addr });
            setQuery(addr);
          }
        } catch {
          setErr(t('loc.err'));
        } finally {
          setLocating(false);
        }
      },
      () => {
        setLocating(false);
        setErr(t('loc.denied'));
      },
    );
  };

  const clear = () => {
    onChange(undefined);
    setQuery('');
    setSuggestions([]);
    setOpen(false);
  };

  return (
    <div className="relative">
      <label className="mb-1 block text-xs text-gray-400">{t('form.location')}</label>
      <p className="mb-2 text-xs text-gray-500">{t('loc.privacy')}</p>
      <div className="flex gap-2">
        <input
          type="text"
          value={query}
          onChange={(e) => onInput(e.target.value)}
          onFocus={() => {
            if (suggestions.length) setOpen(true);
          }}
          placeholder={t('loc.ph')}
          className="w-full rounded-lg border border-gray-200 p-2 text-sm"
        />
        <button
          type="button"
          onClick={locate}
          disabled={locating}
          title={t('loc.geolocate')}
          className="shrink-0 rounded-lg border border-gray-200 px-3 text-sm text-gray-600"
        >
          {locating ? '…' : '📍'}
        </button>
        {value && (
          <button
            type="button"
            onClick={clear}
            title={t('loc.clear')}
            className="shrink-0 rounded-lg border border-gray-200 px-2 text-sm text-gray-400"
          >
            ✕
          </button>
        )}
      </div>
      {err && <div className="mt-1 text-xs text-red-500">{err}</div>}
      {open && suggestions.length > 0 && (
        <ul className="absolute z-10 mt-1 max-h-56 w-full overflow-y-auto rounded-lg border border-gray-200 bg-white shadow-lg">
          {suggestions.map((s, i) => (
            <li key={i}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(s)}
                className="w-full px-3 py-2 text-left text-sm text-gray-700 hover:bg-gray-50"
              >
                <span className="line-clamp-2">{s.address}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
