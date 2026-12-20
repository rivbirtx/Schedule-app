import { html } from '../utils/dom-utils.js';
import { CHART_RANGE } from '../data/constants.js';
import { computeTaskStats, getActivitySeries } from '../services/task-service.js';
import { calendarView } from '../components/calendar-view.js';
import { agendaPanel } from '../components/agenda-panel.js';
import { notesShelf } from '../components/notes-shelf.js';
import { taskList } from '../components/task-list.js';
import { statusDonut, progressChart } from '../components/charts.js';
import { pixelCozyRoom } from '../components/cozy-room.js';

/**
 * Panel di sebelah kanan donut: true = animasi "Pixel Cozy Room", false = Progress Chart lama.
 * Fitur Progress Chart tidak dihapus (charts.js dan task-service.getActivitySeries tetap utuh).
 */
const SHOW_COZY_ROOM = true;
 
export function renderDashboard({ state, ui, ctx }) {
  const stats = computeTaskStats(state.tasks);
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
          ${notesShelf({ notes: state.notes })}
        </div>
      </div>
      <div class="dash__charts">
        ${statusDonut(stats)}
        ${SHOW_COZY_ROOM ? pixelCozyRoom() : progressChart(series, CHART_RANGE)}
      </div>
    </div>
  `;
}
 
