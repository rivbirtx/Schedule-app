/**
 * app-state.js
 * "Otak" aplikasi: menyimpan state yang sedang aktif dan menjadi PINTU TUNGGAL untuk mengubahnya.
 *
 * Ada dua jenis state:
 *   1. DATA (disimpan lewat repository): tasks, events, categories, books.
 *   2. UI   (hanya di memori)         : view kalender, tanggal agenda.
 *
 * Alur setiap perubahan data:
 *   komponen/feature memanggil action (mis. addTask)
 *     -> action memanggil fungsi service (aturan bisnis, murni)
 *     -> hasil ok? -> state diganti, disimpan lewat repository, pemberitahuan dikirim, subscriber dipanggil
 *     -> main.js (subscriber) merender ulang tampilan dari state terbaru.
 *
 * Modul ini TIDAK mengimpor komponen UI. Pemberitahuan (toast) dikirim lewat `onNotice`
 * sehingga tidak ada ketergantungan melingkar dengan lapisan tampilan.
 */

import { createEmptyState } from '../data/empty-state.js';
import { createTimeContext } from '../utils/date-utils.js';
import { createLocalRepository } from '../services/data-repository.js';
import * as taskService from '../services/task-service.js';
import * as eventService from '../services/event-service.js';
import * as bookService from '../services/book-service.js';

// ---------------------------------------------------------------------------
// State internal
// ---------------------------------------------------------------------------

let state = createEmptyState();
let ui = createInitialUi(createTimeContext().todayKey);
let storageAvailable = true;
let repository = createLocalRepository();

const subscribers = new Set();
const noticeListeners = new Set();

function createInitialUi(todayKey) {
  return {
    agendaDate: todayKey, // tanggal di panel Today Schedule
    calendar: { view: 'month', date: todayKey, selected: todayKey },
    taskSearch: '', // kata kunci pencarian di panel All Tasks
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
 * Muat data dari repository (bawaan: LocalStorage).
 *  - belum ada data     -> mulai KOSONG
 *  - data valid         -> dipakai apa adanya; sisa data demo lama (id 'demo_...') dibersihkan otomatis
 *  - data rusak         -> salinan mentah dicadangkan (storage-service), aplikasi mulai kosong
 *  - gagal memuat       -> mulai kosong dan TIDAK menyimpan, supaya data asli tidak tertimpa
 */
export async function initApp(source = createLocalRepository()) {
  repository = source;
  const loaded = await repository.load().catch(() => ({ status: 'unavailable', state: null }));

  let cleanedDemo = false;
  if (loaded.status === 'ok') {
    state = stripDemoData(loaded.state);
    cleanedDemo = state !== loaded.state;
  } else {
    state = createEmptyState();
  }
  if (loaded.status === 'recovered') {
    emitNotice({
      type: 'error',
      message: 'Saved data was corrupted. A backup copy was kept; starting with an empty board.',
      detail: 'The raw data was kept under the key pixelschedule.v1.backup.',
    });
  }
  storageAvailable = loaded.status !== 'unavailable';
  // Penting untuk backend: bila data gagal dimuat, jangan pernah menulis state kosong di atasnya.
  readOnly = loaded.status === 'unavailable';

  ui = createInitialUi(createTimeContext().todayKey);
  if (loaded.status === 'empty' || cleanedDemo) persist();
  if (loaded.status === 'unavailable') {
    emitNotice({ type: 'error', message: 'Storage is unavailable. Changes will be lost on reload.' });
  }
  return loaded.status;
}

/** Perubahan dari luar (tab/perangkat lain) -> muat ulang. Kembalikan fungsi bila tidak dipakai lagi. */
export const watchExternalChanges = () => repository.subscribe(reload);

async function reload() {
  const loaded = await repository.load().catch(() => null);
  if (loaded?.status !== 'ok') return;
  state = loaded.state;
  notify();
}

/** Buang sisa data demo versi lama (id berawalan 'demo_') yang sudah tersimpan di LocalStorage. */
function stripDemoData(current) {
  const isDemo = (item) => typeof item?.id === 'string' && item.id.startsWith('demo_');
  const anyDemo = [...current.tasks, ...current.events, ...current.books].some(isDemo);
  if (!anyDemo) return current;
  return {
    ...current,
    tasks: current.tasks.filter((item) => !isDemo(item)),
    events: current.events.filter((item) => !isDemo(item)),
    books: current.books.filter((item) => !isDemo(item)),
  };
}

let persistWarningShown = false;
let readOnly = false;

/** Simpan di latar belakang; tampilan sudah diperbarui lebih dulu. */
function persist() {
  if (readOnly) return;
  repository.save(state).catch(() => false).then((saved) => {
    storageAvailable = saved;
    if (saved || persistWarningShown) return;
    persistWarningShown = true;
    emitNotice({ type: 'error', message: 'Could not save your data (storage full, blocked, or offline).' });
  });
}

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
// Action: buku pelajaran (rak Book)
// ---------------------------------------------------------------------------

const now = () => createTimeContext();
export const addBook = (input) => commit(bookService.createBook(state, input, now()));
export const editBook = (bookId, patch) => commit(bookService.updateBook(state, bookId, patch, now()));
export const removeBook = (bookId) => commit(bookService.deleteBook(state, bookId));
export const addChapter = (bookId, title) => commit(bookService.createChapter(state, bookId, title, now()));
export const editChapter = (bookId, chapterId, title) => commit(bookService.renameChapter(state, bookId, chapterId, title, now()));
export const removeChapter = (bookId, chapterId) => commit(bookService.deleteChapter(state, bookId, chapterId, now()));
export const addBlock = (bookId, chapterId, input) => commit(bookService.addBlock(state, bookId, chapterId, input, now()));
export const editBlock = (bookId, chapterId, blockId, text) =>
  commit(bookService.updateBlock(state, bookId, chapterId, blockId, text, now()));
export const shiftBlock = (bookId, chapterId, blockId, direction) =>
  commit(bookService.moveBlock(state, bookId, chapterId, blockId, direction, now()));
export const removeBlock = (bookId, chapterId, blockId) =>
  commit(bookService.deleteBlock(state, bookId, chapterId, blockId, now()));

// ---------------------------------------------------------------------------
// Action: UI (tidak disimpan)
// ---------------------------------------------------------------------------

export function setAgendaDate(dateKey) {
  ui = { ...ui, agendaDate: dateKey };
  notify();
}

/** Kata kunci pencarian All Tasks (hanya di memori). */
export function setTaskSearch(query) {
  ui = { ...ui, taskSearch: String(query ?? '') };
  notify();
}

/** `patch` boleh berisi view, date, selected. */
export function setCalendar(patch) {
  ui = { ...ui, calendar: { ...ui.calendar, ...patch } };
  notify();
}

/** Untuk pengujian: kembalikan modul ke kondisi awal. */
export function __resetForTests() {
  state = createEmptyState();
  ui = createInitialUi(createTimeContext().todayKey);
  storageAvailable = true;
  repository = createLocalRepository();
  readOnly = false;
  persistWarningShown = false;
  subscribers.clear();
  noticeListeners.clear();
}
