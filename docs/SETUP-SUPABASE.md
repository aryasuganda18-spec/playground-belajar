# Setup Supabase (status 6 Des 2026)

Proyek: `uextywwsnjduuumkuugd` (https://uextywwsnjduuumkuugd.supabase.co). Skema dan fungsi sudah terpasang lewat 5 migrasi:
`skema_awal_playground_kuis_sesi`, `rpc_paket_soal`, `kontrak_pengunci_denyut`, `perketat_hak_fungsi`.
Salin SQL-nya dengan `supabase db pull` bila ingin menyimpannya di repo (belum disalin ke repo ini).

## Yang sudah pindah ke Supabase (UI tidak berubah)
masuk, saya, sesiStatus/Buka/Tutup, denyut, laporLepas, keluarkan, paketSimpan/Daftar/Ambil/Hapus, semua aksi kuis live.
Aksi lain (tugas, materi, AI, berkas, admin) masih memanggil Apps Script lewat `API_URL` sampai dipindah.

## Membuat akun admin pertama (sekali saja)
1. Dashboard Supabase > Authentication > Users > Add user > Create new user.
   Email: `admin@sekolah.local`, password: `pin:` + PIN pilihanmu (contoh `pin:482913`). Centang Auto Confirm User.
2. SQL Editor, jalankan (ganti UUID dengan id user tadi):
   `insert into profiles(id,nis,nama,peran) values('UUID-DARI-DASHBOARD','admin','Admin Sekolah','admin');`
3. Login staf (guru/admin): email sekolah + kata sandi apa adanya (tanpa `pin:`). Login siswa: NIS + PIN (aplikasi menambah `pin:` sendiri; di Supabase password siswa = `pin:` + PIN, email = `NIS@sekolah.local`).
Admin saat ini: `aryasuganda@smpsains.com` (profil nis `admin`).
Akun guru dan siswa dibuat dengan cara sama (peran `guru` / `siswa`, nis = ID login). Impor massal butuh Edge Function `impor-akun` (belum dibuat).

## Keamanan
- Klien hanya memegang kunci publishable. Kunci jawaban ada di `soal_kunci`/`kuis_kunci`, tertutup RLS; hanya fungsi server yang membaca.
- Skor hanya ditulis fungsi `kuis_jawab`; PK `(kuis, indeks, siswa)` mencegah jawab dua kali.
- Fungsi internal (`kuis_evaluasi`, `kuis_tutup_int`, dll.) tidak bisa dipanggil klien.
- Aktifkan "Leaked password protection" dan atur batas percobaan masuk di Authentication > Settings.

## Batas yang perlu diketahui
- Kuis memakai polling `kuisStatus`/`kuisPantau` yang ada di UI (RPC ringan, bukan Apps Script). Realtime belum dipasang.
- Soal tutup otomatis saat waktu habis atau semua **peserta** menjawab (belum memakai Presence "terhubung").
- `keluarkan` memakai NIS dan baru terbaca saat siswa mengirim `denyut` berikutnya (±5 detik).
- Proyek gratis dijeda setelah 1 minggu tanpa aktivitas.
- Tes e2e lama memakai mock Apps Script: set `localStorage.backend='lama'` sebelum menjalankannya.
