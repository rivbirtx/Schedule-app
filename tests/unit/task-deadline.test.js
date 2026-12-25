import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getTaskStatus } from '../../src/services/task-service.js';
import { validateTaskInput } from '../../src/utils/validation.js';
import { makeCtx } from './helpers.js';

const task = { status: 'todo', dueDate: '2026-10-22', dueTime: '11:00' };
const at = (time, extra = {}) => getTaskStatus({ ...task, ...extra }, makeCtx('2026-10-22', time)).id;

test('jam deadline: menunggu, segera, terlambat', () => {
  assert.equal(at('10:29'), null);
  assert.equal(at('10:30'), 'soon');
  assert.equal(at('11:00'), 'late');
  assert.equal(at('23:00', { dueTime: '' }), null);
  assert.equal(at('12:00', { status: 'done' }), null);
});

test('jam deadline disimpan hanya bila ada tanggal', () => {
  const input = { title: 'a', status: 'todo', dueTime: '11:00' };
  assert.equal(validateTaskInput({ ...input, dueDate: '2026-10-22' }).value.dueTime, '11:00');
  assert.equal(validateTaskInput({ ...input, dueDate: '' }).value.dueTime, '');
});
