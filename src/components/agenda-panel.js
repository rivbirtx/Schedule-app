/**
 * agenda-panel.js
 * Panel "Today Schedule": agenda satu hari (event + deadline tugas) dengan navigasi tanggal.
 * Data diambil dari event-service.getAgendaForDate, fungsi yang SAMA dipakai kalender,
 * sehingga agenda dan kalender selalu konsisten.
 */
import { html } from '../utils/dom-utils.js';
import { formatLongDate } from '../utils/date-utils.js';
import { getAgendaForDate, getEventStatus } from '../services/event-service.js';
import { getStatus } from '../data/constants.js';
import { icon } from './icons.js';
import { emptyState } from './empty-state.js';
import { statusBadge } from './status-badge.js';
import { getTaskStatus } from '../services/task-service.js';
import { pixelCozyRoom } from './cozy-room.js';

/** Animasi dekoratif "Pixel Cozy Room" di dasar panel (di bawah garis timeline). false = disembunyikan. */
const SHOW_COZY_ROOM = true;

function eventRow(event, ctx) {
  const status = getEventStatus(event, ctx);
  return html`
    <li class="agenda__item ${status.id ? `agenda__item--${status.id}` : ''}">
      <span class="agenda__dot tone-${event.color}" aria-hidden="true"></span>
      <button type="button" class="agenda__event" data-action="edit-event" data-id="${event.id}" aria-label="Edit event ${event.title}, ${event.startTime} to ${event.endTime}">
        <span class="agenda__time">${event.startTime} - ${event.endTime}</span>
        <span class="agenda__title">${event.title}</span>
      </button>
      ${statusBadge(status)}
    </li>
  `;
}

function deadlineRow(task, ctx) {
  const status = getStatus(task.status);
  const time = getTaskStatus(task, ctx);
  return html`
    <li class="agenda__item ${time.id ? `agenda__item--${time.id}` : ''}">
      <span class="agenda__dot agenda__dot--square tone-${task.status === 'done' ? 'green' : 'red'}" aria-hidden="true"></span>
      <button type="button" class="agenda__event" data-action="edit-task" data-id="${task.id}" aria-label="Edit task ${task.title}, due this day, status ${status.label}">
        <span class="agenda__time">Due${task.dueTime ? ` ${task.dueTime}` : ''} · ${status.label}</span>
        <span class="agenda__title ${task.status === 'done' ? 'is-done' : ''}">${task.title}</span>
      </button>
      ${statusBadge(time)}
    </li>
  `;
}

/**
 * @param {{state: Object, ui: Object, ctx: Object}} props
 */
export function agendaPanel({ state, ui, ctx }) {
  const date = ui.agendaDate;
  const isToday = date === ctx.todayKey;
  const agenda = getAgendaForDate(state, date);
  const hasItems = agenda.events.length + agenda.deadlines.length > 0;

  return html`
    <section class="px-panel agenda" aria-labelledby="agenda-title">
      <header class="px-panel__head">
        <h2 class="px-panel__title font-pixel" id="agenda-title">${icon('clock', { size: 16, className: 'text-pink' })} TODAY SCHEDULE</h2>
        <button type="button" class="icon-btn icon-btn--framed" data-action="add-schedule" data-date="${date}" data-focus-id="add-schedule-agenda" title="Add schedule" aria-label="Add schedule on ${formatLongDate(date)}">
          ${icon('plus', { size: 14 })}
        </button>
      </header>

      <div class="agenda__nav">
        <button type="button" class="icon-btn icon-btn--framed" data-action="agenda-prev" aria-label="Previous day">${icon('chevron-left', { size: 12 })}</button>
        <div class="agenda__date">
          <time datetime="${date}">${formatLongDate(date)}</time>
          ${isToday ? '' : html`<button type="button" class="agenda__today-link" data-action="agenda-today">Back to today</button>`}
        </div>
        <button type="button" class="icon-btn icon-btn--framed" data-action="agenda-next" aria-label="Next day">${icon('chevron-right', { size: 12 })}</button>
      </div>

      ${hasItems
        ? html`
            <ol class="agenda__list" data-scroll-key="agenda">
              ${agenda.events.map((event) => eventRow(event, ctx))}
              ${agenda.deadlines.map((task) => deadlineRow(task, ctx))}
            </ol>
          `
        : emptyState({
            title: 'FREE DAY',
            message: 'No events or deadlines on this date.',
            icon: 'calendar',
            actionLabel: 'Add Schedule',
            actionAttrs: `data-action="add-schedule" data-date="${date}"`,
          })}

      ${SHOW_COZY_ROOM ? html`<div class="agenda__room">${pixelCozyRoom()}</div>` : ''}
    </section>
  `;
}
