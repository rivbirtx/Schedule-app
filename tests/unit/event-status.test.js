import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getEventStatus } from '../../src/services/event-service.js';
import { makeCtx } from './helpers.js';

const event = { date: '2026-10-22', startTime: '11:00', endTime: '12:00' };
const at = (time, date = '2026-10-22') => getEventStatus(event, makeCtx(date, time)).id;

test('status jadwal: menunggu, segera, berlangsung, lewat', () => {
  assert.equal(at('10:29'), null);
  assert.equal(at('10:30'), 'soon');
  assert.equal(at('11:00'), 'now');
  assert.equal(at('11:59'), 'now');
  assert.equal(at('12:00'), 'late');
  assert.equal(at('08:00', '2026-10-23'), 'late');
  assert.equal(at('11:00', '2026-10-21'), null);
});
