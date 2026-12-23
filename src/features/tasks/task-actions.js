/**
 * task-actions.js
 * Menghubungkan klik/ubah pada elemen bertanda data-action ke tindakan tugas:
 * edit, centang selesai, dan checklist (subtask). (Tambah tugas: features/schedule.)
 *
 * Pola event delegation: SATU listener di `root` untuk semua elemen yang cocok, termasuk
 * yang dirender ulang kemudian. Dipasang sekali dari main.js (tidak menumpuk).
 */
import { delegate } from '../../utils/dom-utils.js';
import { toggleTaskDone, toggleSubtask, toggleChecklistOpen } from '../../state/app-state.js';
import { openScheduleModal } from '../../components/schedule-modal.js';

export function bindTaskActions(root) {
  // Menambah tugas baru lewat "Add Schedule" (features/schedule); di sini hanya edit.
  delegate(root, 'click', '[data-action="edit-task"]', (_event, element) => {
    openScheduleModal({ taskId: element.dataset.id });
  });

  // Klik di bagian mana pun pada baris tugas membuka form edit
  delegate(root, 'click', '.task-row[data-id]', (event, row) => {
    if (event.target.closest('input, select, button, a, label, .task-row__checklist')) return; // checkbox, judul, & checklist punya aksi sendiri
    openScheduleModal({ taskId: row.dataset.id });
  });

  // Checklist: centang subtask langsung dari daftar, dan buka/tutup daftar subtask
  delegate(root, 'change', '[data-action="toggle-subtask"]', (_event, element) => {
    toggleSubtask(element.dataset.id, element.dataset.subId);
  });
  delegate(root, 'click', '[data-action="toggle-checklist"]', (_event, element) => {
    toggleChecklistOpen(element.dataset.id);
  });

  // Checkbox di daftar tugas: centang = selesai, hapus centang = kembali ke To Do
  delegate(root, 'change', '[data-action="toggle-done"]', (_event, element) => {
    toggleTaskDone(element.dataset.id);
  });
}
