/**
 * charts.js
 * Dua grafik di bagian bawah dashboard (dihitung dari data aplikasi):
 *   - statusDonut   : distribusi status tugas (task-service.computeTaskStats().byStatus)
 *   - progressChart : tugas dibuat vs selesai per hari (task-service.getActivitySeries)
 * Dibuat dengan HTML/CSS + SVG sederhana (tanpa library chart).
 */
import { html } from '../utils/dom-utils.js';
import { STATUSES } from '../data/constants.js';
import { getWeekdayShort, formatShortDate } from '../utils/date-utils.js';

/** Donut SVG: lingkaran r=15.915 berkeliling tepat 100, sehingga panjang busur = persen. */
export function statusDonut(stats) {
  let offset = 25; // mulai dari jam 12
  const segments = STATUSES.map((status) => {
    const count = stats.byStatus[status.id];
    const pct = stats.total ? (count / stats.total) * 100 : 0;
    const segment = { status, count, pct, dashoffset: offset };
    offset -= pct;
    return segment;
  });
  return html`
    <section class="px-panel stats-card" aria-labelledby="donut-title">
      <h3 class="px-panel__title font-pixel" id="donut-title">Task Status Distribution</h3>
      <div class="donut-wrap">
        <div class="donut" role="img" aria-label="${stats.total} tasks: ${segments.map((s) => `${s.count} ${s.status.label}`).join(', ')}">
          <svg viewBox="0 0 42 42" class="donut__svg" shape-rendering="crispEdges" aria-hidden="true">
            <circle class="donut__track" cx="21" cy="21" r="15.915" fill="none" stroke-width="6" />
            ${segments.filter((s) => s.pct > 0).map(
              (s) => html`<circle class="donut__seg tone-${s.status.color}" cx="21" cy="21" r="15.915" fill="none" stroke-width="6" stroke-dasharray="${s.pct} ${100 - s.pct}" stroke-dashoffset="${s.dashoffset}" />`,
            )}
          </svg>
          <div class="donut__center"><span class="font-pixel donut__total">${stats.total}</span><span class="donut__sub">Tasks</span></div>
        </div>
        <ul class="legend">
          ${segments.map(
            (s) => html`<li><span class="legend__swatch tone-${s.status.color}"></span><span class="legend__name">${s.status.label}</span><span class="legend__value">${s.count} <span class="legend__pct">(${Math.round(s.pct)}%)</span></span></li>`,
          )}
        </ul>
      </div>
    </section>
  `;
}

export function progressChart(series, range) {
  const max = Math.max(1, ...series.flatMap((entry) => [entry.created, entry.completed]));
  return html`
    <section class="px-panel stats-card" aria-labelledby="chart-title">
      <h3 class="px-panel__title font-pixel" id="chart-title">Progress Chart</h3>
      <ul class="legend legend--inline">
        <li><span class="legend__swatch tone-blue"></span> Created</li>
        <li><span class="legend__swatch tone-green"></span> Completed</li>
      </ul>
      <div class="bars" role="img" aria-label="Tasks created and completed per day, ${range.label.toLowerCase()}. ${series.map((e) => `${formatShortDate(e.dateKey)}: ${e.created} created, ${e.completed} completed`).join('; ')}">
        <div class="bars__scale" aria-hidden="true"><span>${max}</span><span>${Math.round(max / 2)}</span><span>0</span></div>
        <div class="bars__plot">
          ${series.map(
            (entry) => html`
              <div class="bars__col" title="${formatShortDate(entry.dateKey)}: ${entry.created} created, ${entry.completed} completed">
                <div class="bars__pair">
                  <span class="bar tone-blue" style="height: ${(entry.created / max) * 100}%"></span>
                  <span class="bar tone-green" style="height: ${(entry.completed / max) * 100}%"></span>
                </div>
                <span class="bars__label">${getWeekdayShort(entry.dateKey)}</span>
              </div>`,
          )}
        </div>
      </div>
    </section>
  `;
}
