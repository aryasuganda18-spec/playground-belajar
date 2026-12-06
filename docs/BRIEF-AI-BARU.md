> **Pembaruan 6 Des 2026:** backend kini **Supabase** (lihat `docs/SETUP-SUPABASE.md`). Folder `apps-script/`, tes tiruan server, dan variabel `APPS_SCRIPT_URL` sudah dihapus. Bagian di bawah yang membahas Apps Script/Google Sheets adalah riwayat dan tidak berlaku lagi.

# Brief untuk AI / pengembang baru

Baca file ini dulu, lalu [ANALISIS-MASALAH.md](ANALISIS-MASALAH.md) dan [MIGRASI-SUPABASE-DRIVE.md](MIGRASI-SUPABASE-DRIVE.md).

## 1. Siapa pemilik dan konteksnya

- Pemilik: guru ekskul Informatika di SMP Sains Lombok Islamic School. Baru paham HTML biasa, belum paham React. **Jelaskan dengan perbandingan ke HTML, bahasa Indonesia santai.** Beri langkah satu per satu bila ia harus mengerjakan sesuatu sendiri (GitHub, Google Cloud, Supabase).
- Produk: "Playground Belajar", aplikasi belajar harian ala Quizizz yang dibungkus jadi APK Android, dipakai 30–50 siswa. Perangkat campuran: HP pribadi siswa dan HP/tablet milik sekolah.
- Pemilik tidak bisa mengompilasi atau menjalankan perintah di komputernya dengan leluasa. APK dibangun otomatis lewat GitHub Actions. Ia memasang APK di HP lalu melaporkan hasilnya.

## 2. Apa yang sudah ada

Aplikasi lengkap versi `v8.2` (lihat [ARSITEKTUR.md](ARSITEKTUR.md)):

- Frontend JavaScript murni di `app/www/`, dibungkus Capacitor 9.
- Backend Google Apps Script + Google Sheets di `apps-script/` (51 aksi, satu endpoint `doPost`).
- Plugin Android (Java) di `native/`: pengunci layar, peramban aman.
- Build APK otomatis (`.github/workflows/build-apk.yml`) berhasil.
- Tes: 21 tes unit, 19 pemeriksaan e2e. Keduanya memakai **mock server di Node**, bukan Apps Script asli.

## 3. Masalah yang harus kamu selesaikan

Pemilik melaporkan: "masih banyak yang tidak nyambung, mulai dari user guru dan siswa". Yang sudah pasti:

1. **Kuis live: siswa memasukkan kode 6 angka, hasilnya "kode tidak ditemukan"**, walau guru sudah membuat kuis dan kodenya tampil. Sudah ditambal beberapa kali (tipe sel Sheets, cache, indeks kode) tetapi pemilik masih mengalaminya di deployment asli. **Penyebabnya belum terbukti.** Jangan menambal lagi tanpa bukti. Lihat dugaan di ANALISIS-MASALAH.md.
2. Alur guru dan siswa terasa terputus di lingkungan asli (sesi belajar, tugas, materi, AI). Tes lokal lulus semua, jadi penyebabnya kemungkinan perbedaan platform (Apps Script, Sheets, CacheService, kuota, deployment lama), bukan logika.
3. Pemilik ingin mengganti basis data: **Supabase (paket gratis) untuk data, Google Drive (OAuth2) untuk berkas berat** (buku paket, soal, PDF, lampiran). Alasan teknis kuat: Apps Script tidak cocok untuk kuis live 50 siswa (batas 30 eksekusi bersamaan, polling tiap 2 detik, state di cache yang bisa hilang). Supabase punya Postgres transaksional dan Realtime.

## 4. Yang TIDAK BOLEH diubah (pemilik bilang "udah mantep, pertahankan")

**Fitur pengunci**. Pertahankan perilakunya, boleh dirapikan kodenya:

- Kunci memakai **Lock Task Mode resmi** (`startLockTask()`), tanpa AccessibilityService, tanpa `SYSTEM_ALERT_WINDOW`, tanpa izin sensitif. Alasan: pemilik melaporkan APK-nya diblokir Google Play Protect saat dipasang di luar Play Store, dan APK yang memakai izin seperti itu lebih mungkin ditandai. Penyebab pasti blokir pertamanya belum diketahui (APK masih bertanda tangan debug); tanda tangan rilis dengan keystore sendiri juga perlu. Manifest hanya boleh berisi `INTERNET` + deklarasi plugin bawaan Capacitor.
- Saat aplikasi pertama dibuka, siswa wajib menyalakan kunci (dialog "Sematkan aplikasi"); tanpa itu layar login tidak muncul.
- Semua jalan keluar meminta **kode rahasia** (hash saja di klien, `kodekeluar.js`; nilai awal untuk "smp sains 5500"): tombol Keluar, tombol Kembali, dan lepasnya sematan. Popup menyesuaikan: sudah login ("Keluar dari akun dan buka kunci") atau belum ("Buka kunci aplikasi").
- Sematan dipasang ulang otomatis tiap 1 detik bila lepas; guru melihat tanda "kunci lepas"; kejadian dicatat di log.
- Mode device owner (HP sekolah): kunci penuh, uninstall diblokir selama terkunci.
- Guru dan admin otomatis tidak terkunci setelah login.
- **Sesi belajar harian**: guru/admin membuka dan mengakhiri sesi; siswa hanya bisa memakai fitur saat sesi berjalan; saat sesi ditutup, kunci terlepas dan siswa keluar otomatis (dalam ±5 detik via denyut). Sesi berakhir sendiri setelah 8 jam. Server menolak aksi siswa saat sesi tutup (`SESI_TUTUP`).
- Peramban aman (WebView di Activity terpisah, filter situs di `FilterSitus.java`) tetap di dalam aplikasi.

Bagian pengunci hanya bergantung pada backend lewat empat hal: `denyut` (membawa status `terkunci`, mengembalikan `sesi`/`keluar`), `laporLepas`, `kodeTiket`/`kodePakai` (kode operator sekali pakai, opsional), dan galat `SESI_TUTUP`. Saat migrasi, pertahankan kontrak itu. Detail: [KODE-NATIVE.md](KODE-NATIVE.md).

Batas jujur yang sudah disampaikan ke pemilik, jangan dijanjikan lebih: di HP pribadi, sematan bisa dilepas siswa dengan menahan dua tombol (hanya dideteksi dan dicatat). Kunci yang benar-benar tidak terlepas hanya di HP sekolah dengan device owner: `adb shell dpm set-device-owner id.my.smpsainslis.belajar/.AdminPerangkat` (HP harus tanpa akun Google).

## 5. Aturan dan batasan

- **Kunci API (OpenRouter, Google, Supabase service role) tidak boleh ada di APK, repo, atau chat.** Simpan sebagai secrets Edge Function / GitHub Secrets. Jangan minta pemilik menempelkan PIN admin, URL rahasia, atau kunci ke chat.
- Data siswa tidak dikirim ke AI (hanya topik/soal).
- Siswa tidak boleh bisa membaca kunci jawaban dari klien (pisahkan tabel kunci, RLS ketat).
- Papan peringkat tidak real-time: tampil setelah semua siswa terhubung menjawab, waktu habis, atau guru menutup soal (**jangan** tampilkan peringkat sementara).
- Login: NIS + PIN dari admin. PIN awal lemah (mis. `123455`) wajib bisa diganti.
- Tema mengikuti web sekolah (`#07110e`, aksen `#3ddc97`). Hindari tampilan "AI generik".
- Skala: 30–50 siswa bersamaan, satu sekolah.
- Kode: ringkas, nama jelas, dokumentasi hanya di file `.md`, komentar kode seperlunya.
- Jangan membuat izin Android baru tanpa alasan kuat. Jangan menurunkan kunci kembali ke "AccessibilityService".

## 6. Urutan kerja yang disarankan

1. **Buktikan dulu, jangan menebak.** Buat skrip uji end-to-end yang menembak deployment Apps Script asli (login guru, buat paket, buat kuis, login siswa, gabung kuis) dan lihat di langkah mana gagal. Tambahkan log yang bisa dibaca di sheet `log`. Dokumentasikan hasilnya di ANALISIS-MASALAH.md.
2. Putuskan: perbaiki di Apps Script (cepat, tetap rapuh untuk 50 siswa) atau langsung migrasi. Rekomendasi: **migrasi**, tetapi pertahankan satu cabang kerja yang bisa dipakai guru sementara.
3. Migrasi bertahap (lihat MIGRASI-SUPABASE-DRIVE.md):
   1. Supabase: skema, RLS, Auth, impor akun.
   2. Ganti `app/www/js/api.js` agar aksi yang sama memanggil Supabase. UI **tidak perlu** diubah karena semua data lewat satu fungsi `panggil(aksi, data)`.
   3. Kuis live dengan Realtime (Broadcast + Presence), tanpa polling.
   4. Tugas, materi, AI (Edge Function).
   5. Drive OAuth2 untuk berkas.
   6. Hapus `apps-script/` setelah semua pindah.
4. Perbarui tes agar menguji backend nyata (Supabase lokal atau proyek uji), bukan hanya mock.
5. Perbarui dokumen di `docs/` dan `README.md`.

## 7. Kriteria selesai

- [ ] Guru membuat kuis, 40 siswa mengetik kode, semuanya masuk dan terlihat di daftar peserta dalam ≤ 3 detik; tidak ada "kode tidak ditemukan" pada kode yang benar. Pesan galat untuk kode salah/selesai membedakan sebabnya.
- [ ] Kuis live berjalan sampai selesai dengan 40 klien simulasi; peringkat tampil hanya sesuai aturan; skor tidak bisa dimanipulasi dari klien.
- [ ] Alur guru: login → Beranda → buat paket (ketik/impor/AI) → kuis live → tugas → lihat hasil → ekspor nilai. Semua berfungsi di perangkat asli.
- [ ] Alur siswa: login → kunci → ikut kuis → tugas → materi → peramban → keluar otomatis saat sesi ditutup.
- [ ] Alur admin: impor akun (CSV/Excel), reset PIN, nonaktifkan akun (UI belum ada), kode operator, pengaturan, log.
- [ ] Berkas besar (PDF ≥ 20 MB) terunggah ke Drive dan terbaca siswa tanpa melewati batas payload.
- [ ] Pengunci masih berperilaku seperti di bagian 4; manifest tidak punya izin sensitif; APK terpasang tanpa diblokir (dengan keystore rilis).
- [ ] Tes otomatis lulus; dokumen diperbarui.

## 8. Peringatan praktis

- Saat pemilik menimpa folder repo dengan zip baru, **file yang kamu hapus tidak ikut terhapus** di repo (sudah pernah menyebabkan build gagal karena `KunciAksesibilitas.java` lama). Berikan perintah `git rm` eksplisit untuk file yang dihapus.
- Kode Java tidak bisa dikompilasi di lingkungan kerja sebelumnya (Maven diblokir proxy). Kompilasi pertama terjadi di GitHub Actions; minta pemilik menempelkan baris `error:` bila gagal.
- Capacitor 9 butuh Node ≥ 24 dan JDK 21 (sudah di workflow).
- Setelah mengubah Apps Script, pemilik harus **Deploy → Kelola deployment → Edit → Versi baru**; kalau tidak, kode lama tetap berjalan. Header aplikasi menampilkan versi server (`server v6-sesi`) untuk memeriksa ini.
