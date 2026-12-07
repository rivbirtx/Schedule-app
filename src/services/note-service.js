/**
 * note-service.js
 * CRUD catatan rak (aturan bisnis murni, tanpa DOM). Mengembalikan state BARU, sama seperti service lain.
 * Rak punya kapasitas tetap (NOTES_MAX): lebih dari itu ditolak dengan pesan jelas.
 */
import { NOTES_MAX } from '../data/constants.js';
import { validateNoteInput } from '../utils/validation.js';
import { generateId } from '../utils/id-generator.js';

const findNote = (state, noteId) => state.notes.find((note) => note.id === noteId);

export function createNote(state, input, ctx) {
  const check = validateNoteInput(input);
  if (!check.ok) return { ok: false, state, errors: check.errors };
  if (state.notes.length >= NOTES_MAX) {
    return { ok: false, state, error: `The shelf is full (${NOTES_MAX} notes). Delete a note first.` };
  }
  const note = { id: generateId('note'), ...check.value, createdAt: ctx.nowIso, updatedAt: ctx.nowIso };
  return { ok: true, note, state: { ...state, notes: [...state.notes, note] } };
}

export function updateNote(state, noteId, input, ctx) {
  const existing = findNote(state, noteId);
  if (!existing) return { ok: false, state, error: 'Note not found.' };
  const check = validateNoteInput(input);
  if (!check.ok) return { ok: false, state, errors: check.errors };
  const unchanged = ['title', 'body', 'color'].every((key) => existing[key] === check.value[key]);
  if (unchanged) return { ok: true, note: existing, state };
  const note = { ...existing, ...check.value, updatedAt: ctx.nowIso };
  return { ok: true, note, state: { ...state, notes: state.notes.map((item) => (item.id === noteId ? note : item)) } };
}

export function deleteNote(state, noteId) {
  if (!findNote(state, noteId)) return { ok: false, state, error: 'Note not found.' };
  return { ok: true, state: { ...state, notes: state.notes.filter((note) => note.id !== noteId) } };
}
