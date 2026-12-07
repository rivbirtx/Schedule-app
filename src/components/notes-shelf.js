/**
 * notes-shelf.js
 * Rak Notes di dashboard. Setiap catatan tampil sebagai BUKU kecil di atas papan.
 *
 *   - klik sebuah buku      -> masuk ke dalam rak, catatan itu terbuka
 *   - klik slot "+"/papan   -> masuk ke dalam rak dengan catatan kosong
 *
 * Aksi klik ditangani oleh features/notes/notes-actions.js lewat atribut data-action="open-notes".
 * Tampilan di dalam rak ada di components/notes-room.js.
 */
import { html } from '../utils/dom-utils.js';
import { SHELF_ROWS, SHELF_SLOTS_PER_ROW, NOTES_MAX } from '../data/constants.js';
import { icon } from './icons.js';

function book(note, index) {
  // Variasi tinggi/lebar tetap (berdasar urutan) supaya rak terlihat natural tapi stabil saat render ulang.
  return html`
    <button type="button" class="book book--h${index % 3} book--w${index % 2} tone-${note.color}"
      data-action="open-notes" data-note-id="${note.id}"
      title="${note.title}" aria-label="Open note: ${note.title}"></button>`;
}

const addSlot = html`
  <button type="button" class="book book--add" data-action="open-notes" aria-label="Write a new note" title="New note">${icon('plus', { size: 10 })}</button>`;

export function notesShelf({ notes }) {
  const full = notes.length >= NOTES_MAX;
  const rows = Array.from({ length: SHELF_ROWS }, (_unused, row) => {
    const slots = Array.from({ length: SHELF_SLOTS_PER_ROW }, (_slot, col) => {
      const index = row * SHELF_SLOTS_PER_ROW + col;
      if (index < notes.length) return book(notes[index], index);
      if (index === notes.length && !full) return addSlot;
      return '';
    });
    return html`
      <div class="shelf__row">
        <div class="shelf__slots">${slots}</div>
        <div class="shelf__plank"></div>
      </div>`;
  });

  return html`
    <section class="px-panel notes" aria-labelledby="notes-title">
      <header class="px-panel__head">
        <h2 class="px-panel__title font-pixel" id="notes-title">NOTES</h2>
        <button type="button" class="px-btn px-btn--ghost px-btn--sm" data-action="open-notes" data-focus-id="notes-open"
          aria-label="Open the notes shelf">OPEN</button>
      </header>
      <div class="shelf" data-action="open-notes" role="group"
        aria-label="Notes shelf, ${notes.length} of ${NOTES_MAX} notes">
        ${rows}
      </div>
    </section>
  `;
}
