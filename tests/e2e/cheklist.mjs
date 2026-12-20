/**
 * tests/e2e/checklist.mjs - uji browser untuk checklist (subtask) pada daftar All Tasks:
 * progres "x/y", buka/tutup daftar subtask, centang langsung, otomatis selesai/dibuka lagi.
 *
 * Cara pakai: jalankan app dulu (npm run build && npm run preview), lalu
 *   node tests/e2e/checklist.mjs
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
const taskByTitle = async (page, title) => (await stored(page)).tasks.find((t) => t.title === title);

/** Buat tugas lewat alur Add Schedule -> Task, dengan subtask. */
async function addTask(page, title, subtasks = []) {
  await page.locator('[data-action="add-schedule"][data-focus-id="add-schedule-main"]').click();
  await page.locator('[data-schedule-type="task"]').click();
  await page.fill('#task-title', title);
  for (const sub of subtasks) {
    await page.locator('[data-modal-action="add-subtask"]').click();
    await page.locator('[data-sub-title]').last().fill(sub);
  }
  await page.getByRole('button', { name: 'Save' }).click();
  await page.waitForSelector('.toast:has-text("Task added")');
  await page.waitForSelector('.modal', { state: 'detached' });
}

const row = (page, title) => page.locator(`.task-row:has(.task-row__title:text-is("${title}"))`);
const chip = (page, title) => row(page, title).locator('.task-row__progress');

await scenario('chip progres muncul hanya pada tugas yang punya subtask; daftar tertutup bawaan', async (page) => {
  await page.goto(BASE);
  await addTask(page, 'Belajar Python', ['Install', 'Variabel', 'Latihan']);
  await addTask(page, 'Tanpa subtask');
  assert.equal(await chip(page, 'Belajar Python').count(), 1);
  assert.match(await chip(page, 'Belajar Python').innerText(), /0\/3/);
  assert.equal(await chip(page, 'Belajar Python').getAttribute('aria-expanded'), 'false');
  assert.equal(await row(page, 'Belajar Python').locator('.task-row__checklist').count(), 0);
  assert.equal(await chip(page, 'Tanpa subtask').count(), 0);
});

await scenario('klik chip membuka/menutup checklist tanpa membuka form edit', async (page) => {
  await page.goto(BASE);
  await addTask(page, 'Belajar Python', ['Install', 'Variabel']);
  await chip(page, 'Belajar Python').click();
  assert.equal(await page.locator('.modal').count(), 0, 'form edit tidak boleh terbuka');
  assert.equal(await chip(page, 'Belajar Python').getAttribute('aria-expanded'), 'true');
  assert.equal(await row(page, 'Belajar Python').locator('.task-row__checklist input[type=checkbox]').count(), 2);
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('data-focus-id')?.startsWith('checklist-')), true, 'fokus tetap di chip');
  await chip(page, 'Belajar Python').click();
  assert.equal(await row(page, 'Belajar Python').locator('.task-row__checklist').count(), 0);
});

await scenario('mencentang subtask (klik label) menyimpan, memperbarui progres, tanpa membuka form', async (page) => {
  await page.goto(BASE);
  await addTask(page, 'Belajar Python', ['Install', 'Variabel', 'Latihan']);
  await chip(page, 'Belajar Python').click();
  await row(page, 'Belajar Python').locator('.task-row__sub-label:has-text("Variabel") span').click();
  assert.equal(await page.locator('.modal').count(), 0, 'klik label tidak boleh membuka form edit');
  assert.match(await chip(page, 'Belajar Python').innerText(), /1\/3/);
  const saved = await taskByTitle(page, 'Belajar Python');
  assert.deepEqual(saved.subtasks.map((s) => s.done), [false, true, false]);
  assert.equal(saved.status, 'todo');
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('data-focus-id')?.startsWith('sub-')), true, 'fokus tetap di checkbox subtask');
  // bertahan setelah refresh
  await page.reload();
  assert.match(await chip(page, 'Belajar Python').innerText(), /1\/3/);
  assert.equal(await chip(page, 'Belajar Python').getAttribute('aria-expanded'), 'false', 'daftar tertutup lagi setelah refresh');
});

await scenario('semua subtask tercentang -> tugas otomatis selesai; uncentang -> kembali To Do', async (page) => {
  await page.goto(BASE);
  await addTask(page, 'Belajar Python', ['Install', 'Variabel']);
  await chip(page, 'Belajar Python').click();
  const boxes = row(page, 'Belajar Python').locator('.task-row__checklist input[type=checkbox]');
  await boxes.nth(0).check();
  assert.equal((await taskByTitle(page, 'Belajar Python')).status, 'todo');
  await boxes.nth(1).check();
  await page.waitForSelector('.toast:has-text("All subtasks done")');
  const done = await taskByTitle(page, 'Belajar Python');
  assert.equal(done.status, 'done');
  assert.ok(done.completedAt);
  assert.equal(await row(page, 'Belajar Python').evaluate((el) => el.classList.contains('is-done')), true);
  assert.equal(await row(page, 'Belajar Python').locator('[data-action="toggle-done"]').isChecked(), true);
  assert.equal(await chip(page, 'Belajar Python').getAttribute('aria-expanded'), 'true', 'daftar tetap terbuka');
  await boxes.nth(1).uncheck();
  await page.waitForSelector('.toast:has-text("moved back to To Do")');
  const reopened = await taskByTitle(page, 'Belajar Python');
  assert.equal(reopened.status, 'todo');
  assert.equal(reopened.completedAt, null);
});

await scenario('tugas selesai manual dengan subtask belum lengkap tidak berubah saat subtask dicentang', async (page) => {
  await page.goto(BASE);
  await addTask(page, 'Manual', ['A', 'B']);
  await row(page, 'Manual').locator('[data-action="toggle-done"]').check();
  assert.equal((await taskByTitle(page, 'Manual')).status, 'done');
  await chip(page, 'Manual').click();
  await row(page, 'Manual').locator('.task-row__checklist input[type=checkbox]').first().check();
  const task = await taskByTitle(page, 'Manual');
  assert.equal(task.status, 'done');
  assert.equal(task.subtasks[0].done, true);
});

await scenario('form edit: subtask yang dicentang di daftar terlihat tercentang, dan simpan tidak merusak data', async (page) => {
  await page.goto(BASE);
  await addTask(page, 'Belajar Python', ['Install', 'Variabel']);
  await chip(page, 'Belajar Python').click();
  await row(page, 'Belajar Python').locator('.task-row__checklist input[type=checkbox]').first().check();
  await row(page, 'Belajar Python').locator('[data-action="edit-task"]').click();
  await page.waitForSelector('#task-modal-title');
  assert.deepEqual(await page.locator('[data-sub-done]').evaluateAll((els) => els.map((e) => e.checked)), [true, false]);
  await page.locator('[data-sub-done]').nth(1).check(); // lengkapi lewat formulir
  await page.getByRole('button', { name: 'Save' }).click();
  await page.waitForSelector('.toast:has-text("Task updated")');
  assert.equal((await taskByTitle(page, 'Belajar Python')).status, 'done', 'aturan yang sama berlaku lewat formulir');
});

await scenario('judul subtask dengan karakter HTML ditampilkan sebagai teks (aman)', async (page) => {
  await page.goto(BASE);
  await addTask(page, 'XSS', ['<b>tebal</b> & "kutip"']);
  await chip(page, 'XSS').click();
  assert.equal(await row(page, 'XSS').locator('.task-row__sub-label span').innerText(), '<b>tebal</b> & "kutip"');
  assert.equal(await row(page, 'XSS').locator('.task-row__sub-label b').count(), 0);
});

await scenario('mobile 390px: chip dan checklist terlihat, tanpa scroll horizontal, bisa dicentang', async (page) => {
  await page.goto(BASE);
  await addTask(page, 'Mobile checklist dengan judul yang cukup panjang supaya membungkus', ['Langkah pertama yang agak panjang juga', 'Dua']);
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  await chip(page, 'Mobile checklist dengan judul yang cukup panjang supaya membungkus').scrollIntoViewIfNeeded();
  await chip(page, 'Mobile checklist dengan judul yang cukup panjang supaya membungkus').click();
  const box = row(page, 'Mobile checklist dengan judul yang cukup panjang supaya membungkus');
  const rect = await box.boundingBox();
  const list = await box.locator('.task-row__checklist').boundingBox();
  assert.ok(list.x >= rect.x && list.x + list.width <= rect.x + rect.width + 0.5, 'checklist di dalam baris');
  assert.ok((await overflow()) <= 0, 'tanpa overflow horizontal');
  await box.locator('.task-row__checklist input[type=checkbox]').first().check();
  assert.match(await box.locator('.task-row__progress').innerText(), /1\/2/);
}, { width: 390, height: 844 });

await browser.close();
const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} skenario lulus`);
process.exit(failed ? 1 : 0);
