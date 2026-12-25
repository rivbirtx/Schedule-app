/**
 * task-list.js
 * Panel "ALL TASKS" di dashboard: daftar semua tugas, dengan kotak pencarian (task-service.searchTasks)
 * dan diurutkan berdasarkan deadline terdekat (task-service.sortTasks). Klik baris mana pun untuk membuka form edit.
 */
import { html } from '../utils/dom-utils.js';
import { formatShortDate } from '../utils/date-utils.js';
import { findCategory } from '../services/category-service.js';
import { sortTasks, searchTasks, getTaskStatus, getChecklistProgress } from '../services/task-service.js';
import { getEventStatus } from '../services/event-service.js';
import { statusBadge } from './status-badge.js';
import { emptyState } from './empty-state.js';
import { icon } from './icons.js';

/** Badge kategori; tugas tanpa kategori tidak menampilkan badge. */
function categoryBadge(categories, name) {
  const category = findCategory(categories, name);
  return category ? html`<span class="px-badge tone-${category.color}">${category.name}</span>` : '';
}

const deleteButton = (action, id, title) => html`
  <button type="button" class="task-row__delete" data-action="${action}" data-id="${id}" data-focus-id="delete-${id}" aria-label="Delete ${title}">
    ${icon('trash', { size: 12 })} DELETE
  </button>`;

/** Event yang waktunya sudah lewat: tampil di All Tasks supaya bisa dibersihkan. */
function lateEventRow(event) {
  return html`
    <li class="task-row task-row--event is-late">
      <span class="task-row__event-icon">${icon('clock', { size: 14 })}</span>
      <button type="button" class="task-row__title" data-action="edit-event" data-id="${event.id}" data-focus-id="title-${event.id}">${event.title}</button>
      <span class="task-row__cat">${statusBadge({ id: 'late' })}</span>
      <span class="task-row__due">${formatShortDate(event.date)} · ${event.endTime}</span>
      ${deleteButton('delete-event', event.id, event.title)}
    </li>
  `;
}

/** Chip progres "2/5" + bar mini. Klik untuk membuka/menutup daftar subtask. */
function progressChip(task, progress, open) {
  return html`
    <button type="button" class="task-row__progress ${progress.done === progress.total ? 'is-complete' : ''}" data-action="toggle-checklist" data-id="${task.id}" data-focus-id="checklist-${task.id}" aria-expanded="${open ? 'true' : 'false'}" aria-controls="checklist-${task.id}" aria-label="Checklist: ${progress.done} of ${progress.total} subtasks done. ${open ? 'Hide' : 'Show'} subtasks.">
      ${icon(open ? 'arrow-up' : 'arrow-down', { size: 10 })}
      <span class="task-row__progress-count">${progress.done}/${progress.total}</span>
      <span class="task-row__bar" aria-hidden="true"><span class="task-row__bar-fill" style="width:${progress.percent}%"></span></span>
    </button>
  `;
}

function checklist(task) {
  return html`
    <ul class="task-row__checklist" id="checklist-${task.id}" aria-label="Subtasks of ${task.title}">
      ${task.subtasks.map((subtask) => html`
        <li class="task-row__sub ${subtask.done ? 'is-done' : ''}">
          <label class="task-row__sub-label">
            <input type="checkbox" class="px-check" data-action="toggle-subtask" data-id="${task.id}" data-sub-id="${subtask.id}" data-focus-id="sub-${subtask.id}" ${subtask.done ? 'checked' : ''} />
            <span>${subtask.title}</span>
          </label>
        </li>`)}
    </ul>
  `;
}

function taskRow(task, ctx, openChecklists, categories) {
  const done = task.status === 'done';
  const time = getTaskStatus(task, ctx);
  const overdue = time.id === 'late';
  const progress = getChecklistProgress(task);
  const hasChecklist = progress.total > 0;
  const open = hasChecklist && openChecklists.includes(task.id);
  return html`
    <li class="task-row ${done ? 'is-done' : ''} ${overdue ? 'is-late' : ''}" data-id="${task.id}">
      <input type="checkbox" class="px-check" data-action="toggle-done" data-id="${task.id}" data-focus-id="check-${task.id}" ${done ? 'checked' : ''} aria-label="Mark ${task.title} as ${done ? 'not done' : 'done'}" />
      <button type="button" class="task-row__title" data-action="edit-task" data-id="${task.id}" data-focus-id="title-${task.id}">${task.title}</button>
      <span class="task-row__cat">${categoryBadge(categories, task.category)}</span>
      <span class="task-row__due ${overdue ? 'is-overdue' : ''}">
        ${task.dueDate ? html`${icon('calendar', { size: 12 })} ${formatShortDate(task.dueDate)}${task.dueTime ? ` · ${task.dueTime}` : ''}${overdue ? html`<span class="visually-hidden"> (overdue)</span>` : ''}` : html`<span class="task-row__none">No deadline</span>`}
      </span>
      ${hasChecklist ? progressChip(task, progress, open) : ''}
      ${time.id === 'soon' ? html`<span class="task-row__end">${statusBadge(time)}</span>` : ''}
      ${done || overdue ? html`<span class="task-row__end">${overdue ? statusBadge({ id: 'late' }) : html`<span class="status-badge status-badge--done">${icon('check', { size: 10 })} DONE</span>`}${deleteButton('delete-task', task.id, task.title)}</span>` : ''}
      ${open ? checklist(task) : ''}
    </li>
  `;
}

export function taskList({ state, ui, ctx }) {
  const query = ui.taskSearch ?? '';
  const tasks = searchTasks(sortTasks(state.tasks), query);

  const needle = query.trim().toLowerCase();
  const lateEvents = state.events
    .filter((event) => getEventStatus(event, ctx).id === 'late' && event.title.toLowerCase().includes(needle))
    .sort((a, b) => `${b.date} ${b.endTime}`.localeCompare(`${a.date} ${a.endTime}`));

  const empty = state.tasks.length === 0 && !needle
    ? emptyState({ title: 'NO TASKS YET', message: 'Use the + button in Today Schedule to add your first schedule.', icon: 'tasks' })
    : emptyState({ title: 'NO MATCHES', message: 'No task matches your search.', icon: 'search' });

  return html`
    <section class="px-panel tasks-panel" aria-labelledby="tasks-title">
      <header class="px-panel__head">
        <h2 class="px-panel__title font-pixel" id="tasks-title">${icon('tasks', { size: 16, className: 'text-yellow' })} ALL TASKS</h2>
      </header>
      <label class="search-box" role="search">
        <span class="visually-hidden">Search tasks</span>
        ${icon('search', { size: 14 })}
        <input class="px-input search-box__input" type="search" placeholder="Search tasks..." value="${query}" data-task-search data-focus-id="task-search" autocomplete="off" />
      </label>
      ${tasks.length + lateEvents.length
        ? html`<ul class="task-list" data-scroll-key="tasks">
            ${tasks.map((task) => taskRow(task, ctx, ui.openChecklists, state.categories))}
            ${lateEvents.map(lateEventRow)}
          </ul>`
        : empty}
    </section>
  `;
}
