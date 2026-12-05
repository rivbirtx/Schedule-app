/**
 * icons.js
 * Ikon pixel art yang konsisten. Setiap ikon adalah grid teks 10x10 ('#' = pixel terisi).
 * Grid diubah menjadi <svg> yang warnanya mengikuti `currentColor`, jadi cukup mengatur
 * `color` di CSS/Tailwind (mis. `text-yellow`) untuk mewarnai ikon.
 *
 * Menambah ikon: tambahkan satu entri di GRIDS (10 baris x 10 karakter), lalu panggil
 * icon('nama-baru'). Tidak perlu aset gambar tambahan.
 */

import { raw } from '../utils/dom-utils.js';

const GRIDS = {
  calendar: [
    '.##....##.', '.##....##.', '##########', '#........#', '#.##.##..#',
    '#.##.##..#', '#........#', '#.##.##..#', '#.##.##..#', '##########',
  ],
  tasks: [
    '##########', '#........#', '#......#.#', '#.#...##.#', '#.##.##..#',
    '#..###...#', '#...#....#', '#........#', '#........#', '##########',
  ],
  plus: [
    '....##....', '....##....', '....##....', '....##....', '##########',
    '##########', '....##....', '....##....', '....##....', '....##....',
  ],
  trash: [
    '...####...', '##########', '.########.', '.#.#..#.#.', '.#.#..#.#.',
    '.#.#..#.#.', '.#.#..#.#.', '.#.#..#.#.', '.########.', '..........',
  ],
  check: [
    '..........', '.........#', '........##', '#......##.', '##....##..',
    '.##..##...', '..####....', '...##.....', '..........', '..........',
  ],
  x: [
    '##......##', '###....###', '.###..###.', '..######..', '...####...',
    '...####...', '..######..', '.###..###.', '###....###', '##......##',
  ],
  'chevron-left': [
    '.....##...', '....##....', '...##.....', '..##......', '.##.......',
    '.##.......', '..##......', '...##.....', '....##....', '.....##...',
  ],
  'chevron-right': [
    '...##.....', '....##....', '.....##...', '......##..', '.......##.',
    '.......##.', '......##..', '.....##...', '....##....', '...##.....',
  ],
  clock: [
    '..######..', '.#......#.', '#...#....#', '#...#....#', '#...#....#',
    '#...####.#', '#........#', '.#......#.', '..######..', '..........',
  ],
  star: [
    '....##....', '....##....', '...####...', '##########', '.########.',
    '..######..', '..######..', '.###..###.', '.##....##.', '##......##',
  ],
  search: [
    '..####....', '.#....#...', '#......#..', '#......#..', '#......#..',
    '.#....#...', '..####.#..', '.......##.', '........##', '.........#',
  ],
  alert: [
    '##########', '##########', '####..####', '####..####', '####..####',
    '####..####', '##########', '####..####', '####..####', '##########',
  ],
  'arrow-up': [
    '....##....', '...####...', '..######..', '.########.', '....##....',
    '....##....', '....##....', '....##....', '....##....', '..........',
  ],
  'arrow-down': [
    '..........', '....##....', '....##....', '....##....', '....##....',
    '.########.', '..######..', '...####...', '....##....', '..........',
  ],
};

/** Grid -> path SVG tunggal (run-length per baris supaya ringan). */
function gridToPath(rows) {
  let path = '';
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      if (row[x] !== '#') {
        x += 1;
        continue;
      }
      let run = 1;
      while (row[x + run] === '#') run += 1;
      path += `M${x} ${y}h${run}v1h-${run}z`;
      x += run;
    }
  });
  return path;
}

const PATHS = Object.fromEntries(Object.entries(GRIDS).map(([name, rows]) => [name, gridToPath(rows)]));

/**
 * @param {string} name   nama ikon (lihat GRIDS)
 * @param {{size?: number|string, label?: string, className?: string}} [options]
 *        label diisi -> ikon diumumkan pembaca layar; kosong -> disembunyikan (dekoratif)
 */
export function icon(name, { size = 16, label = '', className = '' } = {}) {
  const path = PATHS[name] ?? PATHS.star;
  const accessibility = label ? `role="img" aria-label="${label.replace(/"/g, '&quot;')}"` : 'aria-hidden="true"';
  return raw(
    `<svg class="pixel-icon ${className}" viewBox="0 0 10 10" width="${size}" height="${size}" fill="currentColor" shape-rendering="crispEdges" focusable="false" ${accessibility}><path d="${path}"/></svg>`,
  );
}

export const ICON_NAMES = Object.keys(GRIDS);
