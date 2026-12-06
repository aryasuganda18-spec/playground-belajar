> **Pembaruan 6 Des 2026:** backend kini **Supabase** (lihat `docs/SETUP-SUPABASE.md`). Folder `apps-script/`, tes tiruan server, dan variabel `APPS_SCRIPT_URL` sudah dihapus. Bagian di bawah yang membahas Apps Script/Google Sheets adalah riwayat dan tidak berlaku lagi.

# Arsitektur

## 1. Arsitektur sekarang (v8.2)

```
┌────────────────────────── HP siswa / guru ───────────────────────────┐
│  APK Capacitor                                                       │
│  ┌────────────────────────┐   ┌──────────────────────────────────┐   │
│  │ WebView: app/www (JS)  │◄─►│ Plugin Java: KunciBelajar,       │   │
│  │ UI + logika klien      │   │ SafeBrowser (+FilterSitus)       │   │
│  └───────────┬────────────┘   └──────────────────────────────────┘   │
└──────────────┼──────────────────────────────────────────────────────┘
               │ fetch POST text/plain  {aksi, token, data}
               ▼
   Google Apps Script Web App (doPost)  ── Code.gs → Inti.gs → Kripto.gs
        │             │              │
        ▼             ▼              ▼
   Google Sheets   CacheService   UrlFetch → OpenRouter (AI), Wikipedia
   (data tetap)    (state kuis,   Drive (berkas via base64)
                    ping, kunci)
```

- **Satu pintu data di klien:** semua data lewat `panggil(aksi, data)` di `app/www/js/api.js`. Ini memudahkan penggantian backend.
- **Respons seragam:** `{ ok: true, data }` atau `{ ok: false, kode, galat }`. Kode galat penting: `TOKEN` (sesi habis, klien keluar), `SESI_TUTUP` (siswa ditolak karena sesi belajar tutup), `TIDAK_ADA`, `SELESAI`, `DILARANG`, `JARINGAN` (hanya klien).
- **Token:** `base64(JSON{u,p,e}).hmac-sha256` stateless, berlaku 12 jam. Kunci HMAC di Script Properties (`RAHASIA`).
- **Peran:** `admin`, `guru`, `siswa`. Fungsi `perlu(pengguna, ...peran)` memeriksa.
- **Frontend dua kelas pengguna:** siswa dikunci (Lock Task) selama sesi; guru/admin bebas.

### Alur kuis live (sekarang)

1. Guru `kuisBuat(paketId, durasi)` → baris di sheet `kuis`, state di cache, kode 6 angka, sesi dibuka otomatis bila tutup.
2. Siswa `kuisGabung(kode)` → masuk daftar peserta di state kuis.
3. Guru `kuisMulai` → fase `soal` indeks 0. Siswa polling `kuisStatus` (2–2,8 detik, jitter), guru polling `kuisPantau`.
4. Siswa `kuisJawab(id, indeks, jawab)` → disimpan di cache `j:<kuis>:<indeks>:<siswa>`; poin = `round(1000*(0.5+0.5*sisa/total)) + min(beruntun-1,4)*50`.
5. Soal ditutup bila semua peserta yang terhubung (ping < 20 detik) sudah menjawab, waktu habis, atau guru menekan tutup. Evaluasi dilakukan malas saat ada permintaan.
6. Fase `hasil_soal` menampilkan peringkat; `kuisLanjut` ke soal berikut; setelah terakhir fase `selesai`, hasil ditulis ke `jawaban_kuis` dan `hasil_kuis`.

### Alur sesi belajar dan kunci

1. Aplikasi dibuka → `main.js` memanggil `pastikanTerkunci({denyut:false})` sebelum login (gerbang awal, sekali per peluncuran).
2. Login → `masuk`; guru/admin → `selesaiKunci()`; siswa lanjut.
3. Siswa saat sesi tutup: layar "Sesi belajar belum dibuka" dan kunci dilepas. Saat sesi buka: `pastikanTerkunci` lagi, lalu `mulaiKunci` menyalakan denyut 5 detik.
4. `denyut` mengirim `terkunci`, menerima `{sesi, keluar}`. `sesi:false` → lepas kunci + logout otomatis. `keluar:true` → dikeluarkan guru.
5. Jalan keluar manual: kode rahasia (`kodekeluar.js`) atau kode operator sekali pakai.

## 2. Arsitektur tujuan: Supabase + Google Drive

```
┌─ APK Capacitor (UI sama, plugin Java sama) ─────────────────┐
│  api.js → supabase-js (Auth, PostgREST, RPC, Realtime)      │
└───────┬─────────────────────────────────────┬───────────────┘
        │                                     │ upload/unduh berkas
        ▼                                     ▼
 Supabase (gratis)                      Edge Function "drive-*"
  ├ Auth (NIS → email sintetis, PIN → password)    │ OAuth2 refresh token
  ├ Postgres + RLS + fungsi RPC (security definer) │ (disimpan sebagai secret)
  ├ Realtime: Broadcast (fase kuis), Presence       ▼
  └ Edge Functions: impor-akun, ai-proxy,     Google Drive akun sekolah
    drive-upload-url, drive-unduh, kode-operator   (folder terstruktur)
```

Prinsip:

- **Database untuk data kecil dan relasional** (akun, paket, soal, kuis, tugas, nilai, log). **Drive untuk berkas besar** (buku paket PDF, lampiran, gambar soal). Tabel `berkas` menyimpan metadata + `drive_file_id`.
- **Kunci jawaban tidak pernah dikirim ke siswa**: tabel `soal_kunci` terpisah, hanya terbaca guru pemilik; penilaian di fungsi RPC.
- **Realtime menggantikan polling**: perubahan fase lewat Broadcast/Postgres Changes pada satu baris `kuis`; kehadiran dan status kunci lewat Presence.
- **Rahasia di server**: kunci OpenRouter, client secret Google, refresh token, service role hanya di Supabase secrets.
- Detail lengkap, SQL kerangka, dan pemetaan 51 aksi: [MIGRASI-SUPABASE-DRIVE.md](MIGRASI-SUPABASE-DRIVE.md).

## 3. Yang harus tetap sama saat migrasi

| Komponen | Alasan |
|---|---|
| `native/` (Java) dan `kunci.js`, `kodekeluar.js`, `peramban.js` | Fitur pengunci dipertahankan. Hanya titik sambung ke backend yang diganti. |
| Kontrak `denyut` | `{terkunci}` masuk, `{sesi, keluar}` keluar. Boleh diganti Presence + kolom `sesi_belajar`, selama perilakunya sama. |
| Tema dan komponen UI di `app/www` | Pemilik sudah menyetujui tampilannya. |
| Aturan peringkat | Tidak real-time. |
