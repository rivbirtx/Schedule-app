/**
 * constants.js
 * Semua nilai tetap aplikasi (status, kategori, kunci storage).
 * File ini TIDAK mengimpor modul lain, jadi aman diimpor dari mana saja
 * tanpa risiko ketergantungan melingkar.
 */

// ---- Penyimpanan -----------------------------------------------------------
export const STORAGE_KEY = 'pixelschedule.v1';
export const BACKUP_KEY = 'pixelschedule.v1.backup';
export const SCHEMA_VERSION = 1;

// ---- Status tugas (urutan = urutan tampil di filter & grafik) ---------------------------------
// `color` adalah nama warna design token (lihat src/styles/tokens.css).
export const STATUSES = [
  { id: 'todo', label: 'TO DO', color: 'blue' },
  { id: 'in_progress', label: 'IN PROGRESS', color: 'yellow' },
  { id: 'review', label: 'REVIEW', color: 'purple' },
  { id: 'done', label: 'DONE', color: 'green' },
];
export const STATUS_IDS = STATUSES.map((status) => status.id);

// ---- Kategori --------------------------------------------------------------
export const CATEGORIES = [
  { id: 'UI/UX', color: 'purple' },
  { id: 'Backend', color: 'blue' },
  { id: 'Code', color: 'cyan' },
  { id: 'Learning', color: 'green' },
  { id: 'Document', color: 'yellow' },
  { id: 'Presentation', color: 'pink' },
  { id: 'Other', color: 'muted' },
];
export const CATEGORY_IDS = CATEGORIES.map((category) => category.id);
export const DEFAULT_CATEGORY = 'Other';

// ---- Event -----------------------------------------------------------------
export const EVENT_COLORS = ['blue', 'pink', 'yellow', 'purple', 'green', 'cyan'];

// ---- Kalender, daftar tugas, grafik --------------------------------------
export const CALENDAR_VIEWS = [
  { id: 'month', label: 'Month' },
  { id: 'week', label: 'Week' },
  { id: 'day', label: 'Day' },
];

// direction bawaan tiap jenis pengurutan: due = terdekat dulu, created = terbaru dulu
export const TASK_SORTS = [
  { id: 'due', label: 'Due Date', defaultDirection: 'asc' },
  { id: 'created', label: 'Created', defaultDirection: 'desc' },
];

// Grafik Progress di dashboard selalu menampilkan 7 hari terakhir.
export const CHART_RANGE = { label: 'Last 7 Days', days: 7 };

// ---- Batas input -----------------------------------------------------------
export const LIMITS = Object.freeze({
  TITLE_MAX: 80,
  DESCRIPTION_MAX: 500,
  SUBTASK_MAX: 80,
  SUBTASKS_PER_TASK: 20,
  NOTE_TITLE_MAX: 40,
  NOTE_BODY_MAX: 1000,
});

// ---- Rak catatan -----------------------------------------------------------
export const NOTE_COLORS = ['yellow', 'pink', 'cyan', 'green', 'purple', 'blue'];
export const SHELF_ROWS = 3;
export const SHELF_SLOTS_PER_ROW = 6;
export const NOTES_MAX = SHELF_ROWS * SHELF_SLOTS_PER_ROW; // kapasitas rak

// ---- Helper pencarian metadata --------------------------------------------
export const getStatus = (id) => STATUSES.find((status) => status.id === id) ?? STATUSES[0];
export const getCategory = (id) =>
  CATEGORIES.find((category) => category.id === id) ?? CATEGORIES[CATEGORIES.length - 1];
