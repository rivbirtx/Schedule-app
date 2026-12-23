import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createTimer, startTimer, pauseTimer, resetTimer, setTimerMode, tickTimer, getNextMode,
  getRemainingSeconds, getProgress, formatClock, normalizeTimer, getSessionsToday, toggleMute,
} from '../../src/services/timer-service.js';

const T0 = 1_000_000;
const TODAY = '2026-01-05';

test('timer baru: FOCUS 25 menit, idle', () => {
  const t = createTimer();
  assert.equal(t.mode, 'focus');
  assert.equal(t.status, 'idle');
  assert.equal(getRemainingSeconds(t, T0), 25 * 60);
  assert.equal(createTimer('nonsense').mode, 'focus');
});

test('formatClock memberi nol di depan dan tidak pernah negatif', () => {
  assert.equal(formatClock(1500), '25:00');
  assert.equal(formatClock(65), '01:05');
  assert.equal(formatClock(-3), '00:00');
});

test('start -> sisa waktu dihitung dari endsAt; pause menyimpan sisa; resume melanjutkan', () => {
  let t = startTimer(createTimer(), T0);
  assert.equal(t.status, 'running');
  assert.equal(getRemainingSeconds(t, T0 + 60_000), 24 * 60);
  t = pauseTimer(t, T0 + 60_000);
  assert.equal(t.status, 'paused');
  assert.equal(getRemainingSeconds(t, T0 + 999_000), 24 * 60);   // waktu berhenti saat pause
  t = startTimer(t, T0 + 120_000);
  assert.equal(getRemainingSeconds(t, T0 + 120_000), 24 * 60);
});

test('detik dibulatkan ke atas: 25:00 baru jadi 24:59 setelah 1 detik penuh', () => {
  const t = startTimer(createTimer(), T0);
  assert.equal(getRemainingSeconds(t, T0 + 1), 25 * 60);
  assert.equal(getRemainingSeconds(t, T0 + 1000), 25 * 60 - 1);
});

test('progress 0..1', () => {
  const t = startTimer(createTimer(), T0);
  assert.equal(getProgress(t, T0), 0);
  assert.equal(getProgress(t, T0 + 12.5 * 60_000), 0.5);
  assert.equal(getProgress(t, T0 + 99 * 60_000), 1);
});

test('selesai: FOCUS menghitung satu sesi hari ini, istirahat tidak', () => {
  const running = startTimer(createTimer(), T0);
  assert.equal(tickTimer(running, T0 + 1000, TODAY).finished, false);
  const { timer, finished } = tickTimer(running, T0 + 25 * 60_000, TODAY);
  assert.equal(finished, true);
  assert.equal(timer.status, 'done');
  assert.equal(getSessionsToday(timer, TODAY), 1);
  assert.equal(getSessionsToday(timer, '2026-01-06'), 0);        // hari berikutnya mulai dari 0

  const brk = startTimer(setTimerMode(timer, 'short'), T0);
  const ended = tickTimer(brk, T0 + 5 * 60_000, TODAY).timer;
  assert.equal(getSessionsToday(ended, TODAY), 1);
});

test('tick tidak melakukan apa pun bila tidak berjalan; tidak menghitung dua kali', () => {
  const idle = createTimer();
  assert.equal(tickTimer(idle, T0, TODAY).timer, idle);
  const done = tickTimer(startTimer(createTimer(), T0), T0 + 30 * 60_000, TODAY).timer;
  assert.equal(tickTimer(done, T0 + 31 * 60_000, TODAY).finished, false);
});

test('mode berikutnya: SHORT, lalu LONG setiap 4 sesi, setelah istirahat kembali FOCUS', () => {
  let t = { ...createTimer(), sessions: { date: TODAY, count: 1 } };
  assert.equal(getNextMode(t, TODAY), 'short');
  t = { ...t, sessions: { date: TODAY, count: 4 } };
  assert.equal(getNextMode(t, TODAY), 'long');
  assert.equal(getNextMode(setTimerMode(t, 'long'), TODAY), 'focus');
});

test('ganti mode & reset: berhenti, kembali ke durasi penuh, sesi tidak hilang', () => {
  const base = { ...startTimer(createTimer(), T0), sessions: { date: TODAY, count: 2 } };
  const short = setTimerMode(base, 'short');
  assert.equal(short.status, 'idle');
  assert.equal(getRemainingSeconds(short, T0), 5 * 60);
  assert.equal(short.sessions.count, 2);
  assert.equal(resetTimer(base).status, 'idle');
  assert.equal(setTimerMode(base, 'bogus'), base);
});

test('normalizeTimer menolak data rusak dan membatasi nilai', () => {
  assert.equal(normalizeTimer(null).status, 'idle');
  assert.equal(normalizeTimer('x').mode, 'focus');
  const bad = normalizeTimer({ mode: 'short', status: 'paused', remainingMs: 99_999_999, sessions: { count: -4, date: 7 } });
  assert.equal(bad.mode, 'short');
  assert.equal(bad.remainingMs, 5 * 60_000);
  assert.equal(bad.sessions.count, 0);
  const running = normalizeTimer({ status: 'running', endsAt: T0 + 5000 });
  assert.equal(running.status, 'running');
  assert.equal(normalizeTimer({ status: 'running' }).status, 'idle');   // tanpa endsAt tidak valid
  assert.equal(normalizeTimer({ muted: true }).muted, true);
});

test('toggleMute membalik nilai', () => {
  assert.equal(toggleMute(createTimer()).muted, true);
});
