/**
 * calendar-actions.js
 * Interaksi kalender dan agenda: ganti view, navigasi tanggal, klik hari (membuka Add Schedule), edit/hapus event,
 * navigasi keyboard (tombol panah) di grid hari, dan navigasi tanggal panel Today Schedule.
 * Logika perhitungan tanggal ada di calendar-navigation.js (murni & teruji).
 */
import { delegate } from '../../utils/dom-utils.js';
import { addDays, getTodayKey, getWeekDays } from '../../utils/date-utils.js';
import { getUi, setCalendar, setAgendaDate } from '../../state/app-state.js';
import { openScheduleModal } from '../../components/schedule-modal.js';
import { shiftDate, moveSelection, isSameMonth } from './calendar-navigation.js';
import { deleteEventFlow } from '../../components/delete-flow.js';

/** Pindahkan tanggal acuan bila tanggal terpilih keluar dari rentang yang sedang tampil. */
function anchorFor(view, currentDate, selected) {
  if (view === 'month') return isSameMonth(currentDate, selected) ? currentDate : selected;
  if (view === 'week') return getWeekDays(currentDate).includes(selected) ? currentDate : selected;
  return selected;
}

/**
 * Klik sebuah hari di kalender: tandai sebagai hari terpilih, arahkan panel Today Schedule ke hari itu,
 * lalu buka Add Schedule dengan tanggal tersebut sebagai nilai awal.
 */
function chooseDay(selected) {
  const { view, date } = getUi().calendar;
  setCalendar({ selected, date: anchorFor(view, date, selected) });
  setAgendaDate(selected);
  document.querySelector(`[data-focus-id="day-${selected}"]`)?.focus(); // render sudah selesai (sinkron); fokus kembali ke sini saat dialog ditutup
  openScheduleModal({ date: selected });
}

export function bindCalendarActions(root) {
  delegate(root, 'click', '[data-action="cal-view"]', (_event, element) => {
    setCalendar({ view: element.dataset.view });
  });

  const step = (direction) => {
    const { view, date } = getUi().calendar;
    const next = shiftDate(view, date, direction);
    setCalendar({ date: next, selected: next });
  };
  delegate(root, 'click', '[data-action="cal-prev"]', () => step(-1));
  delegate(root, 'click', '[data-action="cal-next"]', () => step(1));
  delegate(root, 'click', '[data-action="cal-today"]', () => {
    const today = getTodayKey();
    setCalendar({ date: today, selected: today });
  });

  delegate(root, 'click', '[data-action="cal-select-day"]', (_event, element) => chooseDay(element.dataset.date));

  // Tampilan Week: bagian kosong kolom hari juga bisa diklik (tombol event/deadline punya aksi sendiri)
  delegate(root, 'click', '.week-day[data-date]', (event, column) => {
    if (event.target.closest('button, a, input')) return;
    chooseDay(column.dataset.date);
  });

  // Tombol panah di grid hari (month) / kepala hari (week): hanya memindah pilihan. Enter/Spasi membuka Add Schedule.
  root.addEventListener('keydown', (event) => {
    const target = event.target instanceof Element ? event.target.closest('[data-action="cal-select-day"]') : null;
    if (!target) return;
    const next = moveSelection(target.dataset.date, event.key);
    if (!next) return;
    event.preventDefault();
    const { view, date } = getUi().calendar;
    setCalendar({ selected: next, date: anchorFor(view, date, next) });
    document.querySelector(`[data-focus-id="day-${next}"]`)?.focus(); // render sudah selesai (sinkron)
  });

  // Menambah event baru lewat "Add Schedule" (features/schedule); di sini hanya edit/hapus.
  delegate(root, 'click', '[data-action="edit-event"]', (_event, element) => {
    openScheduleModal({ eventId: element.dataset.id });
  });
  delegate(root, 'click', '[data-action="delete-event"]', (_event, element) => {
    const row = element.closest('.task-row');
    deleteEventFlow(element.dataset.id, {
      beforeRemove: () => {
        if (!row?.isConnected) return undefined;
        row.classList.add('is-vanishing');
        return new Promise((resolve) => setTimeout(resolve, 450));
      },
    });
  });

  // ---- Panel Today Schedule (dashboard) ---------------------------------------
  delegate(root, 'click', '[data-action="agenda-prev"]', () => setAgendaDate(addDays(getUi().agendaDate, -1)));
  delegate(root, 'click', '[data-action="agenda-next"]', () => setAgendaDate(addDays(getUi().agendaDate, 1)));
  delegate(root, 'click', '[data-action="agenda-today"]', () => setAgendaDate(getTodayKey()));
  delegate(root, 'click', '[data-action="agenda-select"]', (_event, element) => setAgendaDate(element.dataset.date));
}
