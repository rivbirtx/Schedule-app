import { SCHEMA_VERSION } from './constants.js';

/**
 * Bentuk (schema) data aplikasi. Hanya data ini yang disimpan ke LocalStorage.
 *
 * - tasks[]  : daftar tugas (sumber data tunggal untuk daftar tugas, grafik, kalender, agenda)
 * - events[] : daftar event kalender
 *
 * @returns {import('../utils/validation.js').AppState}
 */
export function createEmptyState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    tasks: [],
    events: [],
  };
}
