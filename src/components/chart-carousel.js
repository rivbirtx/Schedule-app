/**
 * chart-carousel.js
 * Panel grafik di dashboard dengan dua slide yang bergantian otomatis:
 *   1. Task Status Distribution (jumlah tugas per kategori)
 *   2. Progress Chart (dibuat vs selesai, 7 hari terakhir)
 *
 * Markup SENGAJA statis: slide yang sedang tampil (data-slide), titik penanda, dan perpindahan
 * otomatis diatur oleh features/charts/chart-carousel.js langsung di DOM (lihat catatan di
 * components/timer-panel.js tentang alasannya).
 */
import { html } from '../utils/dom-utils.js';
import { categoryDonutSlide, progressSlide } from './charts.js';

const SLIDES = [
  { label: 'Task status distribution' },
  { label: 'Progress chart' },
];

export function chartCarousel({ categoryStats, series, range }) {
  return html`
    <section class="px-panel stats-card chart-carousel" data-slide="0" aria-roledescription="carousel" aria-label="Charts">
      <div class="chart-carousel__viewport">
        <div class="chart-carousel__track">
          ${categoryDonutSlide(categoryStats)}
          ${progressSlide(series, range)}
        </div>
      </div>
      <div class="chart-carousel__dots" role="group" aria-label="Choose chart">
        ${SLIDES.map((slide, index) => html`
          <button type="button" class="chart-dot" data-action="chart-slide" data-slide="${index}" data-focus-id="chart-dot-${index}"
            aria-label="${slide.label}" aria-controls="chart-slide-${index}" aria-current="${index === 0 ? 'true' : 'false'}"></button>`)}
      </div>
    </section>
  `;
}
