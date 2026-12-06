# Analisis masalah (6 Des 2026)

Dibuat setelah pemilik melaporkan bahwa banyak bagian "tidak nyambung" dan kuis live masih gagal. Dokumen ini memisahkan **yang terbukti**, **yang diduga**, dan **celah desain**.

## 1. Yang terbukti (diperiksa otomatis)

### 1.1 Kontrak klien ↔ server cocok di tingkat nama dan parameter

Pemeriksaan statis: semua pemanggilan `panggil('nama', {...})` di `app/www/js/` dibandingkan dengan `aksi.nama = function` di `apps-script/Inti.gs`.

- Server punya **51 aksi**. Semua aksi yang dipanggil klien ada di server.
- Nama parameter yang dikirim klien cocok dengan yang dibaca server (`p.xxx`) untuk semua aksi.
- Aksi yang tampak "tidak dipanggil" (`kuisMulai`, `kuisLanjut`, `kuisTutup`) sebenarnya dipanggil lewat pembantu `aksi('kuisMulai')` di `guru-kuis.js`, jadi bukan putus.
- Aksi yang **benar-benar tanpa UI**: `penggunaAktif` (menonaktifkan akun) dan `sesiStatus` (tidak dipakai; status sesi dibaca dari `konfig.sesi` dan `ringkasan`).

Kesimpulan: **ketidaksambungan yang dialami pemilik bukan salah ketik nama aksi**. Penyebabnya ada di lingkungan nyata atau di alur yang tidak terjangkau tes.

### 1.2 Tes lokal lulus, tetapi tidak membuktikan deployment asli

- 21 tes unit berjalan terhadap `buatInti(env)` dengan `env` buatan memori (`test/muat-inti.js`), bukan Apps Script.
- 1 tes adaptor memakai `SpreadsheetApp` palsu (`test/adaptor.test.js`), termasuk simulasi sel yang dikoersi menjadi angka.
- 19 pemeriksaan e2e memakai Chrome + `test/mock-server.js`, bukan Apps Script.
- **Tidak ada satu pun tes yang menembak Web App Apps Script yang sudah dideploy.** Inilah celah terbesar: semua yang lulus di sini bisa tetap gagal di sana.

## 2. Kuis live: "kode tidak ditemukan" (belum terbukti, urut dari paling mungkin)

Gejala: guru membuat kuis (kode 6 angka tampil), siswa mengetik kode yang sama, server menjawab `TIDAK_ADA`.

Alur kode saat ini (`Inti.gs`): `kuisBuat` menulis baris ke sheet `kuis`, menyimpan state ke CacheService (`kuis:<id>`) dan indeks `kode:<kode>`; `kuisGabung` mencari indeks cache dulu, lalu memindai sheet `kuis`.

| # | Dugaan | Cara membuktikan |
|---|---|---|
| H1 | **Deployment Apps Script masih versi lama.** Menyimpan kode di editor saja tidak mengganti Web App. Pemilik harus Deploy → Kelola deployment → Versi baru. | Header aplikasi menampilkan `server v6-sesi`; bila tertulis "server lama" atau berbeda, deployment belum diperbarui. Pesan galat versi baru menyebut `server v6-sesi mencatat N kuis aktif`. |
| H2 | **Guru dan siswa menembak deployment/URL berbeda** (mis. `/dev` vs `/exec`, dua deployment, atau `SHEET_ID` berbeda) sehingga basis data dan cache tidak sama. | Cetak `ScriptApp.getService().getUrl()` dan `SHEET_ID` di respons `saya`; bandingkan di dua perangkat. |
| H3 | **Beban Apps Script.** Batas ±30 eksekusi bersamaan per skrip; tiap eksekusi membaca Sheets (puluhan sampai ratusan ms) dan polling klien tiap 2–2,8 detik. Dengan 40 siswa ≈ 15–20 permintaan/detik. Permintaan yang antre bisa kena timeout klien (25 detik) atau galat server, sehingga "gabung" gagal atau terlihat gagal. | Ukur: jalankan 40 klien simulasi terhadap deployment asli dan catat latensi serta kode galat. |
| H4 | **State kuis hidup di CacheService.** Nilai maksimum 100 KB, kunci bisa terhapus kapan saja, kuota baca/tulis. Bila `kuis:<id>` hilang saat lobi, `muatKuis` kembali ke state di sheet yang belum berisi peserta (tulis ke sheet hanya saat ganti fase). | Hapus cache saat lobi dan lihat apakah peserta hilang. |
| H5 | **Sheets menyimpan angka sebagai angka** (mis. kode `012345` menjadi `12345`). Sudah ditambal: kode tidak pernah berawalan 0, semua sel dibaca sebagai teks, `kodeKuis()` menormalkan. Kecil kemungkinan masih jadi penyebab. | Periksa kolom `kode` di sheet `kuis` (rata kiri = teks). |
| H6 | **Aksi siswa ditolak karena sesi belum dibuka** (`SESI_TUTUP`) lalu salah dibaca sebagai "kode tidak ditemukan". `kuisBuat` membuka sesi otomatis, tetapi periksa urutannya. | Catat kode galat persis yang diterima klien (`GalatApi.kode`). |
| H7 | **Gabung sukses tetapi guru tidak melihat siswa** (cache `kuis:<id>` ditulis eksekusi lain; tidak ada atomisitas antar-eksekusi selain `LockService`). | Lihat daftar peserta guru vs respons `kuisGabung`. |

Rekomendasi: jangan menambal lagi. Tulis skrip uji yang menembak deployment asli (lihat PENGUJIAN.md) dan simpan hasilnya. Lalu **migrasi** ke Postgres + Realtime, yang menghapus H3, H4, H7 sebagai kelas masalah (transaksi, tanpa polling, state di database).

## 3. Celah desain dan fungsi

### 3.1 Arsitektur backend (Apps Script)

- Satu endpoint untuk semua orang; tidak ada pemisahan beban untuk kuis live.
- State panas di cache dan "write-through" ke sheet saat ganti fase: kuis yang berhenti di tengah bisa kehilangan jawaban sampai fase berikutnya.
- Evaluasi kuis dilakukan malas (saat ada permintaan siswa/guru), bukan oleh pewaktu. Bila tidak ada yang polling, soal tidak ditutup.
- Kuota Apps Script (eksekusi, UrlFetch untuk AI, ukuran payload ±50 MB, 6 menit per eksekusi) tidak cocok untuk berkas besar. `berkasUnggah` mengirim berkas sebagai base64 di JSON; PDF besar akan gagal.
- Token sesi HMAC stateless 12 jam; tidak ada pencabutan. Nonaktifkan akun hanya efektif saat token dibaca ulang (`bacaToken` memeriksa `aktif`, jadi masih aman), tetapi tidak ada UI untuk itu.
- Hash PIN memakai SHA-256 beriterasi 200 (`Kripto.hashIterasi`); lemah untuk PIN 6 angka bila sheet bocor.

### 3.2 Fungsional

- **Sesi belajar bersifat satu untuk seluruh sekolah** (`pengaturan.sesi`). Guru mana pun bisa menutup sesi yang dibuka guru lain. Belum ada sesi per kelas.
- Tugas punya opsi `kunci` per tugas yang kini redundan (siswa selalu terkunci saat sesi).
- Siswa yang login saat sesi tutup tidak punya fitur apa pun (hanya layar "Sesi belum dibuka"); tugas yang dikerjakan di rumah tidak mungkin sebelum sesi dibuka. Tanyakan ke pemilik apakah PR boleh dikerjakan di luar sesi.
- `penggunaAktif` tanpa UI; reset PIN individual ada di admin, tetapi tidak ada ganti PIN oleh pengguna sendiri.
- Ekspor nilai Excel/CSV ada di `guru-tugas.js`; hasil kuis live (`kuisHasil`) belum jelas diekspor. Periksa.
- Kode operator sekali pakai (server) dan kode rahasia statis (hash di APK) hidup berdampingan di `kunci.js`. Kode statis dapat ditebak offline bila APK dibongkar (hash beriterasi 2000 saja). Pertimbangkan satu mekanisme: kode harian dari server yang dibaca guru.

### 3.3 Pengunci (fitur yang dipertahankan)

- Belum pernah diuji di perangkat asli oleh pengembang; pemilik melaporkan "udah mantep".
- Di HP pribadi, sematan bisa dilepas (dua tombol). Ini batas platform, bukan bug.
- Kode Java belum pernah dikompilasi secara lokal; hanya di GitHub Actions.
- `statusKunci` bergantung pada `ActivityManager.getLockTaskModeState()`; bisa berbeda antar merek HP.

### 3.4 Pengujian dan operasi

- Tes e2e bergantung pada Chrome di `/usr/bin/google-chrome` dan port tertentu.
- Tidak ada pemantauan galat di produksi selain sheet `log`.
- Tidak ada pencadangan Sheets otomatis.

## 4. Bukti dukung untuk migrasi (batas paket gratis Supabase, diperiksa 6 Des 2026)

Sumber: halaman harga dan dokumen resmi Supabase (supabase.com/pricing, docs pausing, docs realtime limits).

- Basis data 500 MB per proyek; penyimpanan berkas 1 GB (maks unggah 50 MB); 50.000 MAU.
- Realtime: 200 koneksi bersamaan puncak, 2 juta pesan per bulan, pesan maks 256 KB.
- Edge Functions: 500.000 pemanggilan.
- **Proyek gratis dijeda setelah 1 minggu tanpa aktivitas.** Untuk sekolah, jeda libur panjang akan menjeda proyek. Pulihkan dari dashboard (maks 1 tahun) atau buat aktivitas berkala (mis. pemanggilan terjadwal).
- Maksimal 2 proyek aktif gratis.

200 koneksi Realtime cukup untuk 50 siswa + guru, tetapi satu koneksi per perangkat; jangan membuka banyak kanal per klien. Pesan per bulan: kuis live dengan 40 siswa mengirim jawaban sebagai insert/RPC (bukan pesan Realtime); gunakan Broadcast hanya untuk perubahan fase, bukan tiap jawaban.
