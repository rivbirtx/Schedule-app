/**
 * charts.js
 * Dua "slide" grafik yang ditampilkan bergantian oleh components/chart-carousel.js:
 *   - categoryDonutSlide : jumlah tugas per kategori buatan pengguna (angka satuan, tanpa persen)
 *   - progressSlide      : tugas dibuat vs selesai per hari (task-service.getActivitySeries)
 * Dibuat dengan HTML/CSS + SVG sederhana (tanpa library chart).
 */
import { html } from '../utils/dom-utils.js';
import { getWeekdayShort, formatShortDate } from '../utils/date-utils.js';

/** Donut SVG: lingkaran r=15.915 berkeliling tepat 100, sehingga panjang busur = persen (hanya untuk geometri). */
export function categoryDonutSlide(stats) {
  let offset = 25; // mulai dari jam 12
  const segments = stats.items.map((item) => {
    const pct = stats.total ? (item.count / stats.total) * 100 : 0;
    const segment = { item, pct, dashoffset: offset };
    offset -= pct;
    return segment;
  });
  const maxCount = Math.max(1, ...stats.items.map((item) => item.count));
  const summary = stats.items.length ? stats.items.map((item) => `${item.count} ${item.name}`).join(', ') : 'no categories yet';

  return html`
    <div class="chart-slide" id="chart-slide-0" role="group" aria-roledescription="slide" aria-label="1 of 2: Task status distribution">
      <h3 class="px-panel__title font-pixel chart-slide__title">Task Status Distribution</h3>
      <div class="donut-wrap">
        <div class="donut" role="img" aria-label="${stats.total} tasks: ${summary}">
          <svg viewBox="0 0 42 42" class="donut__svg" shape-rendering="crispEdges" aria-hidden="true">
            <circle class="donut__track" cx="21" cy="21" r="15.915" fill="none" stroke-width="6" />
            ${segments.filter((s) => s.pct > 0).map(
              (s, index) => html`<circle class="donut__seg tone-${s.item.color}" style="--len: ${s.pct}; --i: ${index}" cx="21" cy="21" r="15.915" fill="none" stroke-width="6" stroke-dasharray="${s.pct} ${100 - s.pct}" stroke-dashoffset="${s.dashoffset}"><title>${s.item.name}: ${s.item.count}</title></circle>`,
            )}
            <circle class="donut__orbit" cx="21" cy="21" r="20" fill="none" stroke-width="0.7" stroke-dasharray="1.2 2.4" />
          </svg>
          <div class="donut__center"><span class="font-pixel donut__total">${stats.total}</span><span class="donut__sub">Tasks</span></div>
        </div>
        <div class="legend-wrap">
          ${stats.items.length
            ? html`<ul class="legend">
                ${stats.items.map(
                  (item, index) => html`<li class="tone-${item.color}" style="--i: ${index}"><span class="legend__swatch"></span><span class="legend__name ${item.isNone ? 'is-none' : ''}">${item.name}</span><span class="legend__meter" aria-hidden="true"><i style="--fill: ${(item.count / maxCount) * 100}%"></i></span><span class="legend__value font-pixel">${item.count}</span></li>`,
                )}
              </ul>`
            : html`<p class="legend__empty">No categories yet. Type one in the Category field when you add a schedule.</p>`}
        </div>
      </div>
    </div>
  `;
}

/** Titik data -> persen (0 = dasar plot, 100 = nilai tertinggi). Dipakai SVG garis DAN titik HTML agar selalu sejajar. */
const level = (value, max) => (value / max) * 100;

export function progressSlide(series, range) {
  const max = Math.max(1, ...series.flatMap((entry) => [entry.created, entry.completed]));
  const count = series.length;
  /** Koordinat SVG (viewBox 0..100): x di tengah kolom hari, y dibalik karena SVG dihitung dari atas. */
  const points = (key) => series.map((entry, index) => `${(((index + 0.5) / count) * 100).toFixed(2)},${(100 - level(entry[key], max)).toFixed(2)}`);
  const createdPoints = points('created');
  const completedPoints = points('completed');
  const baseline = `${(0.5 / count) * 100},100 ${((count - 0.5) / count) * 100},100`;

  return html`
    <div class="chart-slide" id="chart-slide-1" role="group" aria-roledescription="slide" aria-label="2 of 2: Progress chart">
      <h3 class="px-panel__title font-pixel chart-slide__title">Progress Chart</h3>
      <ul class="legend legend--inline">
        <li><span class="legend__swatch tone-blue"></span> Created</li>
        <li><span class="legend__swatch tone-green"></span> Completed</li>
        <li class="legend__range">${range.label}</li>
      </ul>
      <div class="lines" role="img" aria-label="Tasks created and completed per day, ${range.label.toLowerCase()}. ${series.map((e) => `${formatShortDate(e.dateKey)}: ${e.created} created, ${e.completed} completed`).join('; ')}">
        <div class="lines__scale" aria-hidden="true"><span>${max}</span><span>${Math.round(max / 2)}</span><span>0</span></div>
        <div class="lines__main">
          <div class="lines__plot">
            <svg class="lines__svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
              <polygon class="lines__area tone-blue" points="${createdPoints.join(' ')} ${baseline.split(' ').reverse().join(' ')}" />
              <polygon class="lines__area tone-green" points="${completedPoints.join(' ')} ${baseline.split(' ').reverse().join(' ')}" />
              <polyline class="lines__line tone-blue" pathLength="100" points="${createdPoints.join(' ')}" />
              <polyline class="lines__line tone-green" pathLength="100" points="${completedPoints.join(' ')}" />
            </svg>
            ${series.map(
              (entry, index) => html`
                <div class="lines__col" style="--i: ${index}">
                  <span class="lines__dot tone-blue" style="bottom: ${level(entry.created, max)}%"></span>
                  <span class="lines__dot tone-green" style="bottom: ${level(entry.completed, max)}%"></span>
                  <span class="lines__tip font-pixel">${formatShortDate(entry.dateKey)} · ${entry.created} new · ${entry.completed} done</span>
                </div>`,
            )}
          </div>
          <div class="lines__labels" aria-hidden="true">
            ${series.map((entry) => html`<span class="lines__label">${getWeekdayShort(entry.dateKey)}</span>`)}
          </div>
        </div>
      </div>
    </div>
  `;
}
