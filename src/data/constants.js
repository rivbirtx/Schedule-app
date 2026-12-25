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

// ---- Status tugas (urutan = urutan tampil di grafik) ---------------------------------
// `color` adalah nama warna design token (lihat src/styles/tokens.css).
export const STATUSES = [
  { id: 'todo', label: 'TO DO', color: 'blue' },
  { id: 'in_progress', label: 'IN PROGRESS', color: 'yellow' },
  { id: 'review', label: 'REVIEW', color: 'purple' },
  { id: 'done', label: 'DONE', color: 'green' },
];
export const STATUS_IDS = STATUSES.map((status) => status.id);

// ---- Kategori (dibuat sendiri oleh pengguna; sistem tidak menyediakan kategori bawaan) ---------
// Warna kategori dipilih pengguna dari palet ini (nama design token).
export const CATEGORY_COLORS = ['blue', 'pink', 'yellow', 'purple', 'green', 'cyan'];
// Warna kategori versi lama (daftar bawaan lama) dipakai hanya untuk memigrasikan data yang sudah ada.
export const LEGACY_CATEGORY_COLORS = {
  'UI/UX': 'purple', Backend: 'blue', Code: 'cyan', Learning: 'green', Document: 'yellow', Presentation: 'pink',
};
// Kategori "Other" versi lama = tanpa kategori.
export const LEGACY_NO_CATEGORY = 'Other';

// ---- Event -----------------------------------------------------------------
export const EVENT_COLORS = ['blue', 'pink', 'yellow', 'purple', 'green', 'cyan'];

// ---- Kalender, daftar tugas, grafik --------------------------------------
export const CALENDAR_VIEWS = [
  { id: 'month', label: 'Month' },
  { id: 'week', label: 'Week' },
];

// Grafik Progress di dashboard selalu menampilkan 7 hari terakhir.
export const CHART_RANGE = { label: 'Last 7 Days', days: 7 };

// ---- Batas input -----------------------------------------------------------
export const LIMITS = Object.freeze({
  TITLE_MAX: 80,
  DESCRIPTION_MAX: 500,
  SUBTASK_MAX: 80,
  SUBTASKS_PER_TASK: 20,
  BOOK_TITLE_MAX: 40,
  CHAPTER_TITLE_MAX: 80,
  CHAPTERS_MAX: 100,
  BLOCKS_MAX: 200,
  BLOCK_TEXT_MAX: 20000,
  FILE_NAME_MAX: 120,
  FILE_BYTES_MAX: 10 * 1024 * 1024,
  CATEGORY_NAME_MAX: 20,
  CATEGORIES_MAX: 12,
});

// ---- Rak buku -----------------------------------------------------------
export const NOTE_COLORS = ['yellow', 'pink', 'cyan', 'green', 'purple', 'blue'];
export const SHELF_ROWS = 3;
export const SHELF_SLOTS_PER_ROW = 6;
export const BOOKS_MAX = SHELF_ROWS * SHELF_SLOTS_PER_ROW; // kapasitas rak
export const BLOCK_TYPES = ['text', 'heading', 'image', 'file'];

// ---- Helper pencarian metadata --------------------------------------------
export const getStatus = (id) => STATUSES.find((status) => status.id === id) ?? STATUSES[0];
