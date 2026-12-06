> **Pembaruan 6 Des 2026:** backend kini **Supabase** (lihat `docs/SETUP-SUPABASE.md`). Folder `apps-script/`, tes tiruan server, dan variabel `APPS_SCRIPT_URL` sudah dihapus. Bagian di bawah yang membahas Apps Script/Google Sheets adalah riwayat dan tidak berlaku lagi.

# Peta Kode Frontend (`app/www`)

JavaScript biasa dengan ES module (`<script type="module">`), tanpa framework dan tanpa bundler. Padanan HTML: tiap berkas `.js` adalah satu "bagian halaman" yang membuat elemen lewat fungsi `el()` (pengganti `document.createElement` yang lebih ringkas).

## Berkas dan tanggung jawabnya

| Berkas | Fungsi |
|---|---|
| `index.html`, `css/tema.css` | Kerangka halaman dan tema (#07110e, aksen #3ddc97) |
| `js/konfig.js` | `API_URL`; diganti oleh `scripts/sinkron-web.mjs` dari variabel `APPS_SCRIPT_URL`. Di repo isinya `'__API_URL__'` |
| `js/api.js` | **Satu-satunya** pintu ke backend: `panggil(aksi, data)`, `sesi` (localStorage), `GalatApi`. Memetakan `TOKEN` (keluar) dan `SESI_TUTUP` (event `sesi-tutup`) |
| `js/dom.js` | `el`, `ganti`, `toast`, `buatTab` (nav bawah), `kosong`, `langkah` |
| `js/ikon.js` | Ikon SVG satu per satu |
| `js/main.js` | Titik masuk: gerbang kunci awal, `mulai()` memuat `saya`, menggambar header (+ versi server), memilih layar menurut peran, `keluar()`, listener `sesi-tutup` |
| `js/masuk.js` | Layar login NIS + PIN |
| `js/siswa.js` | Beranda siswa (input kode kuis 6 digit auto-submit), tab, layar "sesi belum dibuka" |
| `js/kuis-siswa.js` | Tampilan kuis live siswa (polling `kuisStatus`) |
| `js/tugas-siswa.js` | Tugas/PR siswa |
| `js/materi-baca.js` | Pembaca materi |
| `js/peramban.js` | Jembatan ke `SafeBrowserPlugin` (peramban aman) |
| `js/guru.js` | Beranda guru, kartu sesi, tab Lainnya |
| `js/guru-kuis.js` | Buat kuis, layar kode besar, pantau peserta, badge "kunci lepas" |
| `js/guru-paket.js`, `guru-materi.js`, `guru-tugas.js` | Kelola konten |
| `js/impor.js` | Impor soal dari Excel/Word (xlsx.js, mammoth.js di `vendor/`) dan ekspor nilai |
| `js/admin.js` | Beranda admin, akun, pengaturan, kode operator, log |
| `js/kunci.js` | **Pengunci sisi klien (dipertahankan)** |
| `js/kodekeluar.js`, `js/sha256.js` | Verifikasi kode rahasia lewat hash |
| `js/bantuan.js` | Panel bantuan per peran |
| `vendor/` | Dihasilkan `npm run sinkron` (xlsx, mammoth, pdf.js). Tidak di-commit |

## `kunci.js` (jangan ubah perilakunya)

| Fungsi | Peran |
|---|---|
| `pastikanTerkunci({denyut})` | Meminta/menjamin Lock Task aktif; menampilkan layar wajib kunci bila gagal |
| `mulaiKunci({ketikaLogoutPaksa, denyut})` | Menyalakan monitor 1 detik (re-pin otomatis), denyut 5 detik ke server, trap tombol Kembali |
| `selesaiKunci()` | Melepas kunci dan menghentikan monitor |
| `kunciAktif()` | Status lokal |
| `dialogOperator(opsi)` | Popup kode rahasia / kode operator; teks menyesuaikan sudah login atau belum |
| `kirimKodeTertunda()` | Mengirim kode operator yang dipakai saat offline |
| `laporLepas` (via denyut) | Memberi tahu guru bahwa sematan lepas |

Alur: `main.mulai()` memanggil `pastikanTerkunci` sekali per peluncuran; guru/admin dilepas otomatis setelah login; siswa tetap terkunci selama sesi buka.

## Pola data

Semua layar memanggil `panggil('namaAksi', {...})`. Hasilnya objek biasa. Karena itu migrasi backend cukup menulis ulang `api.js` (atau menambah `api-supabase.js`) dengan nama aksi dan bentuk data yang sama; lihat `docs/MIGRASI-SUPABASE-DRIVE.md` §7.

## Polling (akan diganti Realtime)

- Siswa dalam kuis: `kuisStatus` tiap 2–2,8 detik (jitter).
- Guru memantau: `kuisPantau` tiap ~2 detik.
- Denyut kunci/sesi: tiap 5 detik.

## Catatan

- `localStorage`: `sesi` (token + profil), `urlServer` (override alamat), `kuisAktif`.
- Mode offline hanya menampilkan data tersimpan; aksi tulis butuh jaringan.
- Tidak ada `eval`; semua teks pengguna lewat `textContent` di `el()` (cegah XSS). Pertahankan kebiasaan ini.
