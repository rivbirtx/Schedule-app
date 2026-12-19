/**
 * schedule-picker.js
 * Langkah pertama "Add Schedule": pengguna memilih jenis aktivitas (Task atau Event).
 *
 *   openSchedulePicker({ date: '2026-10-22' })
 *
 * Komponen ini HANYA pintu masuk. Setelah memilih, dialog ditutup dan modal Task atau Event
 * yang sudah ada dibuka (lengkap dengan validasi, penyimpanan, dan toast miliknya sendiri).
 */
import { html } from '../utils/dom-utils.js';
import { SCHEDULE_TYPES, resolveScheduleTarget } from '../features/schedule/schedule-types.js';
import { openModal } from './modal.js';
import { openTaskModal } from './task-modal.js';
import { openEventModal } from './event-modal.js';
import { icon } from './icons.js';

const OPENERS = { task: openTaskModal, event: openEventModal };

function typeCard(type) {
  return html`
    <button type="button" class="type-card" data-schedule-type="${type.id}">
      <span class="type-card__icon">${icon(type.icon, { size: 22 })}</span>
      <span class="type-card__text">
        <span class="type-card__label font-pixel">${type.label}</span>
        <span class="type-card__desc">${type.description}</span>
        <span class="type-card__examples">${type.examples}</span>
      </span>
    </button>
  `;
}

function pickerMarkup() {
  return html`
    <div>
      <header class="modal__head">
        <h2 class="modal__title font-pixel" id="schedule-picker-title">ADD SCHEDULE</h2>
        <button type="button" class="icon-btn icon-btn--framed" data-modal-close aria-label="Close">${icon('x', { size: 12 })}</button>
      </header>
      <div class="modal__body">
        <p class="type-picker__hint">Pilih jenis aktivitas yang ingin dibuat.</p>
        <div class="type-picker" role="group" aria-label="Activity type">
          ${SCHEDULE_TYPES.map(typeCard)}
        </div>
      </div>
      <footer class="modal__foot">
        <button type="button" class="px-btn px-btn--ghost" data-modal-close>Cancel</button>
      </footer>
    </div>
  `;
}

/**
 * @param {{date?: string, status?: string}} [context]
 */
export function openSchedulePicker(context = {}) {
  const modal = openModal({ labelledBy: 'schedule-picker-title', size: 'sm', initialFocus: '[data-schedule-type]', content: pickerMarkup() });

  modal.dialog.addEventListener('click', (event) => {
    const button = event.target instanceof Element ? event.target.closest('[data-schedule-type]') : null;
    if (!button) return;
    const target = resolveScheduleTarget(button.dataset.scheduleType, context);
    if (!target) return;
    // Tutup dulu agar fokus kembali ke pemicu asli; modal berikutnya lalu mengingat pemicu itu.
    modal.close(target.type);
    OPENERS[target.type](target.options);
  });

  return modal;
}
