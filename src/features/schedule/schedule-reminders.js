/**
 * schedule-reminders.js
 * Toast saat jadwal hari ini akan mulai (<= 30 menit) dan saat sudah masuk waktunya.
 * Setiap pemberitahuan hanya muncul sekali selama halaman terbuka.
 */
import { getEventStatus } from '../../services/event-service.js';
import { showToast } from '../../components/toast.js';

const shown = new Set();

export function checkReminders(state, ctx) {
  state.events.forEach((event) => {
    const { id: status, minutes } = getEventStatus(event, ctx);
    if (status !== 'soon' && status !== 'now') return;
    const key = `${event.id}:${status}:${event.date}:${event.startTime}`;
    if (shown.has(key)) return;
    shown.add(key);
    showToast(status === 'soon'
      ? { type: 'info', message: `"${event.title}" starts in ${minutes} min.` }
      : { type: 'success', message: `"${event.title}" is happening NOW.` });
  });
}
