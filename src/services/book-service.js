/**
 * book-service.js
 * Aturan bisnis Book (murni, tanpa DOM). Mengembalikan state BARU, sama seperti service lain.
 *
 *   Book (satu mata pelajaran) -> chapters (sub topik di daftar isi) -> blocks (isi materi)
 *   block: { id, type: 'text'|'heading', text }
 *          { id, type: 'image'|'file', assetId, name, text }   (text = keterangan foto)
 *
 * Isi foto/file TIDAK ada di state: hanya assetId. Datanya disimpan services/asset-store.js.
 */
import { BOOKS_MAX, LIMITS, NOTE_COLORS, BLOCK_TYPES } from '../data/constants.js';
import { generateId } from '../utils/id-generator.js';

const fail = (state, error) => ({ ok: false, state, error });
const clean = (value, max) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const findBook = (state, bookId) => state.books.find((book) => book.id === bookId);
const findChapter = (book, chapterId) => book?.chapters.find((chapter) => chapter.id === chapterId);

const replaceBook = (state, book, ctx) => ({
  ...state,
  books: state.books.map((item) => (item.id === book.id ? { ...book, updatedAt: ctx.nowIso } : item)),
});

/** Ubah satu sub topik di dalam satu buku. `change` menerima sub topik lama, mengembalikan yang baru. */
function withChapter(state, bookId, chapterId, ctx, change) {
  const book = findBook(state, bookId);
  const chapter = findChapter(book, chapterId);
  if (!chapter) return fail(state, 'Sub topik tidak ditemukan.');
  const next = change(chapter);
  if (typeof next === 'string') return fail(state, next);
  const chapters = book.chapters.map((item) => (item.id === chapterId ? next : item));
  return { ok: true, chapter: next, state: replaceBook(state, { ...book, chapters }, ctx) };
}

export function createBook(state, input, ctx) {
  if (state.books.length >= BOOKS_MAX) return fail(state, `Rak penuh (maksimal ${BOOKS_MAX} buku).`);
  const book = {
    id: generateId('book'),
    title: clean(input.title, LIMITS.BOOK_TITLE_MAX) || 'Buku Baru',
    color: NOTE_COLORS.includes(input.color) ? input.color : NOTE_COLORS[state.books.length % NOTE_COLORS.length],
    chapters: [],
    createdAt: ctx.nowIso,
    updatedAt: ctx.nowIso,
  };
  return { ok: true, book, state: { ...state, books: [...state.books, book] } };
}

export function updateBook(state, bookId, patch, ctx) {
  const book = findBook(state, bookId);
  if (!book) return fail(state, 'Buku tidak ditemukan.');
  const next = {
    ...book,
    title: clean(patch.title ?? book.title, LIMITS.BOOK_TITLE_MAX) || book.title,
    color: NOTE_COLORS.includes(patch.color) ? patch.color : book.color,
  };
  if (next.title === book.title && next.color === book.color) return { ok: true, book, state };
  return { ok: true, book: next, state: replaceBook(state, next, ctx) };
}

export function deleteBook(state, bookId) {
  if (!findBook(state, bookId)) return fail(state, 'Buku tidak ditemukan.');
  return { ok: true, state: { ...state, books: state.books.filter((book) => book.id !== bookId) } };
}

export function createChapter(state, bookId, title, ctx) {
  const book = findBook(state, bookId);
  if (!book) return fail(state, 'Buku tidak ditemukan.');
  if (book.chapters.length >= LIMITS.CHAPTERS_MAX) return fail(state, `Maksimal ${LIMITS.CHAPTERS_MAX} sub topik per buku.`);
  const name = clean(title, LIMITS.CHAPTER_TITLE_MAX);
  if (!name) return fail(state, 'Tulis judul sub topik dulu.');
  const chapter = { id: generateId('chap'), title: name, blocks: [] };
  return { ok: true, chapter, state: replaceBook(state, { ...book, chapters: [...book.chapters, chapter] }, ctx) };
}

export const renameChapter = (state, bookId, chapterId, title, ctx) =>
  withChapter(state, bookId, chapterId, ctx, (chapter) => ({
    ...chapter,
    title: clean(title, LIMITS.CHAPTER_TITLE_MAX) || chapter.title,
  }));

export function deleteChapter(state, bookId, chapterId, ctx) {
  const book = findBook(state, bookId);
  if (!findChapter(book, chapterId)) return fail(state, 'Sub topik tidak ditemukan.');
  const chapters = book.chapters.filter((chapter) => chapter.id !== chapterId);
  return { ok: true, state: replaceBook(state, { ...book, chapters }, ctx) };
}

export function addBlock(state, bookId, chapterId, input, ctx) {
  let block = null;
  const result = withChapter(state, bookId, chapterId, ctx, (chapter) => {
    if (!BLOCK_TYPES.includes(input.type)) return 'Jenis isi tidak dikenal.';
    if (chapter.blocks.length >= LIMITS.BLOCKS_MAX) return `Sub topik penuh (maksimal ${LIMITS.BLOCKS_MAX} bagian).`;
    block = { id: generateId('block'), type: input.type, text: String(input.text ?? '').slice(0, LIMITS.BLOCK_TEXT_MAX) };
    if (input.type === 'image' || input.type === 'file') {
      block.assetId = String(input.assetId ?? '');
      block.name = String(input.name ?? '').slice(0, LIMITS.FILE_NAME_MAX);
    }
    return { ...chapter, blocks: [...chapter.blocks, block] };
  });
  return result.ok ? { ...result, block } : result;
}

export const updateBlock = (state, bookId, chapterId, blockId, text, ctx) =>
  withChapter(state, bookId, chapterId, ctx, (chapter) => ({
    ...chapter,
    blocks: chapter.blocks.map((block) =>
      block.id === blockId ? { ...block, text: String(text ?? '').slice(0, LIMITS.BLOCK_TEXT_MAX) } : block),
  }));

/** direction: -1 naik, +1 turun. */
export const moveBlock = (state, bookId, chapterId, blockId, direction, ctx) =>
  withChapter(state, bookId, chapterId, ctx, (chapter) => {
    const from = chapter.blocks.findIndex((block) => block.id === blockId);
    const to = from + direction;
    if (from < 0 || to < 0 || to >= chapter.blocks.length) return chapter;
    const blocks = [...chapter.blocks];
    [blocks[from], blocks[to]] = [blocks[to], blocks[from]];
    return { ...chapter, blocks };
  });

export const deleteBlock = (state, bookId, chapterId, blockId, ctx) =>
  withChapter(state, bookId, chapterId, ctx, (chapter) => ({
    ...chapter,
    blocks: chapter.blocks.filter((block) => block.id !== blockId),
  }));

/** Semua assetId di dalam sebuah buku / sub topik / blok (untuk dibersihkan saat dihapus). */
export function assetIdsOf(node) {
  if (!node) return [];
  if (node.chapters) return node.chapters.flatMap(assetIdsOf);
  if (node.blocks) return node.blocks.flatMap(assetIdsOf);
  return node.assetId ? [node.assetId] : [];
}
