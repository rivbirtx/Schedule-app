/**
 * tests/e2e/add-schedule.mjs - uji browser untuk alur "Add Schedule" (pilih Task/Event -> form -> simpan).
 *
 * Cara pakai (sama dengan smoke.mjs): jalankan app dulu (npm run build && npm run preview), lalu
 *   node tests/e2e/add-schedule.mjs
 * Variabel lingkungan: BASE_URL (bawaan http://localhost:4173/), CHROMIUM_PATH (opsional).
 */
import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const BASE = process.env.BASE_URL ?? 'http://localhost:4173/';
const KEY = 'pixelschedule.v1';
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const results = [];

async function scenario(name, fn, viewport = { width: 1440, height: 900 }) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  const problems = [];
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/fonts\.|Failed to load resource|ERR_/.test(m.text())) problems.push(`console: ${m.text()}`);
  });
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  try {
    await fn(page);
    assert.deepEqual(problems, [], 'error konsol/halaman');
    results.push(true);
    console.log(`  ok   ${name}`);
  } catch (e) {
    results.push(false);
    console.log(`  FAIL ${name}\n       ${String(e.message).split('\n').join('\n       ')}`);
  } finally {
    await context.close();
  }
}

const stored = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
const openPicker = async (page) => {
  await page.locator('[data-action="add-schedule"][data-focus-id="add-schedule-main"]').click();
  await page.waitForSelector('#schedule-picker-title');
};

await scenario('hanya Add Schedule: tidak ada tombol Add Task / Add Event', async (page) => {
  await page.goto(BASE);
  assert.equal(await page.locator('[data-action="add-task"], [data-action="add-event"]').count(), 0);
  assert.equal(await page.getByRole('button', { name: /^\s*Add (Task|Event)\s*$/ }).count(), 0);
  assert.ok((await page.locator('[data-action="add-schedule"]').count()) >= 1);
  assert.equal(await page.locator('[data-action="add-schedule"][data-focus-id="add-schedule-main"]').innerText().then((t) => t.trim()), 'Add Schedule');
  assert.equal(await page.locator('.modal').count(), 0, 'dialog tidak terbuka sebelum diklik');
});

await scenario('picker: dua pilihan, Cancel/Esc menutup, fokus kembali ke tombol', async (page) => {
  await page.goto(BASE);
  await openPicker(page);
  assert.equal(await page.locator('[data-schedule-type]').count(), 2);
  assert.equal(await page.locator('[data-schedule-type="task"]').innerText().then((t) => /Task/.test(t)), true);
  assert.equal(await page.locator('[data-schedule-type="event"]').innerText().then((t) => /Event/.test(t)), true);
  await page.getByRole('button', { name: 'Cancel' }).click();
  assert.equal(await page.locator('.modal').count(), 0);
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('data-focus-id')), 'add-schedule-main');
  await openPicker(page);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.modal').count(), 0);
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('data-focus-id')), 'add-schedule-main');
});

await scenario('picker: fokus terkurung di dialog', async (page) => {
  await page.goto(BASE);
  await openPicker(page);
  for (let i = 0; i < 10; i += 1) {
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => Boolean(document.activeElement.closest('.modal'))), true);
  }
});

await scenario('Task: form task tampil, validasi judul kosong, simpan, bertahan setelah refresh, edit, hapus', async (page) => {
  await page.goto(BASE);
  const before = await stored(page);
  await openPicker(page);
  await page.locator('[data-schedule-type="task"]').click();
  await page.waitForSelector('#task-modal-title');
  assert.equal(await page.locator('#event-modal-title').count(), 0);
  assert.equal(await page.locator('#schedule-picker-title').count(), 0, 'picker tertutup');
  // field task yang sudah ada tetap lengkap
  for (const sel of ['#task-title', '#task-description', '#task-category', '#task-due', '[data-modal-action="add-subtask"]']) {
    assert.equal(await page.locator(sel).count(), 1, `field ${sel}`);
  }
  // validasi
  await page.getByRole('button', { name: 'Save' }).click();
  assert.equal(await page.locator('#task-title-error').isVisible(), true);
  assert.equal(await page.locator('#task-modal-title').count(), 1, 'modal tetap terbuka saat error');
  // simpan
  await page.fill('#task-title', 'Belajar Python');
  await page.fill('#task-description', 'Bab 1');
  await page.selectOption('#task-category', 'Learning');
  await page.fill('#task-due', '2026-12-30');
  await page.locator('[data-modal-action="add-subtask"]').click();
  await page.locator('[data-sub-title]').first().fill('Install');
  await page.getByRole('button', { name: 'Save' }).click();
  await page.waitForSelector('.toast:has-text("Task added")');
  assert.equal(await page.locator('.modal').count(), 0);
  assert.equal(await page.locator('.task-row:has-text("Belajar Python")').count(), 1);
  const after = await stored(page);
  assert.equal(after.tasks.length, before.tasks.length + 1);
  assert.equal(after.events.length, before.events.length, 'event tidak berubah');
  assert.equal(after.version ?? after.schemaVersion, before.version ?? before.schemaVersion);
  // data lama utuh
  for (const t of before.tasks) assert.ok(after.tasks.some((x) => x.id === t.id && x.title === t.title));
  // refresh
  await page.reload();
  assert.equal(await page.locator('.task-row:has-text("Belajar Python")').count(), 1);
  // edit
  await page.locator('.task-row:has-text("Belajar Python") [data-action="edit-task"]').click();
  assert.equal(await page.inputValue('#task-title'), 'Belajar Python');
  await page.fill('#task-title', 'Belajar Python 2');
  await page.getByRole('button', { name: 'Save' }).click();
  await page.waitForSelector('.toast:has-text("Task updated")');
  assert.equal(await page.locator('.task-row:has-text("Belajar Python 2")').count(), 1);
  // hapus
  await page.locator('.task-row:has-text("Belajar Python 2") [data-action="edit-task"]').click();
  await page.locator('[data-modal-action="delete-task"]').click();
  await page.locator('[data-confirm-ok]').click();
  await page.waitForSelector('.task-row:has-text("Belajar Python 2")', { state: 'detached' });
  assert.equal((await stored(page)).tasks.length, before.tasks.length);
});

await scenario('Event: form event tampil, validasi jam, simpan, muncul di kalender/agenda, refresh, edit, hapus', async (page) => {
  await page.goto(BASE);
  const before = await stored(page);
  await openPicker(page);
  await page.locator('[data-schedule-type="event"]').click();
  await page.waitForSelector('#event-modal-title');
  assert.equal(await page.locator('#task-modal-title').count(), 0);
  for (const sel of ['#event-title', '#event-date', '#event-start', '#event-end', '#event-notes', 'input[name="color"]']) {
    assert.ok((await page.locator(sel).count()) >= 1, `field ${sel}`);
  }
  const selected = await page.inputValue('#event-date');
  assert.match(selected, /^\d{4}-\d{2}-\d{2}$/, 'tanggal terpilih terisi otomatis');
  // validasi: jam selesai sebelum mulai + judul kosong
  await page.fill('#event-start', '15:00');
  await page.fill('#event-end', '14:00');
  await page.getByRole('button', { name: 'Save' }).click();
  assert.equal(await page.locator('#event-modal-title').count(), 1, 'tetap terbuka');
  assert.equal(await page.locator('.field__error:not([hidden])').count() >= 1, true);
  // simpan
  await page.fill('#event-title', 'Seminar AI');
  await page.fill('#event-end', '16:00');
  await page.getByRole('button', { name: 'Save' }).click();
  await page.waitForSelector('.toast:has-text("Event added")');
  const after = await stored(page);
  assert.equal(after.events.length, before.events.length + 1);
  assert.equal(after.tasks.length, before.tasks.length, 'task tidak berubah');
  const ev = after.events.find((e) => e.title === 'Seminar AI');
  assert.equal(ev.date, selected);
  assert.equal(ev.startTime, '15:00');
  // tampil di kalender
  assert.ok((await page.locator('.cal-detail__row:has-text("Seminar AI"), .cal-bar:has-text("Seminar AI")').count()) >= 1);
  await page.reload();
  assert.ok((await page.locator('.cal-detail__row:has-text("Seminar AI"), .cal-bar:has-text("Seminar AI")').count()) >= 1);
  // edit
  await page.locator('[data-action="edit-event"]:has-text("Seminar AI")').first().click();
  await page.fill('#event-title', 'Seminar AI (revisi)');
  await page.getByRole('button', { name: 'Save' }).click();
  await page.waitForSelector('.toast:has-text("Event updated")');
  // hapus
  await page.locator('[data-action="edit-event"]:has-text("Seminar AI (revisi)")').first().click();
  await page.locator('[data-modal-action="delete-event"]').click();
  await page.locator('[data-confirm-ok]').click();
  await page.waitForFunction((k) => !JSON.parse(localStorage.getItem(k)).events.some((e) => e.title.startsWith('Seminar AI')), KEY);
  assert.equal((await stored(page)).events.length, before.events.length);
});

await scenario('Cancel pada form Task/Event tidak menyimpan apa pun dan fokus kembali', async (page) => {
  await page.goto(BASE);
  const before = await stored(page);
  for (const type of ['task', 'event']) {
    await openPicker(page);
    await page.locator(`[data-schedule-type="${type}"]`).click();
    await page.fill(`#${type}-title`, 'Batal');
    await page.getByRole('button', { name: 'Cancel' }).click();
    assert.equal(await page.locator('.modal').count(), 0);
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('data-focus-id')), 'add-schedule-main');
  }
  assert.deepEqual((await stored(page)).tasks.length, before.tasks.length);
  assert.deepEqual((await stored(page)).events.length, before.events.length);
});

await scenario('titik masuk lain (ikon + di Today Schedule) membuka picker yang sama dengan tanggal agenda', async (page) => {
  await page.goto(BASE);
  await page.locator('[data-focus-id="add-schedule-agenda"]').click();
  await page.waitForSelector('#schedule-picker-title');
  await page.locator('[data-schedule-type="event"]').click();
  const agendaDate = await page.locator('.agenda__date time').getAttribute('datetime');
  assert.equal(await page.inputValue('#event-date'), agendaDate);
});

await scenario('empty state: data kosong menampilkan Add Schedule yang berfungsi', async (page) => {
  await page.goto(BASE);
  await page.evaluate((k) => {
    const s = JSON.parse(localStorage.getItem(k));
    s.tasks = []; s.events = [];
    localStorage.setItem(k, JSON.stringify(s));
  }, KEY);
  await page.reload();
  const btn = page.locator('.tasks-panel .empty-state [data-action="add-schedule"]');
  assert.equal(await btn.count(), 1);
  await btn.click();
  await page.waitForSelector('#schedule-picker-title');
});

await scenario('data lama tetap utuh: state tersimpan sebelumnya dimuat apa adanya', async (page) => {
  await page.goto(BASE);
  const seeded = await stored(page);
  await page.reload();
  assert.deepEqual((await stored(page)).tasks.map((t) => t.id), seeded.tasks.map((t) => t.id));
  assert.deepEqual((await stored(page)).events.map((e) => e.id), seeded.events.map((e) => e.id));
});

await scenario('mobile 390px: tombol & picker terlihat, tanpa scroll horizontal, form dapat disimpan', async (page) => {
  await page.goto(BASE);
  const ov = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok((await ov()) <= 0, 'overflow awal');
  const btn = page.locator('[data-action="add-schedule"][data-focus-id="add-schedule-main"]');
  await btn.scrollIntoViewIfNeeded();
  assert.equal(await btn.isVisible(), true);
  await btn.click();
  await page.waitForSelector('#schedule-picker-title');
  const box = await page.locator('.modal').boundingBox();
  assert.ok(box.x >= 0 && box.x + box.width <= 390 + 0.5, `picker keluar layar: ${JSON.stringify(box)}`);
  assert.ok((await ov()) <= 0);
  await page.locator('[data-schedule-type="task"]').click();
  await page.fill('#task-title', 'Mobile task');
  await page.getByRole('button', { name: 'Save' }).click();
  await page.waitForSelector('.toast:has-text("Task added")');
}, { width: 390, height: 844 });

await browser.close();
const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} skenario lulus`);
process.exit(failed ? 1 : 0);
