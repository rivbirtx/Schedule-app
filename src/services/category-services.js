/**
 * category-service.js
 * Kategori tugas buatan pengguna (sistem tidak menyediakan kategori bawaan). Kategori dibuat dengan
 * mengetik namanya di form Add Schedule; panel chart hanya memantau.
 *
 * Bentuk data: state.categories = [{ name, color }]. Tugas menyimpan NAMA kategorinya di
 * `task.category` ('' = tanpa kategori). Nama bersifat unik tanpa memedulikan huruf besar/kecil.
 * Semua fungsi MURNI: menerima state, mengembalikan { ok, state, ... } tanpa mengubah masukan.
 */
import { CATEGORY_COLORS, LIMITS } from '../data/constants.js';

export const NO_CATEGORY_LABEL = 'No category';

export const cleanCategoryName = (value) =>
  String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, LIMITS.CATEGORY_NAME_MAX);

const sameName = (a, b) => a.toLowerCase() === b.toLowerCase();

export function findCategory(categories, name) {
  const wanted = cleanCategoryName(name);
  return wanted ? categories.find((category) => sameName(category.name, wanted)) ?? null : null;
}

/** Warna kategori untuk badge/grafik; nama kosong atau tidak dikenal -> abu-abu. */
export function getCategoryColor(categories, name) {
  return findCategory(categories, name)?.color ?? 'muted';
}

/** Warna berikutnya dari palet: yang paling jarang dipakai dulu, supaya kategori baru mudah dibedakan. */
export function nextCategoryColor(categories) {
  const usage = CATEGORY_COLORS.map((color) => categories.filter((category) => category.color === color).length);
  return CATEGORY_COLORS[usage.indexOf(Math.min(...usage))];
}

const withCategories = (state, categories) => ({ ...state, categories });

/** Buat kategori baru dari formulir "Manage categories". */
export function createCategory(state, { name, color }) {
  const clean = cleanCategoryName(name);
  if (!clean) return { ok: false, state, errors: { name: 'Enter a category name.' } };
  if (findCategory(state.categories, clean)) return { ok: false, state, errors: { name: 'That category already exists.' } };
  if (state.categories.length >= LIMITS.CATEGORIES_MAX) {
    return { ok: false, state, errors: { name: `Maximum ${LIMITS.CATEGORIES_MAX} categories.` } };
  }
  const category = { name: clean, color: CATEGORY_COLORS.includes(color) ? color : nextCategoryColor(state.categories) };
  return { ok: true, category, state: withCategories(state, [...state.categories, category]) };
}

/**
 * Pastikan kategori bernama `name` ada (dipakai saat menyimpan tugas dengan kategori yang diketik).
 * Nama kosong = tanpa kategori. Nama yang sudah ada (beda huruf besar/kecil) memakai nama aslinya.
 * @returns {{ok: boolean, state: Object, name: string, errors?: Object}}
 */
export function ensureCategory(state, name, color) {
  const clean = cleanCategoryName(name);
  if (!clean) return { ok: true, state, name: '' };
  const existing = findCategory(state.categories, clean);
  if (existing) return { ok: true, state, name: existing.name };
  const created = createCategory(state, { name: clean, color });
  if (!created.ok) return { ok: false, state, name: '', errors: { category: created.errors.name } };
  return { ok: true, state: created.state, name: created.category.name };
}

/**
 * Kategori hanya ada selama dipakai: kategori tanpa satu pun tugas dibuang otomatis (mis. salah ketik,
 * atau tugas terakhirnya dihapus/dipindah). Pengguna tidak perlu mengelola daftar kategori secara terpisah.
 */
export function pruneUnusedCategories(state) {
  const used = new Set(state.tasks.map((task) => task.category));
  const categories = state.categories.filter((category) => used.has(category.name));
  return categories.length === state.categories.length ? state : withCategories(state, categories);
}

/**
 * Jumlah tugas per kategori untuk grafik. Semua kategori buatan pengguna tampil (juga yang berisi 0);
 * baris "No category" hanya muncul bila ada tugas tanpa kategori.
 * @returns {{total: number, items: {name: string, color: string, count: number, isNone: boolean}[]}}
 */
export function computeCategoryStats(tasks, categories) {
  const items = categories.map((category) => ({
    name: category.name,
    color: category.color,
    count: tasks.filter((task) => task.category === category.name).length,
    isNone: false,
  }));
  const uncategorized = tasks.filter((task) => !findCategory(categories, task.category)).length;
  if (uncategorized > 0) items.push({ name: NO_CATEGORY_LABEL, color: 'muted', count: uncategorized, isNone: true });
  return { total: tasks.length, items };
}
