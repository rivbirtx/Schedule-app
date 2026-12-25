/**
 * book-shelf.js
 * Rak BOOK di dashboard. Setiap buku = satu mata pelajaran.
 *
 *   - klik sebuah buku      -> buka layar penuh, langsung ke daftar isi buku itu
 *   - klik "+"              -> buat buku baru
 *   - klik papan / OPEN     -> buka layar penuh berisi semua buku
 *
 * Aksi klik ditangani features/books/book-actions.js; tampilan layar penuh ada di components/book-room.js.
 */
import { html } from '../utils/dom-utils.js';
import { SHELF_ROWS, SHELF_SLOTS_PER_ROW, BOOKS_MAX } from '../data/constants.js';
import { icon } from './icons.js';

function spine(book, index) {
  // Variasi tinggi/lebar tetap (berdasar urutan) supaya rak terlihat natural tapi stabil saat render ulang.
  return html`
    <button type="button" class="book book--h${index % 3} book--w${index % 2} tone-${book.color}"
      data-action="open-books" data-book-id="${book.id}"
      title="${book.title}" aria-label="Buka buku: ${book.title}"></button>`;
}

const addSlot = html`
  <button type="button" class="book book--add" data-action="open-books" data-new-book aria-label="Buat buku baru" title="Buku baru">${icon('plus', { size: 10 })}</button>`;

export function bookShelf({ books }) {
  const rows = Array.from({ length: SHELF_ROWS }, (_unused, row) => {
    const slots = Array.from({ length: SHELF_SLOTS_PER_ROW }, (_slot, col) => {
      const index = row * SHELF_SLOTS_PER_ROW + col;
      if (index < books.length) return spine(books[index], index);
      if (index === books.length && books.length < BOOKS_MAX) return addSlot;
      return '';
    });
    return html`
      <div class="shelf__row">
        <div class="shelf__slots">${slots}</div>
        <div class="shelf__plank"></div>
      </div>`;
  });

  return html`
    <section class="px-panel books" aria-labelledby="books-title">
      <header class="px-panel__head">
        <h2 class="px-panel__title font-pixel" id="books-title">BOOK</h2>
        <button type="button" class="px-btn px-btn--ghost px-btn--sm" data-action="open-books" data-focus-id="books-open"
          aria-label="Buka rak buku">OPEN</button>
      </header>
      <div class="shelf" data-action="open-books" role="group"
        aria-label="Rak buku, ${books.length} dari ${BOOKS_MAX} buku">
        ${rows}
      </div>
    </section>
  `;
}
