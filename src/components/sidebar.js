/**
 * sidebar.js
 * Navigasi utama (desktop & tablet) dan bottom navigation (mobile).
 * Navigasi memakai <a href="#/halaman">, jadi bisa dipakai keyboard, di-bookmark, dan tombol Back berfungsi.
 * Hash dibaca oleh features/navigation/router.js.
 */
import { html, assetUrl } from '../utils/dom-utils.js';
import { PAGES } from '../data/constants.js';
import { icon } from './icons.js';

const HEART_SLOTS = 4;

function navLink(page, activePage, variant) {
  const active = page.id === activePage;
  return html`
    <a class="${variant}__link ${active ? 'is-active' : ''}" href="#/${page.id}" aria-current="${active ? 'page' : 'false'}">
      ${icon(page.icon, { size: variant === 'bottom-nav' ? 20 : 18 })}
      <span class="${variant}__label">${page.label}</span>
    </a>
  `;
}


export function renderSidebar({ ui, progress }) {
  return html`
    <nav class="sidebar__nav" aria-label="Main navigation">
      ${PAGES.map((page) => navLink(page, ui.page, 'sidebar'))}
    </nav>
    <div class="sidebar__scene">
      <img class="pixelated" src="${assetUrl('assets/images/scene.svg')}" alt="Pixel Cadet standing in a meadow" width="144" height="108" />
    </div>
    <div class="sidebar__cheer font-pixel">KEEP GOING!<br />YOU CAN DO IT!</div>
    ${hearts(progress.streak)}
  `;
}

export function renderBottomNav({ ui }) {
  return html`${PAGES.map((page) => navLink(page, ui.page, 'bottom-nav'))}`;
}
