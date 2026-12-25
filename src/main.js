/**
 * main.js - TITIK MASUK APLIKASI (file pertama yang sebaiknya dibaca pemula).
 *
 * Tugas file ini hanya "merangkai":
 *   1. memuat CSS                           (styles/input.css)
 *   2. memuat data                          (state/app-state.js -> LocalStorage atau data demo)
 *   3. memasang event listener SEKALI SAJA  (features/*)
 *   4. merender dashboard dari state, dan merender ulang setiap state berubah
 *
 * Alur data (searah, mudah dilacak):
 *
 *   klik/ketik pengguna
 *     -> features/*  (membaca atribut data-action pada elemen)
 *     -> state/app-state.js  (action: addTask, toggleTaskDone, ...)
 *     -> services/*          (aturan bisnis, mengembalikan state BARU)
 *     -> simpan ke LocalStorage + panggil subscriber
 *     -> renderApp() di bawah (menggambar ulang dashboard dari state terbaru)
 *
 * DOM tidak pernah menjadi sumber data: tampilan selalu hasil gambar ulang dari state.
 */
import './styles/input.css';

import { createTimeContext } from './utils/date-utils.js';
import { render, captureViewState, restoreViewState } from './utils/dom-utils.js';
import { initApp, getState, getUi, subscribe, onNotice, reloadFromStorage, STORAGE_KEY } from './state/app-state.js';

import { showToast } from './components/toast.js';
import { renderDashboard } from './pages/dashboard.js';

import { bindTaskActions } from './features/tasks/task-actions.js';
import { bindCalendarActions } from './features/calendar/calendar-actions.js';
import { bindBookActions } from './features/books/book-actions.js';
import { bindScheduleActions } from './features/schedule/schedule-actions.js';
import { bindTimerActions } from './features/timer/timer-actions.js';
import { checkReminders } from './features/schedule/schedule-reminders.js';
import { bindChartCarousel } from './features/charts/chart-carousel.js';

const pageElement = document.getElementById('page');

/** HTML terakhir yang digambar. Bila tidak berubah, DOM tidak disentuh (tanpa kedip/ganti fokus). */
let lastHtml = '';

/** Gambar dashboard dari state saat ini. */
function renderApp() {
  checkReminders(getState(), createTimeContext());
  const view = renderDashboard({ state: getState(), ui: getUi(), ctx: createTimeContext() });
  const next = view.toString();
  if (next === lastHtml) return;
  lastHtml = next;

  const snapshot = captureViewState(document.body);
  render(pageElement, view);
  restoreViewState(document.body, snapshot);
}

function start() {
  // Toast untuk pemberitahuan dari state (mis. error penyimpanan).
  onNotice(showToast);
  initApp();

  // Pasang listener SEKALI di elemen induk (event delegation): tetap bekerja setelah render ulang.
  bindTaskActions(document.body);
  bindCalendarActions(document.body);
  bindBookActions(document.body);
  bindScheduleActions(document.body);
  bindTimerActions(document.body);
  bindChartCarousel(document.body);

  subscribe(renderApp);
  renderApp();

  // Tab lain mengubah data -> muat ulang di tab ini.
  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY) reloadFromStorage();
  });

  // Status SOON/NOW/LATE dan pergantian hari: periksa tiap 10 detik (DOM hanya diubah bila ada yang berubah) dan saat tab kembali aktif.
  setInterval(renderApp, 10_000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) renderApp();
  });
}

start();
