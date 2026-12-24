/**
 * notes-room.js
 * "Di dalam rak": layar penuh tempat catatan ditulis.
 *
 * Efek masuk: kotak ruangan dimulai TEPAT di posisi & ukuran rak di dashboard, lalu membesar
 * ke tengah layar (teknik FLIP: ukur posisi awal -> pasang transform -> lepas transform dengan transisi).
 * Efek keluar: kebalikannya, mengecil kembali ke rak. Saat tiba, rak di dashboard sudah berisi buku baru.
 *
 * Ruangan ini dikelola langsung (imperatif) dan berada di luar #page, jadi render ulang dashboard
 * (yang terjadi saat catatan tersimpan) tidak mengganggu kursor atau teks yang sedang diketik.
 *
 * Penyimpanan: otomatis. Ketikan disimpan 500 ms setelah berhenti, dan saat pindah catatan / keluar.
 * Catatan baru baru dibuat setelah ada isi, jadi membuka lalu keluar tanpa menulis tidak menyisakan catatan kosong.
 */
import { html, getFocusableElements } from '../utils/dom-utils.js';
import { LIMITS, NOTE_COLORS, NOTES_MAX } from '../data/constants.js';
import { getState, addNote, editNote, removeNote } from '../state/app-state.js';
import { hasOpenModal } from './modal.js';
import { confirmDialog } from './confirm-dialog.js';
import { showToast } from './toast.js';
import { icon } from './icons.js';

const ENTER_MS = 520;
const EXIT_MS = 420;
const AUTOSAVE_MS = 500;
const CARDS_PER_ROW = 3; // kartu per papan di dalam rak
const COLOR_LABELS = { yellow: 'Yellow', pink: 'Pink', cyan: 'Cyan', green: 'Green', purple: 'Purple', blue: 'Blue' };

let active = null; // hanya satu ruangan boleh terbuka

const prefersReducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

// ---- Posisi rak di dashboard (titik awal/akhir animasi) --------------------------------------

function shelfRect() {
  const element = document.querySelector('.notes .shelf');
  if (!element) return null;
  const rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0 ? rect : null;
}

/** transform CSS yang membuat `scene` tampak persis menimpa `target`. */
function transformOnto(scene, target) {
  const box = scene.getBoundingClientRect();
  const dx = target.left + target.width / 2 - (box.left + box.width / 2);
  const dy = target.top + target.height / 2 - (box.top + box.height / 2);
  return `translate(${dx}px, ${dy}px) scale(${target.width / box.width}, ${target.height / box.height})`;
}

// ---- Markup -------------------------------------------------------------------------------------

function cardsShelf(notes, selectedId) {
  const chunks = [];
  const items = [...notes.map((note) => ({ note })), ...(notes.length < NOTES_MAX ? [{ add: true }] : [])];
  for (let i = 0; i < items.length; i += CARDS_PER_ROW) chunks.push(items.slice(i, i + CARDS_PER_ROW));
  while (chunks.length < 3) chunks.push([]); // rak selalu punya minimal 3 papan
  return chunks.map((row) => html`
    <div class="room__row">
      <div class="room__cards">
        ${row.map((item) => item.add
          ? html`<button type="button" class="rnote rnote--add" data-room-new aria-label="New note">${icon('plus', { size: 14 })}<span>NEW</span></button>`
          : html`
            <button type="button" class="rnote tone-${item.note.color} ${item.note.id === selectedId ? 'is-selected' : ''}"
              data-room-select="${item.note.id}" aria-pressed="${item.note.id === selectedId}">
              <span class="rnote__title">${item.note.title}</span>
            </button>`)}
      </div>
      <div class="room__plank"></div>
    </div>`);
}

function roomMarkup() {
  return html`
    <div class="room__scene" data-room-scene>
      <div class="room__inner">
        <header class="room__head">
          <h2 class="room__title font-pixel" id="room-title">INSIDE THE SHELF</h2>
          <span class="room__status" data-room-status role="status" aria-live="polite"></span>
          <button type="button" class="px-btn px-btn--sm px-btn--yellow" data-room-exit>${icon('x', { size: 10 })} EXIT</button>
        </header>
        <div class="room__body">
          <section class="room__shelf" aria-label="Your notes" data-room-shelf></section>
          <section class="room__pad" aria-label="Write a note">
            <label class="visually-hidden" for="room-note-title">Title</label>
            <input class="room__input" id="room-note-title" type="text" maxlength="${LIMITS.NOTE_TITLE_MAX}"
              placeholder="Title" autocomplete="off" data-room-title />
            <label class="visually-hidden" for="room-note-body">Note</label>
            <textarea class="room__text" id="room-note-body" maxlength="${LIMITS.NOTE_BODY_MAX}"
              placeholder="Write your note here..." data-room-body></textarea>
            <div class="room__pad-foot">
              <fieldset class="room__colors">
                <legend class="visually-hidden">Book color</legend>
                ${NOTE_COLORS.map((color) => html`
                  <label class="swatch tone-${color}" title="${COLOR_LABELS[color]}">
                    <input type="radio" name="room-color" value="${color}" aria-label="${COLOR_LABELS[color]}" ${color === NOTE_COLORS[0] ? 'checked' : ''} />
                    <span class="swatch__box"></span>
                  </label>`)}
              </fieldset>
              <span class="room__count" data-room-count aria-hidden="true"></span>
              <button type="button" class="px-btn px-btn--sm px-btn--danger" data-room-delete>${icon('trash', { size: 10 })} DELETE</button>
            </div>
          </section>
        </div>
      </div>
    </div>`;
}

// ---- Membuka ruangan ---------------------------------------------------------------------------

/**
 * @param {{noteId?: string|null}} options catatan yang langsung dibuka (null = catatan kosong baru)
 */
export function openNotesRoom({ noteId = null } = {}) {
  if (active) return;

  const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const root = document.createElement('div');
  root.className = 'room';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-labelledby', 'room-title');
  root.innerHTML = roomMarkup().toString();
  document.body.append(root);
  document.body.classList.add('room-open');

  const scene = root.querySelector('[data-room-scene]');
  const $ = (selector) => root.querySelector(selector);
  const titleInput = $('[data-room-title]');
  const bodyInput = $('[data-room-body]');
  const status = $('[data-room-status]');
  const count = $('[data-room-count]');
  const deleteButton = $('[data-room-delete]');

  let currentId = getState().notes.some((note) => note.id === noteId) ? noteId : null;
  let timer = null;
  let closing = false;

  const selectedColor = () => root.querySelector('input[name="room-color"]:checked')?.value ?? NOTE_COLORS[0];
  const setColor = (color) => {
    const input = root.querySelector(`input[name="room-color"][value="${color}"]`);
    if (input) input.checked = true;
  };
  const setStatus = (text) => { status.textContent = text; };
  const updateCount = () => { count.textContent = `${bodyInput.value.length}/${LIMITS.NOTE_BODY_MAX}`; };

  function renderShelf() {
    $('[data-room-shelf]').innerHTML = cardsShelf(getState().notes, currentId).map(String).join('');
    deleteButton.disabled = !currentId && !titleInput.value && !bodyInput.value;
  }

  /** Isi formulir dari catatan `id` (null = kosong). */
  function loadNote(id) {
    const note = getState().notes.find((item) => item.id === id) ?? null;
    currentId = note?.id ?? null;
    titleInput.value = note?.title ?? '';
    bodyInput.value = note?.body ?? '';
    setColor(note?.color ?? NOTE_COLORS[0]);
    setStatus(note ? 'SAVED' : '');
    updateCount();
    renderShelf();
  }

  /** Simpan isi formulir. Mengembalikan false bila gagal (mis. rak penuh). */
  function save() {
    clearTimeout(timer);
    timer = null;
    const input = { title: titleInput.value, body: bodyInput.value, color: selectedColor() };
    if (!currentId && !input.title.trim() && !input.body.trim()) return true; // tidak ada yang perlu disimpan

    const result = currentId ? editNote(currentId, input) : addNote(input);
    if (!result.ok) {
      if (result.error) showToast({ type: 'error', message: result.error });
      setStatus('NOT SAVED');
      return false;
    }
    currentId = result.note.id;
    setStatus('SAVED');
    renderShelf();
    return true;
  }

  function scheduleSave() {
    setStatus('SAVING...');
    clearTimeout(timer);
    timer = setTimeout(save, AUTOSAVE_MS);
    deleteButton.disabled = false;
  }

  // ---- Interaksi di dalam ruangan -----------------------------------------------------------
  titleInput.addEventListener('input', scheduleSave);
  bodyInput.addEventListener('input', () => { updateCount(); scheduleSave(); });
  root.querySelectorAll('input[name="room-color"]').forEach((input) => input.addEventListener('change', () => {
    if (currentId || titleInput.value.trim() || bodyInput.value.trim()) scheduleSave();
  }));

  root.addEventListener('click', async (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    if (target.closest('[data-room-exit]')) { exit(); return; }
    if (target.closest('[data-room-new]')) {
      if (save()) { loadNote(null); titleInput.focus(); }
      return;
    }
    const select = target.closest('[data-room-select]');
    if (select) {
      if (save()) { loadNote(select.dataset.roomSelect); }
      return;
    }
    if (target.closest('[data-room-delete]')) {
      if (!currentId) { loadNote(null); return; } // draf belum tersimpan: cukup dikosongkan
      const note = getState().notes.find((item) => item.id === currentId);
      clearTimeout(timer);
      const confirmed = await confirmDialog({ title: 'DELETE NOTE?', message: `"${note?.title ?? 'This note'}" will be removed from the shelf.` });
      if (!confirmed) return;
      removeNote(currentId);
      showToast({ type: 'success', message: 'Note deleted.' });
      loadNote(null);
      titleInput.focus();
    }
  });

  root.addEventListener('keydown', (event) => {
    if (hasOpenModal()) return; // dialog konfirmasi punya penanganan sendiri
    if (event.key === 'Escape') {
      event.preventDefault();
      exit();
      return;
    }
    if (event.key !== 'Tab') return;
    const focusable = getFocusableElements(root);
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });

  // ---- Animasi masuk -------------------------------------------------------------------------
  loadNote(currentId);

  const from = shelfRect();
  const animate = from && !prefersReducedMotion();
  if (animate) {
    scene.style.transition = 'none';
    scene.style.transform = transformOnto(scene, from);
    root.classList.add('is-entering');
    void scene.offsetWidth; // paksa browser mencatat posisi awal sebelum transisi dimulai
    scene.style.transition = '';
    scene.style.transform = '';
  }
  requestAnimationFrame(() => root.classList.add('is-open'));
  const focusTarget = () => (currentId ? bodyInput : titleInput).focus({ preventScroll: true });
  setTimeout(focusTarget, animate ? ENTER_MS : 0);

  // ---- Animasi keluar ------------------------------------------------------------------------
  function exit() {
    if (closing) return;
    if (!save()) {
      // Gagal menyimpan (mis. rak penuh): jangan buang tulisan diam-diam.
      showToast({ type: 'error', message: 'Could not save this note, so the shelf stays open.' });
      return;
    }
    closing = true;
    root.classList.remove('is-open');
    root.classList.add('is-leaving');

    const target = shelfRect(); // dashboard sudah dirender ulang: ukur lagi
    const done = () => {
      root.remove();
      document.body.classList.remove('room-open');
      active = null;
      const back = document.querySelector('[data-focus-id="notes-open"]');
      (back ?? opener)?.focus?.({ preventScroll: true });
    };
    if (!target || prefersReducedMotion()) { done(); return; }
    scene.style.transform = transformOnto(scene, target);
    setTimeout(done, EXIT_MS + 40);
  }

  active = { exit };
}
