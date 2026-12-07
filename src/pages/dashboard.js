import { html } from '../utils/dom-utils.js';
import { computeTaskStats, getCompletionCounts } from '../services/task-service.js';
import { calendarView } from '../components/calendar-view.js';
import { agendaPanel } from '../components/agenda-panel.js';
import { notesShelf } from '../components/notes-shelf.js';
import { taskList } from '../components/task-list.js';
import { statusHeatmap, weeklyActivityHeatmap } from '../components/charts.js';
 
export function renderDashboard({ state, ui, ctx }) {
  const stats = computeTaskStats(state.tasks);
  const completions = getCompletionCounts(state.tasks);
 
  return html`
    <div class="dash">
      <div class="dash__main">
        <div class="dash__tasks">
          ${taskList({ state, ui, ctx })}
        </div>
        ${calendarView({ state, ui, ctx })}
        <div class="dash__side">
          ${agendaPanel({ state, ui, ctx })}
          ${notesShelf()}
        </div>
      </div>
      <div class="dash__charts">
        ${statusHeatmap(stats)}
        ${weeklyActivityHeatmap({ completions, ui, ctx })}
      </div>
    </div>
  `;
}
 
