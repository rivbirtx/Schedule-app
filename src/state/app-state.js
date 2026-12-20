/**
 * app-state.js
 * "Otak" aplikasi: menyimpan state yang sedang aktif dan menjadi PINTU TUNGGAL untuk mengubahnya.
 *
 * Ada dua jenis state:
 *   1. DATA (disimpan ke LocalStorage): tasks, events.
 *   2. UI   (hanya di memori)         : filter daftar tugas, view kalender, tanggal agenda.
 *
 * Alur setiap perubahan data:
 *   komponen/feature memanggil action (mis. addTask)
 *     -> action memanggil fungsi service (aturan bisnis, murni)
 *     -> hasil ok? -> state diganti, disimpan ke LocalStorage, pemberitahuan dikirim, subscriber dipanggil
 *     -> main.js (subscriber) merender ulang tampilan dari state terbaru.
 *
 * Modul ini TIDAK mengimpor komponen UI. Pemberitahuan (toast) dikirim lewat `onNotice`
 * sehingga tidak ada ketergantungan melingkar dengan lapisan tampilan.
 */

import { STORAGE_KEY, TASK_SORTS } from '../data/constants.js';
import { createEmptyState } from '../data/empty-state.js';
import { createTimeContext } from '../utils/date-utils.js';
import { loadState, saveState } from '../services/storage-service.js';
import * as taskService from '../services/task-service.js';
import * as eventService from '../services/event-service.js';
import * as noteService from '../services/note-service.js';

// ---------------------------------------------------------------------------
// State internal
// ---------------------------------------------------------------------------

let state = createEmptyState();
let ui = createInitialUi(createTimeContext().todayKey);
let storageAvailable = true;
let storageRef; // opsional: Storage tiruan untuk pengujian (undefined = localStorage peramban)

const subscribers = new Set();
const noticeListeners = new Set();

function createInitialUi(todayKey) {
  return {
    agendaDate: todayKey, // tanggal di panel Today Schedule
    calendar: { view: 'month', date: todayKey, selected: todayKey },
    taskFilters: { query: '', status: 'all', category: 'all', sort: 'due', direction: 'asc' },
    openChecklists: [], // id tugas yang checklist-nya sedang dibuka di daftar
  };
}

// ---------------------------------------------------------------------------
// Membaca
// ---------------------------------------------------------------------------

export const getState = () => state;
export const getUi = () => ui;
export const isStorageAvailable = () => storageAvailable;

/** Daftar callback yang dipanggil setiap data/UI berubah. Mengembalikan fungsi berhenti-berlangganan. */
export function subscribe(listener) {
  subscribers.add(listener);
  return () => subscribers.delete(listener);
}

/** Pemberitahuan { type, message, detail? } untuk ditampilkan sebagai toast oleh lapisan UI. */
export function onNotice(listener) {
  noticeListeners.add(listener);
  return () => noticeListeners.delete(listener);
}

const notify = () => subscribers.forEach((listener) => listener(state, ui));
const emitNotice = (notice) => noticeListeners.forEach((listener) => listener(notice));

// ---------------------------------------------------------------------------
// Inisialisasi & penyimpanan
// ---------------------------------------------------------------------------

/**
 * Muat data dari LocalStorage.
 *  - belum ada data     -> mulai KOSONG (tanpa data demo)
 *  - data valid         -> dipakai apa adanya; sisa data demo lama (id 'demo_...') dibersihkan otomatis
 *  - data rusak         -> salinan mentah dicadangkan (storage-service), aplikasi mulai kosong
 */
export function initApp(storage) {
  storageRef = storage;
  const loaded = loadState(storageRef);
  const ctx = createTimeContext();

  let cleanedDemo = false;
  if (loaded.status === 'ok') {
    state = stripDemoData(loaded.state);
    cleanedDemo = state !== loaded.state;
  } else if (loaded.status === 'recovered') {
    state = createEmptyState();
    emitNotice({
      type: 'error',
      message: 'Saved data was corrupted. A backup copy was kept; starting with an empty board.',
      detail: 'The raw data was kept under the key pixelschedule.v1.backup.',
    });
  } else {
    state = createEmptyState();
  }
  storageAvailable = loaded.status !== 'unavailable';

  ui = createInitialUi(ctx.todayKey);
  if (loaded.status === 'empty' || cleanedDemo) persist();
  if (loaded.status === 'unavailable') {
    emitNotice({ type: 'error', message: 'LocalStorage is unavailable. Changes will be lost on reload.' });
  }
  return loaded.status;
}

/** Buang sisa data demo versi lama (id berawalan 'demo_') yang sudah tersimpan di LocalStorage. */
function stripDemoData(current) {
  const isDemo = (item) => typeof item?.id === 'string' && item.id.startsWith('demo_');
  const anyDemo = [...current.tasks, ...current.events, ...current.notes].some(isDemo);
  if (!anyDemo) return current;
  return {
    ...current,
    tasks: current.tasks.filter((item) => !isDemo(item)),
    events: current.events.filter((item) => !isDemo(item)),
    notes: current.notes.filter((item) => !isDemo(item)),
  };
}

let persistWarningShown = false;
function persist() {
  const saved = saveState(state, storageRef);
  if (!saved && !persistWarningShown) {
    persistWarningShown = true;
    storageAvailable = false;
    emitNotice({ type: 'error', message: 'Could not save to LocalStorage (storage full or blocked).' });
  }
}

/** Sinkronkan antar-tab: tab lain menulis data baru -> muat ulang di tab ini. */
export function reloadFromStorage() {
  const loaded = loadState(storageRef);
  if (loaded.status !== 'ok') return false;
  state = loaded.state;
  notify();
  return true;
}
export { STORAGE_KEY };

/** Terapkan hasil service: ganti state, simpan, beri tahu subscriber. @returns hasil yang sama */
function commit(result) {
  if (!result.ok) return result;
  state = result.state;
  persist();
  notify();
  return result;
}

// ---------------------------------------------------------------------------
// Action: tugas
// ---------------------------------------------------------------------------

export const addTask = (input) => commit(taskService.createTask(state, input, createTimeContext()));
export const editTask = (taskId, input) => commit(taskService.updateTask(state, taskId, input, createTimeContext()));
export const removeTask = (taskId) => commit(taskService.deleteTask(state, taskId));
export const toggleTaskDone = (taskId) => commit(taskService.toggleTaskDone(state, taskId, createTimeContext()));

/** Centang subtask dari daftar tugas. Beri tahu pengguna bila status tugas ikut berubah otomatis. */
export function toggleSubtask(taskId, subtaskId) {
  const result = commit(taskService.toggleSubtask(state, taskId, subtaskId, createTimeContext()));
  if (result.ok && result.change === 'completed') {
    emitNotice({ type: 'success', message: 'All subtasks done. Task marked as completed.' });
  } else if (result.ok && result.change === 'reopened') {
    emitNotice({ type: 'info', message: 'Subtask unchecked. Task moved back to To Do.' });
  }
  return result;
}

/** Buka/tutup checklist sebuah tugas di daftar (hanya UI, tidak disimpan). */
export function toggleChecklistOpen(taskId) {
  const open = new Set(ui.openChecklists);
  if (open.has(taskId)) open.delete(taskId);
  else open.add(taskId);
  ui = { ...ui, openChecklists: [...open] };
  notify();
}

// ---------------------------------------------------------------------------
// Action: event
// ---------------------------------------------------------------------------

export const addEvent = (input) => commit(eventService.createEvent(state, input));
export const editEvent = (eventId, input) => commit(eventService.updateEvent(state, eventId, input));
export const removeEvent = (eventId) => commit(eventService.deleteEvent(state, eventId));

// ---------------------------------------------------------------------------
// Action: catatan (rak Notes)
// ---------------------------------------------------------------------------

export const addNote = (input) => commit(noteService.createNote(state, input, createTimeContext()));
export const editNote = (noteId, input) => commit(noteService.updateNote(state, noteId, input, createTimeContext()));
export const removeNote = (noteId) => commit(noteService.deleteNote(state, noteId));

// ---------------------------------------------------------------------------
// Action: UI (tidak disimpan)
// ---------------------------------------------------------------------------

export function setAgendaDate(dateKey) {
  ui = { ...ui, agendaDate: dateKey };
  notify();
}

/** `patch` boleh berisi view, date, selected. */
export function setCalendar(patch) {
  ui = { ...ui, calendar: { ...ui.calendar, ...patch } };
  notify();
}

/**
 * Ubah filter daftar All Tasks. Jika `sort` diganti tanpa `direction`,
 * arah pengurutan kembali ke bawaan jenis pengurutan itu.
 */
export function setTaskFilters(patch) {
  const next = { ...ui.taskFilters, ...patch };
  if (patch.sort && !patch.direction) {
    next.direction = TASK_SORTS.find((item) => item.id === patch.sort)?.defaultDirection ?? 'asc';
  }
  ui = { ...ui, taskFilters: next };
  notify();
}

export function resetTaskFilters() {
  ui = { ...ui, taskFilters: createInitialUi(ui.agendaDate).taskFilters };
  notify();
}

/** Untuk pengujian: kembalikan modul ke kondisi awal. */
export function __resetForTests() {
  state = createEmptyState();
  ui = createInitialUi(createTimeContext().todayKey);
  storageAvailable = true;
  storageRef = undefined;
  persistWarningShown = false;
  subscribers.clear();
  noticeListeners.clear();
}
