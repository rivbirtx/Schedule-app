import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { STORAGE_KEY, BACKUP_KEY } from '../../src/data/constants.js';
import { createDemoState } from '../fixtures/demo-state.js';
import {
  loadState, saveState,
} from '../../src/services/storage-service.js';
import { createLocalRepository } from '../../src/services/data-repository.js';
import * as app from '../../src/state/app-state.js';
import { MemoryStorage, FullStorage, validTaskInput } from './helpers.js';

const tick = () => new Promise((resolve) => setImmediate(resolve));

beforeEach(() => app.__resetForTests());

test('loadState: tidak ada data -> status empty', async () => {
  assert.equal(loadState(new MemoryStorage()).status, 'empty');
});

test('saveState lalu loadState mengembalikan data yang sama', async () => {
  const storage = new MemoryStorage();
  const demo = createDemoState('2026-10-22');
  assert.equal(saveState(demo, storage), true);
  const loaded = loadState(storage);
  assert.equal(loaded.status, 'ok');
  assert.deepEqual(loaded.state, demo);
});

test('JSON rusak -> dicadangkan ke BACKUP_KEY, status recovered', async () => {
  const storage = new MemoryStorage({ [STORAGE_KEY]: '{rusak' });
  const loaded = loadState(storage);
  assert.equal(loaded.status, 'recovered');
  assert.equal(storage.getItem(BACKUP_KEY), '{rusak');
});

test('schema asing -> dicadangkan, bukan ditimpa diam-diam', async () => {
  const text = JSON.stringify({ schemaVersion: 42, tasks: [], events: [] });
  const storage = new MemoryStorage({ [STORAGE_KEY]: text });
  assert.equal(loadState(storage).status, 'recovered');
  assert.equal(storage.getItem(BACKUP_KEY), text);
});

test('storage penuh: saveState mengembalikan false tanpa melempar error', async () => {
  assert.equal(saveState(createDemoState('2026-10-22'), new FullStorage()), false);
});

test('storage tidak tersedia: loadState status unavailable', async () => {
  const broken = { getItem() { throw new Error('blocked'); } };
  assert.equal(loadState(broken).status, 'unavailable');
});

// ---- Integrasi state + storage (WBS 7.4 - 7.6) -------------------------------

test('initApp pertama kali mulai kosong (tanpa data demo) dan menyimpannya', async () => {
  const storage = new MemoryStorage();
  assert.equal(await app.initApp(createLocalRepository(storage)), 'empty');
  assert.equal(app.getState().tasks.length, 0);
  assert.equal(app.getState().events.length, 0);
  assert.ok(storage.getItem(STORAGE_KEY));
});

test('sisa data demo lama di LocalStorage dibersihkan, data pengguna dipertahankan', async () => {
  const storage = new MemoryStorage();
  const demo = createDemoState('2026-10-22');
  demo.tasks.push({ ...demo.tasks[0], id: 't_mine', title: 'Punya saya' });
  saveState(demo, storage);
  assert.equal(await app.initApp(createLocalRepository(storage)), 'ok');
  assert.deepEqual(app.getState().tasks.map((t) => t.id), ['t_mine']);
  assert.equal(app.getState().events.length, 0);
  assert.equal(JSON.parse(storage.getItem(STORAGE_KEY)).events.length, 0);
});

test('data demo TIDAK menimpa data pengguna yang sudah ada', async () => {
  const storage = new MemoryStorage();
  await app.initApp(createLocalRepository(storage));
  app.addTask(validTaskInput({ title: 'Tugas saya sendiri' }));
  const countBefore = app.getState().tasks.length;

  app.__resetForTests();
  assert.equal(await app.initApp(createLocalRepository(storage)), 'ok');
  assert.equal(app.getState().tasks.length, countBefore);
  assert.ok(app.getState().tasks.some((t) => t.title === 'Tugas saya sendiri'));
});

test('perubahan tersimpan dan bertahan setelah "reload" (init ulang)', async () => {
  const storage = new MemoryStorage();
  await app.initApp(createLocalRepository(storage));
  const added = app.addTask(validTaskInput({ title: 'Persist me' }));
  app.toggleTaskDone(added.task.id);
  assert.ok(JSON.parse(storage.getItem(STORAGE_KEY)).tasks.some((t) => t.id === added.task.id && t.status === 'done'));

  app.__resetForTests();
  await app.initApp(createLocalRepository(storage));
  const task = app.getState().tasks.find((t) => t.id === added.task.id);
  assert.equal(task.status, 'done');
  // buka kembali lalu selesaikan lagi tetap berfungsi setelah reload
  app.toggleTaskDone(task.id);
  assert.equal(app.getState().tasks.find((t) => t.id === task.id).status, 'todo');
});

test('data rusak: aplikasi mulai kosong, memberi notice, backup tersimpan', async () => {
  const storage = new MemoryStorage({ [STORAGE_KEY]: 'sampah' });
  const notices = [];
  app.onNotice((n) => notices.push(n));
  assert.equal(await app.initApp(createLocalRepository(storage)), 'recovered');
  assert.equal(app.getState().tasks.length, 0);
  assert.equal(notices[0].type, 'error');
  assert.equal(storage.getItem(BACKUP_KEY), 'sampah');
});

test('subscriber dipanggil setiap perubahan; unsubscribe berhenti', async () => {
  await app.initApp(createLocalRepository(new MemoryStorage()));
  let calls = 0;
  const stop = app.subscribe(() => { calls += 1; });
  app.addTask(validTaskInput());
  assert.equal(calls, 1);
  stop();
  app.addTask(validTaskInput());
  assert.equal(calls, 1);
});

test('action gagal (input salah) tidak mengubah state dan tidak memanggil subscriber', async () => {
  await app.initApp(createLocalRepository(new MemoryStorage()));
  let calls = 0;
  app.subscribe(() => { calls += 1; });
  const before = app.getState();
  const result = app.addTask(validTaskInput({ title: '' }));
  assert.equal(result.ok, false);
  assert.equal(app.getState(), before);
  assert.equal(calls, 0);
});

test('storage penuh memicu notice error sekali', async () => {
  const storage = new MemoryStorage();
  await app.initApp(createLocalRepository(storage));
  const notices = [];
  app.onNotice((n) => notices.push(n));
  const full = new FullStorage();
  app.__resetForTests();
  app.onNotice((n) => notices.push(n));
  await app.initApp(createLocalRepository(full));
  app.addTask(validTaskInput());
  app.addTask(validTaskInput());
  await tick();
  assert.equal(notices.filter((n) => n.type === 'error').length, 1);
  assert.equal(app.isStorageAvailable(), false);
});

test('repository gagal memuat: data asli tidak ditimpa', async () => {
  let saves = 0;
  const offline = { load: async () => { throw new Error('offline'); }, save: async () => { saves += 1; return true; }, subscribe() {} };
  assert.equal(await app.initApp(offline), 'unavailable');
  app.addBook({ title: 'x' });
  await tick();
  assert.equal(saves, 0);
});
