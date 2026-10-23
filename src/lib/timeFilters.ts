export type TimeMode = 'thisMonth' | 'thisYear' | 'thisWeek' | 'day' | 'range';
export type KindFilter = 'all' | 'income' | 'expense';
export interface Filters {
  kind: KindFilter;
  timeMode: TimeMode;
  day: string;
  start: string;
  end: string;
}

export function localDateKey(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function validDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00`);
  return Number.isFinite(date.getTime()) && localDateKey(date) === value;
}

export function validRange(start: string, end: string): boolean {
  return validDateKey(start) && validDateKey(end) && start <= end;
}

export function matchesTime(date: string, filters: Filters, now = new Date()): boolean {
  if (!validDateKey(date)) return false;
  const today = localDateKey(now);
  switch (filters.timeMode) {
    case 'thisMonth': return date.slice(0, 7) === today.slice(0, 7);
    case 'thisYear': return date.slice(0, 4) === today.slice(0, 4);
    case 'thisWeek': {
      const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
      monday.setDate(monday.getDate() - (monday.getDay() + 6) % 7);
      const sunday = new Date(monday);
      sunday.setDate(sunday.getDate() + 6);
      return date >= localDateKey(monday) && date <= localDateKey(sunday);
    }
    case 'day': return validDateKey(filters.day) && date === filters.day;
    case 'range': return validRange(filters.start, filters.end) && date >= filters.start && date <= filters.end;
  }
}

/** Budget totals must not depend on the selected income/expense filter. */
export function monthlyExpenses(transactions: { kind: string; date: string; amount: number }[], now = new Date()): number {
  const month = localDateKey(now).slice(0, 7);
  return transactions.reduce((sum, tx) =>
    tx.kind === 'expense' && validDateKey(tx.date) && tx.date.slice(0, 7) === month
      ? sum + tx.amount : sum, 0);
}
