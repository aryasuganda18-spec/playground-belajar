> **Pembaruan 6 Des 2026:** backend kini **Supabase** (lihat `docs/SETUP-SUPABASE.md`). Folder `apps-script/`, tes tiruan server, dan variabel `APPS_SCRIPT_URL` sudah dihapus. Bagian di bawah yang membahas Apps Script/Google Sheets adalah riwayat dan tidak berlaku lagi.

# Rencana Migrasi: Supabase (gratis) + Google Drive OAuth2

Dokumen ini adalah rancangan untuk AI/pengembang berikutnya. **Belum ada yang diimplementasikan.** Semua SQL di bawah adalah kerangka: uji dulu di proyek Supabase percobaan.

## 0. Prinsip dan batas

- Pengunci Android (`native/`, `kunci.js`, `kodekeluar.js`, `peramban.js`) **tidak diubah**.
- Hanya `app/www/js/api.js` yang boleh tahu soal backend. Modul lain tetap memanggil `panggil(aksi, data)` dan menerima bentuk data yang sama. Cara paling aman: tulis `api-supabase.js` yang menerjemahkan tiap nama aksi ke panggilan Supabase, lalu pilih lewat `konfig.js`. Backend Apps Script boleh tetap ada sebagai cadangan sampai semua alur lulus uji.
- Kunci jawaban tidak boleh sampai ke HP siswa. Kunci API OpenRouter, client secret dan refresh token Google, serta service role key hanya di Supabase secrets. Data identitas siswa tidak dikirim ke AI.

### Batas paket gratis Supabase (dicek 6 Des 2026, cek ulang sebelum memutuskan)

| Sumber daya | Batas gratis | Dampak |
|---|---|---|
| Database | 500 MB | Cukup untuk 50 siswa bertahun-tahun bila berkas tidak masuk DB |
| Storage | 1 GB, unggah maks 50 MB | Karena itu berkas berat ke Drive |
| Auth | 50 ribu MAU | Aman |
| Realtime | 200 koneksi bersamaan, 2 juta pesan/bulan, pesan maks 256 KB | 50 siswa + guru aman; hindari broadcast per detik |
| Edge Functions | 500 ribu invokasi/bulan | Aman |
| Proyek aktif | 2 | |
| **Auto-pause** | Dijeda bila **1 minggu tanpa aktivitas** | Libur sekolah bisa membuat proyek mati. Ada pemulihan manual, tetapi siapkan "ping" terjadwal atau prosedur bangunkan sebelum hari pertama sekolah. |

## 1. Skema database (kerangka)

Konvensi: nama tabel Indonesia, `id uuid default gen_random_uuid()`, `dibuat timestamptz default now()`.

```sql
-- Profil: 1 baris per akun Auth
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nis text unique not null,          -- siswa: NIS; guru/admin: nama pengguna
  nama text not null,
  peran text not null check (peran in ('admin','guru','siswa')),
  kelas text,
  aktif boolean not null default true,
  dibuat timestamptz default now()
);

create table pengaturan (kunci text primary key, nilai jsonb not null);

create table paket (
  id uuid primary key default gen_random_uuid(),
  pemilik uuid references profiles(id),
  judul text not null, mapel text, kelas text,
  dibuat timestamptz default now()
);

create table soal (
  id uuid primary key default gen_random_uuid(),
  paket_id uuid references paket(id) on delete cascade,
  urut int not null,
  jenis text not null check (jenis in ('pilihan','isian','uraian')),
  teks text not null,
  pilihan jsonb,                      -- ["A","B",...] untuk pilihan ganda
  berkas_id uuid                      -- gambar/lampiran di Drive (opsional)
);

-- Kunci terpisah supaya RLS bisa menutupnya dari siswa
create table soal_kunci (
  soal_id uuid primary key references soal(id) on delete cascade,
  jawaban jsonb not null,             -- indeks benar / daftar jawaban isian
  pembahasan text
);

create table materi (
  id uuid primary key default gen_random_uuid(),
  pemilik uuid references profiles(id),
  judul text not null, isi text, kelas text, berkas_id uuid,
  dibuat timestamptz default now()
);

create table sesi_belajar (
  id uuid primary key default gen_random_uuid(),
  aktif boolean not null default true,
  mulai timestamptz default now(),
  berakhir timestamptz not null,
  oleh uuid references profiles(id)
);
-- Hanya boleh satu sesi aktif
create unique index satu_sesi_aktif on sesi_belajar ((true)) where aktif;

create table kuis (
  id uuid primary key default gen_random_uuid(),
  kode char(6) unique not null,       -- 6 angka, angka pertama 1-9
  paket_id uuid references paket(id),
  guru uuid references profiles(id),
  fase text not null default 'lobi'
    check (fase in ('lobi','soal','hasil_soal','selesai')),
  indeks int not null default -1,
  soal_mulai timestamptz,             -- waktu server saat soal dibuka
  durasi int not null default 20,     -- detik per soal
  dibuat timestamptz default now()
);

create table kuis_peserta (
  kuis_id uuid references kuis(id) on delete cascade,
  siswa uuid references profiles(id),
  skor int not null default 0, beruntun int not null default 0,
  primary key (kuis_id, siswa)
);

create table kuis_jawaban (
  kuis_id uuid references kuis(id) on delete cascade,
  indeks int not null,
  siswa uuid references profiles(id),
  jawab jsonb, benar boolean, poin int, dijawab timestamptz default now(),
  primary key (kuis_id, indeks, siswa)   -- mencegah jawab dua kali
);

create table tugas (
  id uuid primary key default gen_random_uuid(),
  guru uuid references profiles(id),
  paket_id uuid references paket(id),
  judul text not null, kelas text, tenggat timestamptz,
  dibuat timestamptz default now()
);

create table pengerjaan (
  id uuid primary key default gen_random_uuid(),
  tugas_id uuid references tugas(id) on delete cascade,
  siswa uuid references profiles(id),
  draf jsonb, jawaban jsonb, nilai numeric, status text default 'draf'
    check (status in ('draf','dikumpul','dinilai')),
  unique (tugas_id, siswa)
);

create table kode_operator (
  id uuid primary key default gen_random_uuid(),
  hash text not null, dibuat_oleh uuid references profiles(id),
  berlaku_sampai timestamptz not null, dipakai boolean default false
);

create table berkas (
  id uuid primary key default gen_random_uuid(),
  pemilik uuid references profiles(id),
  nama text, mime text, ukuran bigint,
  drive_file_id text not null, kelas text,
  dibuat timestamptz default now()
);

create table log (id bigserial primary key, waktu timestamptz default now(),
  pengguna uuid, aksi text, ket text);
create table ai_log (id bigserial primary key, waktu timestamptz default now(),
  pengguna uuid, jenis text, token_masuk int, token_keluar int);
```

### Aturan RLS (ringkas)

Aktifkan RLS di **semua** tabel. Fungsi pembantu:

```sql
create function peran_saya() returns text language sql stable security definer
  set search_path = public as $$ select peran from profiles where id = auth.uid() $$;
```

| Tabel | Siswa | Guru | Admin |
|---|---|---|---|
| profiles | baca diri sendiri | baca siswa kelasnya + diri | semua |
| paket, soal, materi | baca bila kelas cocok (soal: tanpa kunci) | CRUD miliknya | semua |
| **soal_kunci** | **tidak ada akses** | baca/tulis milik paketnya | semua |
| kuis | baca kuis yang ia ikuti | milik sendiri | semua |
| kuis_jawaban | **tulis hanya lewat RPC** | baca kuis miliknya | semua |
| pengerjaan | baca/tulis miliknya | baca untuk tugasnya | semua |
| kode_operator | tidak ada | tidak ada | lewat Edge Function |

Aturan emas: siswa **tidak pernah** menulis `skor`, `benar`, atau `poin` langsung. Semua lewat RPC `security definer` yang menghitung di server.

## 2. Fungsi RPC (menggantikan aksi kuis/tugas)

| RPC | Pengganti aksi | Inti logika |
|---|---|---|
| `kuis_buat(paket, durasi)` | `kuisBuat` | Buat baris `kuis` dengan kode unik (ulangi bila bentrok), buka `sesi_belajar` bila belum aktif |
| `kuis_gabung(kode)` | `kuisGabung` | Cari `kuis` lewat `kode` dan fase belum `selesai`; insert `kuis_peserta`; galat jelas bila kode tak ada. **Ini memperbaiki akar masalah "kode tidak ditemukan"**: satu tabel, satu sumber kebenaran, tanpa cache |
| `kuis_mulai(kuis)` | `kuisMulai` | fase=`soal`, indeks=0, `soal_mulai=now()` |
| `kuis_jawab(kuis, indeks, jawab)` | `kuisJawab` | Pastikan fase `soal` dan waktu belum habis (jam server), nilai terhadap `soal_kunci`, hitung poin `round(1000*(0.5+0.5*sisa/total)) + min(beruntun-1,4)*50`, insert (PK mencegah dobel), update skor |
| `kuis_tutup_soal(kuis)` | `kuisTutup` | fase=`hasil_soal` (guru, atau otomatis bila semua jawab / waktu habis) |
| `kuis_lanjut(kuis)` | `kuisLanjut` | indeks+1 atau fase=`selesai` |
| `kuis_peringkat(kuis)` | bagian `kuisStatus` | Hanya mengembalikan peringkat saat fase `hasil_soal`/`selesai` (aturan: tidak real-time) |
| `tugas_mulai`, `tugas_simpan_draf`, `tugas_kumpul` | `tugasMulai/Draf/Kumpul` | Nilai otomatis pilihan/isian; uraian status `dikumpul` menunggu guru |
| `sesi_buka(jam)`, `sesi_tutup()` | `sesiBuka/Tutup` | Hanya guru/admin; default 8 jam, 1–14 |

Penutupan otomatis soal ("semua yang terhubung sudah menjawab"): hitung jumlah peserta hadir dari Presence di klien guru, lalu guru-klien memanggil `kuis_tutup_soal`. Tambahkan juga cek waktu habis di sisi server di dalam `kuis_jawab` dan `kuis_peringkat`, supaya hasil benar walau klien guru terlambat.

## 3. Realtime

- **Kuis:** klien berlangganan Postgres Changes pada baris `kuis` miliknya (filter `id=eq.<id>`). Perubahan `fase`/`indeks` menggerakkan UI siswa. Tidak ada polling.
- **Kehadiran dan status kunci:** channel Presence `kuis:<id>` atau `kelas:<kelas>`; tiap klien `track({nis, nama, terkunci})`. Guru melihat daftar hadir dan badge "kunci lepas" dari sini, menggantikan `denyut` + `laporLepas`.
- **Sesi belajar:** langganan baris `sesi_belajar`; saat `aktif=false` klien memicu rutinitas yang sama dengan event `sesi-tutup` sekarang (lepas kunci + logout).
- **Cadangan jika koneksi putus:** pertahankan polling lambat (10–15 detik) sebagai fallback, karena HP siswa sering berpindah jaringan.
- Perhatikan kuota pesan (2 juta/bulan). Jangan siarkan per detik; cukup per perubahan fase.

## 4. Auth

- Email sintetis `<nis>@sekolah.local` + password = PIN. Matikan konfirmasi email. Supabase mensyaratkan panjang password minimum (default 6); **PIN 4 digit tidak cukup**, jadi tambahkan awalan tetap di klien (mis. `pin:` + PIN) atau naikkan PIN ke 6 digit. Putuskan bersama pemilik.
- Impor akun massal (Excel) lewat Edge Function `impor-akun` memakai service role (`auth.admin.createUser`), bukan dari klien.
- Reset PIN: Edge Function khusus admin/guru.
- Batasi percobaan masuk: pakai pembatasan bawaan Auth; tambahkan hitung gagal di `log` bila perlu.

## 5. Edge Functions

| Fungsi | Tugas |
|---|---|
| `impor-akun` | Buat/ubah akun massal, hanya admin/guru |
| `ai-proxy` | Teruskan ke OpenRouter dengan kunci dari secrets; tolak bila payload memuat NIS/nama siswa; catat `ai_log`; batasi per guru |
| `drive-upload-url` | Verifikasi JWT + peran, buat sesi unggah resumable ke Drive, kembalikan URL |
| `drive-unduh` | Verifikasi hak baca (`berkas` + RLS), alirkan berkas atau berikan tautan berumur pendek |
| `kode-operator` | Buat/cek kode sekali pakai; hanya simpan hash |

## 6. Google Drive OAuth2

Tujuan: buku paket PDF, lampiran soal, gambar. Metadata di tabel `berkas`.

1. Buat proyek Google Cloud, aktifkan Drive API, buat OAuth client (tipe Web).
2. Pakai scope sempit `https://www.googleapis.com/auth/drive.file` (hanya berkas yang dibuat aplikasi).
3. Lakukan otorisasi **sekali** oleh akun Drive sekolah (offline access) untuk mendapatkan refresh token; simpan `client_id`, `client_secret`, `refresh_token` di Supabase secrets. Siswa tidak pernah login ke Google.
4. Edge Function menukar refresh token menjadi access token, membuat folder terstruktur (`Playground/<kelas>/<mapel>`), dan mengunggah.
5. Berkas besar: gunakan unggah **resumable**; klien mengunggah langsung ke URL sesi bila CORS mengizinkan, jika tidak, kirim per potongan lewat Edge Function.

**Hal yang wajib diverifikasi sebelum membangun (belum saya cek):**
- Aplikasi OAuth dengan status consent screen "Testing" biasanya membuat refresh token kedaluwarsa dalam 7 hari. Periksa dokumentasi Google terbaru; solusinya memublikasikan aplikasi ("In production") untuk penggunaan internal, atau memakai Google Workspace internal.
- Apakah unggah resumable langsung dari WebView Capacitor lolos CORS. Jika tidak, rancang unggah per potongan lewat Edge Function (perhatikan batas ukuran request Edge Function).
- Batas waktu eksekusi Edge Function untuk berkas besar.
- Alternatif lebih sederhana: Drive hanya dipakai untuk berkas yang diunggah guru dari web/PC, sedangkan siswa mengunduh lewat tautan berumur pendek.

## 7. Pemetaan 51 aksi → implementasi baru

| Kelompok | Aksi lama | Implementasi baru |
|---|---|---|
| Akun | `masuk`, `saya` | `supabase.auth.signInWithPassword`, lalu baca `profiles` |
| | `penggunaImpor`, `penggunaPin`, `penggunaAktif`, `penggunaDaftar`, `kelasDaftar` | Edge Function `impor-akun` + query `profiles` |
| Ringkasan | `ringkasan` | Query beberapa tabel / satu view |
| Sesi | `sesiStatus`, `sesiBuka`, `sesiTutup`, `keluarkan` | tabel `sesi_belajar` + RPC; `keluarkan` = kolom/Presence "dikeluarkan" |
| Kunci | `denyut`, `laporLepas` | Presence (`terkunci`) + langganan `sesi_belajar` |
| Pengaturan | `pengaturanAmbil/Simpan` | tabel `pengaturan` |
| Konten | `paket*`, `materi*` | tabel `paket`, `soal`, `soal_kunci`, `materi` + RLS |
| Berkas | `berkasUnggah`, `berkasAmbil` | Edge Function `drive-*` + tabel `berkas` |
| Kuis | `kuisBuat/Gabung/Status/Jawab/Pantau/Mulai/Tutup/Lanjut/Hasil/Daftar` | RPC §2 + Realtime §3 |
| Tugas | `tugasBuat/Daftar/Mulai/Draf/Kumpul/Hasil/Nilai` | tabel `tugas`, `pengerjaan` + RPC |
| AI | `aiBuatSoal`, `aiCariSumber`, `aiNilai`, `aiTanya` | Edge Function `ai-proxy` |
| Operator | `operatorBuatKode`, `operatorDaftarKode`, `kodeTiket`, `kodePakai` | Edge Function `kode-operator` + tabel `kode_operator` |
| Log | `logDaftar` | tabel `log` |

## 8. Urutan kerja yang disarankan

1. Buat proyek Supabase, jalankan skema + RLS di migrasi berversi. Tulis tes RLS (siswa tidak bisa baca `soal_kunci`, tidak bisa tulis skor).
2. Auth + impor akun + `saya`. Uji login nyata dari APK.
3. **Kuis live end-to-end** (kode, gabung, mulai, jawab, peringkat) dengan dua klien nyata. Ini prioritas karena masalah utama pemilik.
4. Sesi belajar + Presence status kunci.
5. Paket/soal/materi + impor Excel/Word.
6. Tugas/PR.
7. AI proxy.
8. Drive (setelah memverifikasi butir §6).
9. Matikan Apps Script setelah semua uji lulus.

## 9. Risiko

| Risiko | Mitigasi |
|---|---|
| Proyek dijeda 1 minggu tanpa aktivitas | Ping terjadwal / prosedur bangunkan sebelum libur selesai; atau pertimbangkan paket berbayar |
| Refresh token Drive kedaluwarsa | Verifikasi §6; publikasikan consent screen |
| PIN pendek ditolak Auth | Awalan tetap atau PIN 6 digit |
| Realtime terputus di jaringan seluler | Fallback polling lambat + status "menyambung ulang" di UI |
| RLS salah → data bocor | Tes otomatis per peran sebelum rilis |
| Kunci rahasia di APK | Hanya anon/publishable key di klien; semua rahasia di secrets |
