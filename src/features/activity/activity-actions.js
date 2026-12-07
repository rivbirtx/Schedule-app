/**
 * activity-actions.js
 * Interaksi heatmap Weekly Activity: pindah bulan dan pilih tanggal.
 * Menghitung bulan lewat date-utils (murni); hanya mengubah state UI (tidak disimpan).
 */
import { delegate } from '../../utils/dom-utils.js';
import { addMonths, getTodayKey } from '../../utils/date-utils.js';
import { getUi, setActivity } from '../../state/app-state.js';

export function bindActivityActions(root) {
  const shift = (amount) => setActivity({ month: addMonths(getUi().activity.month.slice(0, 7) + '-01', amount), selected: null });
  delegate(root, 'click', '[data-action="heat-prev"]', () => shift(-1));
  delegate(root, 'click', '[data-action="heat-next"]', () => shift(1));
  delegate(root, 'click', '[data-action="heat-today"]', () => setActivity({ month: getTodayKey(), selected: getTodayKey() }));
  delegate(root, 'click', '[data-action="heat-select-day"]', (_event, element) => {
    const { selected } = getUi().activity;
    setActivity({ selected: selected === element.dataset.date ? null : element.dataset.date });
  });
}
