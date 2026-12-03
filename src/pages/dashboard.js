import { html } from '../utils/dom-utils.js';
import { STATS_RANGES } from '../data/constants.js';
import { computeTaskStats, getActivitySeries } from '../services/task-service.js';
import { calendarView } from '../components/calendar-view.js';
import { agendaPanel } from '../components/agenda-panel.js';
import { renderTasksPage } from './tasks-page.js';
import { statusDonut, progressChart } from './stats-page.js';

export function renderDashboard({ state, ui, ctx, progress }) {
  const stats = computeTaskStats(state.tasks);
  const range = STATS_RANGES.find((item) => item.id === ui.statsRange) ?? STATS_RANGES[0];
  const series = getActivitySeries(state.tasks, ctx.todayKey, range.days);

  return html`
    <div class="dash">
      <div class="dash__main">
        <div class="dash__tasks">
          ${renderTasksPage({ state, ui, ctx })}
        </div>
        ${calendarView({ state, ui, ctx })}
        ${agendaPanel({ state, ui, ctx, progress })}
      </div>
      <div class="dash__charts">
        ${statusDonut(stats)}
        ${progressChart(series, range)}
      </div>
    </div>
  `;
}