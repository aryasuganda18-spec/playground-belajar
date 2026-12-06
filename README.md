> **Pembaruan 6 Des 2026:** backend kini **Supabase** (lihat `docs/SETUP-SUPABASE.md`). Folder `apps-script/`, tes tiruan server, dan variabel `APPS_SCRIPT_URL` sudah dihapus. Bagian di bawah yang membahas Apps Script/Google Sheets adalah riwayat dan tidak berlaku lagi.

# Playground Belajar

Aplikasi belajar harian ala Quizizz untuk SMP Sains Lombok Islamic School. Berbentuk APK Android (Capacitor), dengan peramban aman dan kunci layar selama sesi belajar.

> **Status (6 Des 2026):** versi `v8.2` berjalan di atas Google Apps Script + Google Sheets. Banyak bagian belum saling terhubung dengan baik di lingkungan nyata (terutama kuis live: "kode tidak ditemukan"). Rencana berikutnya: pindah ke **Supabase (gratis) + Google Drive OAuth2**. Mulai dari [docs/BRIEF-AI-BARU.md](docs/BRIEF-AI-BARU.md).

## Daftar dokumen

| Dokumen | Isi |
|---|---|
| [PANDUAN.md](PANDUAN.md) | Cara memasang dan memakai aplikasi (admin, guru, siswa) |
| [docs/BRIEF-AI-BARU.md](docs/BRIEF-AI-BARU.md) | **Mulai dari sini bila kamu AI/pengembang baru.** Konteks, tugas, hal yang tidak boleh diubah |
| [docs/ANALISIS-MASALAH.md](docs/ANALISIS-MASALAH.md) | Hasil analisis: apa yang rusak, dugaan penyebab, celah |
| [docs/ARSITEKTUR.md](docs/ARSITEKTUR.md) | Arsitektur sekarang dan arsitektur tujuan |
| [docs/MIGRASI-SUPABASE-DRIVE.md](docs/MIGRASI-SUPABASE-DRIVE.md) | Rancangan database Supabase, RLS, fungsi, realtime, Drive OAuth2, pemetaan semua aksi |
| [docs/KODE-BACKEND.md](docs/KODE-BACKEND.md) | Penjelasan kode Apps Script (`apps-script/`) |
| [docs/KODE-FRONTEND.md](docs/KODE-FRONTEND.md) | Penjelasan kode web (`app/www/`) |
| [docs/KODE-NATIVE.md](docs/KODE-NATIVE.md) | Plugin Android, pengunci layar, peramban aman, build APK |
| [docs/PENGUJIAN.md](docs/PENGUJIAN.md) | Cara menjalankan tes dan apa yang belum teruji |

## Struktur folder

```
apps-script/      backend sekarang (Code.gs, Inti.gs, Kripto.gs, appsscript.json)
app/www/          frontend web (JavaScript murni, tanpa framework)
native/           kode Java Android + resource (disalin ke proyek android saat build)
scripts/          patch-android.mjs, sinkron-web.mjs, buat-hash-kode.mjs
test/             tes unit (node), mock server, tes e2e (Chrome headless)
.github/workflows build-apk.yml (membangun APK di GitHub Actions)
docs/             dokumentasi
```

## Perintah penting

```
npm ci            pasang dependensi
npm test          21 tes unit (backend + impor + adaptor Sheets)
npm run mock      server tiruan lokal untuk mencoba UI
npm run e2e       tes browser (butuh Google Chrome di /usr/bin/google-chrome)
```

Build APK: tab **Actions** di GitHub, workflow **Build APK**, **Run workflow**. Variabel repo `APPS_SCRIPT_URL` harus berisi URL Web App. Tanda tangan rilis memakai secrets `KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`.

## Fitur

- Kuis live (kode 6 angka, poin berdasar kecepatan + beruntun, papan peringkat tidak real-time)
- Tugas/PR mandiri (soal diacak per siswa, jendela waktu + durasi, nilai otomatis)
- Paket soal (ketik, impor Excel/Word, AI pembuat soal OpenRouter)
- Materi (PDF, tautan, catatan), ekspor nilai Excel/CSV
- Peramban aman di dalam aplikasi (filter situs), AI tanya jawab untuk siswa (terbatas)
- **Pengunci layar** (jangan diubah, lihat BRIEF): Lock Task Mode + kode rahasia + sesi belajar harian
- Peran: admin, guru, siswa

## Keputusan produk yang berlaku

- Login NIS + PIN dari admin. Kelas campuran HP pribadi + HP sekolah. Skala 30–50 siswa per kuis.
- Kunci API (OpenRouter) tidak boleh ada di APK. Data siswa tidak dikirim ke AI.
- Papan peringkat tidak real-time; muncul setelah semua siswa terhubung menjawab, waktu habis, atau guru menutup.
- Tema mengikuti web sekolah (latar `#07110e`, aksen hijau `#3ddc97`).
- Integrasi ke smpsainslis.my.id ditunda.
