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

export function progressSlide(series, range) {
  const max = Math.max(1, ...series.flatMap((entry) => [entry.created, entry.completed]));
  return html`
    <div class="chart-slide" id="chart-slide-1" role="group" aria-roledescription="slide" aria-label="2 of 2: Progress chart">
      <h3 class="px-panel__title font-pixel chart-slide__title">Progress Chart</h3>
      <ul class="legend legend--inline">
        <li><span class="legend__swatch tone-blue"></span> Created</li>
        <li><span class="legend__swatch tone-green"></span> Completed</li>
        <li class="legend__range">${range.label}</li>
      </ul>
      <div class="bars" role="img" aria-label="Tasks created and completed per day, ${range.label.toLowerCase()}. ${series.map((e) => `${formatShortDate(e.dateKey)}: ${e.created} created, ${e.completed} completed`).join('; ')}">
        <div class="bars__scale" aria-hidden="true"><span>${max}</span><span>${Math.round(max / 2)}</span><span>0</span></div>
        <div class="bars__plot">
          ${series.map(
            (entry, index) => html`
              <div class="bars__col" style="--i: ${index}" title="${formatShortDate(entry.dateKey)}: ${entry.created} created, ${entry.completed} completed">
                <div class="bars__pair">
                  <span class="bar tone-blue" style="height: ${(entry.created / max) * 100}%"></span>
                  <span class="bar tone-green" style="height: ${(entry.completed / max) * 100}%"></span>
                </div>
                <span class="bars__label">${getWeekdayShort(entry.dateKey)}</span>
              </div>`,
          )}
        </div>
      </div>
    </div>
  `;
}
