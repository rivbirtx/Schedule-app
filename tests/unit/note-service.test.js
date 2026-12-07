import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NOTES_MAX } from '../../src/data/constants.js';
import { createEmptyState } from '../../src/data/empty-state.js';
import { createNote, updateNote, deleteNote } from '../../src/services/note-service.js';
import { sanitizeState, validateNoteInput } from '../../src/utils/validation.js';
import { makeCtx } from './helpers.js';

const ctx = makeCtx();

test('createNote menambah catatan; judul kosong diambil dari baris pertama isi', () => {
  const result = createNote(createEmptyState(), { title: '', body: 'Beli susu\ndan roti', color: 'pink' }, ctx);
  assert.equal(result.ok, true);
  assert.equal(result.note.title, 'Beli susu');
  assert.equal(result.note.body, 'Beli susu\ndan roti');
  assert.equal(result.state.notes.length, 1);
});

test('catatan kosong (judul & isi) ditolak', () => {
  assert.equal(validateNoteInput({ title: '  ', body: '' }).ok, false);
  assert.equal(createNote(createEmptyState(), { title: '', body: ' ' }, ctx).ok, false);
});

test('rak penuh menolak catatan baru', () => {
  let state = createEmptyState();
  for (let i = 0; i < NOTES_MAX; i += 1) state = createNote(state, { title: `n${i}`, body: '' }, ctx).state;
  const result = createNote(state, { title: 'lebih', body: '' }, ctx);
  assert.equal(result.ok, false);
  assert.match(result.error, /full/);
});

test('updateNote mengubah isi; tanpa perubahan state tidak berganti', () => {
  const { state, note } = createNote(createEmptyState(), { title: 'A', body: 'x', color: 'green' }, ctx);
  const same = updateNote(state, note.id, { title: 'A', body: 'x', color: 'green' }, ctx);
  assert.equal(same.state, state);
  const changed = updateNote(state, note.id, { title: 'A', body: 'y', color: 'green' }, ctx);
  assert.equal(changed.state.notes[0].body, 'y');
  assert.equal(updateNote(state, 'nope', { title: 'A' }, ctx).ok, false);
});

test('deleteNote menghapus', () => {
  const { state, note } = createNote(createEmptyState(), { title: 'A', body: '' }, ctx);
  assert.equal(deleteNote(state, note.id).state.notes.length, 0);
  assert.equal(deleteNote(state, 'nope').ok, false);
});

test('sanitizeState: data lama tanpa notes tetap valid; notes rusak dibuang', () => {
  const old = sanitizeState({ schemaVersion: 1, tasks: [], events: [] });
  assert.deepEqual(old.state.notes, []);
  const mixed = sanitizeState({
    schemaVersion: 1, tasks: [], events: [],
    notes: [{ id: 'n1', title: 'ok', body: 'isi', color: 'cyan' }, { id: '', title: 'x' }, 'rusak', { id: 'n1', title: 'dobel' }],
  });
  assert.equal(mixed.state.notes.length, 1);
  assert.equal(mixed.state.notes[0].color, 'cyan');
});
