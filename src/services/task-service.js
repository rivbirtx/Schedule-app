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

import { TASK_SORTS, STATUSES } from '../data/constants.js';
import { validateTaskInput } from '../utils/validation.js';
import { generateId } from '../utils/id-generator.js';
import { compareDateKeys, addDays, isoToDateKey } from '../utils/date-utils.js';

const findTask = (state, taskId) => state.tasks.find((task) => task.id === taskId);

// ---------------------------------------------------------------------------
// Checklist (subtask)
// ---------------------------------------------------------------------------

/** Progres checklist sebuah tugas: { done, total, percent }. Tugas tanpa subtask -> total 0. */
export function getChecklistProgress(task) {
  const subtasks = task.subtasks ?? [];
  const done = subtasks.filter((subtask) => subtask.done).length;
  return { done, total: subtasks.length, percent: subtasks.length ? Math.round((done / subtasks.length) * 100) : 0 };
}

const isChecklistComplete = (task) => {
  const { done, total } = getChecklistProgress(task);
  return total > 0 && done === total;
};

/**
 * Aturan checklist -> status, HANYA saat terjadi perubahan (transisi), supaya pilihan manual
 * pengguna tidak ditimpa:
 *   - checklist baru saja lengkap -> tugas otomatis selesai
 *   - checklist yang tadinya lengkap kini tidak lagi, dan tugas selesai -> tugas dibuka lagi (To Do)
 * Tugas yang ditandai selesai manual dengan subtask belum lengkap dibiarkan apa adanya.
 * @returns {{task: Object, change: 'completed'|'reopened'|null}}
 */
function applyChecklistRule(before, after, ctx) {
  const wasComplete = isChecklistComplete(before);
  const isComplete = isChecklistComplete(after);
  if (!wasComplete && isComplete && after.status !== 'done') {
    return { task: { ...after, status: 'done', completedAt: ctx.nowIso }, change: 'completed' };
  }
  if (wasComplete && !isComplete && after.status === 'done') {
    return { task: { ...after, status: 'todo', completedAt: null }, change: 'reopened' };
  }
  return { task: after, change: null };
}

/**
 * Centang/uncentang satu subtask langsung dari daftar tugas.
 * Hasil tambahan: `change` = 'completed' | 'reopened' | null (lihat applyChecklistRule).
 */
export function toggleSubtask(state, taskId, subtaskId, ctx) {
  const existing = findTask(state, taskId);
  if (!existing) return { ok: false, state, error: 'Task not found.' };
  if (!(existing.subtasks ?? []).some((subtask) => subtask.id === subtaskId)) {
    return { ok: false, state, error: 'Subtask not found.' };
  }
  const toggled = {
    ...existing,
    subtasks: existing.subtasks.map((subtask) => (subtask.id === subtaskId ? { ...subtask, done: !subtask.done } : subtask)),
  };
  const { task, change } = applyChecklistRule(existing, toggled, ctx);
  const tasks = state.tasks.map((item) => (item.id === taskId ? task : item));
  return { ok: true, task, change, state: { ...state, tasks } };
}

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
  const edited = {
    ...existing,
    ...check.value,
    // tetap selesai -> pertahankan waktu selesai lama; baru selesai -> sekarang; dibuka lagi -> null
    completedAt: status === 'done' ? (existing.status === 'done' ? existing.completedAt : ctx.nowIso) : null,
  };
  // Aturan checklist berlaku juga saat subtask diubah lewat formulir (konsisten dengan centang di daftar).
  const { task, change } = applyChecklistRule(existing, edited, ctx);
  const tasks = state.tasks.map((item) => (item.id === taskId ? task : item));
  return { ok: true, task, change, state: { ...state, tasks } };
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
