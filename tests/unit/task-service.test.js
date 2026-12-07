import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createEmptyState } from '../../src/data/empty-state.js';
import {
  createTask, updateTask, deleteTask, toggleTaskDone,
  filterAndSortTasks, computeTaskStats, isOverdue, getCompletionCounts, getActivityLevel,
} from '../../src/services/task-service.js';
import { makeCtx, validTaskInput } from './helpers.js';

const ctx = makeCtx();

function stateWith(...inputs) {
  let state = createEmptyState();
  const ids = [];
  for (const input of inputs) {
    const result = createTask(state, validTaskInput(input), ctx);
    assert.equal(result.ok, true);
    state = result.state;
    ids.push(result.task.id);
  }
  return { state, ids };
}

test('createTask menambah tugas dengan id, createdAt, completedAt null', () => {
  const result = createTask(createEmptyState(), validTaskInput(), ctx);
  assert.equal(result.ok, true);
  assert.equal(result.state.tasks.length, 1);
  assert.match(result.task.id, /^task_/);
  assert.equal(result.task.completedAt, null);
  assert.equal(result.task.createdAt, ctx.nowIso);
});

test('createTask dengan input salah mengembalikan errors dan tidak mengubah state', () => {
  const state = createEmptyState();
  const result = createTask(state, validTaskInput({ title: '' }), ctx);
  assert.equal(result.ok, false);
  assert.ok(result.errors.title);
  assert.equal(result.state, state);
});

test('updateTask mengubah field tetapi mempertahankan id, createdAt, posisi', () => {
  const { state, ids } = stateWith({ title: 'A' }, { title: 'B' });
  const result = updateTask(state, ids[0], validTaskInput({ title: 'A2', category: 'Document' }), ctx);
  assert.equal(result.ok, true);
  assert.equal(result.state.tasks[0].id, ids[0]);
  assert.equal(result.state.tasks[0].title, 'A2');
  assert.equal(result.state.tasks[0].category, 'Document');
  assert.equal(result.state.tasks[1].title, 'B');
});

test('updateTask pada id yang tidak ada gagal', () => {
  assert.equal(updateTask(createEmptyState(), 'nope', validTaskInput(), ctx).ok, false);
});

test('deleteTask menghapus tugas', () => {
  const { state, ids } = stateWith({ title: 'A' }, { title: 'B' });
  const result = deleteTask(state, ids[0]);
  assert.equal(result.state.tasks.length, 1);
  assert.equal(result.state.tasks[0].title, 'B');
  assert.equal(deleteTask(state, 'nope').ok, false);
});

test('toggleTaskDone bolak-balik done <-> todo', () => {
  const { state, ids } = stateWith({ title: 'A' });
  const done = toggleTaskDone(state, ids[0], ctx);
  assert.equal(done.state.tasks[0].status, 'done');
  assert.equal(toggleTaskDone(done.state, ids[0], ctx).state.tasks[0].status, 'todo');
});

test('filterAndSortTasks: pencarian, status, kategori', () => {
  const { state } = stateWith(
    { title: 'Desain Login', status: 'todo', priority: 'high', category: 'UI/UX', description: 'pixel art' },
    { title: 'Bug upload', status: 'review', priority: 'low', category: 'Backend' },
    { title: 'Laporan', status: 'done', priority: 'medium', category: 'Document' },
  );
  const tasks = state.tasks;
  assert.deepEqual(filterAndSortTasks(tasks, { query: 'LOGIN' }).map((t) => t.title), ['Desain Login']);
  assert.deepEqual(filterAndSortTasks(tasks, { query: 'pixel' }).length, 1); // cari di deskripsi
  assert.deepEqual(filterAndSortTasks(tasks, { query: 'backend' }).length, 1); // cari di kategori
  assert.equal(filterAndSortTasks(tasks, { status: 'done' }).length, 1);
  assert.equal(filterAndSortTasks(tasks, { category: 'Document' }).length, 1);
  assert.equal(filterAndSortTasks(tasks, { status: 'done', category: 'UI/UX' }).length, 0);
  assert.equal(filterAndSortTasks(tasks, {}).length, 3);
});

test('filterAndSortTasks: urut deadline (tanpa deadline selalu terakhir) dan created', () => {
  const { state } = stateWith(
    { title: 'late', dueDate: '2026-11-01', priority: 'low' },
    { title: 'none', dueDate: '', priority: 'high' },
    { title: 'soon', dueDate: '2026-10-23', priority: 'medium' },
  );
  const titles = (opts) => filterAndSortTasks(state.tasks, opts).map((t) => t.title);
  assert.deepEqual(titles({ sort: 'due', direction: 'asc' }), ['soon', 'late', 'none']);
  assert.deepEqual(titles({ sort: 'due', direction: 'desc' }), ['late', 'soon', 'none']);
});

test('computeTaskStats dihitung dari data', () => {
  const { state } = stateWith(
    { status: 'todo' }, { status: 'todo' }, { status: 'in_progress' }, { status: 'review' }, { status: 'done' },
  );
  const stats = computeTaskStats(state.tasks);
  assert.equal(stats.total, 5);
  assert.equal(stats.completed, 1);
  assert.equal(stats.inProgress, 1);
  assert.equal(stats.pending, 3); // todo + review
  assert.equal(stats.completionRate, 20);
  assert.equal(computeTaskStats([]).completionRate, 0);
});

test('isOverdue', () => {
  const { state } = stateWith({ dueDate: '2026-10-21' }, { dueDate: '2026-10-21', status: 'done' }, { dueDate: '' });
  const [late, doneLate, none] = state.tasks;
  assert.equal(isOverdue(late, '2026-10-22'), true);
  assert.equal(isOverdue(doneLate, '2026-10-22'), false);
  assert.equal(isOverdue(none, '2026-10-22'), false);
});

test('getActivitySeries menghitung tugas dibuat & selesai per hari', async () => {
  const { getActivitySeries } = await import('../../src/services/task-service.js');
  const { state, ids } = stateWith({ title: 'A' }, { title: 'B' });
  const done = toggleTaskDone(state, ids[0], ctx).state; // dibuat & selesai hari ini
  const series = getActivitySeries(done.tasks, ctx.todayKey, 7);
  assert.equal(series.length, 7);
  assert.equal(series[0].dateKey, '2026-10-16');
  assert.equal(series[6].dateKey, '2026-10-22');
  assert.equal(series[6].created, 2);
  assert.equal(series[6].completed, 1);
  assert.equal(series[0].created + series[0].completed, 0);
});

test('getCompletionCounts memakai completedAt asli, hanya tugas done, tanpa duplikat', () => {
  const { state, ids } = stateWith({ title: 'A' }, { title: 'B' }, { title: 'C' });
  const later = makeCtx('2026-10-20', '23:30');
  let next = toggleTaskDone(state, ids[0], later).state;       // selesai 20 Okt
  next = toggleTaskDone(next, ids[1], ctx).state;              // selesai 22 Okt
  next = toggleTaskDone(next, ids[2], ctx).state;              // selesai 22 Okt
  assert.deepEqual(getCompletionCounts(next.tasks), { '2026-10-20': 1, '2026-10-22': 2 });
  // tugas dibuka kembali -> keluar dari hitungan
  next = toggleTaskDone(next, ids[2], ctx).state;
  assert.deepEqual(getCompletionCounts(next.tasks), { '2026-10-20': 1, '2026-10-22': 1 });
  // id ganda tidak dihitung dua kali; done tanpa completedAt diabaikan
  const dup = [...next.tasks, next.tasks[0], { ...next.tasks[1], id: 'x', completedAt: null }];
  assert.deepEqual(getCompletionCounts(dup), { '2026-10-20': 1, '2026-10-22': 1 });
  assert.deepEqual(getCompletionCounts([]), {});
});

test('getActivityLevel: 0 / 1 / 2 / 3-4 / 5+', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 9].map(getActivityLevel), [0, 1, 2, 3, 3, 4, 4]);
});
