/**
 * timer-panel.js
 * Panel TIMER (Pomodoro) di dashboard, bertema pixel/arcade.
 *
 * PENTING: markup di sini sengaja STATIS (tidak berisi angka yang berubah tiap detik).
 * main.js hanya menggambar ulang dashboard bila string HTML berubah; kalau angka detik ikut
 * di dalam HTML, seluruh dashboard akan digambar ulang setiap detik dan animasinya restart.
 * Angka, progres, dan status diperbarui langsung di DOM oleh features/timer/timer-actions.js
 * (lewat atribut data-* dan variabel CSS pada elemen .timer).
 */
import { html } from '../utils/dom-utils.js';
import { icon } from './icons.js';
import { TIMER_MODES, formatClock } from '../services/timer-service.js';

const modeButtons = Object.entries(TIMER_MODES).map(([key, mode]) => html`
  <button type="button" class="timer__mode" data-action="timer-mode" data-mode="${key}"
    data-focus-id="timer-mode-${key}" aria-pressed="false"
    title="${mode.minutes} minutes">${mode.label}</button>`);

/** Jam pasir pixel 16x20. Pasir atas/bawah diskalakan lewat variabel CSS --rem / --done. */
const hourglass = html`
  <svg class="timer__glass" viewBox="0 0 16 20" shape-rendering="crispEdges" aria-hidden="true" focusable="false">
    <path class="timer__interior" d="M4 2h8v2H4zM5 4h6v1H5zM6 5h4v1H6zM7 6h2v8H7zM6 14h4v1H6zM5 15h6v1H5zM4 16h8v2H4z"/>
    <g class="timer__sand timer__sand--top"><path d="M4 2h8v2H4zM5 4h6v1H5zM6 5h4v1H6z"/></g>
    <g class="timer__sand timer__sand--bottom"><path d="M6 14h4v1H6zM5 15h6v1H5zM4 16h8v2H4z"/></g>
    <path class="timer__stream" d="M8 6V14" />
    <path class="timer__frame" d="M2 1h12v1H2zM2 18h12v1H2zM3 2h1v2H3zM12 2h1v2h-1zM4 4h1v1H4zM11 4h1v1h-1zM5 5h1v1H5zM10 5h1v1h-1zM6 6h1v8H6zM9 6h1v8H9zM5 14h1v1H5zM10 14h1v1h-1zM4 15h1v1H4zM11 15h1v1h-1zM3 16h1v2H3zM12 16h1v2h-1z"/>
  </svg>`;

const sparkles = Array.from({ length: 6 }, (_unused, i) => html`<i class="timer__spark timer__spark--${i}"></i>`);

/** "25:00" dipecah jadi [jam :] menit : detik supaya tanda ":" bisa berkedip sendiri lewat CSS. Jam hanya tampil bila >= 1 jam. */
function clockParts(totalSeconds) {
  const [minutes, seconds] = formatClock(totalSeconds).split(':');
  return html`<span data-timer-hour hidden></span><span class="timer__colon" data-timer-hour-colon hidden>:</span><span data-timer-min>${minutes}</span><span class="timer__colon">:</span><span data-timer-sec>${seconds}</span>`;
}

/** Popup kecil tepat di atas panel (selebar panel): atur fokus dari jam sekarang sampai jam yang dipilih. */
const untilPopup = html`
  <div class="timer__pop" id="timer-pop" data-timer-pop role="dialog" aria-label="Set focus until a time" hidden>
    <div class="timer__pop-row">
      <div class="timer__pop-field">
        <span class="timer__pop-cap font-pixel">NOW</span>
        <span class="timer__pop-now font-pixel" data-timer-now>--:--</span>
      </div>
      <span class="timer__pop-arrow" aria-hidden="true">${icon('chevron-right', { size: 14 })}</span>
      <label class="timer__pop-field" for="timer-until">
        <span class="timer__pop-cap font-pixel">UNTIL</span>
        <input type="time" class="timer__pop-input" id="timer-until" data-timer-until data-focus-id="timer-until">
      </label>
    </div>
    <div class="timer__pop-chips" role="group" aria-label="Quick durations">
      ${[30, 60, 120].map((minutes) => html`<button type="button" class="timer__chip font-pixel" data-action="timer-until-add" data-minutes="${minutes}" data-focus-id="timer-chip-${minutes}">+${minutes < 60 ? `${minutes}M` : `${minutes / 60}H`}</button>`)}
    </div>
    <p class="timer__pop-info" data-timer-pop-info role="status">Pick an end time</p>
    <div class="timer__pop-actions">
      <button type="button" class="px-btn px-btn--yellow px-btn--sm" data-action="timer-until-set" data-focus-id="timer-until-set" disabled>SET &amp; START</button>
      <button type="button" class="px-btn px-btn--ghost px-btn--sm" data-action="timer-until-close" data-focus-id="timer-until-close">CANCEL</button>
    </div>
  </div>`;

export function timerPanel() {
  return html`
    <section class="px-panel timer" data-status="idle" data-mode="focus" aria-labelledby="timer-title">
      <header class="px-panel__head timer__head">
        <h2 class="px-panel__title font-pixel" id="timer-title">TIMER</h2>
        <button type="button" class="icon-btn icon-btn--framed timer__clock" data-action="timer-clock" data-focus-id="timer-clock"
          aria-haspopup="dialog" aria-expanded="false" aria-controls="timer-pop" aria-label="Set focus until a time" title="Focus until...">
          ${icon('clock', { size: 14 })}
        </button>
        <button type="button" class="icon-btn icon-btn--framed timer__mute" data-action="timer-mute" data-focus-id="timer-mute"
          aria-pressed="false" aria-label="Sound on" title="Sound">
          <svg viewBox="0 0 10 10" width="14" height="14" shape-rendering="crispEdges" aria-hidden="true" fill="currentColor">
            <path d="M1 4h2l2-2h1v6H5L3 6H1z"/>
            <path class="timer__wave" d="M7 3h1v4H7zM8 2h1v1H8zM8 7h1v1H8z"/>
            <path class="timer__cross" d="M7 3h1v1H7zM9 3h1v1H9zM8 4h1v2H8zM7 6h1v1H7zM9 6h1v1H9z"/>
          </svg>
        </button>
      </header>

      <div class="timer__modes" role="group" aria-label="Timer mode">${modeButtons}</div>

      <div class="timer__face">
        ${hourglass}
        <div class="timer__readout">
          <span class="timer__label font-pixel" data-timer-label>READY</span>
          <div class="timer__digits font-pixel" role="timer" aria-live="off" data-timer-digits>${clockParts(TIMER_MODES.focus.minutes * 60)}</div>
        </div>
        <div class="timer__sparks" aria-hidden="true">${sparkles}</div>
      </div>

      <div class="timer__bar" aria-hidden="true"><div class="timer__fill"></div></div>

      <div class="timer__controls">
        <button type="button" class="px-btn px-btn--yellow px-btn--sm timer__go" data-action="timer-toggle" data-focus-id="timer-toggle">START</button>
        <button type="button" class="px-btn px-btn--ghost px-btn--sm" data-action="timer-reset" data-focus-id="timer-reset">RESET</button>
      </div>
      <span class="visually-hidden" role="status" data-timer-status></span>
      ${untilPopup}
    </section>
  `;
}
