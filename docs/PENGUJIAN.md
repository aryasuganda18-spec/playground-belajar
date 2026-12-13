# Pengujian

- `npm test` menjalankan tes unit: `test/impor.test.js` (impor CSV/Excel) dan `test/kunci.test.js` (logika kunci layar: kunci kelas dari guru dan kunci tugas), `test/xlsx-mini.test.js` (struktur, CRC, dan isi berkas Excel), `test/penyedia.test.js` (adapter AI dan daftar model gratis), `test/supabase.test.js` (penghubung ke Supabase memakai `fetch` tiruan: login siswa/staf, pemetaan parameter RPC, kode galat, peristiwa sesi-habis/sesi-tutup).
- Fungsi database (kuis, tugas, sesi, paket) diuji langsung di Supabase dengan skrip SQL yang dibatalkan otomatis (`raise exception` di akhir), memakai akun simulasi lewat `request.jwt.claims`.
- Belum ada tes e2e di perangkat. Uji manual: dua HP (guru dan siswa), satu kuis live dan satu tugas sampai nilai keluar.
