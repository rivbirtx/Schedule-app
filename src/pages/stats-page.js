/**
 * stats-page.js
 * Halaman Stats. SEMUA angka dihitung dari data aplikasi:
 *   - kartu ringkasan : task-service.computeTaskStats + gamification-service.getProgress
 *   - donut distribusi: computeTaskStats().byStatus
 *   - grafik batang   : task-service.getActivitySeries (dibuat vs selesai per hari)
 *   - achievement     : features/gamification/achievements.js + state.gamification.achievements
 * Grafik dibuat dengan HTML/CSS + SVG sederhana (tanpa library chart).
 */
import { html } from '../utils/dom-utils.js';
import { STATUSES, STATS_RANGES } from '../data/constants.js';
import { computeTaskStats, getActivitySeries } from '../services/task-service.js';
import { ACHIEVEMENTS } from '../features/gamification/achievements.js';
import { getWeekdayShort, getDayNumber, formatShortDate, isoToDateKey } from '../utils/date-utils.js';
import { icon } from '../components/icons.js';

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
  const dense = series.length > 10;
  return html`
    <section class="px-panel stats-card" aria-labelledby="chart-title">
      <h3 class="px-panel__title font-pixel" id="chart-title">Progress Chart</h3>
      <ul class="legend legend--inline">
        <li><span class="legend__swatch tone-blue"></span> Created</li>
        <li><span class="legend__swatch tone-green"></span> Completed</li>
      </ul>
      <div class="bars ${dense ? 'bars--dense' : ''}" role="img" aria-label="Tasks created and completed per day, ${range.label.toLowerCase()}. ${series.map((e) => `${formatShortDate(e.dateKey)}: ${e.created} created, ${e.completed} completed`).join('; ')}">
        <div class="bars__scale" aria-hidden="true"><span>${max}</span><span>${Math.round(max / 2)}</span><span>0</span></div>
        <div class="bars__plot">
          ${series.map(
            (entry) => html`
              <div class="bars__col" title="${formatShortDate(entry.dateKey)}: ${entry.created} created, ${entry.completed} completed">
                <div class="bars__pair">
                  <span class="bar tone-blue" style="height: ${(entry.created / max) * 100}%"></span>
                  <span class="bar tone-green" style="height: ${(entry.completed / max) * 100}%"></span>
                </div>
                <span class="bars__label">${dense ? (getDayNumber(entry.dateKey) % 5 === 0 || entry === series[0] ? getDayNumber(entry.dateKey) : '') : getWeekdayShort(entry.dateKey)}</span>
              </div>`,
          )}
        </div>
      </div>
    </section>
  `;
}

export function renderStatsPage({ state, ui, ctx, progress }) {
  const stats = computeTaskStats(state.tasks);
  const range = STATS_RANGES.find((item) => item.id === ui.statsRange) ?? STATS_RANGES[0];
  const series = getActivitySeries(state.tasks, ctx.todayKey, range.days);

  return html`
    <div class="stats-page">
      <div class="stats-page__bar">
        <h2 class="px-panel__title font-pixel">STATISTICS</h2>
        <label class="stats-range">
          <span class="visually-hidden">Time range</span>
          <select class="px-input px-select" data-stats-range data-focus-id="stats-range">
            ${STATS_RANGES.map((item) => html`<option value="${item.id}" ${item.id === range.id ? 'selected' : ''}>${item.label}</option>`)}
          </select>
        </label>
      </div>
      ${summaryTiles(stats, progress)}
      <div class="stats-grid">
        ${statusDonut(stats)}
        ${progressChart(series, range)}
      </div>
      ${achievementsPanel(state)}
    </div>
  `;
}
