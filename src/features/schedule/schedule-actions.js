/**
 * schedule-actions.js
 * Satu-satunya pintu input aktivitas: klik elemen [data-action="add-schedule"] membuka form
 * Add Schedule (satu form untuk Task dan Event). Atribut pada pemicu:
 *   data-date    tanggal awal (YYYY-MM-DD) yang sudah terisi di form
 *
 * Dipasang sekali dari main.js (event delegation, tidak menumpuk saat render ulang).
 */
import { delegate } from '../../utils/dom-utils.js';
import { getUi } from '../../state/app-state.js';
import { openScheduleModal } from '../../components/schedule-modal.js';

export function bindScheduleActions(root) {
  delegate(root, 'click', '[data-action="add-schedule"]', (_event, element) => {
    openScheduleModal({ date: element.dataset.date || getUi().calendar.selected });
  });
}
