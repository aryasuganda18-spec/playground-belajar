# Peta Kode Backend (Google Apps Script)

Folder `apps-script/`. Disalin manual ke editor Apps Script (tidak ada build). Setelah mengubah, buat **Versi baru** pada penerapan Web App.

## Berkas

| Berkas | Baris | Isi |
|---|---|---|
| `Code.gs` | ~190 | Lapisan Google: `buatAdaptorSheets` (baca/tulis Sheets), `buatEnv` (cache, properti, UrlFetch, waktu, folder Drive), `doPost`, `doGet`, `siapkan` |
| `Inti.gs` | ~1055 | Seluruh logika bisnis: `buatInti(env)` mengembalikan `{ tangani, siapkan }`. Tidak memakai API Google langsung, hanya lewat `env` |
| `Kripto.gs` | ~107 | SHA-256 murni, HMAC, `hashIterasi` (PIN), perbandingan waktu tetap |
| `appsscript.json` | | Manifest (zona waktu, izin: Sheets, Drive, UrlFetch) |

Pemisahan `Inti` dan `Code` disengaja: `Inti.gs` bisa diuji di Node tanpa Google (`test/muat-inti.js` memuatnya dengan `env` palsu).

## Kontrak `env` (disuntikkan ke Inti)

`env.db` (tabel: `semua`, `cari`, `tambah`, `ubah`, `hapus`, `siapkanSemua`), `env.cache` (`ambil`, `simpan`, `hapus`; TTL detik), `env.prop` (Script Properties: `RAHASIA`, kunci AI), `env.ambilUrl` (UrlFetch), `env.sekarang()`, `env.berkas` (Drive).

## Tabel (`SKEMA` di awal `Inti.gs`)

`pengguna, pengaturan, paket, materi, kuis, jawaban_kuis, hasil_kuis, tugas, pengerjaan, kode_operator, ai_log, log`. Kolom didefinisikan sebagai daftar nama; `Code.gs` membuat lembar dan header otomatis bila belum ada. Sel bertipe angka/tanggal dinormalisasi lewat `teks()` karena Sheets mengubah tipe diam-diam (pernah jadi dugaan penyebab kode kuis gagal).

Cache tabel berversi (`v:<nama>`) hanya untuk `pengguna, paket, materi, tugas, pengaturan`. Tabel kuis tidak di-cache tabelnya, state hidup kuis ada di CacheService.

## Alur permintaan

`doPost(e)` → parse JSON `{aksi, token, data}` → `inti.tangani(badan)`:
1. Cari handler `aksi[nama]`; tak ada → `AKSI`.
2. Kecuali `masuk`, baca token (`bacaToken`: cek HMAC dan kedaluwarsa) → pengguna dari tabel.
3. Siswa + sesi tutup + aksi tidak di `BEBAS_SESI` → galat `SESI_TUTUP`.
4. Jalankan handler `(pengguna, data)`; bungkus `{ok:true,data}` atau `{ok:false,kode,galat}`.
5. Catat ke `log` untuk aksi penting.

`Content-Type: text/plain` dipakai klien supaya tidak ada preflight CORS (Apps Script tidak menangani OPTIONS).

## Daftar aksi (51)

| Kelompok | Aksi | Peran |
|---|---|---|
| Akun | `masuk`, `saya`, `ringkasan` | semua |
| Pengguna | `penggunaImpor`, `penggunaDaftar`, `penggunaPin`, `penggunaAktif`, `kelasDaftar` | admin (guru untuk daftar/kelas) |
| Sesi | `sesiStatus`, `sesiBuka`, `sesiTutup`, `keluarkan` | status: semua; sisanya guru/admin |
| Kunci | `denyut`, `laporLepas` | siswa (denyut semua) |
| Pengaturan | `pengaturanAmbil`, `pengaturanSimpan` | admin |
| Paket | `paketSimpan`, `paketDaftar`, `paketAmbil`, `paketHapus` | guru/admin |
| Materi | `materiSimpan`, `materiDaftar`, `materiHapus` | guru/admin (daftar: semua) |
| Berkas | `berkasUnggah`, `berkasAmbil` | guru unggah, semua ambil |
| Kuis | `kuisBuat`, `kuisPantau`, `kuisMulai`, `kuisTutup`, `kuisLanjut`, `kuisHasil`, `kuisDaftar` | guru |
| | `kuisGabung`, `kuisStatus`, `kuisJawab` | siswa |
| Tugas | `tugasBuat`, `tugasDaftar`, `tugasHasil`, `tugasNilai` | guru |
| | `tugasMulai`, `tugasDraf`, `tugasKumpul` | siswa |
| AI | `aiBuatSoal`, `aiCariSumber`, `aiNilai`, `aiTanya` | guru (tanya: sesuai pengaturan) |
| Operator | `operatorBuatKode`, `operatorDaftarKode`, `kodeTiket`, `kodePakai` | admin/guru buat; tiket/pakai: siswa |
| Log | `logDaftar` | admin |

> Kolom peran di atas diringkas dari pemakaian di UI; **kebenaran ada pada pemanggilan `perlu(pengguna, ...)` di tiap handler**. Verifikasi di kode sebelum bergantung padanya.

## Subsistem penting

### Token
`buatToken`: `base64url(JSON{u:id,p:peran,e:kedaluwarsa})` + `.` + HMAC-SHA256 memakai `RAHASIA`. Stateless, 12 jam. Menonaktifkan akun (`penggunaAktif`) ditegakkan karena pengguna dibaca dari tabel tiap permintaan.

### PIN
`hashPin(salt, pin)` = `Kripto.hashIterasi(salt + ':' + pin, N)`. Salt per pengguna. Perbandingan lewat `samaWaktuTetap`.

### Soal dan kunci
Soal disimpan di `paket` (JSON). `soalPublik`/`bersihkanSoal` membuang kunci sebelum dikirim ke siswa. `nilaiSoal` menilai pilihan/isian (isian dinormalisasi: huruf kecil, spasi). Urutan soal/pilihan diacak per siswa dengan `mulberry(benihDari(...))` agar stabil per siswa tapi berbeda antar siswa.

### Kuis live (jantung masalah yang dilaporkan)
State di CacheService: `kuis:<id>` (fase, indeks, peserta, waktu), `kode:<kode>` → id (TTL 21000 dtk), `ping:<user>`, `j:<kuis>:<idx>:<user>`.
- `kuisBuat` membuat baris `kuis`, state cache, indeks kode, dan membuka sesi bila perlu.
- `kuisGabung` cek `kode:` di cache lalu pindai sheet `kuis` bila meleset.
- `evaluasi(k, paksa)` dijalankan malas pada tiap `kuisStatus`/`kuisPantau`: menutup soal bila waktu habis atau semua yang `terhubung` (ping < 20 dtk) sudah menjawab.
- `simpanKuis(k, tulisSheet)`: write-through ke sheet hanya saat ganti fase.
- Kelemahan struktural: CacheService berbatas waktu (maks 6 jam, bisa tersingkir), tidak ada kunci transaksi antar eksekusi paralel (LockService belum dipakai di semua jalur), dan polling membebani kuota. Karena itu rencana migrasi.

### Sesi belajar
`pengaturan.sesi = {aktif, mulai, berakhir, oleh}`. `sesiAktif()` juga memeriksa `berakhir`. `denyut` mengembalikan `sesi:false` → klien keluar.

### AI
`panggilAi` memanggil OpenRouter dari server; kunci di Script Properties. `batasAi` membatasi per guru per hari. `ai_log` mencatat pemakaian. Data siswa tidak dikirim.

### Berkas
`berkasUnggah` menerima base64 (batas ukuran ketat karena batas Apps Script) dan menyimpannya di Drive. Ini bagian yang akan diganti Drive OAuth2.

## Versi server
`VERSI_SERVER = 'v6-sesi'` dikembalikan oleh `konfigUntuk` dan tampil di header aplikasi. **Naikkan setiap rilis** supaya jelas deployment mana yang aktif.
