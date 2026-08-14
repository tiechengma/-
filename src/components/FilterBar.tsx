import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n';

export type KindFilter = 'all' | 'income' | 'expense';
export type TimeMode = 'thisMonth' | 'thisYear' | 'all' | 'year' | 'month' | 'day';

export interface Filters {
  kind: KindFilter;
  timeMode: TimeMode;
  year: string; // '2026'
  month: string; // '2026-08'
  day: string; // '2026-08-13'
}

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
  { value: 'all', labelKey: 'period.all' },
  { value: 'year', labelKey: 'filter.year' },
  { value: 'month', labelKey: 'filter.month' },
  { value: 'day', labelKey: 'filter.day' },
];

export default function FilterBar({ filters, onChange }: Props) {
  const { t } = useI18n();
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
      <div className="flex items-center gap-2">
        <select
          value={filters.timeMode}
          onChange={(e) => set({ timeMode: e.target.value as TimeMode })}
          className="flex-1 rounded-lg border border-gray-200 p-2 text-sm"
        >
          {TIME_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {t(o.labelKey)}
            </option>
          ))}
        </select>

        {filters.timeMode === 'year' && (
          <input
            type="number"
            min={2000}
            max={2100}
            value={filters.year}
            onChange={(e) => set({ year: e.target.value })}
            className="w-24 rounded-lg border border-gray-200 p-2 text-sm"
          />
        )}
        {filters.timeMode === 'month' && (
          <input
            type="month"
            value={filters.month}
            onChange={(e) => set({ month: e.target.value })}
            className="w-36 rounded-lg border border-gray-200 p-2 text-sm"
          />
        )}
        {filters.timeMode === 'day' && (
          <input
            type="date"
            value={filters.day}
            onChange={(e) => set({ day: e.target.value })}
            className="w-36 rounded-lg border border-gray-200 p-2 text-sm"
          />
        )}
      </div>
    </div>
  );
}
