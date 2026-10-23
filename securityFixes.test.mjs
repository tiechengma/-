import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeReceipt, categoryMatches } from './src/lib/receiptValidation.ts';
import { monthlyExpenses } from './src/lib/timeFilters.ts';
import { readImageBase64 } from './src/lib/files.ts';

const categories = [{ id: 'food', kind: 'expense' }, { id: 'salary', kind: 'income' }];
const receipt = { kind: 'expense', amount: 12, date: '2024-02-29', merchant: 'Test', categoryId: 'food', notes: '' };

test('AI dates: leap day, impossible date, and local fallback', () => {
  assert.equal(normalizeReceipt(receipt, categories).date, '2024-02-29');
  for (const date of ['2026-02-29', '2026-04-31', '2026-13-01', 123]) {
    assert.equal(normalizeReceipt({ ...receipt, date }, categories).date, '');
  }
  for (const date of ['', undefined]) {
    assert.equal(normalizeReceipt({ ...receipt, date }, categories, new Date(2026, 9, 23, 23, 59)).date, '2026-10-23');
  }
});

test('AI category must exist and match kind; wrong categories require selection', () => {
  assert.equal(normalizeReceipt(receipt, categories).categoryId, 'food');
  for (const categoryId of ['salary', 'unknown', undefined]) {
    assert.equal(normalizeReceipt({ ...receipt, categoryId }, categories).categoryId, '');
  }
  assert.equal(categoryMatches(categories, 'food', 'income'), false);
  assert.equal(categoryMatches(categories, 'salary', 'income'), true);
});

test('reject malformed AI output without coercing values', () => {
  for (const value of [null, [], {}, { ...receipt, amount: Infinity }, { ...receipt, amount: -1 },
    { ...receipt, amount: '12' }, { ...receipt, merchant: {} }, { ...receipt, notes: [] }]) {
    assert.throws(() => normalizeReceipt(value, categories));
  }
});

test('budget uses all monthly expenses regardless of visible income list', () => {
  const txs = [
    { kind: 'expense', date: '2026-10-01', amount: 100 },
    { kind: 'expense', date: '2026-10-31', amount: 50 },
    { kind: 'income', date: '2026-10-02', amount: 1000 },
    { kind: 'expense', date: '2026-09-30', amount: 80 },
    { kind: 'expense', date: '2026-10-32', amount: 90 },
  ];
  const now = new Date(2026, 9, 23);
  for (const kind of ['all', 'income', 'expense']) {
    const visible = txs.filter(tx => kind === 'all' || tx.kind === kind);
    assert.ok(visible.length);
    assert.equal(monthlyExpenses(txs, now), 150);
  }
});

// Controlled browser mocks verify every size takes the canvas path and no
// error returns the original file. Real browser encoding is tested separately.
function browserMocks(t, { width = 100, height = 50, context = true, output = 'data:image/jpeg;base64,UElYRUxT' } = {}) {
  const calls = [];
  const canvas = { width: 0, height: 0,
    getContext: () => context ? { set fillStyle(value) { calls.push(['fillStyle', value]); },
      fillRect: (...args) => calls.push(['fillRect', ...args]), drawImage: (...args) => calls.push(['drawImage', ...args]) } : null,
    toDataURL: (mime) => { calls.push(['encode', mime]); return output; } };
  for (const key of ['FileReader', 'Image', 'document']) {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, key);
    t.after(() => descriptor ? Object.defineProperty(globalThis, key, descriptor) : delete globalThis[key]);
  }
  globalThis.FileReader = class { readAsDataURL() { this.result = 'data:image/jpeg;base64,RVhJRi1HUF M='; queueMicrotask(() => this.onload()); } };
  globalThis.Image = class { width = width; height = height; set src(_) { queueMicrotask(() => this.onload()); } };
  globalThis.document = { createElement: () => canvas };
  return { canvas, calls };
}

test('small photos are re-encoded, with white background instead of original metadata', async (t) => {
  const { calls, canvas } = browserMocks(t);
  const result = await readImageBase64({ type: 'image/jpeg' });
  assert.deepEqual(result, { mime: 'image/jpeg', base64: 'UElYRUxT' });
  assert.equal(canvas.width, 100);
  assert.deepEqual(calls[0], ['fillStyle', '#ffffff']);
  assert.equal(calls.at(-1)[0], 'encode');
});

test('large photos are downscaled and re-encoded', async (t) => {
  const { canvas } = browserMocks(t, { width: 4000, height: 2000 });
  await readImageBase64({ type: 'image/png' }, 1280);
  assert.equal(canvas.width, 1280);
  assert.equal(canvas.height, 640);
});

test('canvas unavailable: fail closed, never return original photo', async (t) => {
  browserMocks(t, { context: false });
  await assert.rejects(readImageBase64({ type: 'image/jpeg' }));
});

test('canvas encoding failure: never return original photo', async (t) => {
  browserMocks(t, { output: 'data:,' });
  await assert.rejects(readImageBase64({ type: 'image/jpeg' }));
});
