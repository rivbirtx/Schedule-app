/**
 * notes-actions.js
 * Klik pada buku/papan rak (data-action="open-notes") -> masuk ke dalam rak.
 * Elemen terdekat menang: klik sebuah buku membawa data-note-id, klik papan kosong tidak.
 */
import { delegate } from '../../utils/dom-utils.js';
import { openNotesRoom } from '../../components/notes-room.js';

export function bindNotesActions(root) {
  delegate(root, 'click', '[data-action="open-notes"]', (_event, element) => {
    openNotesRoom({ noteId: element.dataset.noteId || null });
  });
}
