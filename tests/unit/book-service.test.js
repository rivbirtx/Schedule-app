import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOOKS_MAX } from '../../src/data/constants.js';
import { createEmptyState } from '../../src/data/empty-state.js';
import * as books from '../../src/services/book-service.js';
import { sanitizeState } from '../../src/utils/validation.js';
import { makeCtx } from './helpers.js';

const ctx = makeCtx();

function withChapter() {
  const made = books.createBook(createEmptyState(), { title: 'Matematika' }, ctx);
  const chapter = books.createChapter(made.state, made.book.id, 'Aljabar', ctx);
  return { state: chapter.state, bookId: made.book.id, chapterId: chapter.chapter.id };
}

test('buku, sub topik, dan isi materi tersimpan dan lolos sanitasi', () => {
  let { state, bookId, chapterId } = withChapter();
  state = books.addBlock(state, bookId, chapterId, { type: 'text', text: 'x + 1' }, ctx).state;
  state = books.addBlock(state, bookId, chapterId, { type: 'image', assetId: 'a1', name: 'foto.jpg' }, ctx).state;
  assert.deepEqual(sanitizeState(JSON.parse(JSON.stringify(state))).state.books, state.books);
  assert.deepEqual(books.assetIdsOf(state.books[0]), ['a1']);
});

test('urutan isi bisa dipindah dan isi bisa dihapus', () => {
  let { state, bookId, chapterId } = withChapter();
  const first = books.addBlock(state, bookId, chapterId, { type: 'text', text: 'satu' }, ctx);
  const second = books.addBlock(first.state, bookId, chapterId, { type: 'text', text: 'dua' }, ctx);
  state = books.moveBlock(second.state, bookId, chapterId, second.block.id, -1, ctx).state;
  assert.deepEqual(state.books[0].chapters[0].blocks.map((b) => b.text), ['dua', 'satu']);
  state = books.deleteBlock(state, bookId, chapterId, first.block.id, ctx).state;
  assert.equal(state.books[0].chapters[0].blocks.length, 1);
});

test('rak penuh dan sub topik tanpa judul ditolak', () => {
  let state = createEmptyState();
  for (let i = 0; i < BOOKS_MAX; i += 1) state = books.createBook(state, {}, ctx).state;
  assert.equal(books.createBook(state, {}, ctx).ok, false);
  assert.equal(books.createChapter(state, state.books[0].id, '  ', ctx).ok, false);
});

test('catatan versi Notes lama dipindahkan menjadi buku', () => {
  const { state } = sanitizeState({
    schemaVersion: 1, tasks: [], events: [],
    notes: [{ id: 'n1', title: 'Fisika', body: 'F = m a', color: 'cyan' }],
  });
  assert.equal(state.books[0].title, 'Fisika');
  assert.equal(state.books[0].color, 'cyan');
  assert.equal(state.books[0].chapters[0].blocks[0].text, 'F = m a');
  assert.equal('notes' in state, false);
});
