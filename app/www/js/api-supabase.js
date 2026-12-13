// Menerjemahkan aksi lama (panggil('kuisGabung', ...)) menjadi panggilan Supabase.
// UI tidak berubah: bentuk data yang dikembalikan sama dengan server lama (Apps Script, sudah dihapus).
import { SUPABASE_URL, SUPABASE_KEY, DOMAIN_EMAIL, AWALAN_PIN } from './konfig-supabase.js';
import { GalatApi } from './api.js';

const T = {
  ambil() { try { return JSON.parse(localStorage.getItem('sb')); } catch { return null; } },
  simpan(j) { localStorage.setItem('sb', JSON.stringify({ access: j.access_token, refresh: j.refresh_token, exp: Date.now() + j.expires_in * 1000, uid: j.user.id })); },
  hapus() { localStorage.removeItem('sb'); }
};

async function req(path, { metode = 'POST', badan, token } = {}) {
  let r;
  try {
    r = await fetch(SUPABASE_URL + path, {
      method: metode,
      headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: badan === undefined ? undefined : JSON.stringify(badan)
    });
  } catch { throw new GalatApi('JARINGAN', 'Tidak bisa terhubung ke server.', true); }
  let j = null;
  try { j = await r.json(); } catch { /* badan kosong */ }
  if (!r.ok) throw { status: r.status, j: j || {} };
  return j;
}

async function token() {
  const s = T.ambil();
  if (!s) throw new GalatApi('TOKEN', 'Silakan masuk lagi.');
  if (Date.now() < s.exp - 60000) return s.access;
  try {
    const j = await req('/auth/v1/token?grant_type=refresh_token', { badan: { refresh_token: s.refresh } });
    T.simpan(j);
    return j.access_token;
  } catch (e) {
    if (e instanceof GalatApi) throw e; // jaringan putus: jangan paksa keluar
    T.hapus();
    throw new GalatApi('TOKEN', 'Sesi habis, silakan masuk lagi.');
  }
}

async function rpc(fn, args = {}) {
  const t = await token();
  try { return await req('/rest/v1/rpc/' + fn, { badan: args, token: t }); }
  catch (e) {
    if (e instanceof GalatApi) throw e;
    if (e.status === 401) { T.hapus(); throw new GalatApi('TOKEN', 'Sesi habis, silakan masuk lagi.'); }
    throw new GalatApi(e.j.details || 'SERVER', e.j.message || 'Terjadi galat di server.');
  }
}

async function edge(a, p, publik = false) {
  const t = publik ? null : await token();
  let r;
  try {
    r = await fetch(SUPABASE_URL + '/functions/v1/gerbang', {
      method: 'POST',
      headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json', ...(t ? { Authorization: 'Bearer ' + t } : {}) },
      body: JSON.stringify({ a, p })
    });
  } catch { throw new GalatApi('JARINGAN', 'Tidak bisa terhubung ke server.', true); }
  let j = null;
  try { j = await r.json(); } catch { /* badan kosong */ }
  if (!r.ok) throw new GalatApi((j && j.kode) || 'SERVER', (j && j.galat) || 'Terjadi galat di server.');
  return j;
}

async function ambil(path) { return req('/rest/v1/' + path, { metode: 'GET', token: await token() }); }

async function profilDanKonfig() {
  const s = T.ambil();
  const [p] = await ambil(`profiles?id=eq.${s.uid}&select=nis,nama,peran,kelas,aktif`);
  if (!p || !p.aktif) { T.hapus(); throw new GalatApi('MASUK', 'Akun belum aktif. Hubungi admin.'); }
  const [c] = await ambil('pengaturan?kunci=eq.konfig&select=nilai');
  const k = (c && c.nilai) || {};
  const sesi = await rpc('sesi_status');
  const siswa = p.peran === 'siswa';
  if (k.kodeKeluarHash) localStorage.setItem('kodeKeluarHash', k.kodeKeluarHash); else localStorage.removeItem('kodeKeluarHash');
  return {
    pengguna: { id: p.nis, nama: p.nama, peran: p.peran, kelas: p.kelas },
    konfig: {
      sekolah: k.sekolah, bookmark: k.bookmark || [],
      peramban: siswa ? { mode: k.modeSiswa, blok: k.blok || [], kataBlok: k.kataBlok || [], izin: k.izinSiswa || [] } : { mode: 'bebas', blok: [], kataBlok: [], izin: [] },
      ai: { siswa: (k.aiBatasSiswa || 0) > 0 }, sesi, versi: 'supabase-v1'
    }
  };
}

const id = (d) => ({ p_id: d.id });
const PETA = {
  async masuk({ id: nis, pin }) {
    try {
      // Staf (guru/admin) masuk dengan email sekolah + kata sandi apa adanya; siswa dengan NIS + PIN (awalan ditambah otomatis)
      const id = String(nis).trim().toLowerCase(), staf = id.includes('@');
      const j = await req('/auth/v1/token?grant_type=password', { badan: { email: staf ? id : id + DOMAIN_EMAIL, password: staf ? String(pin) : AWALAN_PIN + String(pin) } });
      T.simpan(j);
    } catch (e) {
      if (e instanceof GalatApi) throw e;
      throw new GalatApi(e.status === 429 ? 'TERKUNCI' : 'MASUK', e.status === 429 ? 'Terlalu banyak percobaan. Coba lagi beberapa menit.' : 'ID atau PIN salah.');
    }
    return { token: 'sb', ...(await profilDanKonfig()) };
  },
  saya: () => profilDanKonfig(),
  kunciPasang: (d) => rpc('kunci_pasang', { p_kelas: d.kelas, p_mapel: d.mapel ?? null, p_menit: d.menit ?? 60 }),
  kunciLepas: (d) => rpc('kunci_lepas', { p_kelas: d.kelas }),
  kunciSemua: (d) => rpc('kunci_semua', { p_menit: d.menit ?? 60, p_mapel: d.mapel ?? null }),
  kunciLepasSemua: () => rpc('kunci_lepas_semua'),
  kunciRingkas: () => rpc('kunci_ringkas'),
  kunciHadir: (d) => rpc('kunci_hadir', { p_kelas: d.kelas }),
  denyut: (d) => rpc('denyut', { p_terkunci: !!(d && d.terkunci), p_hadir: !(d && d.hadir === false) }),
  laporLepas: (d) => rpc('lapor_lepas', { p_ket: d && d.ket }),
  keluarkan: (d) => rpc('keluarkan', { p_nis: d.siswa || d.id || d.u }),
  paketSimpan: (d) => rpc('paket_simpan', { p: d }),
  paketDaftar: () => rpc('paket_daftar'),
  paketAmbil: (d) => rpc('paket_ambil', id(d)),
  paketHapus: (d) => rpc('paket_hapus', id(d)),
  kuisBuat: (d) => rpc('kuis_buat', { p_paket: d.paketId, p_durasi: d.durasi }),
  kuisGabung: (d) => rpc('kuis_gabung', { p_kode: d.kode }),
  kuisStatus: (d) => rpc('kuis_status', id(d)),
  kuisJawab: (d) => rpc('kuis_jawab', { ...id(d), p_indeks: d.indeks, p_jawab: String(d.jawab ?? '') }),
  kuisPantau: (d) => rpc('kuis_pantau', id(d)),
  kuisMulai: (d) => rpc('kuis_mulai', id(d)),
  kuisTutup: (d) => rpc('kuis_tutup_soal', id(d)),
  kuisLanjut: (d) => rpc('kuis_lanjut', id(d)),
  kuisDaftar: () => rpc('kuis_daftar'),
  kuisHasil: (d) => rpc('kuis_hasil', id(d)),
  ringkasan: () => rpc('ringkasan'),
  kelasDaftar: () => rpc('kelas_daftar'),
  penggunaDaftar: () => rpc('pengguna_daftar'),
  pengaturanAmbil: () => rpc('pengaturan_ambil'),
  pengaturanSimpan: (d) => rpc('pengaturan_simpan', { p_nilai: d.nilai }),
  materiSimpan: (d) => rpc('materi_simpan', { p: d }),
  materiDaftar: () => rpc('materi_daftar'),
  materiHapus: (d) => rpc('materi_hapus', id(d)),
  tugasBuat: (d) => rpc('tugas_buat', { p: d }),
  tugasDaftar: () => rpc('tugas_daftar'),
  tugasMulai: (d) => rpc('tugas_mulai', id(d)),
  tugasDraf: (d) => rpc('tugas_draf', { ...id(d), p_jawab: d.jawab || {} }),
  tugasKumpul: (d) => rpc('tugas_kumpul', { ...id(d), p_jawab: d.jawab || {} }),
  tugasHasil: (d) => rpc('tugas_hasil', id(d)),
  tugasHapus: (d) => rpc('tugas_hapus', id(d)),
  tugasNilai: (d) => rpc('tugas_nilai', { p_pengerjaan: d.pengerjaanId, p_soal: d.soalId, p_skor: d.skor }),
  // Kode operator sekali pakai (lepas kunci)
  operatorBuatKode: (d) => rpc('operator_buat_kode', { p_jumlah: d.jumlah, p_jam: d.jam }),
  operatorDaftarKode: () => rpc('operator_daftar_kode'),
  kodeTiket: () => rpc('kode_tiket'),
  kodePakai: (d) => rpc('kode_pakai', { p: d }),
  // Kelas (guru tidak terikat kelas: guru berganti kelas tiap mapel)
  kelasSemua: () => rpc('kelas_semua'),
  kelasBuat: (d) => rpc('kelas_buat', { p_nama: d.nama }),
  kelasUbah: (d) => rpc('kelas_ubah', { p_id: d.id, p_nama: d.nama }),
  kelasHapus: (d) => rpc('kelas_hapus', { p_id: d.id }),
  // Kunci API dan kode pendaftaran (hanya tulis; tidak pernah dibaca kembali)
  rahasiaSimpan: (d) => rpc('rahasia_simpan', { p_kunci: d.kunci, p_nilai: d.nilai }),
  // Fungsi server (butuh hak khusus): akun dan AI
  daftarKelas: () => edge('daftarKelas', {}, true),
  daftarSiswa: (d) => edge('daftarSiswa', d, true),
  akunBuat: (d) => edge('akunBuat', d),
  penggunaImpor: (d) => edge('penggunaImpor', d),
  penggunaPin: (d) => edge('penggunaPin', d),
  penggunaUbah: (d) => edge('penggunaUbah', d),
  penggunaHapus: (d) => edge('penggunaHapus', d),
  aiUji: () => edge('aiUji', {}),
  aiModel: (d) => edge('aiModel', d),
  aiBuatSoal: (d) => edge('aiBuatSoal', d),
  aiCariSumber: (d) => edge('aiCariSumber', d),
  aiNilai: (d) => edge('aiNilai', d),
  aiTanya: (d) => edge('aiTanya', d),
};

export function jalankan(aksi, data) {
  if (!PETA[aksi]) throw new GalatApi('AKSI', 'Aksi tidak dikenal: ' + aksi);
  return PETA[aksi](data || {});
}
export const keluarSupabase = () => T.hapus();

// Menyimpan berkas ekspor (mis. Excel) sementara di penyimpanan pribadi guru dan mengembalikan tautan unduh berumur 10 menit.
// Tautan dibuka di peramban biasa karena WebView aplikasi tidak bisa menyimpan berkas dari blob.
export async function unggahEkspor(nama, blob) {
  const gagal = () => new GalatApi('EKSPOR', 'Gagal menyiapkan berkas. Periksa koneksi internet lalu coba lagi.', true);
  try {
    const t = await token();
    const uid = T.ambil().uid;
    const h = { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + t };
    const json = { ...h, 'Content-Type': 'application/json' };
    try { // bersihkan berkas ekspor lama milik sendiri (lebih dari sehari)
      const daftar = await (await fetch(`${SUPABASE_URL}/storage/v1/object/list/ekspor`, { method: 'POST', headers: json, body: JSON.stringify({ prefix: uid, limit: 100 }) })).json();
      const lama = (Array.isArray(daftar) ? daftar : []).filter((f) => Date.now() - Date.parse(f.created_at) > 86400000).map((f) => `${uid}/${f.name}`);
      if (lama.length) await fetch(`${SUPABASE_URL}/storage/v1/object/ekspor`, { method: 'DELETE', headers: json, body: JSON.stringify({ prefixes: lama }) });
    } catch { /* pembersihan hanya tambahan */ }
    const jalur = `${uid}/${Date.now()}-${nama}`;
    const naik = await fetch(`${SUPABASE_URL}/storage/v1/object/ekspor/${jalur}`, { method: 'POST', headers: { ...h, 'Content-Type': blob.type || 'application/octet-stream' }, body: blob });
    if (!naik.ok) throw gagal();
    const tanda = await fetch(`${SUPABASE_URL}/storage/v1/object/sign/ekspor/${jalur}`, { method: 'POST', headers: json, body: JSON.stringify({ expiresIn: 600 }) });
    if (!tanda.ok) throw gagal();
    const { signedURL } = await tanda.json();
    return `${SUPABASE_URL}/storage/v1${signedURL}${signedURL.includes('?') ? '&' : '?'}download=${encodeURIComponent(nama)}`;
  } catch (e) { throw e instanceof GalatApi ? e : gagal(); }
}
