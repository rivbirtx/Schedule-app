import { html } from '../utils/dom-utils.js';
import { computeTaskStats } from '../services/task-service.js';
import { calendarView } from '../components/calendar-view.js';
import { agendaPanel } from '../components/agenda-panel.js';
import { notesShelf } from '../components/notes-shelf.js';
import { timerPanel } from '../components/timer-panel.js';
import { taskList } from '../components/task-list.js';
import { statusDonut } from '../components/charts.js';

/*
 * Catatan: Progress Chart (progressChart di components/charts.js + getActivitySeries di
 * services/task-service.js) SEMENTARA tidak ditampilkan. Kodenya sengaja tidak dihapus;
 * untuk memunculkannya lagi, impor kembali progressChart/CHART_RANGE/getActivitySeries
 * dan taruh `${progressChart(series, CHART_RANGE)}` di dalam .dash__charts.
 */
export function renderDashboard({ state, ui, ctx }) {
  const stats = computeTaskStats(state.tasks);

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
        ${statusDonut(stats)}
        ${notesShelf({ notes: state.notes })}
      </div>
    </div>
  `;
}
