/**
 * schedule-actions.js
 * Satu-satunya pintu input aktivitas: klik elemen [data-action="add-schedule"] membuka dialog
 * pilihan Task / Event. Atribut opsional pada pemicu:
 *   data-date    tanggal awal (YYYY-MM-DD): jadi tanggal Event, atau deadline awal Task
 *
 * Dipasang sekali dari main.js (event delegation, tidak menumpuk saat render ulang).
 */
import { delegate } from '../../utils/dom-utils.js';
import { getUi } from '../../state/app-state.js';
import { openSchedulePicker } from '../../components/schedule-picker.js';

export function bindScheduleActions(root) {
  delegate(root, 'click', '[data-action="add-schedule"]', (_event, element) => {
    openSchedulePicker({ date: element.dataset.date || getUi().calendar.selected });
  });
}
