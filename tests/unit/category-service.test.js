import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createEmptyState } from '../../src/data/empty-state.js';
import {
  createCategory, ensureCategory, pruneUnusedCategories, computeCategoryStats, findCategory, NO_CATEGORY_LABEL,
} from '../../src/services/category-service.js';
import { createTask, updateTask, deleteTask } from '../../src/services/task-service.js';
import { sanitizeState } from '../../src/utils/validation.js';
import { makeCtx, validTaskInput } from './helpers.js';

const ctx = makeCtx();
const base = () => createEmptyState();

test('state baru tidak punya kategori bawaan', () => {
  assert.deepEqual(base().categories, []);
});

test('createCategory: nama wajib, unik tanpa peduli huruf besar/kecil, warna dari palet, batas jumlah', () => {
  assert.equal(createCategory(base(), { name: '  ' }).ok, false);
  const first = createCategory(base(), { name: 'Kuliah', color: 'pink' });
  assert.equal(first.ok, true);
  assert.deepEqual(first.state.categories, [{ name: 'Kuliah', color: 'pink' }]);
  assert.equal(createCategory(first.state, { name: 'kuliah' }).ok, false);
  assert.equal(createCategory(first.state, { name: 'Kerja', color: 'neon' }).category.color !== 'neon', true);
  let state = base();
  for (let i = 0; i < 12; i += 1) state = createCategory(state, { name: `K${i}` }).state;
  assert.equal(createCategory(state, { name: 'K12' }).ok, false);
});

test('ensureCategory: nama kosong = tanpa kategori; nama baru dibuat; nama lama memakai penulisan aslinya', () => {
  assert.equal(ensureCategory(base(), '').name, '');
  const made = ensureCategory(base(), 'Kuliah');
  assert.equal(made.state.categories.length, 1);
  const again = ensureCategory(made.state, 'KULIAH');
  assert.equal(again.name, 'Kuliah');
  assert.equal(again.state, made.state);
});

test('createTask membuat kategori yang diketik; tugas tanpa kategori tidak membuat apa pun', () => {
  const withCat = createTask(base(), validTaskInput({ category: 'Kuliah' }), ctx);
  assert.equal(withCat.state.categories[0].name, 'Kuliah');
  assert.equal(withCat.task.category, 'Kuliah');
  const none = createTask(base(), validTaskInput({ category: '' }), ctx);
  assert.deepEqual(none.state.categories, []);
  assert.equal(none.task.category, '');
});

test('warna kategori baru bisa dipilih saat membuat tugas; nama yang sudah ada tidak mengubah warnanya', () => {
  let state = createTask(base(), validTaskInput({ category: 'Kuliah', categoryColor: 'pink' }), ctx).state;
  assert.equal(findCategory(state.categories, 'Kuliah').color, 'pink');
  state = createTask(state, validTaskInput({ category: 'kuliah', categoryColor: 'green' }), ctx).state;
  assert.equal(state.categories.length, 1);
  assert.equal(findCategory(state.categories, 'Kuliah').color, 'pink');
});

test('kategori tanpa tugas dibuang otomatis: saat tugas terakhirnya dihapus atau dipindah kategori', () => {
  const created = createTask(base(), validTaskInput({ category: 'Kuliah' }), ctx);
  const other = createTask(created.state, validTaskInput({ category: 'Kuliah', title: 'B' }), ctx);
  const afterOne = deleteTask(other.state, created.task.id).state;
  assert.equal(afterOne.categories.length, 1);                       // masih dipakai tugas B
  assert.deepEqual(deleteTask(afterOne, other.task.id).state.categories, []);
  const moved = updateTask(created.state, created.task.id, validTaskInput({ category: 'Kerja' }), ctx).state;
  assert.deepEqual(moved.categories.map((c) => c.name), ['Kerja']);   // 'Kuliah' tidak dipakai lagi
  assert.equal(pruneUnusedCategories(moved), moved);                  // tidak ada yang dibuang -> objek sama
});

test('computeCategoryStats: angka per kategori (termasuk 0) dan baris "No category" hanya bila ada', () => {
  let state = createCategory(base(), { name: 'Kosong' }).state;
  state = createTask(state, validTaskInput({ category: 'Kuliah' }), ctx).state;
  state = createTask(state, validTaskInput({ category: 'Kuliah' }), ctx).state;
  let stats = computeCategoryStats(state.tasks, state.categories);
  assert.equal(stats.total, 2);
  assert.deepEqual(stats.items.map((i) => [i.name, i.count]), [['Kosong', 0], ['Kuliah', 2]]);
  state = createTask(state, validTaskInput({ category: '' }), ctx).state;
  stats = computeCategoryStats(state.tasks, state.categories);
  assert.deepEqual(stats.items.at(-1), { name: NO_CATEGORY_LABEL, color: 'muted', count: 1, isNone: true });
});

test('migrasi data lama: nama kategori di tugas jadi kategori; "Other" = tanpa kategori', () => {
  const task = (id, category) => ({ id, title: id, description: '', status: 'todo', category, dueDate: '', subtasks: [], createdAt: '2026-10-01T00:00:00.000Z', completedAt: null });
  const { state } = sanitizeState({ schemaVersion: 1, tasks: [task('a', 'Backend'), task('b', 'Other'), task('c', 'backend'), task('d', 'Kuliah')], events: [] });
  assert.deepEqual(state.categories.map((c) => c.name), ['Backend', 'Kuliah']);
  assert.equal(state.categories[0].color, 'blue');                       // warna lama dipertahankan
  assert.deepEqual(state.tasks.map((t) => t.category), ['Backend', '', 'Backend', 'Kuliah']);
});

test('sanitizeState membuang kategori rusak/kembar/tak terpakai dan menjaga warna yang ada', () => {
  const task = (id, category) => ({ id, title: id, description: '', status: 'todo', category, dueDate: '', subtasks: [], createdAt: '2026-10-01T00:00:00.000Z', completedAt: null });
  const { state } = sanitizeState({
    schemaVersion: 1, tasks: [task('a', 'A'), task('b', 'B')], events: [],
    categories: [{ name: 'A', color: 'pink' }, { name: 'a' }, { name: '' }, 'x', { name: 'B', color: 'bogus' }, { name: 'Tak terpakai' }],
  });
  assert.deepEqual(state.categories.map((c) => c.name), ['A', 'B']);
  assert.equal(state.categories[0].color, 'pink');
  assert.ok(['blue', 'pink', 'yellow', 'purple', 'green', 'cyan'].includes(state.categories[1].color));
});
