# Setup Supabase (status 7 Des 2026)

Proyek: `uextywwsnjduuumkuugd` (https://uextywwsnjduuumkuugd.supabase.co). Skema dan fungsi database dipasang lewat migrasi
`skema_awal_playground_kuis_sesi`, `rpc_paket_soal`, `kontrak_pengunci_denyut`, `perketat_hak_fungsi`, `tugas_materi_pengaturan_ringkasan`,
`multi_kelas_tanpa_log_rahasia_operator`, `percobaan_daftar`. SQL-nya belum disalin ke repo (`supabase db pull` bila perlu).
Fungsi server (Edge Function): `gerbang` (akun + AI), `verify_jwt=false` karena memeriksa token sendiri; kodenya ada di proyek Supabase (Edge Functions > gerbang).

## Peran dan cara masuk
- **Admin/guru:** email + kata sandi apa adanya. **Siswa:** NIS + PIN (aplikasi menambah `pin:`; email internal `NIS@sekolah.local`).
- Akun dibuat dari aplikasi: admin (semua peran) dan guru (siswa di kelasnya) lewat Pengguna / Lainnya > Siswa saya; impor CSV/Excel; atau siswa mendaftar sendiri dengan **kode rahasia sekolah** (ganti di Atur > Kunci dan kode rahasia).
- Kode pendaftaran disimpan hanya sebagai hash SHA-256 di tabel `rahasia`. Percobaan salah dibatasi 8 kali per 15 menit per alamat IP.

## Pembaruan 13 Des 2026
- **Kunci perangkat saat tugas**: kotak itu di form tugas kini benar-benar bekerja. Selama siswa mengerjakan tugas berkunci, perangkat terkunci (juga bila guru tidak menekan Kunci kelas); terbuka saat dikumpulkan atau waktu habis. Kunci kelas dari guru tidak ikut terlepas.
- **Ekspor Excel**: file `.xlsx` dibuat di perangkat (`xlsx-mini.js`, tanpa pustaka), disimpan sementara di bucket privat `ekspor` (hanya pemiliknya), lalu diunduh lewat tautan berumur 10 menit di peramban. Cara lama (tautan unduh dari WebView) memang tidak bisa menyimpan berkas di Android. Cadangan: tombol Salin tabel.
- **Penilaian**: setelah nilai uraian disimpan, tabel, status, dan data ekspor ikut diperbarui. Ekspor memuat nilai per soal.
- **AI**: sampai 40 soal per permintaan (dibagi bertahap 10 soal, dilengkapi bila kurang, soal kembar dibuang). Satu permintaan guru dihitung satu jatah.
- **Kelas**: guru dan admin sama-sama bisa menambah kelas (Siswa > Tambah kelas, atau di form tugas). Ubah nama dan hapus kelas tetap admin.
- **Tugas**: bisa dihapus oleh pembuatnya (atau admin).
- **Semua tombol**: kegagalan dari server kini selalu tampil sebagai pesan (sebelumnya sebagian tombol diam saja bila ditolak, sehingga tampak mati).
- **Dihapus karena tidak berguna/tidak tersambung**: opsi materi "Berkas" (menunggu Google Drive), Peramban di menu guru, ekspor CSV dan fungsi unduh lama, serta beberapa fungsi yang tak terpakai.

## Kunci kelas (guru tekan Kunci / Buka kunci)
- Tabel `kunci_kelas`: satu baris = kelas sedang dikunci (siapa, mata pelajaran, berakhir kapan). Kunci berakhir otomatis (bawaan 60 menit, maks 4 jam) supaya tidak tersangkut bila guru lupa membuka.
- Aplikasi **bebas** sampai guru menekan Kunci. Siswa yang sudah masuk ke halaman siswa mengirim denyut tiap 5 detik (`denyut`); server menjawab apakah kelasnya dikunci. Hanya saat dijawab "kunci" aplikasi memasang kunci layar (plugin `KunciBelajar`), dan melepasnya saat guru membuka.
- Denyut yang sama menjadi "hadir": layar guru menampilkan jumlah siswa di halaman siswa dan berapa yang sudah terkunci per kelas (hadir = denyut dalam 15 detik terakhir; keluar akun menandai tidak hadir).
- Sesi belajar lama (`sesi_belajar`) dihapus. Siswa boleh memakai materi, tugas, dan AI kapan saja; tugas tetap punya jendela waktu sendiri.

## Guru tidak terikat kelas
Guru di SMP berganti kelas tiap mapel, jadi **semua guru dan admin boleh mengunci, memberi tugas/materi, dan membuat akun siswa untuk kelas mana pun**. Tabel `pengampu` dihapus. Guru yang bergantian di kelas yang sama bisa Ambil alih kunci. Paket soal, tugas, dan hasilnya tetap milik guru pembuatnya. Menghapus akun, mengganti peran, dan mengelola akun guru hanya admin.

## Multi kelas, multi guru (riwayat)
- Tabel `kelas` dan `pengampu`. Admin menetapkan kelas tiap guru di tab Kelas.
- Guru hanya bisa membuat tugas, materi, sesi, dan akun siswa untuk kelas yang diampu (dijaga pemicu dan fungsi di database, bukan hanya UI).
- **Sesi belajar per kelas**; admin juga bisa membuka sesi seluruh sekolah. Siswa hanya terkunci dan boleh beraktivitas saat sesi kelasnya (atau seluruh sekolah) berjalan.
- Paket soal bersifat pribadi per guru.

## Tanpa log
Tabel `log` dihapus dan tidak ada tab Log. Data yang bertambah terus hanya jawaban kuis dan tugas. Kuota AI memakai satu baris per pengguna per hari (dibersihkan otomatis setelah 7 hari). Bila nanti butuh riwayat, simpan ke Google Drive, bukan database.

## Kunci dan kode (Atur > Kunci dan kode rahasia, hanya admin)
- **AI dengan penyedia gratis**: OpenRouter, Google Gemini, Groq, Cerebras, Mistral, dan alamat OpenAI-compatible lain (mis. NVIDIA NIM). Alurnya di Atur > Kunci dan kode rahasia: pilih penyedia, tempel kunci, **Muat daftar model gratis**, pilih satu, Simpan dan aktifkan, lalu Tes koneksi.
  - Daftar model **diambil langsung dari penyedia**, bukan daftar tetap, karena tingkat gratis dan nama model sering berubah. OpenRouter: model berharga 0 (`:free` dan router `openrouter/free`). Gemini: tiap kandidat diuji satu permintaan kecil dengan kunci Anda dan hanya yang berhasil ditampilkan. Groq, Cerebras, Mistral: daftar model chat dari penyedia (gratis dengan batas permintaan). Bila daftar langsung gagal dimuat, ditampilkan daftar perkiraan.
  - Kunci tiap penyedia disimpan terpisah (`KEY_<penyedia>` di tabel `rahasia`, tanpa kebijakan RLS, hanya dibaca fungsi server) dan tidak pernah dikirim ke aplikasi. Penyedia berbayar (OpenAI, Claude, DeepSeek) masih didukung server tetapi disembunyikan dari menu.
  - Kode fungsi `gerbang` terpasang di proyek Supabase: `index.ts` (akun), `ai.ts` (fitur AI), `umum.ts` (pembantu), `penyedia.ts` (adapter). Hanya `penyedia.ts` yang disalin ke repo (`supabase/functions/gerbang/`, diuji di `test/penyedia.test.js`); ambil sisanya dengan `supabase functions download gerbang`.
- Kode keluar (lepas kunci): hash dikirim ke perangkat saat masuk/buka aplikasi. Ganti kode bawaan segera.
- Kode operator sekali pakai: tab Kode (hash cocok dengan pemeriksa offline di aplikasi).

## Belum ada
- Google Drive (unggah/baca berkas materi): menampilkan pesan "belum disambungkan".
- Batas AI per menit (`aiBatasMenit`) belum diterapkan; batas per hari, per pengguna, dan per sekolah berlaku.
- Realtime/Presence untuk kuis dan layar kunci guru (masih polling ringan tiap 4-5 detik).
- Pengujian nyata ke penyedia AI (butuh kunci asli): adapter baru teruji dengan permintaan tiruan.

## Keamanan
- Aktifkan "Leaked password protection" di Authentication > Settings dan pastikan pendaftaran bebas Supabase tetap mati (pendaftaran siswa lewat fungsi `gerbang` dengan kode rahasia).
- Pemeriksaan keamanan hanya menandai hal yang disengaja: tabel tanpa kebijakan (diakses lewat fungsi) dan fungsi RPC yang dapat dipanggil pengguna login (tiap fungsi memeriksa peran).
