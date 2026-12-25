/**
 * schedule-reminders.js
 * Pemberitahuan saat jadwal atau deadline hari ini akan mulai (<= 30 menit) dan saat jadwal mulai.
 * Muncul sebagai toast di halaman DAN notifikasi desktop (diteruskan browser ke sistem operasi).
 * Setiap pemberitahuan hanya muncul sekali selama halaman terbuka.
 */
import { getEventStatus } from '../../services/event-service.js';
import { getTaskStatus } from '../../services/task-service.js';
import { showToast } from '../../components/toast.js';

const shown = new Set();

/** Browser hanya mengizinkan permintaan izin notifikasi setelah pengguna mengklik halaman. */
if (globalThis.Notification?.permission === 'default') {
  document.addEventListener('click', () => Notification.requestPermission(), { once: true });
}

function notify(key, type, message) {
  if (shown.has(key)) return;
  shown.add(key);
  showToast({ type, message });
  if (globalThis.Notification?.permission !== 'granted') return;
  try {
    new Notification('Pixel Schedule', { body: message, icon: '/assets/images/gamepad.svg', tag: key });
  } catch {
    /* sebagian browser HP tidak mendukung: toast sudah cukup */
  }
}

export function checkReminders(state, ctx) {
  state.tasks.forEach((task) => {
    const { id: status, minutes } = getTaskStatus(task, ctx);
    if (status !== 'soon') return;
    notify(`${task.id}:${task.dueDate}:${task.dueTime}`, 'info', `Deadline "${task.title}" in ${minutes} min.`);
  });

  state.events.forEach((event) => {
    const { id: status, minutes } = getEventStatus(event, ctx);
    if (status !== 'soon' && status !== 'now') return;
    const key = `${event.id}:${status}:${event.date}:${event.startTime}`;
    if (status === 'soon') notify(key, 'info', `"${event.title}" starts in ${minutes} min.`);
    else notify(key, 'success', `"${event.title}" is happening NOW.`);
  });
}