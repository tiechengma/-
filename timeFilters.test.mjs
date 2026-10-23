// Run with Node 22.18+ (native TypeScript stripping).
import test from 'node:test';
import assert from 'node:assert/strict';
import { localDateKey, validRange, matchesTime } from './src/lib/timeFilters.ts';
const f = (timeMode, extra = {}) => ({ kind: 'all', timeMode, day: '2026-10-23', start: '2026-10-01', end: '2026-10-23', ...extra });
test('full month and year', () => {
  const now = new Date(2026, 9, 23);
  assert.equal(matchesTime('2026-10-31', f('thisMonth'), now), true);
  assert.equal(matchesTime('2026-11-01', f('thisMonth'), now), false);
  assert.equal(matchesTime('2026-12-31', f('thisYear'), now), true);
  assert.equal(matchesTime('2025-12-31', f('thisYear'), now), false);
});
test('Monday through Sunday across year boundary', () => {
  for (const now of [new Date(2025, 11, 29), new Date(2026, 0, 4)]) {
    for (const date of ['2025-12-29', '2026-01-01', '2026-01-04']) assert.equal(matchesTime(date, f('thisWeek'), now), true);
    for (const date of ['2025-12-28', '2026-01-05']) assert.equal(matchesTime(date, f('thisWeek'), now), false);
  }
});
test('DST week boundaries and local calendar dates', () => {
  const now = new Date(2026, 2, 8, 23, 30);
  assert.equal(matchesTime('2026-03-02', f('thisWeek'), now), true);
  assert.equal(matchesTime('2026-03-08', f('thisWeek'), now), true);
  assert.equal(matchesTime('2026-03-09', f('thisWeek'), now), false);
  assert.equal(localDateKey(new Date(2026, 9, 23, 23, 59)), '2026-10-23');
  assert.equal(localDateKey(new Date(2026, 9, 23, 0, 1)), '2026-10-23');
});
test('single day and inclusive range', () => {
  assert.equal(matchesTime('2026-10-23', f('day')), true);
  assert.equal(matchesTime('2026-10-22', f('day')), false);
  for (const date of ['2026-10-01', '2026-10-23']) assert.equal(matchesTime(date, f('range')), true);
  for (const date of ['2026-09-30', '2026-10-24']) assert.equal(matchesTime(date, f('range')), false);
  assert.equal(matchesTime('2026-10-23', f('range', { start: '2026-10-23' })), true);
});
test('invalid ranges and leap dates', () => {
  assert.equal(validRange('', '2026-10-23'), false);
  assert.equal(validRange('2026-10-24', '2026-10-23'), false);
  assert.equal(validRange('2026-02-29', '2026-03-01'), false);
  assert.equal(validRange('2024-02-29', '2024-03-01'), true);
  assert.equal(matchesTime('2026-02-30', f('thisYear'), new Date(2026, 0, 1)), false);
});
