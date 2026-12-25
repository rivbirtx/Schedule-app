/** Lencana status waktu jadwal (SOON / NOW / LATE), dipakai Today Schedule dan All Tasks. */
import { html } from '../utils/dom-utils.js';
import { icon } from './icons.js';

export function statusBadge({ id, minutes = 0 }) {
  if (id === 'soon') return html`<span class="status-badge status-badge--soon">${icon('clock', { size: 10 })} SOON ${minutes}m</span>`;
  if (id === 'now') return html`<span class="status-badge status-badge--now"><i aria-hidden="true"></i> NOW</span>`;
  if (id === 'late') return html`<span class="status-badge status-badge--late">${icon('alert', { size: 10 })} LATE</span>`;
  return '';
}
