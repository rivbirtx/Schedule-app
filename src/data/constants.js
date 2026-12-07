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

// Heatmap Weekly Activity: jumlah tugas selesai per hari -> level warna 0..4.
// Level n dipakai bila jumlah >= ACTIVITY_LEVEL_STEPS[n-1] (0 = tidak ada aktivitas).
export const ACTIVITY_LEVEL_STEPS = [1, 2, 3, 5];
export const ACTIVITY_LEVEL_NAMES = ['No activity', 'Low', 'Medium', 'High', 'Very high'];
// Heatmap Task Status: jumlah kotak pixel per baris.
export const STATUS_BLOCKS = 20;

// ---- Batas input -----------------------------------------------------------
export const LIMITS = Object.freeze({
  TITLE_MAX: 80,
  DESCRIPTION_MAX: 500,
  SUBTASK_MAX: 80,
  SUBTASKS_PER_TASK: 20,
});

// ---- Helper pencarian metadata --------------------------------------------
export const getStatus = (id) => STATUSES.find((status) => status.id === id) ?? STATUSES[0];
export const getCategory = (id) =>
  CATEGORIES.find((category) => category.id === id) ?? CATEGORIES[CATEGORIES.length - 1];
