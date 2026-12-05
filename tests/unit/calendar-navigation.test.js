import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shiftDate, getRangeLabel, moveSelection, isSameMonth } from '../../src/features/calendar/calendar-navigation.js';

test('shiftDate: month/week/day', () => {
  assert.equal(shiftDate('month', '2026-10-31', 1), '2026-11-30');
  assert.equal(shiftDate('month', '2026-01-15', -1), '2025-12-15');
  assert.equal(shiftDate('week', '2026-10-22', 1), '2026-10-29');
  assert.equal(shiftDate('day', '2026-10-31', 1), '2026-11-01');
});

test('getRangeLabel', () => {
  assert.equal(getRangeLabel('month', '2026-10-22'), 'October 2026');
  assert.equal(getRangeLabel('week', '2026-10-22'), 'Oct 18 - Oct 24, 2026');
  assert.equal(getRangeLabel('day', '2026-10-22'), 'Thu, Oct 22, 2026');
});

test('moveSelection dengan tombol panah', () => {
  assert.equal(moveSelection('2026-10-22', 'ArrowLeft'), '2026-10-21');
  assert.equal(moveSelection('2026-10-22', 'ArrowRight'), '2026-10-23');
  assert.equal(moveSelection('2026-10-22', 'ArrowUp'), '2026-10-15');
  assert.equal(moveSelection('2026-10-22', 'ArrowDown'), '2026-10-29');
  assert.equal(moveSelection('2026-10-22', 'Home'), '2026-10-18');
  assert.equal(moveSelection('2026-10-22', 'End'), '2026-10-24');
  assert.equal(moveSelection('2026-10-22', 'a'), null);
});

test('isSameMonth', () => {
  assert.equal(isSameMonth('2026-10-01', '2026-10-31'), true);
  assert.equal(isSameMonth('2026-10-31', '2026-11-01'), false);
});
