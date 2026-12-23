import { test } from 'node:test';
import assert from 'node:assert/strict';
import { timerPanel } from '../../src/components/timer-panel.js';

test('markup panel timer statis & deterministik (tidak memicu render ulang dashboard per detik)', () => {
  assert.equal(timerPanel().toString(), timerPanel().toString());
});

test('panel timer punya mode, kontrol, bar progres, dan jam pasir', () => {
  const out = timerPanel().toString();
  for (const needle of ['data-action="timer-toggle"', 'data-action="timer-reset"', 'data-action="timer-mute"',
    'data-mode="focus"', 'data-mode="short"', 'data-mode="long"', 'timer__glass', 'timer__fill', 'role="timer"', 'timer__spark']) {
    assert.ok(out.includes(needle), `hilang: ${needle}`);
  }
  assert.ok(out.includes('25') && out.includes('00'));
});
