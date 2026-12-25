/**
 * day-popup.js
 * Daftar tugas dan event pada satu tanggal, muncul saat tanggal di kalender diklik (hanya dibaca).
 */
import { html } from '../utils/dom-utils.js';
import { formatLongDate } from '../utils/date-utils.js';
import { getAgendaForDate } from '../services/event-service.js';
import { getStatus } from '../data/constants.js';
import { getState } from '../state/app-state.js';
import { openModal } from './modal.js';
import { icon } from './icons.js';

const section = (title, items, empty) => html`
  <section class="day-list__section">
    <h3 class="day-list__heading font-pixel">${title}</h3>
    ${items.length ? html`<ul class="day-list">${items}</ul>` : html`<p class="day-list__empty">${empty}</p>`}
  </section>`;

const row = (tone, meta, title, done = false) => html`
  <li class="day-list__item tone-${tone}">
    <span class="day-list__meta">${meta}</span>
    <span class="day-list__title ${done ? 'is-done' : ''}">${title}</span>
  </li>`;

export function openDayPopup(dateKey) {
  const { events, deadlines } = getAgendaForDate(getState(), dateKey);
  return openModal({
    size: 'sm',
    labelledBy: 'day-popup-title',
    content: html`
      <header class="modal__head">
        <h2 class="modal__title font-pixel" id="day-popup-title">${formatLongDate(dateKey)}</h2>
        <button type="button" class="icon-btn icon-btn--framed" data-modal-close aria-label="Close">${icon('x', { size: 12 })}</button>
      </header>
      <div class="modal__body">
        ${section('TASKS', deadlines.map((task) => row(
          task.status === 'done' ? 'green' : 'red',
          `${task.dueTime ? `${task.dueTime} · ` : ''}${getStatus(task.status).label}`,
          task.title,
          task.status === 'done',
        )), 'No tasks on this date.')}
        ${section('EVENTS', events.map((event) => row(event.color, `${event.startTime} - ${event.endTime}`, event.title)), 'No events on this date.')}
      </div>`,
  });
}
