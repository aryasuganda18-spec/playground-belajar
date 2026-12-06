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

async function ambil(path) { return req('/rest/v1/' + path, { metode: 'GET', token: await token() }); }

async function profilDanKonfig() {
  const s = T.ambil();
  const [p] = await ambil(`profiles?id=eq.${s.uid}&select=nis,nama,peran,kelas,aktif`);
  if (!p || !p.aktif) { T.hapus(); throw new GalatApi('MASUK', 'Akun belum aktif. Hubungi admin.'); }
  const [c] = await ambil('pengaturan?kunci=eq.konfig&select=nilai');
  const k = (c && c.nilai) || {};
  const sesi = await rpc('sesi_status');
  const siswa = p.peran === 'siswa';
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
  sesiStatus: () => rpc('sesi_status'),
  sesiBuka: (d) => rpc('sesi_buka', { p_jam: d.jam }),
  sesiTutup: () => rpc('sesi_tutup'),
  denyut: (d) => rpc('denyut', { p_terkunci: d && d.terkunci === false ? false : true }),
  laporLepas: (d) => rpc('lapor_lepas', { p_ket: d && d.ket }),
  keluarkan: (d) => rpc('keluarkan', { p_nis: d.id || d.u }),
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
  logDaftar: () => rpc('log_daftar'),
  materiSimpan: (d) => rpc('materi_simpan', { p: d }),
  materiDaftar: () => rpc('materi_daftar'),
  materiHapus: (d) => rpc('materi_hapus', id(d)),
  tugasBuat: (d) => rpc('tugas_buat', { p: d }),
  tugasDaftar: () => rpc('tugas_daftar'),
  tugasMulai: (d) => rpc('tugas_mulai', id(d)),
  tugasDraf: (d) => rpc('tugas_draf', { ...id(d), p_jawab: d.jawab || {} }),
  tugasKumpul: (d) => rpc('tugas_kumpul', { ...id(d), p_jawab: d.jawab || {} }),
  tugasHasil: (d) => rpc('tugas_hasil', id(d)),
  tugasNilai: (d) => rpc('tugas_nilai', { p_pengerjaan: d.pengerjaanId, p_soal: d.soalId, p_skor: d.skor }),
  // Kode operator sekali pakai belum dipindah: tanpa tiket, hanya kode rahasia sekolah (kodekeluar.js) yang berlaku.
  kodeTiket: async () => ({ tiket: [] }),
  kodePakai: async () => ({ ok: true })
};
// Butuh Edge Function (kunci rahasia / akun Auth / Drive): belum dibuat.
const BELUM = new Set(['aiBuatSoal', 'aiCariSumber', 'aiNilai', 'aiTanya', 'berkasAmbil', 'berkasUnggah', 'penggunaImpor', 'penggunaPin', 'operatorBuatKode', 'operatorDaftarKode']);

export function jalankan(aksi, data) {
  if (BELUM.has(aksi)) throw new GalatApi('BELUM_ADA', 'Fitur ini belum aktif di server baru.');
  if (!PETA[aksi]) throw new GalatApi('AKSI', 'Aksi tidak dikenal: ' + aksi);
  return PETA[aksi](data || {});
}
export const keluarSupabase = () => T.hapus();
