# Pixel Schedule

Website produktivitas bertema **Retro Arcade 8-bit** (dark mode): daftar tugas, kalender, agenda harian, dan grafik
progres. Dibangun dengan HTML5, **Tailwind CSS v4**, **Vanilla JavaScript (ES Modules)**, dan **Vite** — tanpa
framework. Data disimpan di LocalStorage.

## Menjalankan

Butuh Node.js ≥ 20.19.

```bash
npm install          # pasang dependency
npm run dev          # server pengembangan  → http://localhost:5173
npm run build        # build produksi       → dist/
npm run preview      # lihat hasil build    → http://localhost:4173
npm test             # tes unit (node --test, tanpa dependency tambahan)
npm run test:e2e     # tes browser (butuh app berjalan, lihat di bawah)
npm run assets       # buat ulang ilustrasi pixel art di public/assets/images/
```

Tes e2e memakai Playwright:

```bash
npx playwright install chromium     # sekali saja
npm run build && npm run preview &  # jalankan app
npm run test:e2e                    # BASE_URL=http://localhost:4173/ (bawaan)
node tests/e2e/add-schedule.mjs     # alur Add Schedule (Task/Event)
node tests/e2e/checklist.mjs        # checklist / subtask
```

## Fitur

- **Dashboard** satu halaman: daftar **All Tasks** (cari, filter status/kategori, urut deadline/dibuat), **kalender**
  (Month / Week), panel **Today Schedule**, serta dua grafik (distribusi status dan Progress 7 hari terakhir).
- **Add Schedule**: satu-satunya pintu input aktivitas. Tombol **+** ada di panel **Today Schedule** (dan tombol di keadaan kosongnya);
  klik sebuah tanggal di kalender (Month, atau kolom hari di Week) juga membukanya dengan tanggal itu. Pengguna memilih **Task** atau
  **Event**, lalu mengisi form sesuai jenisnya. Task dan Event tetap punya form, validasi, dan penyimpanan masing-masing.
- **Tugas**: tambah (lewat Add Schedule), edit, hapus (dengan konfirmasi), subtask, kategori, status, deadline; centang untuk selesai.
- **Checklist (subtask)**: tiap tugas menampilkan progres `x/y`; klik untuk membuka daftar subtask dan mencentangnya langsung dari
  daftar. Semua subtask tercentang -> tugas otomatis selesai; uncentang -> kembali ke To Do. Tugas yang diselesaikan manual tidak ditimpa.
- **Kalender**: tambah (lewat Add Schedule)/edit/hapus event; deadline tugas ditampilkan berbeda dari event; navigasi keyboard.
- **Penyimpanan**: LocalStorage (`pixelschedule.v1`) dengan versi schema, validasi saat dimuat, dan cadangan otomatis
  jika JSON rusak.
- **Notes (rak)**: catatan tampil sebagai buku di rak. Klik rak/buku -> efek masuk ke dalam rak, tulis catatan
  (simpan otomatis, 6 warna, hapus dengan konfirmasi, maks. 18). Saat keluar, buku ada di rak dan tersimpan di LocalStorage.
- **Responsif** dan ramah keyboard; `prefers-reduced-motion` dihormati.

## Struktur

```
Schedule-app/
├── index.html              kerangka halaman (#page, wadah modal/toast)
├── src/
│   ├── main.js             titik masuk: inisialisasi + render
│   ├── styles/             input · tokens · base · layout · components · utilities
│   ├── data/               constants, empty-state
│   ├── utils/              date-utils, dom-utils, validation, id-generator
│   ├── services/           task · event · book (aturan bisnis, murni) · data-repository · storage · asset-store
│   ├── state/              app-state
│   ├── components/         task-list, charts, agenda, kalender, modal, toast, ikon
│   ├── pages/              dashboard
│   └── features/           tasks, calendar, notes, schedule (event delegation)
└── tests/unit/             tes unit (node --test)
```

## Menyambungkan backend

Tampilan tidak pernah menyentuh penyimpanan data secara langsung. Ada dua pintu yang perlu diganti:

| Data | File | Fungsi |
|------|------|--------|
| Tugas, event, kategori, buku | `src/services/data-repository.js` | `load()`, `save(state)`, `subscribe(listener)` |
| Foto & file di buku | `src/services/asset-store.js` | `saveAsset`, `loadAsset`, `deleteAssets` |

1. Buat `createApiRepository()` dengan bentuk yang sama seperti `createLocalRepository()`.
2. Pasang di `src/main.js`: `await initApp(createApiRepository())`.

Catatan:
- `load()` mengembalikan `{ status, state, problems }`. Data dari server sebaiknya dilewatkan `sanitizeState()`.
  Server yang belum punya data mengembalikan status `empty`. Bila gagal terhubung, lempar error (atau status
  `unavailable`): aplikasi **tidak akan menyimpan apa pun**, supaya data di server tidak tertimpa state kosong.
- `save()` menerima seluruh state setiap ada perubahan (termasuk saat mengetik di buku). Antrekan dan gabungkan
  pengirimannya, atau pecah menjadi endpoint per data.
- Login dan pemisahan data per pengguna belum ada; itu tugas backend dan repository.
- Timer (`features/timer`) tetap disimpan di browser karena merupakan pengaturan per perangkat.

## Dependency

| Paket | Untuk apa |
|-------|-----------|
| `vite` | dev server dan build |
| `tailwindcss`, `@tailwindcss/vite` | Tailwind v4 (plugin Vite; tanpa `tailwind.config.js`/PostCSS) |
| `playwright` | hanya untuk tes e2e |

Tidak ada dependency runtime: seluruh kode aplikasi adalah JavaScript native. Font **Press Start 2P** dimuat dari
Google Fonts (lihat `docs/UI-GUIDE.md` untuk self-host).

## Dokumentasi

- [`docs/WBS.md`](docs/WBS.md) — rencana kerja dan status tiap butir
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — alur data dan tanggung jawab modul
- [`docs/UI-GUIDE.md`](docs/UI-GUIDE.md) — token desain dan aturan visual
- [`docs/LEARNING-GUIDE.md`](docs/LEARNING-GUIDE.md) — urutan belajar kode dan cara menambah fitur
