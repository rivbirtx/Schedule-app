/**
 * task-service.js
 * SATU-SATUNYA tempat aturan bisnis tugas (CRUD, centang selesai, filter, statistik).
 *
 * Pola: setiap fungsi "mutasi" menerima `state` lalu mengembalikan state BARU (state lama tidak
 * diubah). Hasilnya selalu berbentuk:
 *   { ok: true,  state, task? }               -> berhasil
 *   { ok: false, state, errors?, error? }     -> gagal, state tidak berubah
 * Service sendiri tidak tahu apa-apa tentang DOM.
 *
 * Daftar tugas, grafik, agenda, dan kalender SEMUA membaca `state.tasks` yang sama.
 */

import { TASK_SORTS, STATUSES, ACTIVITY_LEVEL_STEPS } from '../data/constants.js';
import { validateTaskInput } from '../utils/validation.js';
import { generateId } from '../utils/id-generator.js';
import { compareDateKeys, addDays, isoToDateKey } from '../utils/date-utils.js';

const findTask = (state, taskId) => state.tasks.find((task) => task.id === taskId);

/** Buat tugas baru. */
export function createTask(state, input, ctx) {
  const check = validateTaskInput(input);
  if (!check.ok) return { ok: false, state, errors: check.errors };

  const task = {
    id: generateId('task'),
    ...check.value,
    createdAt: ctx.nowIso,
    completedAt: check.value.status === 'done' ? ctx.nowIso : null,
  };
  return { ok: true, task, state: { ...state, tasks: [...state.tasks, task] } };
}

/** Edit seluruh field tugas dari formulir. */
export function updateTask(state, taskId, input, ctx) {
  const existing = findTask(state, taskId);
  if (!existing) return { ok: false, state, error: 'Task not found.' };
  const check = validateTaskInput(input);
  if (!check.ok) return { ok: false, state, errors: check.errors };

  const { status } = check.value;
  const task = {
    ...existing,
    ...check.value,
    // tetap selesai -> pertahankan waktu selesai lama; baru selesai -> sekarang; dibuka lagi -> null
    completedAt: status === 'done' ? (existing.status === 'done' ? existing.completedAt : ctx.nowIso) : null,
  };
  const tasks = state.tasks.map((item) => (item.id === taskId ? task : item));
  return { ok: true, task, state: { ...state, tasks } };
}

export function deleteTask(state, taskId) {
  if (!findTask(state, taskId)) return { ok: false, state, error: 'Task not found.' };
  return { ok: true, state: { ...state, tasks: state.tasks.filter((task) => task.id !== taskId) } };
}

/** Centang/uncentang tugas: selesai <-> to do. `completedAt` ikut diatur. */
export function toggleTaskDone(state, taskId, ctx) {
  const existing = findTask(state, taskId);
  if (!existing) return { ok: false, state, error: 'Task not found.' };
  const done = existing.status !== 'done';
  const task = { ...existing, status: done ? 'done' : 'todo', completedAt: done ? ctx.nowIso : null };
  const tasks = state.tasks.map((item) => (item.id === taskId ? task : item));
  return { ok: true, task, state: { ...state, tasks } };
}

// ---------------------------------------------------------------------------
// Query / selector: membaca state, tidak mengubahnya
// ---------------------------------------------------------------------------

/**
 * Filter + urutkan untuk daftar All Tasks.
 * @param {Object[]} tasks
 * @param {{query?:string, status?:string, category?:string, sort?:string, direction?:'asc'|'desc'}} options
 */
export function filterAndSortTasks(tasks, options = {}) {
  const { query = '', status = 'all', category = 'all', sort = 'due', direction } = options;
  const needle = query.trim().toLowerCase();
  const dir = direction ?? TASK_SORTS.find((item) => item.id === sort)?.defaultDirection ?? 'asc';

  const matches = tasks.filter(
    (task) =>
      (status === 'all' || task.status === status) &&
      (category === 'all' || task.category === category) &&
      (!needle ||
        task.title.toLowerCase().includes(needle) ||
        task.description.toLowerCase().includes(needle) ||
        task.category.toLowerCase().includes(needle)),
  );

  const sign = dir === 'asc' ? 1 : -1;
  const tieBreak = (a, b) => compareDateKeys(a.createdAt, b.createdAt) || a.title.localeCompare(b.title);

  return [...matches].sort((a, b) => {
    if (sort === 'due') {
      // Tugas tanpa deadline selalu di bawah, apa pun arah pengurutannya.
      if (!a.dueDate && !b.dueDate) return tieBreak(a, b);
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return sign * compareDateKeys(a.dueDate, b.dueDate) || tieBreak(a, b);
    }
    return sign * compareDateKeys(a.createdAt, b.createdAt) || a.title.localeCompare(b.title);
  });
}

/**
 * Statistik dasar untuk grafik di dashboard.
 * pending = to do + review (belum dikerjakan / menunggu tinjauan).
 */
export function computeTaskStats(tasks) {
  const byStatus = Object.fromEntries(STATUSES.map((status) => [status.id, 0]));
  tasks.forEach((task) => {
    byStatus[task.status] += 1;
  });
  const total = tasks.length;
  return {
    total,
    completed: byStatus.done,
    inProgress: byStatus.in_progress,
    pending: byStatus.todo + byStatus.review,
    byStatus,
    completionRate: total === 0 ? 0 : Math.round((byStatus.done / total) * 100),
  };
}

/** Tugas belum selesai yang melewati deadline. */
export function isOverdue(task, todayKey) {
  return task.status !== 'done' && Boolean(task.dueDate) && compareDateKeys(task.dueDate, todayKey) < 0;
}

/**
 * Data grafik "Progress Chart": untuk setiap hari dalam `days` hari terakhir (berakhir hari ini),
 * berapa tugas yang dibuat dan berapa yang diselesaikan (tugas yang saat ini berstatus done).
 * @returns {{dateKey: string, created: number, completed: number}[]} urut dari yang terlama
 */
export function getActivitySeries(tasks, todayKey, days) {
  const series = Array.from({ length: days }, (_, index) => ({
    dateKey: addDays(todayKey, index - (days - 1)),
    created: 0,
    completed: 0,
  }));
  const byDate = new Map(series.map((entry) => [entry.dateKey, entry]));
  tasks.forEach((task) => {
    const created = byDate.get(isoToDateKey(task.createdAt));
    if (created) created.created += 1;
    if (task.status === 'done') {
      const completed = byDate.get(isoToDateKey(task.completedAt));
      if (completed) completed.completed += 1;
    }
  });
  return series;
}

/**
 * Data heatmap "Weekly Activity": jumlah tugas yang diselesaikan per tanggal (lokal) berdasarkan
 * `completedAt` yang sebenarnya. Hanya tugas berstatus done dengan completedAt valid yang dihitung,
 * dan tiap id tugas dihitung sekali. Tugas yang dibuka kembali (completedAt = null) otomatis keluar.
 * @returns {Record<string, number>} { 'YYYY-MM-DD': jumlah }
 */
export function getCompletionCounts(tasks) {
  const counts = {};
  const seen = new Set();
  tasks.forEach((task) => {
    if (task.status !== 'done' || !task.completedAt || seen.has(task.id)) return;
    const dateKey = isoToDateKey(task.completedAt);
    if (!dateKey) return;
    seen.add(task.id);
    counts[dateKey] = (counts[dateKey] ?? 0) + 1;
  });
  return counts;
}

/** Jumlah tugas selesai -> level warna 0..4 untuk heatmap. */
export function getActivityLevel(count) {
  return ACTIVITY_LEVEL_STEPS.reduce((level, step) => (count >= step ? level + 1 : level), 0);
}
