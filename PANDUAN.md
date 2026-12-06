> **Pembaruan 6 Des 2026:** backend kini **Supabase** (lihat `docs/SETUP-SUPABASE.md`). Folder `apps-script/`, tes tiruan server, dan variabel `APPS_SCRIPT_URL` sudah dihapus. Bagian di bawah yang membahas Apps Script/Google Sheets adalah riwayat dan tidak berlaku lagi.

# Panduan Pemakaian dan Pemasangan

Untuk guru/admin. Bahasanya sengaja sederhana. Setiap langkah ditulis sebagai perbandingan dengan hal yang sudah Anda kenal di HTML.

## 1. Gambaran sederhana

- **Folder `app/www`** = "website" aplikasinya (HTML/CSS/JS biasa). Capacitor membungkusnya jadi APK, seperti membungkus website dalam kotak aplikasi.
- **Google Apps Script + Google Sheets** (sekarang) = "server" dan "buku data". Rencana ke depan: Supabase + Google Drive (lihat `docs/MIGRASI-SUPABASE-DRIVE.md`).
- **Folder `native`** = kode Android asli (Java) untuk pengunci dan peramban aman. Bagian ini sudah dinilai bagus, jangan diubah sembarangan.

## 2. Peran

| Peran | Bisa apa |
|---|---|
| Admin | Kelola akun (impor Excel, reset PIN), pengaturan, kode operator, lihat log |
| Guru | Buat paket soal, materi, kuis live, tugas/PR, buka/tutup sesi belajar, ekspor nilai, AI pembuat soal |
| Siswa | Ikut kuis (kode 6 angka), kerjakan tugas, baca materi, peramban aman. Hanya bisa saat terkunci dan sesi dibuka |

Login: NIS + PIN dari admin.

## 3. Alur belajar harian

1. Guru login, tekan **Buka sesi** (default 8 jam). Membuat kuis juga membuka sesi otomatis.
2. Siswa membuka aplikasi. Aplikasi meminta mengunci layar (Lock Task). Setelah terkunci, siswa login.
3. Guru **Buat kuis** → pilih paket → muncul **kode 6 angka besar**.
4. Siswa mengetik kode di Beranda (otomatis masuk saat 6 digit).
5. Guru tekan **Mulai**. Setelah semua menjawab / waktu habis / guru menutup, peringkat tampil.
6. Guru tekan **Tutup sesi** di akhir hari → semua HP siswa otomatis terbuka kuncinya dan keluar akun.

## 4. Keluar dari aplikasi (siswa)

Semua tombol keluar memunculkan kotak kode rahasia. Hanya guru yang tahu kodenya. Alternatif: guru membuat **kode operator sekali pakai** di tab Lainnya. Kode rahasia disimpan sebagai hash di `app/www/js/kodekeluar.js`; untuk menggantinya jalankan `node scripts/buat-hash-kode.mjs`.

Batas jujur pengunci:
- Di HP pribadi, Android mengizinkan melepas sematan dengan menahan dua tombol. Aplikasi mendeteksi, memasang ulang sematan, dan guru melihat badge "kunci lepas".
- Hanya **HP sekolah yang disiapkan sebagai device owner** yang benar-benar tak bisa dilepas dan tak bisa dihapus.
- Tombol Daya tidak bisa diblokir.

## 5. Pemasangan backend (Apps Script, versi sekarang)

1. Buka script.google.com, proyek baru. Salin isi `apps-script/Code.gs`, `Inti.gs`, `Kripto.gs`, dan `appsscript.json`.
2. Jalankan fungsi `siapkan` satu kali (memberi izin, membuat Sheet, rahasia token, akun admin awal). ID `admin` dan PIN-nya muncul di log eksekusi sekali saja: catat, **jangan tempel ke chat**.
3. **Terapkan → Penerapan baru → Aplikasi web**: jalankan sebagai Saya, akses Siapa saja. Salin URL `/exec`.
4. **Setiap mengubah kode**: Terapkan → Kelola penerapan → Edit → **Versi baru** → Terapkan. Tanpa ini, server lama tetap jalan. Di header aplikasi harus tertulis `server v6-sesi`; bila tertulis "server lama", Anda belum membuat versi baru.

## 6. Membuat APK (GitHub Actions)

1. Simpan URL Apps Script sebagai **variabel** repo `APPS_SCRIPT_URL` (Settings > Secrets and variables > Actions > tab Variables; bukan tab Secrets).
2. Dorong kode ke GitHub (`git add -A && git commit && git push`). **Jika ada file yang dihapus**, pakai `git rm` untuk file itu, karena menimpa dari zip tidak menghapus file lama (pernah menyebabkan build gagal).
3. Tab Actions → **Build APK** → Run workflow → unduh artefak `.apk`.
4. Pasang di HP (izinkan sumber tidak dikenal). Bila Play Protect memblokir, lihat `docs/BRIEF-AI-BARU.md` bagian Play Protect.

Opsional keystore rilis: buat keystore sendiri, simpan sebagai secret `KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD` (dibaca `scripts/patch-android.mjs`).

## 7. HP sekolah sebagai device owner (kunci penuh)

Pada HP **tanpa akun Google** (factory reset, belum login apa pun):

```
adb shell dpm set-device-owner id.my.smpsainslis.belajar/.AdminPerangkat
```

Setelah itu aplikasi tidak bisa dihapus selama terkunci dan sematan tak bisa dilepas lewat tombol.

## 8. Menjalankan di komputer (untuk pengembang)

```
npm install
npm test          # tes unit backend
npm run mock      # server tiruan lokal
npm run e2e       # tes tampilan (perlu Chrome/Chromium)
npm run sinkron   # salin pustaka ke app/www/vendor
```

## 9. Jika kuis live "kode tidak ditemukan"

Ini masalah yang belum terbukti selesai. Periksa berurutan:
1. Header aplikasi: apakah `server v6-sesi`? Jika "server lama", terapkan versi baru Apps Script.
2. Pesan galat sekarang menyebut `server v6-sesi mencatat N kuis aktif`. Jika N = 0 padahal guru baru membuat kuis, guru dan siswa kemungkinan memakai **URL deployment berbeda**.
3. Pastikan kode persis 6 angka dan kuis belum selesai (galat `SELESAI` berbeda dari `TIDAK_ADA`).
4. Jika masih gagal, itulah alasan utama pindah ke Supabase (satu tabel, tanpa cache). Lihat `docs/MIGRASI-SUPABASE-DRIVE.md`.

## 10. Daftar dokumen

Lihat tabel di `README.md`.
