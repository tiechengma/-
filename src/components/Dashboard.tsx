import { useState } from 'react';
import { useApp } from '../store/AppStore';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n';
import TransactionList from './TransactionList';
import FilterBar, { type Filters } from './FilterBar';
import type { Transaction } from '../types';
import { localDateKey, matchesTime, monthlyExpenses } from '../lib/timeFilters';

const fmt = (n: number) => (n < 0 ? '-$' + Math.abs(n).toFixed(2) : '$' + n.toFixed(2));

type Tier = 'green' | 'yellow' | 'red';

const TIER_META: Record<Tier, { bar: string; text: string; labelKey: MessageKey }> = {
  green: { bar: 'bg-emerald-500', text: 'text-emerald-600', labelKey: 'tier.ample' },
  yellow: { bar: 'bg-amber-500', text: 'text-amber-600', labelKey: 'tier.tight' },
  red: { bar: 'bg-red-500', text: 'text-red-600', labelKey: 'tier.critical' },
};

export default function Dashboard({ onEdit }: { onEdit?: (tx: Transaction) => void }) {
  const { transactions, budget, ready } = useApp();
  const { t } = useI18n();
  const [filters, setFilters] = useState<Filters>({
    kind: 'all',
    timeMode: 'thisMonth',
    day: localDateKey(),
    start: localDateKey(),
    end: localDateKey(),
  });

  const filtered = transactions.filter(
    (tx) => matchesTime(tx.date, filters) && (filters.kind === 'all' || tx.kind === filters.kind),
  );
  const spent = filtered.filter((tx) => tx.kind === 'expense').reduce((s, tx) => s + tx.amount, 0);
  const income = filtered.filter((tx) => tx.kind === 'income').reduce((s, tx) => s + tx.amount, 0);
  const net = income - spent;
  const hasData = filtered.length > 0;

  const budgetSpent = monthlyExpenses(transactions);
  const remaining = Math.max(0, budget - budgetSpent);
  const pct = budget > 0 ? Math.min(100, (budgetSpent / budget) * 100) : 0;
  const remainingPct = budget > 0 ? (remaining / budget) * 100 : 0;

  const tier: Tier = remainingPct <= 20 ? 'red' : remainingPct < 50 ? 'yellow' : 'green';

  const netClass = !hasData
    ? 'bg-gradient-to-br from-gray-400 to-gray-500'
    : net <= 0
      ? 'bg-gradient-to-br from-red-500 to-red-600'
      : 'bg-gradient-to-br from-emerald-500 to-emerald-600';

  const period = (() => {
    switch (filters.timeMode) {
      case 'thisMonth':
        return t('period.thisMonth');
      case 'thisYear':
        return t('period.thisYear');
      case 'thisWeek':
        return t('period.thisWeek');
      case 'range':
        return `${filters.start} – ${filters.end}`;
      case 'day':
        return filters.day ? t('period.day', { day: filters.day }) : '';
      default:
        return '';
    }
  })();
  const incomeLabel = period ? t('dash.incomeLabel', { period }) : t('dash.income');

  if (!ready) return <div className="p-6 text-center text-sm text-gray-400">{t('dash.loading')}</div>;

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-xl font-bold text-gray-800">{t('app.title')}</h1>
        <p className="text-xs text-gray-400">{t('dash.overview')}</p>
      </header>

      <FilterBar filters={filters} onChange={setFilters} />

      {/* 净收入 = 总收入 - 支出 */}
      <section className={`rounded-2xl p-5 text-white shadow-sm ${netClass}`}>
        <div className="text-xs opacity-80">{t('dash.netIncome')}</div>
        <div className="mt-1 text-3xl font-bold">{fmt(net)}</div>
        <div className="mt-1 text-xs opacity-80">
          {incomeLabel} − {t('dash.expenses')}
        </div>
      </section>

      {/* 收入（毛收入）+ 支出 */}
      <section className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <div className="text-xs text-gray-400">{incomeLabel}</div>
          <div className="mt-1 text-lg font-bold text-emerald-600">{fmt(income)}</div>
        </div>
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <div className="text-xs text-gray-400">{t('dash.expenses')}</div>
          <div className="mt-1 text-lg font-bold text-red-500">{fmt(spent)}</div>
        </div>
      </section>

      {/* 预算使用（三重预警）— 仅本月 */}
      {filters.timeMode === 'thisMonth' &&
        (budget > 0 ? (
          <section className="rounded-2xl bg-white p-4 shadow-sm">
            <div className="mb-2 flex items-center justify-between text-sm">
              <span className="text-gray-500">{t('dash.budgetUse')}</span>
              <span className={`font-semibold ${TIER_META[tier].text}`}>
                {t(TIER_META[tier].labelKey)} · {t('dash.used')} {pct.toFixed(0)}%
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-gray-100">
              <div className={`h-full rounded-full ${TIER_META[tier].bar}`} style={{ width: `${pct}%` }} />
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-gray-400">
              <span>
                {t('dash.budget')} {fmt(budget)}
              </span>
              <span>
                {t('dash.remaining')} {fmt(remaining)}
              </span>
            </div>
            <p className="mt-2 text-xs text-gray-500">{t('dash.budgetScope')}</p>
          </section>
        ) : (
          <div className="rounded-2xl bg-white p-4 text-center text-sm text-gray-400 shadow-sm">
            {t('dash.noBudget')}
          </div>
        ))}

      <section>
        <h2 className="mb-2 text-sm font-semibold text-gray-600">{t('dash.detail')}</h2>
        <TransactionList transactions={filtered} onEdit={onEdit} />
      </section>
    </div>
  );
}
