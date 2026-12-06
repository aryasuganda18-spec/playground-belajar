import { API_URL } from './konfig.js';
import { dipindah, jalankan, keluarSupabase } from './api-supabase.js';

export class GalatApi extends Error {
  constructor(kode, pesan, jaringan = false) {
    super(pesan);
    this.kode = kode;
    this.jaringan = jaringan;
  }
}

export const sesi = {
  ambil() {
    try { return JSON.parse(localStorage.getItem('sesi')); } catch { return null; }
  },
  simpan(s) { localStorage.setItem('sesi', JSON.stringify(s)); },
  hapus() { localStorage.removeItem('sesi'); keluarSupabase(); }
};

export const alamatServer = () => localStorage.getItem('urlServer') || (API_URL.startsWith('http') ? API_URL : '');

export async function panggil(aksi, data = {}, { batas = 25000, token } = {}) {
  if (dipindah(aksi)) {
    try { return await jalankan(aksi, data); } catch (e) {
      if (e.kode === 'TOKEN') { sesi.hapus(); window.dispatchEvent(new Event('sesi-habis')); }
      if (e.kode === 'SESI_TUTUP') window.dispatchEvent(new Event('sesi-tutup'));
      throw e;
    }
  }
  const url = alamatServer();
  if (!url) throw new GalatApi('KONFIG', 'Alamat server belum diatur.');
  const kontrol = new AbortController();
  const timer = setTimeout(() => kontrol.abort(), batas);
  let respons;
  try {
    respons = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ aksi, token: token || sesi.ambil()?.token, data }),
      signal: kontrol.signal
    });
  } catch {
    throw new GalatApi('JARINGAN', 'Tidak bisa terhubung ke server.', true);
  } finally {
    clearTimeout(timer);
  }
  let isi;
  try { isi = await respons.json(); } catch { throw new GalatApi('JARINGAN', 'Balasan server tidak terbaca.', true); }
  if (!isi.ok) {
    if (isi.kode === 'TOKEN') {
      sesi.hapus();
      window.dispatchEvent(new Event('sesi-habis'));
    }
    if (isi.kode === 'SESI_TUTUP') window.dispatchEvent(new Event('sesi-tutup'));
    throw new GalatApi(isi.kode, isi.galat);
  }
  return isi.data;
}
