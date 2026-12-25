/**
 * tests/e2e/smoke.mjs - uji end-to-end di browser sungguhan (Playwright + Chromium).
 *
 * Cara pakai (aplikasi harus sedang berjalan):
 *   terminal 1:  npm run build && npm run preview       (atau: npm run dev, lalu BASE_URL=http://localhost:5173/)
 *   terminal 2:  npm run test:e2e
 *
 * Variabel lingkungan:
 *   BASE_URL       alamat aplikasi          (bawaan http://localhost:4173/)
 *   CHROMIUM_PATH  jalur Chromium sendiri   (opsional; bawaan: browser hasil `npx playwright install chromium`)
 *
 * Setiap skenario memakai konteks browser BARU (LocalStorage bersih), jadi tes saling independen.
 * Skrip keluar dengan kode 1 jika ada yang gagal.
 */
import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:4173/';
const STORAGE_KEY = 'pixelschedule.v1';

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const results = [];

/** Jalankan satu skenario pada halaman baru. Error konsol/halaman otomatis menggagalkan skenario. */
async function scenario(name, fn, { viewport = { width: 1440, height: 900 } } = {}) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  const problems = [];
  page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    // Font Google dan jaringan luar boleh gagal saat offline; yang lain tidak boleh.
    if (message.type() === 'error' && !/fonts\.|Failed to load resource|ERR_/.test(message.text())) problems.push(`console: ${message.text()}`);
  });
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort());
  try {
    await fn(page, context);
    assert.deepEqual(problems, [], 'ada error di konsol/halaman');
    results.push({ name, ok: true });
    console.log(`  ok   ${name}`);
  } catch (error) {
    results.push({ name, ok: false, error });
    console.log(`  FAIL ${name}\n       ${String(error.message).split('\n').join('\n       ')}`);
  } finally {
    await context.close();
  }
}

// ---- Helper ---------------------------------------------------------------------

const open = (page) => page.goto(BASE_URL);
const stored = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);

async function addSchedule(page, { title, time = '', start = '', subtask = '' }) {
  await page.locator('.agenda [data-action="add-schedule"]').first().click();
  await page.fill('#schedule-title', title);
  if (time) await page.fill('#schedule-due-time', time);
  if (subtask) {
    await page.locator('[data-modal-action="add-subtask"]').click();
    await page.locator('[data-sub-title]').fill(subtask);
  }
  if (start) await page.fill('#schedule-start', start);
  await page.locator('.schedule-form [type="submit"]').click();
}

await scenario('tugas: subtask + jam deadline, progress bar, centang, hapus', async (page) => {
  await open(page);
  await addSchedule(page, { title: 'Laporan', time: '23:59', subtask: 'Bab 1' });
  assert.equal((await stored(page)).tasks[0].dueTime, '23:59');
  assert.equal(await page.locator('.bars__item').count(), 1);
  await page.locator('[data-action="toggle-checklist"]').click();
  await page.locator('[data-action="toggle-subtask"]').check();
  await page.locator('.task-row [data-action="delete-task"]').click();
  await page.locator('[data-confirm-ok]').click();
  await page.waitForSelector('.task-row', { state: 'detached' });
  assert.equal((await stored(page)).tasks.length, 0);
});

await scenario('jadwal: event tersimpan setelah reload, klik tanggal menampilkan daftar', async (page) => {
  await open(page);
  await addSchedule(page, { title: 'Rapat', start: '10:00' });
  await page.reload();
  await page.locator('.cal-cell.is-today').click();
  assert.equal(await page.locator('.day-list__title').innerText(), 'Rapat');
  assert.equal(await page.locator('.schedule-form').count(), 0);
});

await scenario('data rusak dicadangkan, aplikasi tetap jalan', async (page) => {
  await open(page);
  await page.evaluate((key) => localStorage.setItem(key, '{rusak'), STORAGE_KEY);
  await page.reload();
  await page.waitForSelector('.toast');
  assert.equal(await page.evaluate((key) => localStorage.getItem(`${key}.backup`), STORAGE_KEY), '{rusak');
});

await scenario('HP 390px: tidak ada scroll horizontal', async (page) => {
  await open(page);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth) <= 0);
}, { viewport: { width: 390, height: 844 } });

await scenario('book: buat buku, daftar isi, isi materi + foto, tersimpan setelah reload', async (page) => {
  await open(page);
  await page.locator('.shelf .book--add').click();
  await page.fill('#book-title', 'Matematika');
  await page.fill('#chapter-new', 'Aljabar');
  await page.keyboard.press('Enter');
  await page.fill('#chapter-new', 'Geometri');
  await page.keyboard.press('Enter');
  await page.locator('.toc__item', { hasText: 'Aljabar' }).click();
  await page.locator('[data-r-add="text"]').click();
  await page.locator('.block__text').fill('Persamaan linear\nax + b = 0');
  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 480; canvas.height = 220;
    const c = canvas.getContext('2d');
    c.fillStyle = '#1d4ed8'; c.fillRect(0, 0, 480, 220);
    c.fillStyle = '#fff'; c.font = '40px sans-serif'; c.fillText('y = 2x + 1', 130, 120);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  await page.setInputFiles('[data-r-upload="image"]', { name: 'grafik.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await page.waitForSelector('.block__photo img[src^="blob:"]');
  await page.setInputFiles('[data-r-upload="file"]', { name: 'latihan.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') });
  await page.waitForSelector('.block__file[href^="blob:"]');
  await page.reload();
  await page.locator('.shelf .book:not(.book--add)').first().click();
  await page.locator('.toc__item', { hasText: 'Aljabar' }).click();
  await page.waitForSelector('.block__photo img[src^="blob:"]');
  assert.equal(await page.locator('.block__text').inputValue(), 'Persamaan linear\nax + b = 0');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.reader', { state: 'detached' });
});

await browser.close();

const failed = results.filter((result) => !result.ok);
console.log(`\n${results.length - failed.length}/${results.length} skenario lulus`);
process.exit(failed.length ? 1 : 0);
