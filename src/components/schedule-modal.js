/**
 * schedule-modal.js
 * SATU formulir untuk menambah/mengedit Task dan Event ("Add Schedule"). Semua kolom boleh kosong.
 *
 *   openScheduleModal({ date: '2026-10-22' })   -> tambah (tanggal awal terisi)
 *   openScheduleModal({ taskId })               -> edit tugas   (+ tombol Delete)
 *   openScheduleModal({ eventId })              -> edit event   (+ tombol Delete)
 *
 * Category adalah kolom teks dengan saran dari kategori yang sudah dibuat; mengetik nama baru membuat kategori
 * baru (pilihan warna muncul). Kategori yang tidak lagi dipakai tugas apa pun hilang otomatis.
 * Saat MENAMBAH, jenisnya ditentukan dari isi form: bila jam mulai/selesai diisi maka disimpan sebagai
 * Event, selain itu sebagai Task. Kolom yang hanya berlaku untuk satu jenis (Category + Subtasks untuk
 * Task, Color untuk Event) tampil/sembunyi otomatis lewat atribut data-kind pada <form>.
 * Aturan pengisian bawaan ada di features/schedule/schedule-input.js; validasi tetap di utils/validation.js.
 */
import { html, raw } from '../utils/dom-utils.js';
import { getTodayKey } from '../utils/date-utils.js';
import { EVENT_COLORS, CATEGORY_COLORS, LIMITS } from '../data/constants.js';
import { findCategory, nextCategoryColor } from '../services/category-service.js';
import { generateId } from '../utils/id-generator.js';
import { getState, addTask, editTask, addEvent, editEvent } from '../state/app-state.js';
import { buildScheduleInput, detectScheduleKind } from '../features/schedule/schedule-input.js';
import { openModal } from './modal.js';
import { deleteTaskFlow, deleteEventFlow } from './delete-flow.js';
import { showToast } from './toast.js';
import { icon } from './icons.js';

const COLOR_LABELS = { blue: 'Blue', pink: 'Pink', yellow: 'Yellow', purple: 'Purple', green: 'Green', cyan: 'Cyan' };
const FIELD_IDS = {
  title: 'schedule-title',
  date: 'schedule-date',
  dueDate: 'schedule-date',
  dueTime: 'schedule-due-time',
  startTime: 'schedule-start',
  endTime: 'schedule-end',
  category: 'schedule-category',
};

function subtaskRow(subtask) {
  return html`
    <li class="subtask-row" data-sub-id="${subtask.id}">
      <input type="checkbox" class="px-check" aria-label="Subtask done" ${subtask.done ? 'checked' : ''} data-sub-done />
      <input type="text" class="px-input" aria-label="Subtask title" maxlength="${LIMITS.SUBTASK_MAX}" placeholder="Subtask..." data-sub-title value="${subtask.title}" />
      <button type="button" class="icon-btn icon-btn--framed icon-btn--danger" data-modal-action="remove-subtask" aria-label="Remove subtask">${icon('x', { size: 10 })}</button>
    </li>
  `;
}

function field(id, label, control, attrs = '') {
  return html`
    <div class="field" ${raw(attrs)}>
      <label class="field__label" for="${id}">${label}</label>
      ${control}
      <p class="field__error" id="${id}-error" role="alert" hidden></p>
    </div>
  `;
}

function formMarkup(values, { heading, kind, showTimes, isEdit, categories }) {
  const defaultCategoryColor = nextCategoryColor(categories);
  return html`
    <form class="schedule-form" novalidate data-kind="${kind}">
      <header class="modal__head">
        <h2 class="modal__title font-pixel" id="schedule-modal-title">${heading}</h2>
        <button type="button" class="icon-btn icon-btn--framed" data-modal-close aria-label="Close">${icon('x', { size: 12 })}</button>
      </header>

      <div class="modal__body">
        ${field('schedule-title', 'Title', html`<input class="px-input" id="schedule-title" name="title" type="text" maxlength="${LIMITS.TITLE_MAX + 20}" autocomplete="off" value="${values.title}" />`)}
        ${field('schedule-date', 'Date', html`<input class="px-input" id="schedule-date" name="date" type="date" value="${values.date}" />`)}

        ${showTimes ? html`
          <div class="field-row">
            ${field('schedule-start', 'Start', html`<input class="px-input" id="schedule-start" name="startTime" type="time" value="${values.startTime}" />`)}
            ${field('schedule-end', 'End', html`<input class="px-input" id="schedule-end" name="endTime" type="time" value="${values.endTime}" />`)}
          </div>` : ''}

        ${field('schedule-due-time', 'Deadline time (optional)', html`<input class="px-input" id="schedule-due-time" name="dueTime" type="time" value="${values.dueTime}" />`, 'data-for="task"')}

        ${field('schedule-category', 'Category', html`
          <input class="px-input" id="schedule-category" name="category" type="text" list="schedule-category-list" maxlength="${LIMITS.CATEGORY_NAME_MAX}" autocomplete="off" value="${values.category}" />
          <datalist id="schedule-category-list">${categories.map((category) => html`<option value="${category.name}"></option>`)}</datalist>
          <div class="swatches cat-colors" data-cat-colors role="radiogroup" aria-label="Category color" hidden>
            ${CATEGORY_COLORS.map((color) => html`
              <label class="swatch tone-${color}" title="${color}">
                <input type="radio" name="categoryColor" value="${color}" ${color === defaultCategoryColor ? 'checked' : ''} aria-label="${color}" />
                <span class="swatch__box"></span>
              </label>`)}
          </div>`, 'data-for="task"')}

        <fieldset class="field field--fieldset" data-for="event">
          <legend class="field__label">Color</legend>
          <div class="swatches">
            ${EVENT_COLORS.map((color) => html`
              <label class="swatch tone-${color}" title="${COLOR_LABELS[color]}">
                <input type="radio" name="color" value="${color}" ${color === values.color ? 'checked' : ''} aria-label="${COLOR_LABELS[color]}" />
                <span class="swatch__box"></span>
              </label>`)}
          </div>
        </fieldset>

        ${field('schedule-description', 'Description', html`<textarea class="px-input px-textarea" id="schedule-description" name="description" rows="3" maxlength="${LIMITS.DESCRIPTION_MAX}">${values.description}</textarea>`)}

        <fieldset class="field field--fieldset" data-for="task">
          <legend class="field__label">Subtasks</legend>
          <ul class="subtask-list" data-subtask-list>${values.subtasks.map(subtaskRow)}</ul>
          <button type="button" class="subtask-add" data-modal-action="add-subtask">${icon('plus', { size: 10 })} Add subtask</button>
        </fieldset>
      </div>

      <footer class="modal__foot">
        ${isEdit ? html`<button type="button" class="px-btn px-btn--danger modal__foot-left" data-modal-action="delete">${icon('trash', { size: 12 })} Delete</button>` : ''}
        <button type="button" class="px-btn px-btn--ghost" data-modal-close>Cancel</button>
        <button type="submit" class="px-btn px-btn--yellow">Save</button>
      </footer>
    </form>
  `;
}

function readForm(form) {
  const data = new FormData(form);
  const subtasks = [...form.querySelectorAll('.subtask-row')].map((row) => ({
    id: row.dataset.subId || undefined,
    title: row.querySelector('[data-sub-title]').value,
    done: row.querySelector('[data-sub-done]').checked,
  }));
  return {
    title: data.get('title'),
    dueTime: data.get('dueTime') ?? '',
    date: data.get('date'),
    startTime: data.get('startTime') ?? '',
    endTime: data.get('endTime') ?? '',
    category: data.get('category'),
    categoryColor: data.get('categoryColor'),
    color: data.get('color'),
    description: data.get('description'),
    subtasks,
  };
}

function showErrors(form, errors) {
  form.querySelectorAll('.field__error').forEach((element) => {
    element.hidden = true;
    element.textContent = '';
  });
  let firstInvalid = null;
  Object.entries(errors).forEach(([name, message]) => {
    const id = FIELD_IDS[name] ?? 'schedule-title';
    const error = form.querySelector(`#${id}-error`);
    if (!error) return;
    error.textContent = message;
    error.hidden = false;
    const control = form.querySelector(`#${id}`);
    control?.setAttribute('aria-invalid', 'true');
    firstInvalid ??= control;
  });
  firstInvalid?.focus();
}

/**
 * @param {{taskId?: string, eventId?: string, date?: string, status?: string}} [options]
 */
export function openScheduleModal({ taskId = null, eventId = null, date = '', status = 'todo' } = {}) {
  const state = getState();
  const existingTask = taskId ? state.tasks.find((task) => task.id === taskId) : null;
  const existingEvent = eventId ? state.events.find((event) => event.id === eventId) : null;
  if ((taskId && !existingTask) || (eventId && !existingEvent)) {
    showToast({ type: 'error', message: `That ${taskId ? 'task' : 'event'} no longer exists.` });
    return null;
  }

  // Saat mengedit, jenis dikunci. Saat menambah, jenis mengikuti isi form (lihat data-kind).
  const lockedKind = existingTask ? 'task' : existingEvent ? 'event' : null;
  const base = { title: '', date, startTime: '', endTime: '', dueTime: '', category: '', color: EVENT_COLORS[0], description: '', subtasks: [] };
  const values = existingTask
    ? { ...base, title: existingTask.title, date: existingTask.dueDate, dueTime: existingTask.dueTime ?? '', category: existingTask.category, description: existingTask.description, subtasks: existingTask.subtasks }
    : existingEvent
      ? { ...base, title: existingEvent.title, date: existingEvent.date, startTime: existingEvent.startTime, endTime: existingEvent.endTime, color: existingEvent.color, description: existingEvent.notes }
      : base;

  const heading = existingTask ? 'EDIT TASK' : existingEvent ? 'EDIT EVENT' : 'ADD SCHEDULE';
  const modal = openModal({
    labelledBy: 'schedule-modal-title',
    initialFocus: '#schedule-title',
    content: formMarkup(values, { heading, kind: lockedKind ?? 'task', showTimes: lockedKind !== 'task', isEdit: Boolean(lockedKind), categories: state.categories }),
  });
  const form = modal.dialog.querySelector('form');

  // Menambah: begitu jam diisi, kolom khusus Event (Color) muncul dan kolom khusus Task (Category, Subtasks) disembunyikan.
  if (!lockedKind) {
    form.addEventListener('input', (event) => {
      if (event.target instanceof Element && event.target.matches('[name="startTime"], [name="endTime"]')) {
        form.dataset.kind = detectScheduleKind(readForm(form));
      }
    });
  }

  // Kategori baru (nama belum ada) -> tampilkan pilihan warnanya; kategori yang sudah ada memakai warnanya sendiri.
  const colorPicker = form.querySelector('[data-cat-colors]');
  const syncColorPicker = () => {
    const typed = form.elements.category.value.trim();
    colorPicker.hidden = !typed || Boolean(findCategory(getState().categories, typed));
  };
  form.elements.category.addEventListener('input', syncColorPicker);
  syncColorPicker();

  const addSubtaskRow = () => {
    const list = form.querySelector('[data-subtask-list]');
    if (list.children.length >= LIMITS.SUBTASKS_PER_TASK) {
      showToast({ type: 'info', message: `Maximum ${LIMITS.SUBTASKS_PER_TASK} subtasks per task.` });
      return;
    }
    list.insertAdjacentHTML('beforeend', subtaskRow({ id: generateId('sub'), title: '', done: false }).toString());
    list.lastElementChild.querySelector('[data-sub-title]').focus();
  };

  form.addEventListener('click', async (event) => {
    const button = event.target instanceof Element ? event.target.closest('[data-modal-action]') : null;
    if (!button) return;
    const action = button.dataset.modalAction;
    if (action === 'add-subtask') addSubtaskRow();
    if (action === 'remove-subtask') button.closest('.subtask-row').remove();
    if (action === 'delete') {
      const deleted = existingTask ? await deleteTaskFlow(existingTask.id) : await deleteEventFlow(existingEvent.id);
      if (deleted) modal.close(true);
    }
  });

  // Enter di kolom subtask menambah baris baru, bukan menyimpan seluruh formulir.
  form.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && event.target instanceof Element && event.target.matches('[data-sub-title]')) {
      event.preventDefault();
      if (event.target.value.trim()) addSubtaskRow();
    }
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const { kind, input } = buildScheduleInput(readForm(form), {
      kind: lockedKind,
      defaultDate: date || getTodayKey(),
      status: existingTask?.status ?? status,
    });

    let result;
    if (kind === 'task') result = existingTask ? editTask(existingTask.id, input) : addTask(input);
    else result = existingEvent ? editEvent(existingEvent.id, input) : addEvent(input);

    if (!result.ok) {
      showErrors(form, result.errors ?? { title: result.error ?? 'Could not save.' });
      return;
    }
    const noun = kind === 'task' ? 'Task' : 'Event';
    showToast({ type: 'success', message: `${noun} ${lockedKind ? 'updated' : 'added'}.` });
    if (result.overlaps?.length) {
      showToast({ type: 'info', message: 'Heads up: this overlaps with another event.', detail: result.overlaps.map((item) => item.title).join(', ') });
    }
    modal.close(true);
  });

  return modal;
}
