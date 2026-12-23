/**
 * timer-actions.js
 * Menghubungkan panel TIMER dengan timer-service.
 *
 *   - klik tombol (data-action="timer-...")  -> ubah state timer
 *   - ticker 250 ms                          -> perbarui angka/progres BILA detiknya berubah
 *   - MutationObserver pada #page            -> sinkronkan ulang saat dashboard digambar ulang
 *
 * State timer disimpan di LocalStorage dengan kunci SENDIRI (bukan kunci data aplikasi),
 * sehingga fitur task/jadwal/notes tidak tersentuh sama sekali.
 */
import { delegate } from '../../utils/dom-utils.js';
import { getTodayKey } from '../../utils/date-utils.js';
import { showToast } from '../../components/toast.js';
import {
  TIMER_MODES, SESSIONS_PER_ROUND, URGENT_SECONDS,
  createTimer, normalizeTimer, startTimer, pauseTimer, resetTimer, setTimerMode, toggleMute,
  tickTimer, getNextMode, getSessionsToday, getRemainingSeconds, getProgress, formatClock,
} from '../../services/timer-service.js';

export const TIMER_STORAGE_KEY = 'pixelschedule.timer.v1';
const TICK_MS = 250;
const SEGMENTS = 20;

let timer = createTimer();
let audioContext = null;
let baseTitle = '';

/* ---- penyimpanan ------------------------------------------------------------------- */

function loadTimer() {
  try {
    const raw = window.localStorage.getItem(TIMER_STORAGE_KEY);
    return raw ? normalizeTimer(JSON.parse(raw)) : createTimer();
  } catch {
    return createTimer();
  }
}

function saveTimer() {
  try {
    window.localStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify(timer));
  } catch {
    // Penyimpanan penuh/diblokir: timer tetap jalan, hanya tidak bertahan setelah reload.
  }
}

/* ---- suara 8-bit ------------------------------------------------------------------- */

/** AudioContext dibuat saat klik pengguna supaya tidak diblokir autoplay policy browser. */
function prepareAudio() {
  try {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    audioContext ??= new Ctor();
    if (audioContext.state === 'suspended') audioContext.resume();
  } catch {
    audioContext = null;
  }
}

function beep() {
  if (timer.muted || !audioContext) return;
  try {
    const start = audioContext.currentTime + 0.02;
    [660, 880, 1320].forEach((freq, i) => {
      const osc = audioContext.createOscillator();
      const gain = audioContext.createGain();
      osc.type = 'square';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, start + i * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.08, start + i * 0.16 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + i * 0.16 + 0.13);
      osc.connect(gain).connect(audioContext.destination);
      osc.start(start + i * 0.16);
      osc.stop(start + i * 0.16 + 0.14);
    });
  } catch {
    // Suara hanya pelengkap.
  }
}

/* ---- tampilan (hanya menyentuh atribut/teks, tidak menggambar ulang) -------------------- */

function setText(element, value) {
  if (element && element.textContent !== value) element.textContent = value;
}
function setAttr(element, name, value) {
  if (element && element.getAttribute(name) !== value) element.setAttribute(name, value);
}

const STATUS_LABEL = {
  idle: 'READY',
  running: 'RUNNING',
  paused: 'PAUSED',
  done: 'TIME UP!',
};

/** Terakhir kali tampilan disinkronkan, per elemen .timer, supaya tidak menulis DOM tanpa perlu. */
let lastSignature = '';
let lastRoot = null;

function syncView(force = false) {
  const root = document.querySelector('.timer');
  if (!root) return;

  const now = Date.now();
  const today = getTodayKey();
  const seconds = getRemainingSeconds(timer, now);
  const urgent = timer.status === 'running' && seconds <= URGENT_SECONDS;
  const segments = Math.floor(getProgress(timer, now) * SEGMENTS);
  const sessions = getSessionsToday(timer, today);
  const signature = [timer.mode, timer.status, seconds, urgent, segments, sessions, timer.muted].join('|');
  if (!force && root === lastRoot && signature === lastSignature) return;
  lastRoot = root;
  lastSignature = signature;

  const clock = formatClock(seconds);
  const progress = getProgress(timer, now);

  setAttr(root, 'data-status', timer.status);
  setAttr(root, 'data-mode', timer.mode);
  setAttr(root, 'data-urgent', urgent ? 'true' : 'false');
  root.style.setProperty('--rem', String(Math.max(0, 1 - progress).toFixed(3)));
  root.style.setProperty('--done', String(progress.toFixed(3)));
  root.style.setProperty('--seg', String(segments));

  const digits = root.querySelector('[data-timer-digits]');
  const [minutes, secs] = clock.split(':');
  setText(digits?.querySelector('[data-timer-min]'), minutes);
  setText(digits?.querySelector('[data-timer-sec]'), secs);
  setAttr(digits, 'aria-label', `${Math.floor(seconds / 60)} minutes ${seconds % 60} seconds left`);

  const modeLabel = TIMER_MODES[timer.mode].label;
  setText(root.querySelector('[data-timer-label]'), timer.status === 'running' ? modeLabel : STATUS_LABEL[timer.status]);

  root.querySelectorAll('[data-action="timer-mode"]').forEach((button) => {
    setAttr(button, 'aria-pressed', button.dataset.mode === timer.mode ? 'true' : 'false');
  });

  const toggle = root.querySelector('[data-action="timer-toggle"]');
  setText(toggle, { idle: 'START', running: 'PAUSE', paused: 'RESUME', done: 'NEXT' }[timer.status]);

  // Bintang: sesi FOCUS hari ini dalam satu putaran (4 bintang), plus total.
  const lit = sessions === 0 ? 0 : ((sessions - 1) % SESSIONS_PER_ROUND) + 1;
  root.querySelectorAll('.timer__star').forEach((star, i) => star.classList.toggle('is-on', i < lit));
  setText(root.querySelector('.timer__count'), `x${sessions}`);
  setAttr(root.querySelector('.timer__stars'), 'aria-label', `Focus sessions completed today: ${sessions}`);

  const mute = root.querySelector('[data-action="timer-mute"]');
  setAttr(mute, 'aria-pressed', timer.muted ? 'true' : 'false');
  setAttr(mute, 'aria-label', timer.muted ? 'Sound off' : 'Sound on');

  // Judul tab: tampilkan sisa waktu saat berjalan.
  if (timer.status === 'running') document.title = `${clock} - ${modeLabel} | ${baseTitle}`;
  else if (timer.status === 'done') document.title = `TIME UP! | ${baseTitle}`;
  else document.title = baseTitle;
}

/** Pembaca layar: umumkan hanya perubahan status, bukan tiap detik. */
let lastAnnounced = '';
function announce(text) {
  if (text === lastAnnounced) return;
  lastAnnounced = text;
  setText(document.querySelector('[data-timer-status]'), text);
}

function flip() {
  const glass = document.querySelector('.timer__glass');
  if (!glass) return;
  glass.classList.remove('is-flip');
  void glass.getBoundingClientRect();     // paksa restart animasi
  glass.classList.add('is-flip');
  window.setTimeout(() => glass.classList.remove('is-flip'), 520);   // selesai -> jangan ikut animasi saat status berganti
}

/* ---- alur utama ----------------------------------------------------------------------- */

function handleFinished() {
  beep();
  const next = TIMER_MODES[getNextMode(timer, getTodayKey())].label;
  showToast({
    type: 'success',
    message: timer.mode === 'focus' ? 'Focus session complete!' : 'Break is over!',
    detail: `Next up: ${next}`,
  });
  announce(timer.mode === 'focus' ? 'Focus session complete' : 'Break is over');
}

function update(next, { announceText } = {}) {
  timer = next;
  saveTimer();
  if (announceText) announce(announceText);
  syncView(true);
}

function onTick() {
  if (timer.status === 'running') {
    const result = tickTimer(timer, Date.now(), getTodayKey());
    if (result.finished) {
      timer = result.timer;
      saveTimer();
      handleFinished();
      syncView(true);
      return;
    }
  }
  syncView();
}

export function bindTimerActions(root) {
  baseTitle = document.title;
  timer = loadTimer();

  // Bila waktu habis saat halaman tertutup: tandai selesai (dan hitung sesi) tanpa bunyi.
  const catchUp = tickTimer(timer, Date.now(), getTodayKey());
  if (catchUp.finished) {
    timer = catchUp.timer;
    saveTimer();
  }

  delegate(root, 'click', '[data-action="timer-toggle"]', () => {
    prepareAudio();
    if (timer.status === 'running') {
      update(pauseTimer(timer, Date.now()), { announceText: 'Timer paused' });
    } else if (timer.status === 'done') {
      update(setTimerMode(timer, getNextMode(timer, getTodayKey())), { announceText: 'Ready for the next session' });
      flip();
    } else {
      update(startTimer(timer, Date.now()), { announceText: `${TIMER_MODES[timer.mode].label} started` });
    }
  });

  delegate(root, 'click', '[data-action="timer-reset"]', () => {
    update(resetTimer(timer), { announceText: 'Timer reset' });
    flip();
  });

  delegate(root, 'click', '[data-action="timer-mode"]', (_event, element) => {
    if (element.dataset.mode === timer.mode && timer.status === 'idle') return;
    update(setTimerMode(timer, element.dataset.mode), { announceText: `${TIMER_MODES[element.dataset.mode].label} mode` });
    flip();
  });

  delegate(root, 'click', '[data-action="timer-mute"]', () => {
    update(toggleMute(timer));
  });

  // Dashboard digambar ulang (task berubah, pergantian menit, ...): panel timer baru harus disinkronkan.
  const page = document.getElementById('page');
  if (page) new MutationObserver(() => syncView(true)).observe(page, { childList: true });

  window.setInterval(onTick, TICK_MS);
  document.addEventListener('visibilitychange', onTick);
  window.addEventListener('storage', (event) => {
    if (event.key !== TIMER_STORAGE_KEY) return;
    timer = loadTimer();
    syncView(true);
  });

  syncView(true);
}
