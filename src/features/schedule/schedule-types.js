/**
 * schedule-types.js
 * Daftar jenis aktivitas pada "Add Schedule" dan pemetaan konteks -> opsi untuk modal masing-masing.
 *
 * File ini MURNI (tanpa DOM, tanpa state) sehingga mudah diuji. Ia hanya memutuskan modal mana yang
 * dibuka dan dengan nilai awal apa. Form, validasi, dan penyimpanan tetap milik Task dan Event.
 */

export const SCHEDULE_TYPES = [
  {
    id: 'task',
    label: 'Task',
    description: 'Pekerjaan yang harus diselesaikan.',
    examples: 'Belajar Python, membaca dokumentasi, membersihkan kamar',
    icon: 'tasks',
  },
  {
    id: 'event',
    label: 'Event',
    description: 'Kegiatan yang punya waktu tertentu.',
    examples: 'Meeting, seminar, ulang tahun, janji temu',
    icon: 'calendar',
  },
];

export const SCHEDULE_TYPE_IDS = SCHEDULE_TYPES.map((type) => type.id);

/**
 * @param {string} type     'task' | 'event'
 * @param {{date?: string, status?: string}} [context]  konteks pemicu (tanggal terpilih, status awal)
 * @returns {{type: 'task'|'event', options: Object} | null}  null bila jenis tidak dikenal
 */
export function resolveScheduleTarget(type, { date = '', status = 'todo' } = {}) {
  if (type === 'task') return { type, options: { status, dueDate: date } };
  if (type === 'event') return { type, options: { date } };
  return null;
}
