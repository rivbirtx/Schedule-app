/**
 * data-repository.js
 * SATU-SATUNYA pintu data aplikasi (tugas, event, kategori, buku). Untuk memakai backend,
 * buat objek lain dengan bentuk yang sama lalu pasang di main.js: initApp(createApiRepository()).
 *
 *   load()              -> Promise<{ status: 'empty'|'ok'|'recovered'|'unavailable', state, problems }>
 *   save(state)         -> Promise<boolean>   seluruh state; false = gagal tersimpan
 *   subscribe(listener) -> panggil listener() bila data berubah dari luar (tab/perangkat lain)
 *
 * save() dipanggil pada setiap perubahan tanpa menunggu yang sebelumnya selesai. Implementasi
 * jaringan harus menjaga urutannya sendiri (mis. antrekan, kirim hanya state terbaru).
 * Foto & file buku punya pintu sendiri: services/asset-store.js.
 */
import { STORAGE_KEY } from '../data/constants.js';
import { loadState, saveState } from './storage-service.js';

/** Penyimpanan di browser. @param {Storage} [storage] objek tiruan saat pengujian */
export function createLocalRepository(storage) {
  return {
    load: async () => loadState(storage),
    save: async (state) => saveState(state, storage),
    subscribe(listener) {
      globalThis.addEventListener?.('storage', (event) => {
        if (event.key === STORAGE_KEY) listener();
      });
    },
  };
}
