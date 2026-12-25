/**
 * asset-store.js
 * Foto & file materi disimpan di IndexedDB, bukan LocalStorage (LocalStorage hanya muat sekitar 5 MB).
 */
const DB_NAME = 'pixelschedule.assets';
const STORE = 'assets';
let dbPromise = null;

function openDb() {
  dbPromise ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }).catch((error) => {
    dbPromise = null; // boleh dicoba lagi
    throw error;
  });
  return dbPromise;
}

async function run(mode, action) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, mode);
    const request = action(transaction.objectStore(STORE));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

export const saveAsset = (id, blob) => run('readwrite', (store) => store.put(blob, id));
export const loadAsset = (id) => run('readonly', (store) => store.get(id));
export const deleteAssets = (ids) =>
  Promise.all(ids.map((id) => run('readwrite', (store) => store.delete(id)))).catch(() => {});

const MAX_SIDE = 1600;

/** Perkecil foto besar (sisi terpanjang 1600 px, JPEG) supaya hemat ruang. GIF dibiarkan agar tetap bergerak. */
export async function shrinkImage(file) {
  if (file.type === 'image/gif') return file;
  const bitmap = await createImageBitmap(file); // melempar error bila format tidak bisa dibaca (mis. HEIC)
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff'; // PNG transparan -> latar putih
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
  return blob && (scale < 1 || blob.size < file.size) ? blob : file;
}
