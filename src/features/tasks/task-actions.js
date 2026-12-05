/**
 * task-actions.js
 * Menghubungkan klik/ubah pada elemen bertanda data-action ke tindakan tugas:
 * tambah, edit, centang selesai, dan filter daftar All Tasks.
 *
 * Pola event delegation: SATU listener di `root` untuk semua elemen yang cocok, termasuk
 * yang dirender ulang kemudian. Dipasang sekali dari main.js (tidak menumpuk).
 */
import { delegate } from '../../utils/dom-utils.js';
import { getUi, toggleTaskDone, setTaskFilters, resetTaskFilters } from '../../state/app-state.js';
import { openTaskModal } from '../../components/task-modal.js';

export function bindTaskActions(root) {
  delegate(root, 'click', '[data-action="add-task"]', (_event, element) => {
    openTaskModal({ status: element.dataset.status || 'todo', dueDate: element.dataset.date || '' });
  });

  delegate(root, 'click', '[data-action="edit-task"]', (_event, element) => {
    openTaskModal({ taskId: element.dataset.id });
  });

  // Klik di bagian mana pun pada baris tugas membuka form edit
  delegate(root, 'click', '.task-row[data-id]', (event, row) => {
    if (event.target.closest('input, select, button, a')) return; // checkbox & judul punya aksi sendiri
    openTaskModal({ taskId: row.dataset.id });
  });

  // Checkbox di daftar tugas: centang = selesai, hapus centang = kembali ke To Do
  delegate(root, 'change', '[data-action="toggle-done"]', (_event, element) => {
    toggleTaskDone(element.dataset.id);
  });

  // ---- Filter daftar tugas ---------------------------------------------------
  delegate(root, 'input', 'input[data-filter]', (_event, element) => {
    setTaskFilters({ [element.dataset.filter]: element.value });
  });
  delegate(root, 'change', 'select[data-filter]', (_event, element) => {
    setTaskFilters({ [element.dataset.filter]: element.value });
  });
  delegate(root, 'click', '[data-action="toggle-sort-dir"]', () => {
    setTaskFilters({ direction: getUi().taskFilters.direction === 'asc' ? 'desc' : 'asc' });
  });
  delegate(root, 'click', '[data-action="clear-filters"]', () => resetTaskFilters());
}
