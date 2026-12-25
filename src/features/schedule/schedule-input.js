/**
 * schedule-input.js
 * Menerjemahkan isi form "Add Schedule" (satu form untuk Task DAN Event, semua kolom boleh kosong)
 * menjadi input yang siap dikirim ke validasi Task atau Event.
 *
 * File ini MURNI (tanpa DOM, tanpa state) sehingga mudah diuji.
 *
 * Aturan:
 *   - Jam mulai atau jam selesai diisi  -> Event (kegiatan berwaktu). Selain itu -> Task.
 *   - Saat mengedit, jenisnya tetap (tugas tetap tugas, event tetap event).
 *   - Judul kosong -> "Untitled".
 *   - Event: tanggal kosong -> tanggal bawaan (tanggal terpilih); salah satu jam kosong -> dilengkapi
 *     (durasi 1 jam); kedua jam kosong -> 09:00-10:00.
 *   - Task: tanggal kosong = tanpa deadline; kategori kosong = tanpa kategori.
 */
import { isValidTime, timeToMinutes } from '../../utils/date-utils.js';

export const DEFAULT_TITLE = 'Untitled';
export const DEFAULT_EVENT_TIMES = Object.freeze({ startTime: '09:00', endTime: '10:00' });
const DEFAULT_DURATION_MIN = 60;

const pad2 = (n) => String(n).padStart(2, '0');
const minutesToTime = (minutes) => `${pad2(Math.floor(minutes / 60))}:${pad2(minutes % 60)}`;
const cleanTime = (value) => (isValidTime(String(value ?? '')) ? String(value) : '');

/** Jenis aktivitas dari isi form: ada jam -> 'event', selain itu -> 'task'. */
export function detectScheduleKind(raw) {
  return cleanTime(raw.startTime) || cleanTime(raw.endTime) ? 'event' : 'task';
}

/**
 * @param {Object} raw  { title, date, startTime, endTime, category, color, description, subtasks, dueTime }
 * @param {{kind?: 'task'|'event', defaultDate?: string, status?: string}} [options]
 *        kind        : paksa jenis (saat mengedit); bila kosong dideteksi dari jam
 *        defaultDate : tanggal bawaan untuk Event yang tanggalnya dikosongkan
 *        status      : status Task (dipertahankan saat mengedit)
 * @returns {{kind: 'task'|'event', input: Object}}
 */
export function buildScheduleInput(raw, { kind = null, defaultDate = '', status = 'todo' } = {}) {
  const resolved = kind ?? detectScheduleKind(raw);
  const title = String(raw.title ?? '').replace(/\s+/g, ' ').trim() || DEFAULT_TITLE;
  const date = String(raw.date ?? '').trim();

  if (resolved === 'task') {
    return {
      kind: 'task',
      input: {
        title,
        description: raw.description ?? '',
        status,
        category: raw.category,
        categoryColor: raw.categoryColor,
        // jam deadline tanpa tanggal -> tanggal bawaan (tanggal terpilih)
        dueDate: date || (cleanTime(raw.dueTime) ? defaultDate : ''),
        dueTime: cleanTime(raw.dueTime),
        subtasks: raw.subtasks ?? [],
      },
    };
  }

  let startTime = cleanTime(raw.startTime);
  let endTime = cleanTime(raw.endTime);
  if (startTime && !endTime) endTime = minutesToTime(Math.min(timeToMinutes(startTime) + DEFAULT_DURATION_MIN, 23 * 60 + 59));
  else if (!startTime && endTime) startTime = minutesToTime(Math.max(timeToMinutes(endTime) - DEFAULT_DURATION_MIN, 0));
  else if (!startTime && !endTime) ({ startTime, endTime } = DEFAULT_EVENT_TIMES);

  return {
    kind: 'event',
    input: { title, date: date || defaultDate, startTime, endTime, color: raw.color, notes: raw.description ?? '' },
  };
}
