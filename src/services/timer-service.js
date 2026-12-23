/**
 * timer-service.js
 * Logika Pomodoro-timer yang MURNI (tanpa DOM, tanpa LocalStorage, tanpa Date.now()).
 * Waktu "sekarang" selalu dikirim sebagai argumen `now` (milidetik), jadi mudah diuji.
 *
 * Bentuk state timer:
 *   {
 *     mode: 'focus' | 'short' | 'long',
 *     status: 'idle' | 'running' | 'paused' | 'done',
 *     durationMs,           // panjang sesi untuk mode ini
 *     remainingMs,          // sisa waktu saat TIDAK berjalan
 *     endsAt,               // timestamp selesai saat berjalan (null bila tidak)
 *     sessions: { date, count },   // jumlah sesi FOCUS yang selesai pada hari `date`
 *     muted
 *   }
 *
 * Saat berjalan, sisa waktu dihitung dari `endsAt - now`, bukan dikurangi tiap detik.
 * Hasilnya tetap akurat walau tab di-background-kan atau halaman dimuat ulang.
 */

export const TIMER_MODES = {
  focus: { label: 'FOCUS', minutes: 25 },
  short: { label: 'SHORT', minutes: 5 },
  long: { label: 'LONG', minutes: 15 },
};
export const TIMER_MODE_KEYS = Object.keys(TIMER_MODES);
/** Setelah sekian sesi FOCUS, istirahat berikutnya adalah LONG. */
export const SESSIONS_PER_ROUND = 4;
/** Sisa detik terakhir yang diberi efek "mendesak" (angka merah berkedip). */
export const URGENT_SECONDS = 10;

const STATUSES = ['idle', 'running', 'paused', 'done'];

function durationOf(mode) {
  return TIMER_MODES[mode].minutes * 60_000;
}

export function createTimer(mode = 'focus') {
  const safeMode = TIMER_MODES[mode] ? mode : 'focus';
  return {
    mode: safeMode,
    status: 'idle',
    durationMs: durationOf(safeMode),
    remainingMs: durationOf(safeMode),
    endsAt: null,
    sessions: { date: null, count: 0 },
    muted: false,
  };
}

/** Sisa waktu (ms) pada saat `now`. Tidak pernah negatif. */
export function getRemainingMs(timer, now) {
  if (timer.status === 'running') return Math.max(0, timer.endsAt - now);
  if (timer.status === 'done') return 0;
  return timer.remainingMs;
}

/** Sisa waktu dibulatkan ke atas ke detik penuh (25:00 baru berubah jadi 24:59 setelah 1 detik). */
export function getRemainingSeconds(timer, now) {
  return Math.ceil(getRemainingMs(timer, now) / 1000);
}

/** "MM:SS" */
export function formatClock(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/** Kemajuan 0..1 (0 = baru mulai, 1 = selesai). */
export function getProgress(timer, now) {
  if (timer.status === 'done') return 1;
  const ratio = 1 - getRemainingMs(timer, now) / timer.durationMs;
  return Math.min(1, Math.max(0, ratio));
}

export function startTimer(timer, now) {
  if (timer.status === 'running' || timer.status === 'done') return timer;
  const remainingMs = timer.remainingMs > 0 ? timer.remainingMs : timer.durationMs;
  return { ...timer, status: 'running', remainingMs, endsAt: now + remainingMs };
}

export function pauseTimer(timer, now) {
  if (timer.status !== 'running') return timer;
  return { ...timer, status: 'paused', remainingMs: getRemainingMs(timer, now), endsAt: null };
}

/** Kembali ke awal untuk mode yang sama. Jumlah sesi hari ini tidak berubah. */
export function resetTimer(timer) {
  return { ...timer, status: 'idle', durationMs: durationOf(timer.mode), remainingMs: durationOf(timer.mode), endsAt: null };
}

/** Ganti mode (FOCUS/SHORT/LONG); otomatis berhenti dan kembali ke awal. */
export function setTimerMode(timer, mode) {
  if (!TIMER_MODES[mode]) return timer;
  return resetTimer({ ...timer, mode });
}

/** Mode yang disarankan setelah sesi ini selesai. */
export function getNextMode(timer, todayKey) {
  if (timer.mode !== 'focus') return 'focus';
  const count = getSessionsToday(timer, todayKey);
  return count > 0 && count % SESSIONS_PER_ROUND === 0 ? 'long' : 'short';
}

export function getSessionsToday(timer, todayKey) {
  return timer.sessions.date === todayKey ? timer.sessions.count : 0;
}

/**
 * Dipanggil berkala. Bila waktu habis: status -> 'done' dan (untuk FOCUS) hitung satu sesi.
 * @returns {{ timer: object, finished: boolean }}
 */
export function tickTimer(timer, now, todayKey) {
  if (timer.status !== 'running' || now < timer.endsAt) return { timer, finished: false };
  const sessions = timer.mode === 'focus'
    ? { date: todayKey, count: getSessionsToday(timer, todayKey) + 1 }
    : timer.sessions;
  return {
    timer: { ...timer, status: 'done', remainingMs: 0, endsAt: null, sessions },
    finished: true,
  };
}

export function toggleMute(timer) {
  return { ...timer, muted: !timer.muted };
}

/** Bersihkan data mentah dari LocalStorage (bisa rusak/diubah manual) menjadi state yang valid. */
export function normalizeTimer(raw) {
  const base = createTimer(raw && TIMER_MODES[raw.mode] ? raw.mode : 'focus');
  if (!raw || typeof raw !== 'object') return base;

  const count = Number.isInteger(raw.sessions?.count) && raw.sessions.count >= 0 ? raw.sessions.count : 0;
  const date = typeof raw.sessions?.date === 'string' ? raw.sessions.date : null;
  const timer = { ...base, sessions: { date, count }, muted: raw.muted === true };

  const status = STATUSES.includes(raw.status) ? raw.status : 'idle';
  const remaining = Number.isFinite(raw.remainingMs) ? Math.min(base.durationMs, Math.max(0, raw.remainingMs)) : base.durationMs;

  if (status === 'running' && Number.isFinite(raw.endsAt)) {
    return { ...timer, status: 'running', endsAt: raw.endsAt, remainingMs: remaining };
  }
  if (status === 'paused' && remaining > 0) return { ...timer, status: 'paused', remainingMs: remaining };
  if (status === 'done') return { ...timer, status: 'done', remainingMs: 0 };
  return timer;
}
