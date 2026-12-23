import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createEmptyState } from '../../src/data/empty-state.js';
import {
  createTask, updateTask, deleteTask, toggleTaskDone,
  sortTasks, searchTasks, computeTaskStats, isOverdue,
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

test('sortTasks: deadline terdekat dulu, tanpa deadline selalu terakhir, input tidak diubah', () => {
  const { state } = stateWith(
    { title: 'late', dueDate: '2026-11-01' },
    { title: 'none', dueDate: '' },
    { title: 'soon', dueDate: '2026-10-23' },
  );
  const before = state.tasks.map((t) => t.title);
  assert.deepEqual(sortTasks(state.tasks).map((t) => t.title), ['soon', 'late', 'none']);
  assert.deepEqual(state.tasks.map((t) => t.title), before);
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

test('searchTasks: cocok di judul, deskripsi, kategori, dan subtask; huruf besar/kecil diabaikan', () => {
  const { state } = stateWith(
    { title: 'Desain Login', category: 'UI/UX', description: 'pixel art' },
    { title: 'Bug upload', category: 'Backend', subtasks: [{ title: 'cek server', done: false }] },
    { title: 'Laporan', category: 'Document' },
  );
  const titles = (q) => searchTasks(state.tasks, q).map((t) => t.title);
  assert.deepEqual(titles('LOGIN'), ['Desain Login']);
  assert.deepEqual(titles('pixel'), ['Desain Login']);
  assert.deepEqual(titles('backend'), ['Bug upload']);
  assert.deepEqual(titles('server'), ['Bug upload']);
  assert.equal(titles('  ').length, 3);       // kosong -> semua
  assert.equal(titles('zzz').length, 0);
});
