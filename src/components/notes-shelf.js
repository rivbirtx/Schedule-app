import { html } from '../utils/dom-utils.js';
 
const SHELF_ROWS = 3;
 
export function notesShelf() {
  return html`
    <section class="px-panel notes" aria-labelledby="notes-title">
      <header class="px-panel__head">
        <h2 class="px-panel__title font-pixel" id="notes-title">NOTES</h2>
      </header>
      <div class="shelf" role="img" aria-label="Empty notes shelf">
        ${Array.from({ length: SHELF_ROWS }, () => html`
          <div class="shelf__row">
            <div class="shelf__slots"></div>
            <div class="shelf__plank"></div>
          </div>`)}
      </div>
    </section>
  `;
}