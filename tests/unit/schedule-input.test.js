import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildScheduleInput, detectScheduleKind } from '../../src/features/schedule/schedule-input.js';
import { validateTaskInput, validateEventInput } from '../../src/utils/validation.js';

const empty = { title: '', date: '', startTime: '', endTime: '', category: '', color: 'blue', description: '', subtasks: [] };

test('semua kolom kosong tetap valid: jadi Task "Untitled" tanpa deadline', () => {
  const { kind, input } = buildScheduleInput(empty, { defaultDate: '2026-12-23' });
  assert.equal(kind, 'task');
  assert.equal(input.title, 'Untitled');
  assert.equal(input.dueDate, '');
  assert.equal(validateTaskInput(input).ok, true);
});

test('jam diisi -> Event; jenis dideteksi dari jam', () => {
  assert.equal(detectScheduleKind(empty), 'task');
  assert.equal(detectScheduleKind({ ...empty, startTime: '08:00' }), 'event');
  assert.equal(detectScheduleKind({ ...empty, endTime: '08:00' }), 'event');
});

test('Event: jam selesai dilengkapi 1 jam, jam mulai dilengkapi mundur 1 jam', () => {
  const onlyStart = buildScheduleInput({ ...empty, startTime: '08:30' }, { defaultDate: '2026-12-23' }).input;
  assert.equal(onlyStart.endTime, '09:30');
  assert.equal(onlyStart.date, '2026-12-23');           // tanggal kosong -> tanggal bawaan
  const onlyEnd = buildScheduleInput({ ...empty, endTime: '08:30' }, { defaultDate: '2026-12-23' }).input;
  assert.equal(onlyEnd.startTime, '07:30');
  assert.equal(validateEventInput(onlyStart).ok, true);
  assert.equal(validateEventInput(onlyEnd).ok, true);
});

test('Event: jam dekat tengah malam tidak melewati 23:59 / 00:00', () => {
  assert.equal(buildScheduleInput({ ...empty, startTime: '23:30' }).input.endTime, '23:59');
  assert.equal(buildScheduleInput({ ...empty, endTime: '00:20' }).input.startTime, '00:00');
});

test('Event dengan kedua jam kosong (saat mengedit) memakai 09:00-10:00', () => {
  const { input } = buildScheduleInput({ ...empty, date: '2026-12-24' }, { kind: 'event' });
  assert.deepEqual([input.startTime, input.endTime], ['09:00', '10:00']);
});

test('jam selesai sebelum jam mulai tetap ditolak validasi (satu-satunya aturan yang tersisa)', () => {
  const { input } = buildScheduleInput({ ...empty, startTime: '10:00', endTime: '09:00', date: '2026-12-24' });
  assert.equal(validateEventInput(input).ok, false);
});

test('mengedit Task: jenis dikunci, jam diabaikan, status dipertahankan', () => {
  const { kind, input } = buildScheduleInput(
    { ...empty, title: 'Laporan', date: '2026-12-30', startTime: '10:00', category: 'Kuliah', description: 'x' },
    { kind: 'task', status: 'review' },
  );
  assert.equal(kind, 'task');
  assert.equal(input.status, 'review');
  assert.equal(input.dueDate, '2026-12-30');
  assert.equal(input.category, 'Kuliah');
});

test('catatan form dipetakan: Description -> description (Task) / notes (Event)', () => {
  assert.equal(buildScheduleInput({ ...empty, description: 'abc' }).input.description, 'abc');
  assert.equal(buildScheduleInput({ ...empty, description: 'abc', startTime: '09:00' }).input.notes, 'abc');
});

test('judul hanya spasi dianggap kosong', () => {
  assert.equal(buildScheduleInput({ ...empty, title: '   ' }).input.title, 'Untitled');
  assert.equal(buildScheduleInput({ ...empty, title: '  Belajar   Go ' }).input.title, 'Belajar Go');
});
