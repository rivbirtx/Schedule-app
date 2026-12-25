/**
 * book-actions.js
 * Klik pada rak (data-action="open-books") -> buka layar penuh.
 * Elemen terdekat menang: klik sebuah buku membawa data-book-id, klik papan kosong tidak.
 */
import { delegate } from '../../utils/dom-utils.js';
import { openBookRoom } from '../../components/book-room.js';

export function bindBookActions(root) {
  delegate(root, 'click', '[data-action="open-books"]', (_event, element) => {
    openBookRoom({ bookId: element.dataset.bookId || null, createNew: element.hasAttribute('data-new-book') });
  });
}
