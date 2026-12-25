import { SCHEMA_VERSION } from './constants.js';

/**
 * Bentuk (schema) data aplikasi. Hanya data ini yang disimpan ke LocalStorage.
 *
 * - tasks[]  : daftar tugas (sumber data tunggal untuk daftar tugas, grafik, kalender, agenda)
 * - events[] : daftar event kalender
 * - categories[] : kategori tugas buatan pengguna ({ name, color }); tugas menyimpan namanya di task.category
 * - books[]  : buku pelajaran di rak Book ({ id, title, color, chapters[{ id, title, blocks[] }], createdAt, updatedAt })
 *
 * @returns {import('../utils/validation.js').AppState}
 */
export function createEmptyState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    tasks: [],
    events: [],
    categories: [],
    books: [],
  };
}
