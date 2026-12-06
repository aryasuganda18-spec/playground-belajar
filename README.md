# Playground Belajar

Aplikasi belajar harian untuk SMP Sains Lombok Islamic School: kuis live ala Quizizz, tugas/PR mandiri, bank soal (impor Excel/Word), materi, peramban aman, AI pembuat soal, dan kunci layar siswa. Dibangun jadi APK Android lewat GitHub Actions.

```
apps-script/   backend (Google Apps Script + Sheets + Drive): Kripto.gs, Inti.gs, Code.gs
app/www/       aplikasi (HTML/JS tanpa framework), dibungkus Capacitor
native/        plugin Android: SafeBrowser (peramban aman) dan KunciBelajar (kunci layar)
scripts/       sinkron-web.mjs (salin pustaka + isi alamat server), patch-android.mjs (pasang plugin)
test/          tes Node + tes e2e Chrome dengan mock backend
.github/       workflow build APK
```

Perbandingan dengan HTML biasa: `app/www/index.html` adalah satu-satunya halaman. Setiap layar dibuat oleh fungsi JavaScript di `app/www/js/` yang mengisi `<div id="app">`, jadi tidak ada banyak file HTML.

## 1. Pasang backend (sekali)

1. Buka https://script.google.com, buat proyek baru. Hapus isi `Code.gs` bawaan.
2. Buat tiga file skrip dengan isi dari `apps-script/Kripto.gs`, `Inti.gs`, `Code.gs`. Di Pengaturan Proyek, centang "Tampilkan file manifes appsscript.json" lalu ganti isinya dengan `apps-script/appsscript.json`.
3. Pilih fungsi `siapkan`, klik Jalankan, setujui izin. Buka Log eksekusi: akan tertulis ID `admin` dan PIN operator. **Catat PIN itu**, hanya muncul sekali. Spreadsheet data dan folder Drive dibuat otomatis (alamatnya tersimpan di Script Properties).
4. Project Settings > Script Properties, tambah:
   - `OPENROUTER_KEY`: kunci API dari https://openrouter.ai/keys (opsional, hanya untuk fitur AI)
   - `AI_MODEL`: opsional, daftar model dipisah koma. Bawaan `openrouter/free,meta-llama/llama-3.3-70b-instruct:free`. Model gratis sering berganti, cek daftar `:free` di OpenRouter.
5. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone. Salin URL yang berakhiran `/exec`.

Setiap mengubah kode backend, buat deployment versi baru (Manage deployments > Edit > New version), URL tetap sama.

## 2. Bangun APK lewat GitHub

1. Buat repo GitHub, unggah seluruh isi folder ini (tanpa `node_modules` dan `android`, sudah ada di `.gitignore`).
2. Settings > Secrets and variables > Actions > tab Variables: buat variabel `APPS_SCRIPT_URL` berisi URL `/exec` dari langkah 1.
3. Tab Actions > Build APK > Run workflow. Hasilnya ada di bagian Artifacts (`playground-belajar.apk`). Memberi tag `v1.0.1` juga memicu build dan melampirkan APK ke Releases.
4. APK bawaan ditandatangani kunci debug supaya mudah dipasang. Untuk APK rilis, buat keystore lalu isi secrets `KEYSTORE_BASE64` (hasil `base64 -w0 rilis.jks`), `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`. Gunakan kunci yang sama di setiap versi supaya aplikasi bisa diperbarui di atas yang lama.
5. Pasang APK di HP (izinkan "pasang dari sumber tidak dikenal"). Aplikasi tidak bisa mengambil alamat server dari tempat lain, jadi pastikan variabel di langkah 2 benar sebelum build. Bila perlu, alamat bisa diganti di layar masuk lewat "Atur alamat server".

Mengunggah APK ke smpsainslis.my.id ditunda sesuai permintaan: cukup unggah file APK dan beri tautan unduh.

## 3. Mulai memakai

1. Masuk sebagai `admin`. Tab Pengguna: impor CSV/Excel dengan kolom `nis, nama, kelas, peran, pin` (peran `siswa` atau `guru`, pin boleh kosong lalu dibuat otomatis). Unduh daftar PIN yang muncul.
2. Tab Kode Operator: buat kode sekali pakai untuk melepas kunci perangkat siswa yang bermasalah.
3. Guru masuk: buat Paket Soal (ketik, impor Excel/Word, atau AI), lalu Kuis Live atau Tugas/PR.

Format impor soal:
- Excel/CSV, baris pertama: `jenis, soal, A, B, C, D, kunci, bobot, pembahasan`. Kunci pilihan ganda berupa huruf (B). Isian: beberapa jawaban dipisah `|`. Tombol "Unduh templat Excel" di editor paket memberi contoh.
- Word (.docx) atau .txt: `1. Teks soal`, `A. opsi`, `B. opsi`, `Jawaban: B`. Tanpa opsi dan dengan `Jawaban: a | b` jadi isian. `Rubrik: ...` menjadi uraian.

## Cara kerja yang perlu diketahui

- **Papan peringkat** tidak real-time. Muncul setelah semua siswa yang masih terhubung menjawab, atau soal ditutup guru, atau waktu habis. Siswa yang tidak mengirim sinyal lebih dari 20 detik (HP mati, internet putus) dianggap terputus dan tidak ditunggu.
- **Kunci layar**: aktif selama kuis live dan pada tugas yang dicentang "Kunci perangkat". Selama aktif, aplikasi mengirim denyut tiap 5 detik. Bila 3 kali gagal, layar menampilkan "Koneksi terputus" dan perangkat tetap terkunci sampai tersambung kembali atau operator memasukkan kode.
- **Kode operator**: 8 karakter, sekali pakai, berlaku 1 sampai 72 jam, hanya admin yang bisa membuat dan melihatnya (sekali). Server hanya menyimpan salt dan hash. Perangkat siswa menerima hash itu supaya kode bisa diverifikasi saat offline, lalu melaporkan pemakaian ke server saat online. Kode berhasil dipakai melepas kunci dan mengeluarkan siswa dari akun.
- **Kuota AI** model gratis OpenRouter: 20 permintaan/menit dan 50/hari (1.000/hari bila pernah membeli kredit minimal $10). Batas per siswa, per guru, dan per sekolah diatur admin. Untuk 30-50 siswa, pakai AI terutama untuk guru. Data siswa tidak dikirim ke AI, kecuali teks jawaban uraian saat guru menekan "Saran AI". AI siswa dimatikan otomatis selama kuis.
- **Batas Apps Script**: kuis live memakai polling tiap sekitar 2-3 detik dengan jeda acak. Untuk 30-50 siswa masih aman. Kuota UrlFetch harian 20.000 (akun biasa).

## Kunci layar: yang bisa dan tidak bisa

Aplikasi biasa tidak bisa memblokir aplikasi lain secara mutlak.

- **HP pribadi siswa**: memakai "sematan layar" Android. Siswa diminta menyetujui saat kuis dimulai. Siswa yang paham bisa melepasnya (tombol Kembali + Ringkasan ditekan lama), dan itu tidak terdeteksi server. Pengawasan guru tetap diperlukan.
- **HP/tablet milik sekolah**: kunci penuh dengan mode device owner. Pada perangkat yang baru di-reset (belum ada akun Google), pasang APK lalu jalankan lewat komputer:
  `adb shell dpm set-device-owner id.my.smpsainslis.belajar/.AdminPerangkat`
  Setelah itu tombol Beranda, Ringkasan, dan notifikasi dinonaktifkan selama kuis. Tablet semacam ini sebaiknya hanya dipakai untuk belajar.
- Tangkapan layar diblokir selama kunci aktif.

## Peramban aman

- Siswa: pencarian bebas dengan SafeSearch (Google, Bing, DuckDuckGo), daftar domain blokir (game, media sosial) dan kata kunci blokir, atau mode "hanya situs yang diizinkan". Atur di Admin > Pengaturan.
- Guru: bebas, ditambah bookmark resmi. Bookmark bawaan: Buku Sekolah Kemendikdasmen, Bintang Pusnas, Wikipedia, Khan Academy, Google Scholar. Admin bisa mengubahnya. Periksa kembali alamat situs sebelum dipakai.
- Tidak ada filter yang sempurna. Konten di YouTube tidak dibatasi per video; pertimbangkan DNS keluarga/sekolah di router untuk lapisan tambahan.
- Peramban ini hanya jalan di aplikasi Android. Di browser komputer, tombolnya membuka tab biasa (hanya untuk uji coba).

## Uji

```
npm install
npm test            # 18 tes: inti backend, adaptor Sheets (fake), parser impor
node scripts/sinkron-web.mjs
npm install --no-save puppeteer-core   # bila belum
node test/e2e.mjs   # uji Chrome dengan mock backend (butuh /usr/bin/google-chrome)
node test/mock-server.js               # menjalankan aplikasi lokal tanpa Google
```

Status pengujian: logika backend dan antarmuka sudah diuji otomatis. Kode Java (plugin Android) belum bisa dikompilasi di lingkungan pengembangan ini karena tidak ada Android SDK; kompilasi pertamanya terjadi di GitHub Actions. Bila build gagal, salin pesan galat dari log Actions.

Kebutuhan teknis: Capacitor 9 butuh Node 24 dan JDK 21 (sudah diatur di workflow).

## Cara memakai (ringkas)

**Guru:** Soal → buat paket (ketik / impor Excel-Word / AI) → Kuis → pilih paket → Mulai kuis → tulis 6 angka di papan tulis → tekan Mulai setelah siswa muncul. PR: menu Tugas.
**Siswa:** masuk dengan NIS + PIN → aplikasi meminta kunci layar (setujui) → ketik 6 angka di Beranda (masuk otomatis). Semua fitur, termasuk Peramban, hanya terbuka saat aplikasi terkunci.
**Admin:** Beranda berisi daftar persiapan (akun, kode operator, kunci AI).

## Memperbarui setelah ada perubahan

1. Apps Script: ganti isi `Code.gs`, `Inti.gs`, `Kripto.gs` dengan versi baru → Deploy → Kelola deployment → ikon pensil → Versi baru → Deploy (URL tetap).
2. Repo: `git add -A && git commit -m "ui baru" && git push`, lalu jalankan ulang workflow Build APK dan pasang APK baru.

## Sesi belajar & kunci (v8, memakai API resmi Android)

- Kunci memakai **Lock Task Mode** resmi (`startLockTask`), tanpa AccessibilityService, tanpa overlay, tanpa izin sensitif, supaya tidak dicurigai Play Protect.
- Saat aplikasi dibuka, siswa menekan **Aktifkan kunci** dan menyetujui dialog "Sematkan aplikasi". Beranda/Terbaru jadi nonaktif. Tombol Kembali dan Keluar meminta kode rahasia.
- Jika siswa melepas sematan (tahan dua tombol), aplikasi menutup layar dengan "Aktifkan kunci" lagi dan mencatat `kunci_lepas` di Log (menu Admin → Log). Di HP pribadi, pelepasan sematan tidak bisa dicegah, hanya dideteksi.
- **HP sekolah:** jalankan sekali `adb shell dpm set-device-owner id.my.smpsainslis.belajar/.AdminPerangkat` sebelum dibagikan. Setelah itu kunci penuh tanpa dialog dan tidak bisa dilepas siswa.
- Guru/admin yang login otomatis melepas kunci. Kunci siswa lepas saat guru menekan **Akhiri sesi hari ini** atau saat sesi belum dibuka.
- Mengganti kode rahasia: `node scripts/buat-hash-kode.mjs "kode baru"`, tempel hasilnya ke `HASH_KODE_KELUAR` di `app/www/js/kodekeluar.js`.
- Buka sesi: guru/admin menekan **Buka sesi belajar** (atau membuat kuis live). Header menampilkan versi server.

## Agar APK tidak diblokir Play Protect

1. Tanda tangani dengan keystore rilis sendiri (secrets `KEYSTORE_*` di GitHub), dan selalu pakai keystore yang sama.
2. Tidak ada izin sensitif di manifest (hanya INTERNET).
3. Jika masih diblokir karena reputasi baru, ajukan banding lewat formulir Play Protect Appeals sebagai aplikasi pendidikan.

- Saat terkunci di HP sekolah (device owner), aplikasi tidak bisa di-uninstall; blokir dilepas saat kunci dibuka. Di HP pribadi, tidak ada cara resmi memblokir uninstall; selama sematan aktif siswa tidak bisa membuka Pengaturan/launcher.
- Popup kode menyesuaikan kondisi: saat sudah login ("Keluar dari akun dan buka kunci") dan saat belum login ("Buka kunci aplikasi").
