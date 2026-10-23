import { useState } from 'react';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n';
import { validDateKey, validRange, type Filters, type KindFilter, type TimeMode } from '../lib/timeFilters';
export type { Filters } from '../lib/timeFilters';

interface Props {
  filters: Filters;
  onChange: (f: Filters) => void;
}

const KIND_OPTIONS: { value: KindFilter; labelKey: MessageKey }[] = [
  { value: 'all', labelKey: 'common.all' },
  { value: 'income', labelKey: 'kind.income' },
  { value: 'expense', labelKey: 'kind.expense' },
];

const TIME_OPTIONS: { value: TimeMode; labelKey: MessageKey }[] = [
  { value: 'thisMonth', labelKey: 'period.thisMonth' },
  { value: 'thisYear', labelKey: 'period.thisYear' },
  { value: 'thisWeek', labelKey: 'period.thisWeek' },
  { value: 'day', labelKey: 'filter.day' },
  { value: 'range', labelKey: 'filter.range' },
];

export default function FilterBar({ filters, onChange }: Props) {
  const { t } = useI18n();
  const [mode, setMode] = useState(filters.timeMode);
  const [start, setStart] = useState(filters.start);
  const [end, setEnd] = useState(filters.end);
  const [error, setError] = useState(false);
  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch });

  return (
    <div className="space-y-2 rounded-2xl bg-white p-3 shadow-sm">
      {/* 类型 */}
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-gray-100 p-1">
        {KIND_OPTIONS.map((o) => (
          <button
            key={o.value}
            type="button"
            onClick={() => set({ kind: o.value })}
            className={`rounded-lg py-1.5 text-sm font-medium ${
              filters.kind === o.value
                ? o.value === 'expense'
                  ? 'bg-white text-red-500 shadow'
                  : o.value === 'income'
                    ? 'bg-white text-emerald-600 shadow'
                    : 'bg-white text-gray-700 shadow'
                : 'text-gray-500'
            }`}
          >
            {t(o.labelKey)}
          </button>
        ))}
      </div>

      {/* 时间 */}
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label={t('filter.time')}
          value={mode}
          onChange={(e) => {
            const next = e.target.value as TimeMode;
            setMode(next);
            setError(false);
            if (next !== 'range') set({ timeMode: next });
          }}
          className="flex-1 rounded-lg border border-gray-200 p-2 text-sm"
        >
          {TIME_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {t(o.labelKey)}
            </option>
          ))}
        </select>

        {mode === 'day' && (
          <input
            type="date"
            aria-label={t('filter.day')}
            value={filters.day}
            onChange={(e) => { if (validDateKey(e.target.value)) set({ day: e.target.value }); }}
            className="w-36 rounded-lg border border-gray-200 p-2 text-sm"
          />
        )}
      </div>
      {mode === 'range' && (
        <div className="space-y-2">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <label className="min-w-0 text-sm">{t('map.from')}
              <input type="date" value={start} onChange={(e) => { setStart(e.target.value); setError(false); }} className="block w-full min-w-0 rounded-lg border border-gray-200 p-2" />
            </label>
            <label className="min-w-0 text-sm">{t('map.to')}
              <input type="date" value={end} onChange={(e) => { setEnd(e.target.value); setError(false); }} className="block w-full min-w-0 rounded-lg border border-gray-200 p-2" />
            </label>
          </div>
          <p className="text-xs text-gray-500">{t('filter.rangeHint')}</p>
          {error && <p role="alert" className="text-sm text-red-600">{t('filter.rangeError')}</p>}
          <button type="button" className="min-h-11 rounded-lg bg-emerald-600 px-4 text-sm text-white" onClick={() => {
            if (!validRange(start, end)) { setError(true); return; }
            setError(false);
            set({ timeMode: 'range', start, end });
          }}>{t('filter.apply')}</button>
        </div>
      )}
    </div>
  );
}
