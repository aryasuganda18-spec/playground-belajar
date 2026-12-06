# Pengujian

## Yang sudah ada (lokal)

| Perintah | Isi | Status terakhir |
|---|---|---|
| `npm test` | `test/inti.test.js` (logika backend dengan `env` palsu), `adaptor.test.js` (adaptor Sheets palsu termasuk koersi tipe), `impor.test.js` (impor Excel/Word) | 21 tes lulus |
| `npm run mock` | `test/mock-server.js`: server HTTP yang memuat `Inti.gs` untuk dipakai UI | |
| `npm run e2e` | `test/e2e.mjs`: Puppeteer menjalankan UI melawan mock: login, kuis, popup keluar, tombol kembali, sesi tutup | 19 pemeriksaan lulus |

## Celah yang jujur

Semua tes berjalan terhadap **simulasi**, bukan terhadap deployment Apps Script asli, bukan di HP asli, dan bukan dengan banyak klien paralel. Itulah sebabnya "kode kuis tidak ditemukan" lolos dari semua tes. Anggap tes hijau sebagai bukti logika benar, bukan bukti sistem berfungsi.

## Yang harus ditambahkan (prioritas)

1. **Uji ke deployment asli.** Skrip Node yang membaca `URL` dan akun uji dari variabel lingkungan (jangan simpan di repo), lalu: login guru → `sesiBuka` → `kuisBuat` → login 3 siswa → `kuisGabung` dengan kode dari respons → `kuisMulai` → `kuisJawab` → `kuisLanjut` sampai `selesai` → `kuisHasil`. Jalankan 10 kali berturut-turut dan juga dengan 30 siswa paralel untuk melihat kegagalan karena beban/cache.
2. **Tes RLS** (setelah migrasi): untuk tiap peran, coba baca/tulis tiap tabel dan pastikan siswa tidak bisa membaca `soal_kunci` atau menulis skor.
3. **Tes Realtime**: dua klien, ubah fase, ukur latensi dan perilaku saat jaringan putus.
4. **Uji perangkat nyata**: minimal 3 merek HP; HP pribadi (sematan bisa dilepas) vs HP sekolah (device owner). Periksa: gerbang kunci saat dibuka, re-pin, badge "kunci lepas", popup kode, tidak bisa uninstall, keluar otomatis saat sesi ditutup.
5. **Uji beban**: 50 siswa menjawab bersamaan.

## Daftar periksa rilis

- [ ] `npm test` dan `npm run e2e` hijau
- [ ] Header menampilkan versi server yang benar
- [ ] Alur kuis end-to-end di deployment asli sukses 10 kali berturut-turut
- [ ] Pengunci berfungsi di HP pribadi dan HP sekolah
- [ ] Tidak ada rahasia di repo (`grep -ri "sk-or-\|client_secret\|service_role"`)
- [ ] APK terpasang tanpa diblokir; catat versi dan tanda tangan
