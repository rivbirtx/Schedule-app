/**
 * features/charts/chart-carousel.js
 * Mengatur perpindahan otomatis antar slide grafik (Task Status <-> Progress Chart).
 *
 *   - berpindah tiap SLIDE_MS; berhenti sementara saat kursor/fokus keyboard ada di panel atau tab tersembunyi
 *   - titik penanda (data-action="chart-slide") untuk pindah manual
 *   - bila pengguna memilih "reduce motion": tidak berpindah otomatis, hanya manual lewat titik
 *   - dashboard digambar ulang (data berubah) -> slide terakhir dipulihkan TANPA animasi (observer)
 */
import { delegate } from '../../utils/dom-utils.js';

const SLIDE_MS = 7000;
const SLIDE_COUNT = 2;

let index = 0;
let hovering = false;
let timerId = null;

const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

function applyIndex({ animate }) {
  const root = document.querySelector('.chart-carousel');
  if (!root) return;
  if (!animate) root.classList.add('is-instant');
  root.dataset.slide = String(index);
  root.querySelectorAll('.chart-dot').forEach((dot, i) => dot.setAttribute('aria-current', i === index ? 'true' : 'false'));
  root.querySelectorAll('.chart-slide').forEach((slide, i) => {
    // slide yang tidak terlihat tidak boleh bisa difokus / dibaca pembaca layar
    slide.toggleAttribute('inert', i !== index);
    slide.setAttribute('aria-hidden', i === index ? 'false' : 'true');
  });
  if (!animate) {
    void root.offsetWidth; // terapkan posisi baru sebelum transisi dinyalakan lagi
    root.classList.remove('is-instant');
  }
}

function goTo(next) {
  index = ((next % SLIDE_COUNT) + SLIDE_COUNT) % SLIDE_COUNT;
  applyIndex({ animate: true });
  restartTimer();
}

function restartTimer() {
  window.clearInterval(timerId);
  timerId = null;
  if (reduceMotion()) return;
  timerId = window.setInterval(() => {
    const root = document.querySelector('.chart-carousel');
    if (!root || hovering || document.hidden || root.querySelector(':focus-visible')) return; // jeda hanya untuk fokus keyboard, bukan bekas klik
    goTo(index + 1);
  }, SLIDE_MS);
}

export function bindChartCarousel(root) {
  delegate(root, 'click', '[data-action="chart-slide"]', (_event, element) => goTo(Number(element.dataset.slide)));

  // Jeda saat kursor berada di atas panel
  root.addEventListener('mouseover', (event) => {
    if (event.target instanceof Element && event.target.closest('.chart-carousel')) hovering = true;
  });
  root.addEventListener('mouseout', (event) => {
    const to = event.relatedTarget;
    if (!(to instanceof Element) || !to.closest('.chart-carousel')) hovering = false;
  });

  const page = document.getElementById('page');
  if (page) new MutationObserver(() => { hovering = false; applyIndex({ animate: false }); }).observe(page, { childList: true });

  restartTimer();
  applyIndex({ animate: false });
}
