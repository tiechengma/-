import Dexie, { type Table } from 'dexie';
import type { Transaction, Category } from '../types';
import { DEFAULT_CATEGORIES } from '../categories';

export interface Setting {
  key: string;
  value: unknown;
}

class AppDB extends Dexie {
  transactions!: Table<Transaction, string>;
  categories!: Table<Category, string>;
  settings!: Table<Setting, string>;

  constructor() {
    super('huaxiao-zhangdan');
    this.version(1).stores({
      transactions: 'id, kind, date, categoryId, createdAt',
      categories: 'id, kind, isDefault',
      settings: 'key',
    });
  }
}

export const db = new AppDB();

export async function getBudget(): Promise<number> {
  const s = await db.settings.get('budget');
  const total = (s?.value as { total?: number } | undefined)?.total;
  return typeof total === 'number' && total >= 0 ? total : 0;
}

export async function setBudget(total: number): Promise<void> {
  await db.settings.put({ key: 'budget', value: { total } });
}

export async function seedCategoriesIfEmpty(): Promise<void> {
  const count = await db.categories.count();
  if (count === 0) {
    await db.categories.bulkPut(DEFAULT_CATEGORIES);
  }
}
