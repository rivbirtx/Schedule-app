/**
 * validation.js
 * Dua tugas:
 *  1. Memvalidasi input formulir (task / event) -> { ok, errors, value }
 *  2. Membersihkan (sanitize) data dari LocalStorage agar data rusak tidak merusak aplikasi.
 *
 * @typedef {Object} Subtask   { id: string, title: string, done: boolean }
 * @typedef {Object} Task
 * @property {string} id
 * @property {string} title
 * @property {string} description
 * @property {'todo'|'in_progress'|'review'|'done'} status
 * @property {string} category
 * @property {string} dueDate        'YYYY-MM-DD' atau '' bila tanpa deadline
 * @property {string} dueTime        'HH:MM' atau '' (hanya berlaku bila dueDate terisi)
 * @property {Subtask[]} subtasks
 * @property {string} createdAt      ISO timestamp
 * @property {string|null} completedAt ISO timestamp terakhir kali selesai
 * @typedef {Object} CalendarEvent
 * @property {string} id
 * @property {string} title
 * @property {string} date           'YYYY-MM-DD'
 * @property {string} startTime      'HH:MM'
 * @property {string} endTime        'HH:MM'
 * @property {string} color
 * @property {string} notes
 * @typedef {Object} AppState
 */

import {
  STATUS_IDS, EVENT_COLORS, CATEGORY_COLORS, LEGACY_CATEGORY_COLORS, LEGACY_NO_CATEGORY,
  NOTE_COLORS, BOOKS_MAX, BLOCK_TYPES, LIMITS, SCHEMA_VERSION,
} from '../data/constants.js';
import { cleanCategoryName, findCategory, nextCategoryColor } from '../services/category-service.js';
import { isValidDateKey, isValidTime, timeToMinutes } from './date-utils.js';
import { generateId } from './id-generator.js';

const isPlainObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const cleanText = (value, max) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

// ---------------------------------------------------------------------------
// Validasi formulir
// ---------------------------------------------------------------------------

/**
 * @param {Object} input data mentah dari formulir
 * @returns {{ok: boolean, errors: Object<string,string>, value: Object}}
 */
export function validateTaskInput(input) {
  const errors = {};
  const title = cleanText(input.title, LIMITS.TITLE_MAX);
  if (!title) errors.title = 'Title is required.';
  if (String(input.title ?? '').trim().length > LIMITS.TITLE_MAX) {
    errors.title = `Title must be at most ${LIMITS.TITLE_MAX} characters.`;
  }

  const status = STATUS_IDS.includes(input.status) ? input.status : null;
  if (!status) errors.status = 'Choose a valid status.';

  const dueDate = String(input.dueDate ?? '').trim();
  if (dueDate && !isValidDateKey(dueDate)) errors.dueDate = 'Date is not valid.';

  const dueTime = String(input.dueTime ?? '').trim();
  if (dueTime && !isValidTime(dueTime)) errors.dueTime = 'Time is not valid.';

  const subtasks = (Array.isArray(input.subtasks) ? input.subtasks : [])
    .map((sub) => ({
      id: typeof sub.id === 'string' && sub.id ? sub.id : generateId('sub'),
      title: cleanText(sub.title, LIMITS.SUBTASK_MAX),
      done: Boolean(sub.done),
    }))
    .filter((sub) => sub.title)
    .slice(0, LIMITS.SUBTASKS_PER_TASK);

  return {
    ok: Object.keys(errors).length === 0,
    errors,
    value: {
      title,
      description: String(input.description ?? '').trim().slice(0, LIMITS.DESCRIPTION_MAX),
      status,
      category: cleanCategoryName(input.category), // '' = tanpa kategori; keberadaannya dijamin task-service
      dueDate,
      dueTime: dueDate ? dueTime : '',
      subtasks,
    },
  };
}

export function validateEventInput(input) {
  const errors = {};
  const title = cleanText(input.title, LIMITS.TITLE_MAX);
  if (!title) errors.title = 'Title is required.';

  const date = String(input.date ?? '').trim();
  if (!isValidDateKey(date)) errors.date = 'Choose a valid date.';

  const startTime = String(input.startTime ?? '');
  const endTime = String(input.endTime ?? '');
  if (!isValidTime(startTime)) errors.startTime = 'Start time is not valid.';
  if (!isValidTime(endTime)) errors.endTime = 'End time is not valid.';
  if (!errors.startTime && !errors.endTime && timeToMinutes(endTime) <= timeToMinutes(startTime)) {
    errors.endTime = 'End time must be after start time.';
  }

  return {
    ok: Object.keys(errors).length === 0,
    errors,
    value: {
      title,
      date,
      startTime,
      endTime,
      color: EVENT_COLORS.includes(input.color) ? input.color : EVENT_COLORS[0],
      notes: String(input.notes ?? '').trim().slice(0, LIMITS.DESCRIPTION_MAX),
    },
  };
}

// ---------------------------------------------------------------------------
// Sanitasi data dari LocalStorage
// ---------------------------------------------------------------------------

/** Kategori "Other" dari versi lama berarti tanpa kategori. */
function legacyCategory(value) {
  const name = cleanCategoryName(value);
  return name === LEGACY_NO_CATEGORY ? '' : name;
}

function sanitizeCategories(rawList) {
  const categories = [];
  (Array.isArray(rawList) ? rawList : []).forEach((raw) => {
    const name = cleanCategoryName(isPlainObject(raw) ? raw.name : '');
    if (!name || findCategory(categories, name) || categories.length >= LIMITS.CATEGORIES_MAX) return;
    categories.push({ name, color: CATEGORY_COLORS.includes(raw.color) ? raw.color : nextCategoryColor(categories) });
  });
  return categories;
}

/**
 * Pastikan setiap kategori yang dipakai tugas ada di daftar kategori. Data lama (sebelum kategori buatan
 * pengguna) hanya menyimpan nama kategori di tugas: nama itu dijadikan kategori agar tidak ada data hilang.
 */
function reconcileCategories(tasks, categories) {
  const list = [...categories];
  const fixed = tasks.map((task) => {
    if (!task.category) return task;
    let found = findCategory(list, task.category);
    if (!found && list.length < LIMITS.CATEGORIES_MAX) {
      found = { name: task.category, color: LEGACY_CATEGORY_COLORS[task.category] ?? nextCategoryColor(list) };
      list.push(found);
    }
    return task.category === (found?.name ?? '') ? task : { ...task, category: found?.name ?? '' };
  });
  return { tasks: fixed, categories: list };
}

function sanitizeTask(raw) {
  if (!isPlainObject(raw) || typeof raw.id !== 'string' || !raw.id) return null;
  const title = cleanText(raw.title, LIMITS.TITLE_MAX);
  if (!title) return null;
  const subtasks = Array.isArray(raw.subtasks)
    ? raw.subtasks
        .filter((sub) => isPlainObject(sub) && cleanText(sub.title, LIMITS.SUBTASK_MAX))
        .map((sub) => ({
          id: typeof sub.id === 'string' && sub.id ? sub.id : generateId('sub'),
          title: cleanText(sub.title, LIMITS.SUBTASK_MAX),
          done: Boolean(sub.done),
        }))
    : [];
  return {
    id: raw.id,
    title,
    description: String(raw.description ?? '').slice(0, LIMITS.DESCRIPTION_MAX),
    status: STATUS_IDS.includes(raw.status) ? raw.status : 'todo',
    category: legacyCategory(raw.category),
    dueDate: isValidDateKey(raw.dueDate) ? raw.dueDate : '',
    dueTime: isValidDateKey(raw.dueDate) && isValidTime(raw.dueTime) ? raw.dueTime : '',
    subtasks,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date(0).toISOString(),
    completedAt: typeof raw.completedAt === 'string' ? raw.completedAt : null,
  };
}

function sanitizeEvent(raw) {
  if (!isPlainObject(raw) || typeof raw.id !== 'string' || !raw.id) return null;
  const check = validateEventInput(raw);
  if (!check.ok) return null;
  return { id: raw.id, ...check.value };
}

function uniqueById(list) {
  const seen = new Set();
  return list.filter((item) => (seen.has(item.id) ? false : (seen.add(item.id), true)));
}

const hasId = (raw) => isPlainObject(raw) && typeof raw.id === 'string' && raw.id !== '';
const listOf = (value) => (Array.isArray(value) ? value : []);

function sanitizeBlock(raw) {
  if (!hasId(raw) || !BLOCK_TYPES.includes(raw.type)) return null;
  const block = { id: raw.id, type: raw.type, text: String(raw.text ?? '').slice(0, LIMITS.BLOCK_TEXT_MAX) };
  if (raw.type === 'image' || raw.type === 'file') {
    if (typeof raw.assetId !== 'string' || !raw.assetId) return null;
    block.assetId = raw.assetId;
    block.name = String(raw.name ?? '').slice(0, LIMITS.FILE_NAME_MAX);
  }
  return block;
}

function sanitizeChapter(raw) {
  if (!hasId(raw)) return null;
  return {
    id: raw.id,
    title: cleanText(raw.title, LIMITS.CHAPTER_TITLE_MAX) || 'Tanpa judul',
    blocks: uniqueById(listOf(raw.blocks).map(sanitizeBlock).filter(Boolean)).slice(0, LIMITS.BLOCKS_MAX),
  };
}

function sanitizeBook(raw) {
  if (!hasId(raw)) return null;
  const createdAt = typeof raw.createdAt === 'string' ? raw.createdAt : new Date(0).toISOString();
  return {
    id: raw.id,
    title: cleanText(raw.title, LIMITS.BOOK_TITLE_MAX) || 'Tanpa judul',
    color: NOTE_COLORS.includes(raw.color) ? raw.color : NOTE_COLORS[0],
    chapters: uniqueById(listOf(raw.chapters).map(sanitizeChapter).filter(Boolean)).slice(0, LIMITS.CHAPTERS_MAX),
    createdAt,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : createdAt,
  };
}

/** Catatan versi lama (rak Notes) -> satu buku dengan satu sub topik berisi tulisannya. */
function noteToBook(note) {
  if (!hasId(note)) return null;
  const text = String(note.body ?? '').trim();
  const title = cleanText(note.title, LIMITS.BOOK_TITLE_MAX) || cleanText(text.split('\n')[0], LIMITS.BOOK_TITLE_MAX);
  if (!title && !text) return null;
  return {
    ...note,
    title,
    chapters: [{
      id: `${note.id}_chapter`,
      title: title || 'Catatan',
      blocks: text ? [{ id: `${note.id}_text`, type: 'text', text }] : [],
    }],
  };
}

/**
 * Ubah objek JSON apa pun menjadi AppState yang valid.
 * @returns {{state: AppState|null, problems: string[]}} state null jika bentuk dasarnya tidak dikenali
 */
export function sanitizeState(raw) {
  const problems = [];
  if (!isPlainObject(raw)) return { state: null, problems: ['Root is not an object'] };
  if (raw.schemaVersion !== SCHEMA_VERSION) {
    return { state: null, problems: [`Unsupported schemaVersion: ${raw.schemaVersion}`] };
  }
  if (!Array.isArray(raw.tasks) || !Array.isArray(raw.events)) {
    return { state: null, problems: ['tasks/events must be arrays'] };
  }

  const tasks = uniqueById(raw.tasks.map(sanitizeTask).filter(Boolean));
  const events = uniqueById(raw.events.map(sanitizeEvent).filter(Boolean));
  // `books` opsional. Data lama menyimpan `notes`: dipindahkan menjadi buku, tidak dibuang.
  const rawBooks = [...listOf(raw.books), ...listOf(raw.notes).map(noteToBook)];
  const books = uniqueById(rawBooks.map(sanitizeBook).filter(Boolean)).slice(0, BOOKS_MAX);
  if (tasks.length !== raw.tasks.length) problems.push(`${raw.tasks.length - tasks.length} invalid task(s) dropped`);
  if (events.length !== raw.events.length) problems.push(`${raw.events.length - events.length} invalid event(s) dropped`);

  const reconciled = reconcileCategories(tasks, sanitizeCategories(raw.categories));
  // kategori tanpa tugas (sisa versi lama) dibuang: kategori hanya ada selama dipakai
  const usedNames = new Set(reconciled.tasks.map((task) => task.category));
  reconciled.categories = reconciled.categories.filter((category) => usedNames.has(category.name));

  return {
    state: { schemaVersion: SCHEMA_VERSION, tasks: reconciled.tasks, events, categories: reconciled.categories, books },
    problems,
  };
}
