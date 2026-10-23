import type { Category, Kind, ReceiptResult } from '../types';
import { localDateKey, validDateKey } from './timeFilters.ts';

export function categoryMatches(categories: Category[], id: string, kind: Kind): boolean {
  return categories.some((category) => category.id === id && category.kind === kind);
}

/** Validate untrusted AI output before it reaches the editable form. */
export function normalizeReceipt(value: unknown, categories: Category[], now = new Date()): ReceiptResult {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid receipt');
  const obj = value as Record<string, unknown>;
  if ((obj.kind !== 'income' && obj.kind !== 'expense') ||
      typeof obj.amount !== 'number' || !Number.isFinite(obj.amount) || obj.amount <= 0 ||
      typeof obj.merchant !== 'string' ||
      (obj.notes !== undefined && typeof obj.notes !== 'string')) throw new Error('Invalid receipt');
  const categoryId = typeof obj.categoryId === 'string' && categoryMatches(categories, obj.categoryId, obj.kind)
    ? obj.categoryId : '';
  // Missing dates default to the device's local calendar date. Invalid dates
  // stay blank so that the user must correct them instead of silently saving.
  const date = obj.date === undefined || obj.date === ''
    ? localDateKey(now)
    : typeof obj.date === 'string' && validDateKey(obj.date) ? obj.date : '';
  return { kind: obj.kind, amount: obj.amount, date, merchant: obj.merchant, categoryId, notes: obj.notes ?? '' };
}
