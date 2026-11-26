import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet.markercluster';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import { useApp } from '../store/AppStore';
import { useI18n, catLabel } from '../i18n';
import type { Category, Kind, Transaction } from '../types';
import { validLocation } from '../lib/locationValidation';

const fmt = (n: number) => '$' + n.toFixed(2);

const PALETTE = [
  '#ef4444', '#f97316', '#f59e0b', '#eab308', '#84cc16', '#10b981', '#14b8a6',
  '#06b6d4', '#3b82f6', '#6366f1', '#8b5cf6', '#d946ef', '#ec4899', '#64748b',
];

function catColor(cat: Category | undefined): string {
  if (!cat || !cat.isDefault) return '#94a3b8';
  let h = 0;
  for (let i = 0; i < cat.id.length; i++) h = (h * 31 + cat.id.charCodeAt(i)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

function makeIcon(tx: Transaction, catMap: Map<string, Category>): L.DivIcon {
  const cat = catMap.get(tx.categoryId);
  const color = catColor(cat);
  return L.divIcon({
    className: '',
    html: `<div style="width:32px;height:32px;border-radius:50%;background:${color};display:flex;align-items:center;justify-content:center;font-size:16px;box-shadow:0 1px 4px rgba(0,0,0,.35);border:2px solid #fff">${esc(cat?.emoji ?? '📦')}</div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -16],
  });
}

type KindFilter = 'all' | Kind;

interface Filters {
  kind: KindFilter;
  dateFrom: string;
  dateTo: string;
  minRating: number;
  categoryIds: string[];
  minAmount: string;
  maxAmount: string;
}

const DEFAULT_FILTERS: Filters = {
  kind: 'all',
  dateFrom: '',
  dateTo: '',
  minRating: 0,
  categoryIds: [],
  minAmount: '',
  maxAmount: '',
};

const RATING_OPTIONS = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];

export default function MapView({ onEdit }: { onEdit?: (tx: Transaction) => void }) {
  const { transactions, categories } = useApp();
  const { lang, t } = useI18n();
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [showFilters, setShowFilters] = useState(false);
  const [showUnmapped, setShowUnmapped] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const clusterRef = useRef<L.MarkerClusterGroup | null>(null);

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const eligible = useMemo(() => {
    return transactions.filter((tx) => {
      if (filters.kind !== 'all' && tx.kind !== filters.kind) return false;
      if (filters.dateFrom && tx.date < filters.dateFrom) return false;
      if (filters.dateTo && tx.date > filters.dateTo) return false;
      if (filters.minRating > 0 && (tx.rating == null || tx.rating < filters.minRating)) return false;
      if (filters.categoryIds.length && !filters.categoryIds.includes(tx.categoryId)) return false;
      const minA = parseFloat(filters.minAmount);
      const maxA = parseFloat(filters.maxAmount);
      if (Number.isFinite(minA) && tx.amount < minA) return false;
      if (Number.isFinite(maxA) && tx.amount > maxA) return false;
      return true;
    });
  }, [transactions, filters]);
  const filtered = useMemo(() => eligible.filter(tx => validLocation(tx.location)), [eligible]);
  const unmapped = eligible.filter(tx => {
    const address = tx.receiptAddress || tx.location?.address;
    return !!address?.trim() && !validLocation(tx.location);
  });


  // 初始化地图（仅一次）
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, { zoomControl: false });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);
    L.control.zoom({ position: 'topright' }).addTo(map);
    const cluster = L.markerClusterGroup({ showCoverageOnHover: false, maxClusterRadius: 50 });
    clusterRef.current = cluster;
    map.addLayer(cluster);
    map.setView([39.8283, -98.5795], 4); // 美国中心
    mapRef.current = map;
    const resizeObserver = new ResizeObserver(() => map.invalidateSize({ pan: false }));
    resizeObserver.observe(containerRef.current);
    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      clusterRef.current = null;
    };
  }, []);

  // 依据筛选刷新 marker
  useEffect(() => {
    const map = mapRef.current;
    const cluster = clusterRef.current;
    if (!map || !cluster) return;

    cluster.clearLayers();
    const bounds: L.LatLng[] = [];

    for (const tx of filtered) {
      const loc = tx.location!;
      bounds.push(L.latLng(loc.lat, loc.lng));
      const marker = L.marker([loc.lat, loc.lng], { icon: makeIcon(tx, catMap) });
      marker.bindPopup(buildPopup(tx, catMap), { closeButton: true });
      cluster.addLayer(marker);
    }

    if (bounds.length) {
      map.fitBounds(L.latLngBounds(bounds), { padding: [48, 48], maxZoom: 16 });
    }
  }, [filtered, catMap, lang, onEdit]);

  function buildPopup(tx: Transaction, cm: Map<string, Category>): HTMLElement {
    const cat = cm.get(tx.categoryId);
    const name = tx.merchant || (cat ? catLabel(cat, lang) : t('list.untitled'));
    const sign = tx.kind === 'expense' ? '-' : '+';
    const color = tx.kind === 'expense' ? '#ef4444' : '#10b981';
    const photos = (tx.photos ?? []).slice(0, 3);

    const el = document.createElement('div');
    el.style.minWidth = '200px';
    el.style.maxWidth = '240px';
    el.innerHTML = `
      <div style="font-weight:600;font-size:14px;color:#111827">${esc(name)}</div>
      ${cat ? `<div style="margin-top:2px;font-size:12px;color:#6b7280">${esc(cat.emoji)} ${esc(catLabel(cat, lang))}</div>` : ''}
      <div style="margin-top:6px;font-size:13px">
        ${esc(tx.date)} · <b style="color:${color}">${sign}${fmt(tx.amount)}</b>
      </div>
      ${tx.rating != null ? `<div style="margin-top:2px;font-size:12px;color:#f59e0b">★ ${tx.rating.toFixed(1)}</div>` : ''}
      ${tx.location ? `<div style="margin-top:2px;font-size:12px;color:#6b7280">📍 ${esc(tx.location.address)}</div>` : ''}
      ${tx.notes ? `<div style="margin-top:4px;font-size:12px;color:#4b5563">${esc(tx.notes)}</div>` : ''}
      ${photos.length ? `<div style="display:flex;gap:4px;margin-top:6px">${photos
        .map((p) => `<img src="data:${esc(p.mime)};base64,${esc(p.data)}" style="width:56px;height:56px;object-fit:cover;border-radius:6px" />`)
        .join('')}</div>` : ''}
      ${onEdit ? `<button data-edit style="margin-top:8px;width:100%;padding:6px 0;border:none;border-radius:8px;background:#059669;color:#fff;font-size:13px">${esc(t('list.edit'))}</button>` : ''}
    `;

    const btn = el.querySelector('[data-edit]');
    if (btn) btn.addEventListener('click', () => onEdit?.(tx));
    return el;
  }

  const toggleCategory = (id: string) => {
    setFilters((f) => ({
      ...f,
      categoryIds: f.categoryIds.includes(id)
        ? f.categoryIds.filter((x) => x !== id)
        : [...f.categoryIds, id],
    }));
  };

  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => setFilters((f) => ({ ...f, [k]: v }));

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="h-full w-full" />

      <div className="pointer-events-none absolute inset-x-0 top-0 z-[1000] flex flex-col items-stretch">
        <div className="pointer-events-auto w-fit p-2">
          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            className="rounded-full bg-white px-3 py-1.5 text-sm font-medium text-gray-700 shadow"
          >
            ⚙ {t('map.filters')} {filtered.length > 0 && `(${filtered.length})`}
          </button>
        </div>

        {showFilters && (
          <div className="pointer-events-auto mx-2 max-h-[62vh] overflow-y-auto rounded-2xl bg-white p-4 shadow-lg">
            <p className="mb-3 text-xs text-gray-500">{t('map.privacy')}</p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-gray-400">{t('filter.kind')}</label>
                <select
                  value={filters.kind}
                  onChange={(e) => set('kind', e.target.value as KindFilter)}
                  className="w-full rounded-lg border border-gray-200 p-2 text-sm"
                >
                  <option value="all">{t('common.all')}</option>
                  <option value="expense">{t('kind.expense')}</option>
                  <option value="income">{t('kind.income')}</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-gray-400">{t('map.minRating')}</label>
                <select
                  value={filters.minRating}
                  onChange={(e) => set('minRating', parseFloat(e.target.value))}
                  className="w-full rounded-lg border border-gray-200 p-2 text-sm"
                >
                  {RATING_OPTIONS.map((r) => (
                    <option key={r} value={r}>
                      {r === 0 ? t('common.all') : '★ ' + r.toFixed(1)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-gray-400">{t('map.from')}</label>
                <input
                  type="date"
                  value={filters.dateFrom}
                  onChange={(e) => set('dateFrom', e.target.value)}
                  className="w-full rounded-lg border border-gray-200 p-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-gray-400">{t('map.to')}</label>
                <input
                  type="date"
                  value={filters.dateTo}
                  onChange={(e) => set('dateTo', e.target.value)}
                  className="w-full rounded-lg border border-gray-200 p-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-gray-400">{t('map.minAmount')}</label>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  value={filters.minAmount}
                  onChange={(e) => set('minAmount', e.target.value)}
                  placeholder="0.00"
                  className="w-full rounded-lg border border-gray-200 p-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-gray-400">{t('map.maxAmount')}</label>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  value={filters.maxAmount}
                  onChange={(e) => set('maxAmount', e.target.value)}
                  placeholder="0.00"
                  className="w-full rounded-lg border border-gray-200 p-2 text-sm"
                />
              </div>
            </div>

            <div className="mt-3">
              <label className="mb-1 block text-xs text-gray-400">{t('filter.category')}</label>
              <div className="flex max-h-44 flex-wrap gap-1.5 overflow-y-auto">
                {categories.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => toggleCategory(c.id)}
                    className={`rounded-full border px-2 py-1 text-xs ${
                      filters.categoryIds.includes(c.id)
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                        : 'border-gray-200 bg-white text-gray-600'
                    }`}
                  >
                    {c.emoji} {catLabel(c, lang)}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setFilters(DEFAULT_FILTERS)}
              className="mt-3 w-full rounded-lg border border-gray-200 py-2 text-sm text-gray-500"
            >
              {t('map.reset')}
            </button>
          </div>
        )}
      </div>

      {unmapped.length > 0 && <div className="absolute bottom-3 left-3 right-3 z-[600] max-w-md rounded-xl bg-white p-3 shadow-lg">
        <button type="button" onClick={() => setShowUnmapped(v => !v)} className="min-h-11 text-left text-sm font-medium">{t('map.unmapped', { count: String(unmapped.length) })} {showUnmapped ? '▴' : '▾'}</button>
        {showUnmapped && <div className="max-h-48 space-y-3 overflow-y-auto">
          <p className="text-xs text-gray-500">{t('map.resolvePrivacy')}</p>
          {unmapped.map(tx => <div key={tx.id} className="border-t pt-2 text-sm">
            <p className="font-medium">{tx.merchant || t('list.untitled')}</p><p className="break-words text-xs">{tx.receiptAddress || tx.location?.address}</p>
            {onEdit && <button type="button" onClick={() => onEdit(tx)} className="min-h-11 text-emerald-700">{t('map.resolve')}</button>}
          </div>)}
        </div>}
      </div>}
      {filtered.length === 0 && unmapped.length === 0 && (
        <div className="pointer-events-none absolute bottom-16 left-1/2 z-[500] -translate-x-1/2 rounded-full bg-black/60 px-4 py-1.5 text-sm text-white">
          {t('map.empty')}
        </div>
      )}
    </div>
  );
}
