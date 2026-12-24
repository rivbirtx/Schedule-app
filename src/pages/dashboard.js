import { html } from '../utils/dom-utils.js';
import { CHART_RANGE } from '../data/constants.js';
import { getActivitySeries } from '../services/task-service.js';
import { computeCategoryStats } from '../services/category-service.js';
import { calendarView } from '../components/calendar-view.js';
import { agendaPanel } from '../components/agenda-panel.js';
import { notesShelf } from '../components/notes-shelf.js';
import { timerPanel } from '../components/timer-panel.js';
import { taskList } from '../components/task-list.js';
import { chartCarousel } from '../components/chart-carousel.js';

export function renderDashboard({ state, ui, ctx }) {
  const categoryStats = computeCategoryStats(state.tasks, state.categories);
  const series = getActivitySeries(state.tasks, ctx.todayKey, CHART_RANGE.days);

  return html`
    <div class="dash">
      <div class="dash__main">
        <div class="dash__tasks">
          ${taskList({ state, ui, ctx })}
        </div>
        ${calendarView({ state, ui, ctx })}
        <div class="dash__side">
          ${agendaPanel({ state, ui, ctx })}
          ${timerPanel()}
        </div>
      </div>
      <div class="dash__charts">
        ${chartCarousel({ categoryStats, series, range: CHART_RANGE })}
        ${notesShelf({ notes: state.notes })}
      </div>
    </div>
  `;
}
