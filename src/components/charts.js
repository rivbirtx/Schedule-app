/**
 * charts.js
 * Dua panel statistik di bagian bawah dashboard (dihitung dari data aplikasi, tanpa library chart):
 *   - statusHeatmap          : Task Status Heatmap  (task-service.computeTaskStats().byStatus)
 *   - weeklyActivityHeatmap  : Weekly Activity Heatmap (task-service.getCompletionCounts -> completedAt)
 * Interaksi (pindah bulan, pilih tanggal) ada di features/activity/activity-actions.js.
 */
import { html } from '../utils/dom-utils.js';
import { STATUSES, STATUS_BLOCKS, ACTIVITY_LEVEL_NAMES } from '../data/constants.js';
import { getActivityLevel } from '../services/task-service.js';
import { icon } from './icons.js';
import { getMonthWeeks, formatMonthYear, formatLongDate, getDayNumber, parseDateKey, MONTH_NAMES } from '../utils/date-utils.js';

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

/**
 * Jumlah kotak aktif. Selama total tugas <= STATUS_BLOCKS, 1 kotak = 1 tugas (akurat).
 * Bila lebih banyak, kotak diskalakan proporsional (minimal 1 jika kategori tidak kosong).
 */
export function activeBlocks(count, total, blocks = STATUS_BLOCKS) {
  if (!count || !total) return 0;
  if (total <= blocks) return count;
  return Math.max(1, Math.round((count / total) * blocks));
}

export function statusHeatmap(stats) {
  const rows = STATUSES.map((status) => {
    const count = stats.byStatus[status.id];
    const pct = stats.total ? Math.round((count / stats.total) * 100) : 0;
    return { status, count, pct, active: activeBlocks(count, stats.total) };
  });
  const scaled = stats.total > STATUS_BLOCKS;
  return html`
    <section class="px-panel stats-card" aria-labelledby="status-heat-title">
      <h3 class="px-panel__title font-pixel" id="status-heat-title">Task Status Heatmap</h3>
      <ul class="sheat">
        ${rows.map(
          (row) => html`
            <li class="sheat__row tone-${row.status.color}" tabindex="0" data-focus-id="sheat-${row.status.id}"
                data-tip="${row.status.label}: ${plural(row.count, 'task')} (${row.pct}%)"
                aria-label="${row.status.label}: ${plural(row.count, 'task')}, ${row.pct}% of ${plural(stats.total, 'task')}">
              <span class="sheat__name">${row.status.label}</span>
              <span class="sheat__blocks" aria-hidden="true">
                ${Array.from({ length: STATUS_BLOCKS }, (_, index) => html`<span class="sheat__block${index < row.active ? ' is-on' : ''}"></span>`)}
              </span>
              <span class="sheat__value"><strong>${row.count}</strong> <span class="sheat__pct">${row.pct}%</span></span>
            </li>`,
        )}
      </ul>
      <p class="heat__note">${stats.total === 0 ? 'No tasks yet.' : scaled ? `${plural(stats.total, 'task')} · blocks are scaled to 100%` : `${plural(stats.total, 'task')} · 1 block = 1 task`}</p>
    </section>
  `;
}

/** Tooltip/label satu tanggal: "Wed, Oct 22, 2026: 3 tasks completed". */
const dayLabel = (dateKey, count) => `${formatLongDate(dateKey)}: ${count === 0 ? 'no tasks completed' : `${plural(count, 'task')} completed`}`;

export function weeklyActivityHeatmap({ completions, ui, ctx }) {
  const monthKey = ui.activity.month;
  const selected = ui.activity.selected;
  const weeks = getMonthWeeks(monthKey);
  const inSelectedMonth = selected && selected.startsWith(monthKey.slice(0, 7));
  const monthTotal = weeks.flat().reduce((sum, cell) => sum + (cell.inMonth ? (completions[cell.dateKey] ?? 0) : 0), 0);
  const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  return html`
    <section class="px-panel stats-card heat" aria-labelledby="heat-title">
      <div class="px-panel__head heat__head">
        <h3 class="px-panel__title font-pixel" id="heat-title">Weekly Activity Heatmap</h3>
        <div class="heat__nav">
          <button type="button" class="icon-btn icon-btn--framed" data-action="heat-prev" aria-label="Previous month">${icon('chevron-left', { size: 12 })}</button>
          <span class="heat__month font-pixel" aria-live="polite">${formatMonthYear(monthKey)}</span>
          <button type="button" class="icon-btn icon-btn--framed" data-action="heat-next" aria-label="Next month">${icon('chevron-right', { size: 12 })}</button>
          <button type="button" class="px-btn px-btn--ghost px-btn--sm heat__today" data-action="heat-today">Today</button>
        </div>
      </div>
      <div class="heat__cal" role="grid" aria-label="Tasks completed per day, ${formatMonthYear(monthKey)}">
        <div class="heat__week heat__week--head" role="row">
          ${weekdays.map((name) => html`<span class="heat__dow" role="columnheader">${name}</span>`)}
        </div>
        ${weeks.map(
          (week) => html`
            <div class="heat__week" role="row">
              ${week.map((cell) => {
                if (!cell.inMonth) return html`<span class="heat__cell heat__cell--blank" role="gridcell" aria-hidden="true"></span>`;
                const count = completions[cell.dateKey] ?? 0;
                const level = getActivityLevel(count);
                const classes = `heat__cell heat-${level}${cell.dateKey === ctx.todayKey ? ' is-today' : ''}${cell.dateKey === selected ? ' is-selected' : ''}`;
                return html`
                  <button type="button" class="${classes}" role="gridcell" data-action="heat-select-day" data-date="${cell.dateKey}"
                          data-focus-id="heat-${cell.dateKey}" data-tip="${dayLabel(cell.dateKey, count)}"
                          aria-label="${dayLabel(cell.dateKey, count)}" aria-pressed="${cell.dateKey === selected}">
                    <span class="heat__day">${getDayNumber(cell.dateKey)}</span>
                  </button>`;
              })}
            </div>`,
        )}
      </div>
      <div class="heat__foot">
        <div class="heat__legend" aria-label="Less activity to more activity">
          <span class="heat__legend-label">Less activity</span>
          ${ACTIVITY_LEVEL_NAMES.map((name, level) => html`<span class="heat__swatch heat-${level}" title="${name}"></span>`)}
          <span class="heat__legend-label">More activity</span>
        </div>
        <p class="heat__readout" aria-live="polite">
          ${inSelectedMonth
            ? html`<strong>${formatLongDate(selected)}</strong> · ${plural(completions[selected] ?? 0, 'task')} done`
            : `${plural(monthTotal, 'task')} done in ${MONTH_NAMES[parseDateKey(monthKey).getMonth()]}`}
        </p>
      </div>
    </section>
  `;
}
