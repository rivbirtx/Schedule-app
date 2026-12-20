/**
 * task-list.js
 * Panel "ALL TASKS" di dashboard: daftar semua tugas dengan pencarian, filter (status, kategori)
 * dan pengurutan (deadline, tanggal dibuat). Klik baris mana pun untuk membuka form edit.
 *
 * Filter disimpan di `ui.taskFilters` (app-state), diterapkan oleh task-service.filterAndSortTasks.
 */
import { html } from '../utils/dom-utils.js';
import { formatShortDate } from '../utils/date-utils.js';
import { STATUSES, CATEGORIES, TASK_SORTS, getCategory } from '../data/constants.js';
import { filterAndSortTasks, isOverdue, getChecklistProgress } from '../services/task-service.js';
import { emptyState } from './empty-state.js';
import { icon } from './icons.js';

function categoryBadge(categoryId) {
  const category = getCategory(categoryId);
  return html`<span class="px-badge tone-${category.color}">${category.id}</span>`;
}

const DIRECTION_LABELS = {
  due: { asc: 'Soonest first', desc: 'Latest first' },
  created: { asc: 'Oldest first', desc: 'Newest first' },
};

function selectOptions(items, value, allLabel) {
  return html`
    <option value="all" ${value === 'all' ? 'selected' : ''}>${allLabel}</option>
    ${items.map((item) => html`<option value="${item.id}" ${item.id === value ? 'selected' : ''}>${item.label ?? item.id}</option>`)}
  `;
}

function filterBar(filters, hasActiveFilters) {
  const directionLabel = DIRECTION_LABELS[filters.sort]?.[filters.direction] ?? DIRECTION_LABELS.due.asc;
  return html`
    <div class="filters" role="search" aria-label="Filter tasks">
      <label class="search-box">
        <span class="visually-hidden">Search tasks</span>
        ${icon('search', { size: 14 })}
        <input class="px-input search-box__input" type="search" placeholder="Search tasks..." value="${filters.query}" data-filter="query" data-focus-id="filter-query" autocomplete="off" />
      </label>
      <fieldset class="filter-group">
        <legend class="filter-group__title font-pixel">FILTER</legend>
        <select class="px-input px-select" aria-label="Filter by status" data-filter="status" data-focus-id="filter-status">
          ${selectOptions(STATUSES, filters.status, 'All Status')}
        </select>
        <select class="px-input px-select" aria-label="Filter by category" data-filter="category" data-focus-id="filter-category">
          ${selectOptions(CATEGORIES, filters.category, 'All Categories')}
        </select>
        <select class="px-input px-select" aria-label="Sort by" data-filter="sort" data-focus-id="filter-sort">
          ${TASK_SORTS.map((sort) => html`<option value="${sort.id}" ${sort.id === filters.sort ? 'selected' : ''}>${sort.label}</option>`)}
        </select>
        <button type="button" class="px-btn px-btn--ghost px-btn--sm filters__dir" data-action="toggle-sort-dir" data-focus-id="filter-dir" title="${directionLabel}" aria-label="Sort direction: ${directionLabel}. Activate to reverse.">
          ${icon(filters.direction === 'asc' ? 'arrow-up' : 'arrow-down', { size: 12 })} <span class="filters__dir-label">${directionLabel}</span>
        </button>
        ${hasActiveFilters ? html`<button type="button" class="px-btn px-btn--ghost px-btn--sm" data-action="clear-filters">${icon('x', { size: 10 })} Clear</button>` : ''}
      </fieldset>
    </div>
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

function taskRow(task, todayKey, openChecklists) {
  const done = task.status === 'done';
  const overdue = isOverdue(task, todayKey);
  const progress = getChecklistProgress(task);
  const hasChecklist = progress.total > 0;
  const open = hasChecklist && openChecklists.includes(task.id);
  return html`
    <li class="task-row ${done ? 'is-done' : ''}" data-id="${task.id}">
      <input type="checkbox" class="px-check" data-action="toggle-done" data-id="${task.id}" data-focus-id="check-${task.id}" ${done ? 'checked' : ''} aria-label="Mark ${task.title} as ${done ? 'not done' : 'done'}" />
      <button type="button" class="task-row__title" data-action="edit-task" data-id="${task.id}" data-focus-id="title-${task.id}">${task.title}</button>
      <span class="task-row__cat">${categoryBadge(task.category)}</span>
      <span class="task-row__due ${overdue ? 'is-overdue' : ''}">
        ${task.dueDate ? html`${icon('calendar', { size: 12 })} ${formatShortDate(task.dueDate)}${overdue ? html`<span class="visually-hidden"> (overdue)</span>` : ''}` : html`<span class="task-row__none">No deadline</span>`}
      </span>
      ${hasChecklist ? progressChip(task, progress, open) : ''}
      ${open ? checklist(task) : ''}
    </li>
  `;
}

export function taskList({ state, ui, ctx }) {
  const filters = ui.taskFilters;
  const hasActiveFilters = Boolean(filters.query.trim()) || filters.status !== 'all' || filters.category !== 'all';
  const tasks = filterAndSortTasks(state.tasks, filters);

  const empty = state.tasks.length === 0
    ? emptyState({ title: 'NO TASKS YET', message: 'Add your first schedule to get started.', icon: 'tasks', actionLabel: 'Add Schedule', actionAttrs: 'data-action="add-schedule"' })
    : emptyState({ title: 'NO MATCHES', message: 'No task matches the current search or filters.', icon: 'search', actionLabel: 'Clear filters', actionAttrs: 'data-action="clear-filters"' });

  return html`
    <section class="px-panel tasks-panel" aria-labelledby="tasks-title">
      <header class="px-panel__head">
        <h2 class="px-panel__title font-pixel" id="tasks-title">${icon('tasks', { size: 16, className: 'text-yellow' })} ALL TASKS</h2>
      </header>
      ${filterBar(filters, hasActiveFilters)}
      <p class="tasks-panel__count" role="status" aria-live="polite">Showing ${tasks.length} of ${state.tasks.length} ${state.tasks.length === 1 ? 'task' : 'tasks'}</p>
      ${tasks.length
        ? html`<ul class="task-list">${tasks.map((task) => taskRow(task, ctx.todayKey, ui.openChecklists))}</ul>`
        : empty}
    </section>
  `;
}
