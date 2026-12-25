/**
 * delete-flow.js
 * Alur hapus yang dipakai bersama (kalender dan tombol Delete di modal):
 * konfirmasi -> hapus lewat app-state -> toast.
 * Ditaruh di satu file agar logika konfirmasi tidak diduplikasi.
 *
 * @returns {Promise<boolean>} true jika benar-benar terhapus
 */
import { getState, removeTask, removeEvent } from '../state/app-state.js';
import { confirmDialog } from './confirm-dialog.js';
import { showToast } from './toast.js';

export async function deleteTaskFlow(taskId, { beforeRemove } = {}) {
  const task = getState().tasks.find((item) => item.id === taskId);
  if (!task) return false;
  const confirmed = await confirmDialog({
    title: 'DELETE TASK?',
    message: `"${task.title}" will be removed.`,
  });
  if (!confirmed) return false;
  await beforeRemove?.();
  removeTask(taskId);
  showToast({ type: 'success', message: 'Task deleted.' });
  return true;
}

export async function deleteEventFlow(eventId, { beforeRemove } = {}) {
  const event = getState().events.find((item) => item.id === eventId);
  if (!event) return false;
  const confirmed = await confirmDialog({
    title: 'DELETE EVENT?',
    message: `"${event.title}" will be removed from the calendar.`,
  });
  if (!confirmed) return false;
  await beforeRemove?.();
  removeEvent(eventId);
  showToast({ type: 'success', message: 'Event deleted.' });
  return true;
}
