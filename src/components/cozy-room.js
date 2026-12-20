/**
 * cozy-room.js
 * "Pixel Cozy Room": ruangan kerja pixel art yang bergerak sendiri (idle animation).
 * Komponen ini HANYA dekorasi: tidak membaca data task, progress, atau storage.
 *
 * Menggantikan tampilan panel "Progress Chart" di dashboard (lihat src/pages/dashboard.js).
 * Fungsi progressChart() di charts.js tetap ada dan bisa dipakai lagi.
 *
 * Struktur: lima layer SVG yang ditumpuk (position: absolute) dengan viewBox yang sama,
 * sehingga semuanya selalu sejajar berapa pun ukuran panelnya. Setiap layer punya animasi sendiri:
 *
 *   1. back    : dinding, rak + robot, cahaya lampu & monitor di dinding
 *   2. window  : langit malam, kota, pohon, awan, hujan, kilat  (di-clip ke kaca jendela)
 *   3. front   : bingkai jendela + tirai, meja, lampu, monitor, mug, kucing tidur, tanaman
 *   4. monitor : kucing garis cyan di layar monitor (kedip, telinga, ekspresi)
 *   5. steam   : uap kopi
 *
 * Gambar dibuat dari "pixel" (rect/path) di grid 220 x 100. Bagian tengah (x 35-185) adalah komposisi
 * utama; sisi kiri dan kanan hanya perpanjangan dinding & meja supaya panel yang lebih lebar
 * tetap terisi tanpa memotong objek penting.
 *
 * Semua gerak memakai CSS animation (transform + opacity), tanpa library dan tanpa JavaScript saat berjalan.
 * Gaya & @keyframes ada di src/styles/cozy-room.css.
 *
 * Markup dibuat deterministik (tanpa Math.random), jadi hasil html`` selalu sama dan
 * pemeriksaan "HTML tidak berubah" di main.js tetap bisa melewati render ulang.
 */
import { html, raw } from '../utils/dom-utils.js';

// ---- Helper pixel art --------------------------------------------------------------------------

/**
 * Ubah gambar ASCII jadi <path> SVG (satu path per warna). Karakter '.' atau spasi = transparan.
 * rows    : array string, satu string per baris pixel
 * palette : { karakter: '#warna' }
 */
function sprite(rows, palette, ox = 0, oy = 0) {
  const paths = {};
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') {
        x += 1;
        continue;
      }
      let end = x;
      while (end < row.length && row[end] === ch) end += 1;
      (paths[ch] ??= []).push(`M${ox + x} ${oy + y}h${end - x}v1h-${end - x}z`);
      x = end;
    }
  });
  return Object.entries(paths)
    .map(([ch, d]) => `<path fill="${palette[ch]}" d="${d.join('')}"/>`)
    .join('');
}

const rect = (x, y, w, h, fill, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"${extra ? ` ${extra}` : ''}/>`;

/** Pengacak sederhana dengan seed tetap, supaya bentuk kota selalu sama di setiap render. */
function seededRandom(seed) {
  let value = seed;
  return () => {
    value = (value * 1664525 + 1013904223) % 4294967296;
    return value / 4294967296;
  };
}

/**
 * Kanvas pixel kecil untuk bentuk organik (daun, kucing, awan, pohon).
 * Bentuk digambar dengan elips/garis/kotak per pixel, lalu diubah jadi sprite().
 */
function makeGrid(w, h) {
  const cells = Array.from({ length: h }, () => Array(w).fill('.'));
  const grid = {
    set(x, y, ch) {
      const ix = Math.floor(x);
      const iy = Math.floor(y);
      if (ix >= 0 && ix < w && iy >= 0 && iy < h) cells[iy][ix] = ch;
      return grid;
    },
    get(x, y) {
      return cells[y]?.[x] ?? '.';
    },
    /** Elips (boleh diputar). pick bisa berupa karakter atau fungsi (x, y, u, v) -> karakter. */
    ellipse(cx, cy, rx, ry, pick, angle = 0) {
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      for (let y = 0; y < h; y += 1) {
        for (let x = 0; x < w; x += 1) {
          const dx = x + 0.5 - cx;
          const dy = y + 0.5 - cy;
          const u = (dx * cos + dy * sin) / rx;
          const v = (-dx * sin + dy * cos) / ry;
          if (u * u + v * v <= 1) {
            const ch = typeof pick === 'function' ? pick(x, y, u, v) : pick;
            if (ch) cells[y][x] = ch;
          }
        }
      }
      return grid;
    },
    rect(x, y, rw, rh, ch) {
      for (let yy = y; yy < y + rh; yy += 1) for (let xx = x; xx < x + rw; xx += 1) grid.set(xx, yy, ch);
      return grid;
    },
    line(x0, y0, x1, y1, ch, thick = 1) {
      const steps = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2) || 1;
      for (let i = 0; i <= steps; i += 1) {
        const px = x0 + ((x1 - x0) * i) / steps;
        const py = y0 + ((y1 - y0) * i) / steps;
        grid.set(px, py, ch);
        if (thick > 1) grid.set(px + 1, py, ch);
      }
      return grid;
    },
    /** Beri kontur 1 pixel di sekeliling bentuk yang sudah terisi. */
    outline(ch) {
      const add = [];
      for (let y = 0; y < h; y += 1) {
        for (let x = 0; x < w; x += 1) {
          if (cells[y][x] !== '.') continue;
          const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => (cells[y + dy]?.[x + dx] ?? '.') !== '.');
          if (near) add.push([x, y]);
        }
      }
      add.forEach(([x, y]) => grid.set(x, y, ch));
      return grid;
    },
    rows() {
      return cells.map((row) => row.join(''));
    },
  };
  return grid;
}

/** Daun = elips panjang yang diputar. Sisi atas lebih terang, sisi bawah lebih gelap. */
function leaf(grid, cx, cy, length, width, angleRad, tones = 'ghd') {
  grid.ellipse(cx, cy, length / 2, width / 2, (x, y, u, v) => (v < -0.35 ? tones[1] : v > 0.45 ? tones[2] : tones[0]), angleRad);
}

const rad = (deg) => (deg * Math.PI) / 180;

// ---- Huruf pixel 3x5 (untuk banner "GOOD VIBES") ----------------------------------------------------------------

const FONT = {
  G: ['###', '#..', '#.#', '#.#', '###'],
  O: ['###', '#.#', '#.#', '#.#', '###'],
  D: ['##.', '#.#', '#.#', '#.#', '##.'],
  V: ['#.#', '#.#', '#.#', '#.#', '.#.'],
  I: ['###', '.#.', '.#.', '.#.', '###'],
  B: ['##.', '#.#', '##.', '#.#', '##.'],
  E: ['###', '#..', '##.', '#..', '###'],
  S: ['###', '#..', '###', '..#', '###'],
};

function pixelText(text, x, y, fill) {
  return [...text]
    .map((ch, i) => sprite(FONT[ch], { '#': fill }, x + i * 4, y))
    .join('');
}

// ---- Layer 1: dinding, rak, robot, cahaya ---------------------------------------------------------------

/** Buku berdiri di atas papan. books: [[lebar, tinggi, warna], ...]. lean = geser 1 pixel tiap N baris. */
function bookRow(startX, baseY, books, lean = 0) {
  let x = startX;
  return books
    .map(([w, h, color]) => {
      let out = '';
      for (let row = 0; row < h; row += 1) {
        const shift = lean ? Math.floor((h - 1 - row) / lean) : 0;
        out += rect(x + shift, baseY - 1 - row, w, 1, color);
      }
      out += rect(x + (lean ? Math.floor((h - 1) / lean) : 0), baseY - h, w, 1, '#ffffff', 'opacity="0.18"');
      x += w;
      return out;
    })
    .join('');
}

const ROBOT = [
  '....x......',
  '....w......',
  '..wwwwwww..',
  '.wwwwwwwww.',
  'swvvvvvvvws',
  'swvvvvvvvws',
  'swvvvvvvvws',
  '.wwwwwwwww.',
  '..wwwwwww..',
  '.swwwwwwws.',
  '.swwwswwws.',
  '..wwwwwww..',
  '..ss...ss..',
];

function smallPlant(ox, oy) {
  const g = makeGrid(12, 11);
  leaf(g, 6, 6, 8, 2.6, rad(-90));
  leaf(g, 3.5, 5, 7, 2.6, rad(-150));
  leaf(g, 8.5, 5, 7, 2.6, rad(-30));
  leaf(g, 4.5, 3.5, 6, 2.2, rad(-125));
  leaf(g, 7.5, 3.5, 6, 2.2, rad(-55));
  return sprite(g.rows(), { g: '#3f9d4a', h: '#7bd46a', d: '#256b3a' }, ox, oy);
}

function backLayer() {
  const shelfBoard = (x, y, w) => rect(x, y, w, 2, '#6b4630') + rect(x, y, w, 1, '#9a6a44') + rect(x, y + 2, w, 1, '#150f26');

  const topShelfItems =
    bookRow(64, 20, [[3, 12, '#3b4a9a'], [3, 13, '#6b4fb0']]) +
    bookRow(70, 20, [[3, 11, '#4f6fd0']], 4) +
    sprite(ROBOT, { x: '#9ca3af', w: '#e5e7eb', s: '#8a93a6', v: '#1e1b4b' }, 79, 7) +
    `<g class="cz-robot-eyes">${rect(82, 12, 1, 2, '#22d3ee')}${rect(86, 12, 1, 2, '#22d3ee')}</g>` +
    // pot putih + tanaman
    smallPlant(94, 7) +
    rect(96, 14, 8, 6, '#e8e8f0') +
    rect(95, 14, 10, 1, '#ffffff') +
    rect(96, 18, 8, 2, '#b8b8c8');

  const secondShelfItems =
    rect(71, 35, 10, 2, '#2c2c3c') +
    rect(72, 34, 8, 1, '#3a3a50') +
    sprite(['.g.g.g.', 'ggggggg', '.ggggg.'], { g: '#3f9d4a' }, 72, 31) +
    bookRow(86, 37, [[3, 11, '#b4592a'], [2, 12, '#9b2c3a'], [3, 10, '#2a7f8a'], [3, 12, '#c79a5a'], [3, 9, '#7a2a3a'], [3, 11, '#4a8a5a']]);

  return `
    <svg class="cozy__layer cozy__layer--back" viewBox="0 0 220 100" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="cz-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#12112b"/>
          <stop offset="1" stop-color="#1c1b42"/>
        </linearGradient>
        <radialGradient id="cz-lampwall" cx="50%" cy="50%" r="50%">
          <stop offset="0" stop-color="#ff9a3c" stop-opacity="0.55"/>
          <stop offset="0.55" stop-color="#ff8a2c" stop-opacity="0.18"/>
          <stop offset="1" stop-color="#ff8a2c" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="cz-halo" cx="50%" cy="50%" r="50%">
          <stop offset="0" stop-color="#22d3ee" stop-opacity="0.3"/>
          <stop offset="1" stop-color="#22d3ee" stop-opacity="0"/>
        </radialGradient>
      </defs>
      ${rect(0, 0, 220, 78, 'url(#cz-wall)')}
      ${rect(0, 78, 220, 22, '#0d0c1f')}

      <!-- perpanjangan kiri: bingkai gambar -->
      ${rect(8, 18, 17, 13, '#3b3a7a')}
      ${rect(9, 19, 15, 11, '#120f2e')}
      ${sprite(['..#.....#..', '...#...#...', '..#######..', '.##.###.##.', '###########', '#.#######.#', '#.#.....#.#', '...##.##...'], { '#': '#f472b6' }, 11, 21)}
      <!-- perpanjangan kanan: bingkai pemandangan -->
      ${rect(196, 16, 17, 13, '#3b3a7a')}
      ${rect(197, 17, 15, 11, '#2a1a5e')}
      ${rect(197, 24, 15, 4, '#14102e')}
      ${rect(202, 20, 5, 5, '#facc15')}
      ${rect(197, 25, 15, 3, '#1b1445')}

      <!-- cahaya lampu di dinding + cahaya layar -->
      <ellipse class="cz-lampwall" cx="62" cy="56" rx="34" ry="30" fill="url(#cz-lampwall)"/>
      <ellipse class="cz-halo" cx="96" cy="62" rx="30" ry="20" fill="url(#cz-halo)"/>

      <!-- rak atas -->
      ${shelfBoard(55, 20, 56)}
      ${topShelfItems}
      <!-- rak bawah -->
      ${shelfBoard(65, 37, 46)}
      ${secondShelfItems}
    </svg>`;
}

// ---- Layer 2: jendela (kota malam, pohon, awan, hujan, kilat) ------------------------------------------------

const CLOUD_TONES = { c: '#4b63a8', m: '#2d3f86', d: '#1f2d6a' };

function cloudSprite(width, height, seed) {
  const random = seededRandom(seed);
  const g = makeGrid(width, height);
  const blobs = Math.max(3, Math.floor(width / 7));
  for (let i = 0; i < blobs; i += 1) {
    const cx = 4 + (i * (width - 8)) / (blobs - 1);
    const rx = 4 + random() * 3;
    const ry = 2.4 + random() * 2;
    g.ellipse(cx, height - 4 - random() * 2, rx, ry, (x, y, u, v) => (v < -0.3 ? 'c' : v > 0.4 ? 'd' : 'm'));
  }
  g.rect(3, height - 3, width - 6, 3, 'd');
  return sprite(g.rows(), CLOUD_TONES);
}

function cityLayer() {
  const random = seededRandom(11);
  const lights = ['#facc15', '#facc15', '#fb923c', '#f472b6', '#22d3ee'];
  const blinkClasses = ['', '', '', 'cz-w cz-w-a', 'cz-w cz-w-b', 'cz-w cz-w-c'];
  let out = '';

  const skyline = (fill, minH, maxH, windowStepY, litChance, blink) => {
    let x = -2;
    while (x < 45) {
      const w = 5 + Math.floor(random() * 4);
      const h = minH + Math.floor(random() * (maxH - minH));
      const top = 49 - h;
      out += rect(x, top, w, h, fill);
      for (let wx = x + 1; wx < x + w - 1; wx += 2) {
        for (let wy = top + 2; wy < 47; wy += windowStepY) {
          if (random() < litChance) {
            const light = lights[Math.floor(random() * lights.length)];
            const klass = blink ? blinkClasses[Math.floor(random() * blinkClasses.length)] : '';
            out += rect(wx, wy, 1, 1, blink ? light : '#6a5fb0', klass ? `class="${klass}"` : '');
          }
        }
      }
      x += w + (random() < 0.4 ? 1 : 0);
    }
  };

  skyline('#2a2468', 12, 22, 4, 0.2, false);
  skyline('#1a1550', 8, 18, 3, 0.62, true);
  return out;
}

function treeSprite() {
  const g = makeGrid(20, 36);
  const tone = (x, y, u, v) => (v < -0.4 && u < 0.2 ? 'u' : 't');
  g.rect(9, 26, 3, 10, 't');
  g.ellipse(10, 22, 9, 8, tone);
  g.ellipse(7, 14, 7, 7, tone);
  g.ellipse(13, 11, 6.5, 7, tone);
  g.ellipse(10, 5, 5.5, 5, tone);
  return sprite(g.rows(), { t: '#0a2230', u: '#13414a' }, 27, 13);
}

function windowLayer() {
  const cloud = (y, durationS, delayS, width, height, seed) =>
    `<g transform="translate(0 ${y})"><g class="cz-cloud" style="--d:${durationS}s;--delay:${delayS}s;--from:-${width}px">${cloudSprite(width, height, seed)}</g></g>`;

  return `
    <svg class="cozy__layer cozy__layer--window" viewBox="0 0 220 100" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges" aria-hidden="true" focusable="false">
      <svg x="121" y="8" width="45" height="49" viewBox="0 0 45 49" overflow="hidden">
        <defs>
          <linearGradient id="cz-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#0c1340"/>
            <stop offset="0.55" stop-color="#1b2564"/>
            <stop offset="1" stop-color="#3b2a78"/>
          </linearGradient>
          <pattern id="cz-drops-far" width="10" height="12" patternUnits="userSpaceOnUse" patternTransform="skewX(-18)">
            <rect x="2" y="1" width="1" height="3" fill="#8aa4ff" fill-opacity="0.45"/>
            <rect x="7" y="7" width="1" height="3" fill="#8aa4ff" fill-opacity="0.45"/>
          </pattern>
          <pattern id="cz-drops-mid" width="14" height="16" patternUnits="userSpaceOnUse" patternTransform="skewX(-18)">
            <rect x="3" y="1" width="1" height="4" fill="#b4c6ff" fill-opacity="0.6"/>
            <rect x="10" y="6" width="1" height="4" fill="#b4c6ff" fill-opacity="0.6"/>
            <rect x="6" y="11" width="1" height="4" fill="#b4c6ff" fill-opacity="0.6"/>
          </pattern>
          <pattern id="cz-drops-near" width="18" height="24" patternUnits="userSpaceOnUse" patternTransform="skewX(-18)">
            <rect x="4" y="2" width="1" height="6" fill="#dbe4ff" fill-opacity="0.8"/>
            <rect x="13" y="10" width="1" height="6" fill="#dbe4ff" fill-opacity="0.8"/>
            <rect x="8" y="17" width="1" height="5" fill="#dbe4ff" fill-opacity="0.8"/>
          </pattern>
        </defs>
        ${rect(0, 0, 45, 49, 'url(#cz-sky)')}
        ${cloud(0, 140, -62, 34, 14, 5)}
        ${cityLayer()}
        ${rect(30, 18, 1, 5, '#2a2468')}
        ${rect(30, 17, 1, 1, '#ef4444', 'class="cz-beacon"')}
        ${treeSprite()}
        ${cloud(-1, 90, -38, 28, 12, 9)}
        <rect class="cz-rain cz-rain--far" x="-10" y="-12" width="66" height="61" fill="url(#cz-drops-far)" style="--dx:-3.9px;--dy:12px;--d:0.65s"/>
        <rect class="cz-rain cz-rain--mid" x="-10" y="-16" width="66" height="65" fill="url(#cz-drops-mid)" style="--dx:-5.2px;--dy:16px;--d:0.5s"/>
        <rect class="cz-rain cz-rain--near" x="-12" y="-24" width="70" height="73" fill="url(#cz-drops-near)" style="--dx:-7.8px;--dy:24px;--d:0.5s"/>
        <rect class="cz-flash" x="0" y="0" width="45" height="49" fill="#c7d2fe"/>
        <path d="M8 0h4L2 49H-2z" fill="#ffffff" fill-opacity="0.05"/>
        <path d="M20 0h2L12 49H10z" fill="#ffffff" fill-opacity="0.04"/>
      </svg>
    </svg>`;
}

// ---- Layer 3: bingkai jendela, tirai, meja, lampu, monitor, mug, kucing tidur, tanaman ------------------------

function curtain(x, width, bottomOffsets) {
  const tones = ['#2f2468', '#3b2e80', '#2f2468', '#241b52'];
  let out = '';
  let cx = x;
  let i = 0;
  while (cx < x + width) {
    const w = Math.min(i % 2 ? 2 : 3, x + width - cx);
    const bottom = 57 + bottomOffsets[i % bottomOffsets.length];
    out += rect(cx, 0, w, bottom, tones[i % tones.length]);
    cx += w;
    i += 1;
  }
  return out;
}

function hangingPlant() {
  const g = makeGrid(22, 24);
  const strands = [[3, 14], [8, 9], [13, 18], [18, 12]];
  strands.forEach(([x0, len], s) => {
    for (let y = 0; y < len; y += 1) g.set(x0 + Math.round(Math.sin((y + s * 2) / 3) * 1.2), y, 'd');
    for (let y = 1; y < len; y += 3) {
      const sx = x0 + Math.round(Math.sin((y + s * 2) / 3) * 1.2);
      leaf(g, sx - 2, y + 1, 4.6, 2.2, rad(160), 'ghd');
      leaf(g, sx + 2.5, y + 2.2, 4.6, 2.2, rad(20), 'ghd');
    }
  });
  return sprite(g.rows(), { g: '#3f9d4a', h: '#7bd46a', d: '#256b3a' }, 39, 3);
}

function bigPlant() {
  const g = makeGrid(24, 26);
  const leaves = [
    [-78, 13, 3.6], [78, 13, 3.6], [-55, 17, 4], [55, 17, 4], [-30, 20, 4.2], [30, 20, 4.2], [-8, 22, 4.2], [12, 21, 4],
  ];
  leaves.forEach(([deg, length, width]) => {
    const a = rad(deg);
    leaf(g, 12 + Math.sin(a) * (length / 2), 25 - Math.cos(a) * (length / 2), length, width, rad(deg - 90));
  });
  return sprite(g.rows(), { g: '#3f9d4a', h: '#7bd46a', d: '#256b3a' }, 166, 40);
}

function sleepingCat() {
  const g = makeGrid(34, 14);
  const o = 1;
  // badan
  g.ellipse(o + 19, o + 6.5, 12, 4.8, (x, y) => {
    const lx = x - o;
    const ly = y - o;
    if (ly >= 8.5) return 'w';
    if (((lx - 17) / 4.5) ** 2 + ((ly - 4.4) / 2.2) ** 2 <= 1) return 'b';
    if (((lx - 26) / 3) ** 2 + ((ly - 6) / 3) ** 2 <= 1) return 'b';
    return 'o';
  });
  // ekor melingkar di depan
  g.ellipse(o + 28, o + 9, 3.4, 1.4, (x) => (x - o >= 29.5 ? 'w' : 'o'));
  // kepala
  g.ellipse(o + 5.5, o + 7, 5, 4, (x, y) => {
    const lx = x - o;
    const ly = y - o;
    if (ly >= 7.6) return 'w';
    if (((lx - 8) / 2) ** 2 + ((ly - 5) / 1.6) ** 2 <= 1) return 'b';
    return 'o';
  });
  // telinga
  [[2, 1], [2, 2], [3, 2], [2, 3], [9, 1], [9, 2], [8, 2], [9, 3]].forEach(([x, y]) => g.set(o + x, o + y, 'o'));
  // mata terpejam & hidung
  [[2, 7], [3, 7], [7, 7], [8, 7]].forEach(([x, y]) => g.set(o + x, o + y, 'k'));
  g.set(o + 5, o + 8, 'p');
  g.outline('x');
  return sprite(g.rows(), { o: '#e58f4a', w: '#f4e8d6', b: '#8b5a3c', x: '#2b1a14', k: '#2b1a14', p: '#f08fa8' }, 133, 64);
}

function lampSprite() {
  const g = makeGrid(26, 36);
  g.rect(2, 31, 10, 2, 'b');
  g.line(6, 31, 10, 19, 'a', 2);
  g.rect(8, 17, 4, 3, 'a');
  g.line(10, 18, 19, 8, 'a', 2);
  g.rect(12, 2, 8, 1, 'e');
  g.rect(10, 3, 12, 1, 'h');
  g.rect(9, 4, 14, 3, 'h');
  g.rect(10, 7, 12, 1, 'i');
  g.rect(13, 8, 6, 2, 'y');
  return sprite(g.rows(), { b: '#17171f', a: '#2a2a3a', h: '#1c1c28', e: '#4a4a66', i: '#f59e0b', y: '#fff1a8' }, 48, 44);
}

function frontLayer() {
  const drawers = (x, w) =>
    rect(x, 82, w, 18, '#4a2f1d') +
    rect(x + 1, 83, w - 2, 7, '#6b4630') +
    rect(x + 1, 91, w - 2, 8, '#6b4630') +
    rect(x + w / 2 - 3, 86, 6, 1, '#c9a35a') +
    rect(x + w / 2 - 3, 95, 6, 1, '#c9a35a');

  const keyRow = (y, count, color) => Array.from({ length: count }, (_, i) => rect(77 + i * 2, y, 1, 1, color)).join('');

  const pencils =
    rect(65, 62, 1, 7, '#f59e0b') + rect(65, 61, 1, 1, '#f472b6') +
    rect(67, 63, 1, 6, '#94a3b8') + rect(67, 62, 1, 1, '#f472b6') +
    rect(69, 62, 1, 7, '#ef4444') + rect(69, 61, 1, 1, '#f1f5f9');

  return `
    <svg class="cozy__layer cozy__layer--front" viewBox="0 0 220 100" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="cz-lampglow" cx="50%" cy="50%" r="50%">
          <stop offset="0" stop-color="#ffb347" stop-opacity="0.5"/>
          <stop offset="1" stop-color="#ff8a2c" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="cz-cone" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#ffb347" stop-opacity="0.42"/>
          <stop offset="1" stop-color="#ff8a2c" stop-opacity="0.05"/>
        </linearGradient>
      </defs>

      <!-- bawah meja -->
      ${drawers(52, 24)}
      ${drawers(144, 40)}
      ${rect(40, 69, 11, 31, '#232a4d')}
      ${rect(40, 69, 1, 31, '#3a4380')}
      ${rect(41, 69, 9, 1, '#3a4380')}
      <!-- kursi di bawah meja -->
      ${rect(100, 83, 23, 1, '#2d3366')}
      ${rect(98, 84, 27, 1, '#2d3366')}
      ${rect(97, 85, 29, 15, '#1f2447')}
      ${rect(97, 85, 1, 15, '#2d3366')}

      <!-- permukaan meja -->
      ${rect(0, 75, 220, 4, '#8a5230')}
      ${rect(0, 75, 220, 1, '#b3733f')}
      ${rect(0, 79, 220, 3, '#5a3520')}

      <!-- perpanjangan kiri: tumpukan buku + sukulen -->
      ${rect(8, 71, 14, 4, '#2a7f8a')}
      ${rect(9, 67, 13, 4, '#9b2c3a')}
      ${rect(7, 63, 14, 4, '#c79a5a')}
      ${rect(8, 63, 12, 1, '#ffffff', 'opacity="0.15"')}
      ${smallPlant(27, 64)}
      ${rect(28, 71, 8, 4, '#c8794a')}
      <!-- perpanjangan kanan: konsol retro -->
      ${rect(193, 69, 16, 6, '#3a3a52')}
      ${rect(193, 69, 16, 1, '#5a5a78')}
      ${rect(195, 71, 6, 3, '#101020')}
      ${rect(203, 71, 1, 1, '#f43f78')}
      ${rect(205, 72, 1, 1, '#22d3ee')}

      <!-- lampu meja -->
      ${lampSprite()}
      <polygon class="cz-cone" points="58,54 68,54 92,78 40,78" fill="url(#cz-cone)"/>

      <!-- gelas pensil -->
      ${pencils}
      ${rect(63, 69, 10, 8, '#e8b830')}
      ${rect(63, 69, 10, 1, '#f5d060')}
      ${rect(70, 70, 3, 7, '#b8891f')}

      <!-- monitor -->
      ${rect(78, 52, 36, 20, '#2a2a4a')}
      ${rect(79, 53, 34, 18, '#12122a')}
      ${rect(80, 54, 32, 16, '#020617')}
      ${rect(112, 71, 1, 1, '#22d3ee', 'class="cz-led"')}
      ${rect(94, 72, 5, 4, '#1b1b30')}
      ${rect(88, 76, 17, 2, '#24243e')}
      <!-- keyboard -->
      ${rect(76, 74, 34, 4, '#101020')}
      ${rect(76, 74, 34, 1, '#2a2a44')}
      ${keyRow(75, 16, '#b8b8c8')}
      ${keyRow(77, 16, '#8a8aa0')}

      <!-- mug -->
      ${rect(118, 68, 9, 9, '#1f2a5e')}
      ${rect(118, 67, 9, 1, '#3a4a8a')}
      ${rect(119, 68, 7, 1, '#5a3a22')}
      ${rect(127, 70, 3, 1, '#1f2a5e')}
      ${rect(129, 71, 1, 3, '#1f2a5e')}
      ${rect(127, 74, 3, 1, '#1f2a5e')}
      ${sprite(['w...w', 'wwwww', 'w.w.w', '.www.'], { w: '#cbd5ff' }, 120, 70)}

      <!-- bantal + kucing tidur -->
      ${rect(137, 75, 24, 1, '#3e4b5d')}
      ${rect(135, 76, 28, 1, '#2f3a4a')}
      ${rect(134, 77, 30, 1, '#2f3a4a')}
      ${rect(135, 78, 28, 1, '#232c3a')}
      <g class="cz-breathe">${sleepingCat()}</g>
      <g transform="translate(139 61)"><g class="cz-z" style="--delay:-0.5s">${sprite(['###', '..#', '.#.', '###'], { '#': '#cbd5e1' })}</g></g>
      <g transform="translate(139 61)"><g class="cz-z" style="--delay:-3.5s">${sprite(['###', '..#', '.#.', '###'], { '#': '#cbd5e1' })}</g></g>

      <!-- tanaman besar di pot putih -->
      <g class="cz-sway">${bigPlant()}</g>
      ${rect(172, 66, 12, 1, '#ffffff')}
      ${rect(173, 67, 10, 11, '#e8e8f0')}
      ${rect(173, 74, 10, 4, '#b8b8c8')}

      <!-- jendela: bingkai, tirai, ambang -->
      <path fill="#2b2b6a" fill-rule="evenodd" d="M119 6h49v53h-49zM121 8h45v49h-45z"/>
      ${rect(143, 8, 2, 49, '#2b2b6a')}
      ${rect(121, 32, 45, 2, '#2b2b6a')}
      ${rect(121, 8, 45, 1, '#4a5cb0')}
      ${rect(121, 8, 1, 49, '#4a5cb0')}
      ${rect(117, 57, 53, 2, '#4a5aa8')}
      ${rect(117, 59, 53, 1, '#2a3270')}
      ${rect(106, 0, 88, 2, '#1a1633')}
      ${curtain(111, 15, [1, 0, 2, 1, 0])}
      ${curtain(164, 21, [0, 2, 1, 0, 2])}

      <!-- banner GOOD VIBES -->
      ${rect(38, 27, 23, 1, '#6b4630')}
      ${rect(39, 28, 21, 17, '#1b2150')}
      ${rect(39, 28, 21, 1, '#3a4a9a')}
      ${rect(39, 28, 1, 17, '#3a4a9a')}
      ${rect(59, 28, 1, 17, '#3a4a9a')}
      ${[[40, 59], [41, 58], [43, 56], [45, 54], [47, 52], [49, 50]].map(([a, b], i) => rect(a, 45 + i, b - a + 1, 1, '#1b2150')).join('')}
      ${pixelText('GOOD', 42, 30, '#e8e8ff')}
      ${pixelText('VIBES', 40, 36, '#e8e8ff')}
      ${sprite(['.#.#.', '#####', '.###.', '..#..'], { '#': '#8b5cf6' }, 47, 42)}

      <!-- tanaman gantung -->
      ${rect(47, 0, 1, 3, '#6b4630')}
      ${rect(43, 2, 9, 4, '#4a3426')}
      ${rect(43, 2, 9, 1, '#6b4a36')}
      <g class="cz-sway-hang">${hangingPlant()}</g>

      <!-- cahaya hangat lampu di meja -->
      <ellipse class="cz-lampglow" cx="62" cy="76" rx="30" ry="6" fill="url(#cz-lampglow)"/>
    </svg>`;
}

// ---- Layer 4: kucing garis cyan di layar monitor ------------------------------------------------------------------

function monitorLayer() {
  const palette = { c: '#22d3ee' };
  // Kucing 13 x 11 pixel, garis cyan. Telinga dipisah supaya bisa bergerak sendiri.
  const earLeft = sprite(['cc..', 'c.c.', 'c..c'], palette, 9, 3);
  const earRight = sprite(['..cc', '.c.c', 'c..c'], palette, 18, 3);
  const head = sprite(
    ['c...ccccc...c', 'c...........c', 'c...........c', 'c...........c', 'c.....c.....c', 'c....c.c....c', '.c....c....c.', '..ccccccccc..'],
    palette,
    9,
    6,
  );
  const eyes = rect(12, 8, 2, 2, '#a5f3fc') + rect(17, 8, 2, 2, '#a5f3fc');
  const happyEyes = sprite(['.c.', 'c.c'], { c: '#a5f3fc' }, 11, 8) + sprite(['.c.', 'c.c'], { c: '#a5f3fc' }, 17, 8);
  const whisker = (x, y) => rect(x, y, 3, 1, '#22d3ee', 'opacity="0.55"');
  const whiskers = whisker(6, 10) + whisker(6, 12) + whisker(22, 10) + whisker(22, 12);
  const heart = sprite(['.#.#.', '#####', '.###.', '..#..'], { '#': '#f43f78' }, 25, 2);
  const sparkles = rect(3, 3, 1, 1, '#facc15', 'class="cz-spark cz-spark-a"') + rect(28, 6, 1, 1, '#f472b6', 'class="cz-spark cz-spark-b"') + rect(3, 12, 1, 1, '#22d3ee', 'class="cz-spark cz-spark-c"');

  return `
    <svg class="cozy__layer cozy__layer--monitor" viewBox="0 0 220 100" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges" aria-hidden="true" focusable="false">
      <svg x="80" y="54" width="32" height="16" viewBox="0 0 32 16" overflow="hidden">
        <defs>
          <linearGradient id="cz-screen" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#0a1642"/>
            <stop offset="1" stop-color="#0c2160"/>
          </linearGradient>
          <radialGradient id="cz-screenglow" cx="50%" cy="50%" r="55%">
            <stop offset="0" stop-color="#22d3ee" stop-opacity="0.5"/>
            <stop offset="1" stop-color="#22d3ee" stop-opacity="0"/>
          </radialGradient>
          <pattern id="cz-scan" width="32" height="2" patternUnits="userSpaceOnUse">
            <rect width="32" height="1" fill="#000000" fill-opacity="0.2"/>
          </pattern>
        </defs>
        ${rect(0, 0, 32, 16, 'url(#cz-screen)')}
        ${sparkles}
        <g class="cz-cat">
          ${whiskers}
          <g class="cz-ear cz-ear--l">${earLeft}</g>
          <g class="cz-ear cz-ear--r">${earRight}</g>
          ${head}
          <g class="cz-eyes-blink"><g class="cz-eyes-normal">${eyes}</g></g>
          <g class="cz-eyes-happy">${happyEyes}</g>
          <g class="cz-heart">${heart}</g>
        </g>
        ${rect(0, 0, 32, 16, 'url(#cz-screenglow)', 'class="cz-screenglow"')}
        ${rect(0, 0, 32, 16, 'url(#cz-scan)')}
        ${rect(0, 0, 32, 3, '#ffffff', 'class="cz-scanband"')}
      </svg>
    </svg>`;
}

// ---- Layer 5: uap kopi --------------------------------------------------------------------------------------

function steamLayer() {
  const wisp = ['.#..', '#...', '#...', '.#..', '..#.', '..#.', '.#..'];
  const puff = (x, durationS, delayS, drift, swayS) =>
    `<g transform="translate(${x} 59)"><g class="cz-steam" style="--d:${durationS}s;--delay:${delayS}s;--drift:${drift}px"><g class="cz-steam-sway" style="--sd:${swayS}s">${sprite(wisp, { '#': '#e2e8f0' })}</g></g></g>`;

  return `
    <svg class="cozy__layer cozy__layer--steam" viewBox="0 0 220 100" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges" aria-hidden="true" focusable="false">
      ${puff(119, 5.2, -0.4, 2, 2.4)}
      ${puff(122, 6.2, -2.6, -2, 3)}
      ${puff(120, 4.6, -3.7, 1, 2)}
      ${puff(123, 5.8, -1.3, -1, 2.7)}
    </svg>`;
}

// ---- Komponen publik ------------------------------------------------------------------------------------------

/**
 * Panel pengganti Progress Chart. Memakai kelas panel yang sama (px-panel stats-card)
 * supaya posisi dan ukuran di grid dashboard tidak berubah.
 */
export function pixelCozyRoom() {
  return html`
    <section class="px-panel stats-card cozy-panel" aria-label="Decorative pixel art room">
      <div class="cozy" role="img" aria-label="Pixel art room at night: rain falls outside the window, a cat idles on the monitor, coffee steams in a mug, a desk lamp glows, and a calico cat sleeps on the desk.">
        ${raw(backLayer())}
        ${raw(windowLayer())}
        ${raw(frontLayer())}
        ${raw(monitorLayer())}
        ${raw(steamLayer())}
      </div>
    </section>
  `;
}
