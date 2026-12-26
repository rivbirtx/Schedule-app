/**
 * book-room.js
 * Layar penuh Book, dengan tiga halaman:
 *   1. rak        : semua buku
 *   2. daftar isi : sub topik dari satu buku
 *   3. materi     : isi satu sub topik (tulisan, subjudul, foto, file)
 *
 * Dikelola langsung (imperatif) dan berada di luar #page, jadi render ulang dashboard tidak mengganggu ketikan.
 * Penyimpanan otomatis: ketikan disimpan 400 ms setelah berhenti, dan sebelum pindah halaman / keluar.
 */
import { html, getFocusableElements } from '../utils/dom-utils.js';
import { LIMITS, NOTE_COLORS, BOOKS_MAX } from '../data/constants.js';
import * as app from '../state/app-state.js';
import { assetIdsOf } from '../services/book-service.js';
import { saveAsset, loadAsset, deleteAssets, shrinkImage } from '../services/asset-store.js';
import { generateId } from '../utils/id-generator.js';
import { hasOpenModal, openModal } from './modal.js';
import { confirmDialog } from './confirm-dialog.js';
import { showToast } from './toast.js';
import { icon } from './icons.js';

const SAVE_MS = 400;
const COLOR_LABELS = { yellow: 'Kuning', pink: 'Merah muda', cyan: 'Cyan', green: 'Hijau', purple: 'Ungu', blue: 'Biru' };

let active = null; // hanya satu layar boleh terbuka
const closedSections = new Set(); // id subjudul yang sedang ditutup (kembali terbuka setelah reload)

const error = (message) => showToast({ type: 'error', message });

// ---- Markup ------------------------------------------------------------------------------------

const shelfPage = (books) => html`
  <div class="reader__page">
    <p class="reader__hint">Satu buku untuk satu mata pelajaran.</p>
    <div class="reader__grid">
      ${books.map((book) => html`
        <button type="button" class="cover tone-${book.color}" data-r-open-book="${book.id}">
          <span class="cover__title">${book.title}</span>
          <span class="cover__meta">${book.chapters.length} sub topik</span>
        </button>`)}
      ${books.length < BOOKS_MAX
        ? html`<button type="button" class="cover cover--add" data-r-new-book>${icon('plus', { size: 16 })}<span>BUKU BARU</span></button>`
        : ''}
    </div>
  </div>`;

const tocPage = (book) => html`
  <div class="reader__page reader__paper">
    <div class="reader__titlebar">
      <label class="visually-hidden" for="book-title">Nama pelajaran</label>
      <input id="book-title" class="reader__title-input" data-r-book-title value="${book.title}"
        maxlength="${LIMITS.BOOK_TITLE_MAX}" autocomplete="off" />
      <div class="reader__colors" role="group" aria-label="Warna buku">
        ${NOTE_COLORS.map((color) => html`
          <button type="button" class="reader__color tone-${color}" data-r-color="${color}"
            aria-label="${COLOR_LABELS[color]}" aria-pressed="${color === book.color}"></button>`)}
      </div>
    </div>

    <h3 class="reader__heading font-pixel">DAFTAR ISI</h3>
    ${book.chapters.length === 0 ? html`<p class="reader__empty">Belum ada sub topik. Tambahkan di bawah.</p>` : ''}
    <ol class="toc">
      ${book.chapters.map((chapter, index) => html`
        <li>
          <button type="button" class="toc__item" data-r-open-chapter="${chapter.id}">
            <span class="toc__number">${index + 1}.</span>
            <span class="toc__title">${chapter.title}</span>
            <span class="toc__dots" aria-hidden="true"></span>
            <span aria-hidden="true">&rsaquo;</span>
          </button>
        </li>`)}
    </ol>

    <form class="toc__add" data-r-add-chapter>
      <label class="visually-hidden" for="chapter-new">Judul sub topik baru</label>
      <input id="chapter-new" class="reader__field" maxlength="${LIMITS.CHAPTER_TITLE_MAX}"
        placeholder="Judul sub topik baru..." autocomplete="off" />
      <button type="submit" class="px-btn px-btn--sm px-btn--yellow">${icon('plus', { size: 10 })} TAMBAH</button>
    </form>

    <div class="reader__danger">
      <button type="button" class="px-btn px-btn--sm px-btn--danger" data-r-delete-book>${icon('trash', { size: 10 })} HAPUS BUKU</button>
    </div>
  </div>`;

function blockMarkup(block, index, total) {
  const tools = html`
    <div class="block__tools">
      <button type="button" data-r-move="-1" aria-label="Naikkan" title="Naikkan" ${index === 0 ? 'disabled' : ''}>&uarr;</button>
      <button type="button" data-r-move="1" aria-label="Turunkan" title="Turunkan" ${index === total - 1 ? 'disabled' : ''}>&darr;</button>
      <button type="button" data-r-delete-block aria-label="Hapus bagian ini" title="Hapus">&times;</button>
    </div>`;
  let content;
  if (block.type === 'heading') {
    content = html`
      <div class="block__section">
        <button type="button" class="block__toggle" data-r-toggle>${icon('chevron-right', { size: 12 })}</button>
        <input class="block__heading" data-r-text value="${block.text}" maxlength="${LIMITS.BLOCK_TEXT_MAX}"
          placeholder="Subjudul" aria-label="Subjudul" autocomplete="off" />
      </div>`;
  } else if (block.type === 'text') {
    content = html`<textarea class="block__text" data-r-text rows="2" maxlength="${LIMITS.BLOCK_TEXT_MAX}"
      placeholder="Tulis materi di sini..." aria-label="Tulisan">${block.text}</textarea>`;
  } else if (block.type === 'image') {
    content = html`
      <figure class="block__figure">
        <button type="button" class="block__photo" data-r-zoom aria-label="Perbesar foto"><img data-asset="${block.assetId}" alt="${block.text || block.name}" /></button>
        <input class="block__caption" data-r-text value="${block.text}" maxlength="${LIMITS.BLOCK_TEXT_MAX}"
          placeholder="Keterangan foto (opsional)" aria-label="Keterangan foto" autocomplete="off" />
      </figure>`;
  } else {
    content = html`<a class="block__file" data-asset="${block.assetId}" download="${block.name}">&#128206; <span>${block.name}</span></a>`;
  }
  // Baris baru pertama di dalam <textarea> dibuang browser; markup di atas tidak menambah spasi ke isinya.
  return html`<div class="block" data-block-id="${block.id}">${content}${tools}</div>`;
}

const chapterPage = (book, chapter) => {
  const index = book.chapters.indexOf(chapter);
  const previous = book.chapters[index - 1];
  const next = book.chapters[index + 1];
  return html`
    <article class="reader__page reader__paper">
      <div class="reader__titlebar">
        <span class="toc__number">${index + 1}.</span>
        <label class="visually-hidden" for="chapter-title">Judul sub topik</label>
        <input id="chapter-title" class="reader__title-input" data-r-chapter-title value="${chapter.title}"
          maxlength="${LIMITS.CHAPTER_TITLE_MAX}" autocomplete="off" />
        <button type="button" class="px-btn px-btn--sm px-btn--danger" data-r-delete-chapter>${icon('trash', { size: 10 })} HAPUS</button>
      </div>

      ${chapter.blocks.some((block) => block.type === 'heading')
        ? html`<div class="reader__fold">
            <button type="button" class="px-btn px-btn--sm px-btn--yellow" data-r-fold="close">TUTUP SEMUA</button>
            <button type="button" class="px-btn px-btn--sm px-btn--yellow" data-r-fold="open">BUKA SEMUA</button>
          </div>`
        : ''}

      <div class="blocks">
        ${chapter.blocks.length === 0 ? html`<p class="reader__empty">Materi masih kosong. Tambahkan tulisan, foto, atau file.</p>` : ''}
        ${chapter.blocks.map((block, i) => blockMarkup(block, i, chapter.blocks.length))}
      </div>

      <div class="reader__toolbar" role="group" aria-label="Tambah isi materi">
        <button type="button" class="px-btn px-btn--sm px-btn--yellow" data-r-add="text">+ TULISAN</button>
        <button type="button" class="px-btn px-btn--sm px-btn--yellow" data-r-add="heading">+ SUBJUDUL</button>
        <label class="px-btn px-btn--sm px-btn--yellow reader__upload">+ FOTO
          <input type="file" accept="image/*" multiple class="visually-hidden" data-r-upload="image" /></label>
        <label class="px-btn px-btn--sm px-btn--yellow reader__upload">+ FILE
          <input type="file" multiple class="visually-hidden" data-r-upload="file" /></label>
      </div>

      <nav class="reader__pager" aria-label="Pindah sub topik">
        ${previous ? html`<button type="button" data-r-open-chapter="${previous.id}">&lsaquo; ${previous.title}</button>` : html`<span></span>`}
        ${next ? html`<button type="button" data-r-open-chapter="${next.id}">${next.title} &rsaquo;</button>` : ''}
      </nav>
    </article>`;
};

// ---- Layar penuh -------------------------------------------------------------------------------

/** @param {{bookId?: string|null, createNew?: boolean}} options */
export function openBookRoom({ bookId = null, createNew = false } = {}) {
  if (active) return;

  const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const root = document.createElement('div');
  root.className = 'reader';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-labelledby', 'reader-title');
  root.innerHTML = html`
    <header class="reader__head">
      <button type="button" class="px-btn px-btn--sm px-btn--ghost" data-r-back></button>
      <h2 class="reader__name font-pixel" id="reader-title"></h2>
      <span class="reader__status" role="status" aria-live="polite" data-r-status></span>
      <button type="button" class="px-btn px-btn--sm px-btn--yellow" data-r-exit>${icon('x', { size: 10 })} KELUAR</button>
    </header>
    <div class="reader__body" data-r-body></div>`.toString();
  document.body.append(root);
  document.body.classList.add('reader-open');

  const $ = (selector) => root.querySelector(selector);
  const body = $('[data-r-body]');
  const status = $('[data-r-status]');

  const view = { bookId, chapterId: null };
  const pending = new Map(); // kunci -> fungsi simpan yang belum dijalankan
  let timer = null;
  let objectUrls = [];

  const currentBook = () => app.getState().books.find((book) => book.id === view.bookId) ?? null;
  const currentChapter = () => currentBook()?.chapters.find((chapter) => chapter.id === view.chapterId) ?? null;

  // ---- Simpan otomatis -----------------------------------------------------------------------
  const showSaved = () => { status.textContent = app.isStorageAvailable() ? 'TERSIMPAN' : 'BELUM TERSIMPAN'; };

  function flush() {
    clearTimeout(timer);
    if (pending.size === 0) return;
    pending.forEach((save) => save());
    pending.clear();
    showSaved();
  }

  function queue(key, save) {
    pending.set(key, save);
    status.textContent = 'MENYIMPAN...';
    clearTimeout(timer);
    timer = setTimeout(flush, SAVE_MS);
  }

  /** Jalankan action; tampilkan pesan bila gagal. */
  function act(result) {
    if (!result.ok) error(result.error);
    else showSaved();
    return result;
  }

  // ---- Render --------------------------------------------------------------------------------
  function autosize(textarea) {
    textarea.style.height = 'auto';
    textarea.style.height = `${textarea.scrollHeight + 2}px`;
  }

  /** Sembunyikan isi di bawah subjudul yang ditutup, sampai subjudul berikutnya. */
  function applySections() {
    let closed = false;
    body.querySelectorAll('[data-block-id]').forEach((element) => {
      const toggle = element.querySelector('[data-r-toggle]');
      if (!toggle) {
        element.hidden = closed;
        return;
      }
      closed = closedSections.has(element.dataset.blockId);
      const label = closed ? 'Buka sub topik' : 'Tutup sub topik';
      toggle.setAttribute('aria-expanded', String(!closed));
      toggle.setAttribute('aria-label', label);
      toggle.title = label;
    });
    // Tinggi textarea baru bisa dihitung saat terlihat.
    body.querySelectorAll('[data-block-id]:not([hidden]) textarea').forEach(autosize);
  }

  /** Buka bagian yang memuat blok ini, agar blok yang baru ditambah/dipindah tidak tersembunyi. */
  function reveal(blockId) {
    const blocks = currentChapter()?.blocks ?? [];
    const from = blocks.findIndex((block) => block.id === blockId);
    for (let i = from; i >= 0; i -= 1) {
      if (blocks[i].type === 'heading') {
        closedSections.delete(blocks[i].id);
        return;
      }
    }
  }

  async function fillAssets() {
    await Promise.all([...body.querySelectorAll('[data-asset]')].map(async (element) => {
      const blob = await loadAsset(element.dataset.asset).catch(() => null);
      if (!element.isConnected) return;
      if (!blob) {
        element.closest('.block').classList.add('is-missing');
        return;
      }
      const url = URL.createObjectURL(blob);
      objectUrls.push(url);
      if (element.tagName === 'IMG') element.src = url;
      else element.href = url;
    }));
  }

  function render({ keepScroll = false, focus = null } = {}) {
    const scroll = body.scrollTop;
    objectUrls.forEach((url) => URL.revokeObjectURL(url));
    objectUrls = [];

    const book = currentBook();
    if (!book) view.bookId = null;
    const chapter = currentChapter();
    if (!chapter) view.chapterId = null;

    body.innerHTML = (!book ? shelfPage(app.getState().books) : chapter ? chapterPage(book, chapter) : tocPage(book)).toString();
    $('#reader-title').textContent = book ? book.title : 'RAK BUKU';
    const back = $('[data-r-back]');
    back.hidden = !book;
    back.textContent = chapter ? '‹ DAFTAR ISI' : '‹ RAK BUKU';
    applySections();
    body.scrollTop = keepScroll ? scroll : 0;
    fillAssets();
    const target = (focus && body.querySelector(focus)) || $('[data-r-exit]');
    target.focus({ preventScroll: keepScroll });
  }

  function go(nextBookId, nextChapterId = null) {
    flush();
    view.bookId = nextBookId;
    view.chapterId = nextChapterId;
    status.textContent = '';
    render();
  }

  function newBook() {
    const result = act(app.addBook({}));
    if (!result.ok) return;
    go(result.book.id);
    $('[data-r-book-title]').select();
    $('[data-r-book-title]').focus();
  }

  // ---- Foto & file ---------------------------------------------------------------------------
  async function addFiles(files, type) {
    const target = { bookId: view.bookId, chapterId: view.chapterId };
    if (!target.chapterId) return;
    flush();
    status.textContent = 'MENYIMPAN...';
    for (const file of files) {
      try {
        if (file.size > LIMITS.FILE_BYTES_MAX) {
          error(`"${file.name}" lebih dari ${LIMITS.FILE_BYTES_MAX / 1024 / 1024} MB.`);
          continue;
        }
        const blob = type === 'image' ? await shrinkImage(file) : file;
        const assetId = generateId('asset');
        await saveAsset(assetId, blob);
        const result = act(app.addBlock(target.bookId, target.chapterId, { type, assetId, name: file.name }));
        if (!result.ok) deleteAssets([assetId]);
        else reveal(result.block.id);
      } catch {
        error(type === 'image'
          ? `Foto "${file.name}" tidak bisa disimpan. Coba format JPG atau PNG.`
          : `File "${file.name}" tidak bisa disimpan.`);
      }
    }
    showSaved();
    if (root.isConnected && view.chapterId === target.chapterId) render({ keepScroll: true });
  }

  function zoom(image) {
    if (!image.src) return;
    openModal({
      labelledBy: 'zoom-title',
      content: html`
        <header class="modal__head">
          <h2 class="modal__title font-pixel" id="zoom-title">FOTO</h2>
          <button type="button" class="icon-btn icon-btn--framed" data-modal-close aria-label="Tutup">${icon('x', { size: 12 })}</button>
        </header>
        <div class="modal__body"><img class="reader__zoom" src="${image.src}" alt="${image.alt}" /></div>`,
    });
  }

  // ---- Hapus ---------------------------------------------------------------------------------
  async function confirmDelete(title, message) {
    return confirmDialog({ title, message, confirmLabel: 'Hapus' });
  }

  async function removeCurrentBook() {
    flush();
    const book = currentBook();
    if (!await confirmDelete('HAPUS BUKU?', `Buku "${book.title}" beserta semua materinya akan dihapus.`)) return;
    if (act(app.removeBook(book.id)).ok) deleteAssets(assetIdsOf(book));
    go(null);
  }

  async function removeCurrentChapter() {
    flush();
    const chapter = currentChapter();
    if (!await confirmDelete('HAPUS SUB TOPIK?', `"${chapter.title}" beserta isinya akan dihapus.`)) return;
    if (act(app.removeChapter(view.bookId, chapter.id)).ok) deleteAssets(assetIdsOf(chapter));
    go(view.bookId);
  }

  async function removeBlock(blockId) {
    flush();
    const block = currentChapter()?.blocks.find((item) => item.id === blockId);
    if (!block) return;
    const hasContent = block.assetId || block.text.trim();
    if (hasContent && !await confirmDelete('HAPUS BAGIAN?', 'Bagian materi ini akan dihapus.')) return;
    if (act(app.removeBlock(view.bookId, view.chapterId, blockId)).ok) deleteAssets(assetIdsOf(block));
    render({ keepScroll: true });
  }

  // ---- Interaksi -----------------------------------------------------------------------------
  root.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target.closest('button') : null;
    if (!target) return;
    const data = target.dataset;
    const blockId = target.closest('[data-block-id]')?.dataset.blockId;

    if ('rExit' in data) exit();
    else if ('rBack' in data) go(view.chapterId ? view.bookId : null);
    else if ('rNewBook' in data) newBook();
    else if (data.rOpenBook) go(data.rOpenBook);
    else if (data.rOpenChapter) go(view.bookId, data.rOpenChapter);
    else if ('rToggle' in data) {
      if (!closedSections.delete(blockId)) closedSections.add(blockId);
      applySections();
    } else if (data.rFold) {
      currentChapter().blocks.filter((block) => block.type === 'heading').forEach((block) => {
        if (data.rFold === 'close') closedSections.add(block.id);
        else closedSections.delete(block.id);
      });
      applySections();
    }
    else if ('rDeleteBook' in data) removeCurrentBook();
    else if ('rDeleteChapter' in data) removeCurrentChapter();
    else if ('rDeleteBlock' in data) removeBlock(blockId);
    else if ('rZoom' in data) zoom(target.querySelector('img'));
    else if (data.rColor) {
      flush();
      act(app.editBook(view.bookId, { color: data.rColor }));
      render({ keepScroll: true, focus: `[data-r-color="${data.rColor}"]` });
    } else if (data.rMove) {
      flush();
      act(app.shiftBlock(view.bookId, view.chapterId, blockId, Number(data.rMove)));
      reveal(blockId);
      render({ keepScroll: true });
    } else if (data.rAdd) {
      flush();
      const result = act(app.addBlock(view.bookId, view.chapterId, { type: data.rAdd }));
      if (result.ok) {
        reveal(result.block.id);
        render({ keepScroll: true, focus: `[data-block-id="${result.block.id}"] [data-r-text]` });
      }
    }
  });

  root.addEventListener('submit', (event) => {
    event.preventDefault();
    const input = event.target.querySelector('input');
    const result = act(app.addChapter(view.bookId, input.value));
    if (result.ok) render({ keepScroll: true, focus: '#chapter-new' });
  });

  root.addEventListener('input', (event) => {
    const field = event.target;
    const { bookId: book, chapterId: chapter } = view;
    if (field.matches('[data-r-book-title]')) {
      $('#reader-title').textContent = field.value;
      queue('book', () => app.editBook(book, { title: field.value }));
    } else if (field.matches('[data-r-chapter-title]')) {
      queue('chapter', () => app.editChapter(book, chapter, field.value));
    } else if (field.matches('[data-r-text]')) {
      if (field.tagName === 'TEXTAREA') autosize(field);
      const id = field.closest('[data-block-id]').dataset.blockId;
      queue(id, () => app.editBlock(book, chapter, id, field.value));
    }
  });

  root.addEventListener('change', (event) => {
    const input = event.target;
    if (!input.matches('[data-r-upload]')) return;
    const files = [...input.files];
    input.value = '';
    addFiles(files, input.dataset.rUpload);
  });

  // Foto juga bisa ditempel (Ctrl+V) atau diseret ke halaman materi.
  root.addEventListener('paste', (event) => {
    const images = [...(event.clipboardData?.files ?? [])].filter((file) => file.type.startsWith('image/'));
    if (images.length === 0 || !view.chapterId) return;
    event.preventDefault();
    addFiles(images, 'image');
  });
  root.addEventListener('dragover', (event) => {
    if (event.dataTransfer?.types.includes('Files')) event.preventDefault();
  });
  root.addEventListener('drop', (event) => {
    const files = [...(event.dataTransfer?.files ?? [])];
    if (files.length === 0) return;
    event.preventDefault(); // tanpa ini browser membuka file dan meninggalkan aplikasi
    addFiles(files.filter((file) => file.type.startsWith('image/')), 'image');
    addFiles(files.filter((file) => !file.type.startsWith('image/')), 'file');
  });

  root.addEventListener('keydown', (event) => {
    if (hasOpenModal()) return; // dialog punya penanganan sendiri
    if (event.key === 'Escape') {
      event.preventDefault();
      if (view.chapterId) go(view.bookId);
      else if (view.bookId) go(null);
      else exit();
      return;
    }
    if (event.key !== 'Tab') return;
    const focusable = getFocusableElements(root);
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });

  window.addEventListener('pagehide', flush);

  function exit() {
    flush();
    window.removeEventListener('pagehide', flush);
    objectUrls.forEach((url) => URL.revokeObjectURL(url));
    root.remove();
    document.body.classList.remove('reader-open');
    active = null;
    const back = document.querySelector('[data-focus-id="books-open"]');
    (back ?? opener)?.focus?.({ preventScroll: true });
  }

  active = { exit };
  if (createNew) { render(); newBook(); } else render();
}
