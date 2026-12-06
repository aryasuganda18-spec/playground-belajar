# Setup Supabase (status 7 Des 2026)

Proyek: `uextywwsnjduuumkuugd` (https://uextywwsnjduuumkuugd.supabase.co). Skema dan fungsi database dipasang lewat migrasi
`skema_awal_playground_kuis_sesi`, `rpc_paket_soal`, `kontrak_pengunci_denyut`, `perketat_hak_fungsi`, `tugas_materi_pengaturan_ringkasan`,
`multi_kelas_tanpa_log_rahasia_operator`, `percobaan_daftar`. SQL-nya belum disalin ke repo (`supabase db pull` bila perlu).
Fungsi server (Edge Function): `gerbang` (akun + AI), `verify_jwt=false` karena memeriksa token sendiri; kodenya ada di proyek Supabase (Edge Functions > gerbang).

## Peran dan cara masuk
- **Admin/guru:** email + kata sandi apa adanya. **Siswa:** NIS + PIN (aplikasi menambah `pin:`; email internal `NIS@sekolah.local`).
- Akun dibuat dari aplikasi: admin (semua peran) dan guru (siswa di kelasnya) lewat Pengguna / Lainnya > Siswa saya; impor CSV/Excel; atau siswa mendaftar sendiri dengan **kode rahasia sekolah** (ganti di Atur > Kunci dan kode rahasia).
- Kode pendaftaran disimpan hanya sebagai hash SHA-256 di tabel `rahasia`. Percobaan salah dibatasi 8 kali per 15 menit per alamat IP.

## Multi kelas, multi guru
- Tabel `kelas` dan `pengampu`. Admin menetapkan kelas tiap guru di tab Kelas.
- Guru hanya bisa membuat tugas, materi, sesi, dan akun siswa untuk kelas yang diampu (dijaga pemicu dan fungsi di database, bukan hanya UI).
- **Sesi belajar per kelas**; admin juga bisa membuka sesi seluruh sekolah. Siswa hanya terkunci dan boleh beraktivitas saat sesi kelasnya (atau seluruh sekolah) berjalan.
- Paket soal bersifat pribadi per guru.

## Tanpa log
Tabel `log` dihapus dan tidak ada tab Log. Data yang bertambah terus hanya jawaban kuis dan tugas. Kuota AI memakai satu baris per pengguna per hari (dibersihkan otomatis setelah 7 hari). Bila nanti butuh riwayat, simpan ke Google Drive, bukan database.

## Kunci dan kode (Atur > Kunci dan kode rahasia, hanya admin)
- Kunci API OpenRouter dan model: disimpan di tabel `rahasia` (tanpa kebijakan RLS, hanya dibaca fungsi server). Tidak pernah dikirim ke aplikasi.
- Kode keluar (lepas kunci): hash dikirim ke perangkat saat masuk/buka aplikasi. Ganti kode bawaan segera.
- Kode operator sekali pakai: tab Kode (hash cocok dengan pemeriksa offline di aplikasi).

## Belum ada
- Google Drive (unggah/baca berkas materi): menampilkan pesan "belum disambungkan".
- Batas AI per menit (`aiBatasMenit`) belum diterapkan; batas per hari, per pengguna, dan per sekolah berlaku.
- Realtime/Presence untuk kuis (masih polling ringan).

## Keamanan
- Aktifkan "Leaked password protection" di Authentication > Settings dan pastikan pendaftaran bebas Supabase tetap mati (pendaftaran siswa lewat fungsi `gerbang` dengan kode rahasia).
- Pemeriksaan keamanan hanya menandai hal yang disengaja: tabel tanpa kebijakan (diakses lewat fungsi) dan fungsi RPC yang dapat dipanggil pengguna login (tiap fungsi memeriksa peran).
