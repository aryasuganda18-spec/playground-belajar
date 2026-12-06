import { jalankan, keluarSupabase } from './api-supabase.js';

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

// Semua aksi lewat Supabase. Parameter ketiga dipertahankan agar pemanggil lama tetap cocok.
export async function panggil(aksi, data = {}) {
  try {
    return await jalankan(aksi, data);
  } catch (e) {
    if (e.kode === 'TOKEN') { sesi.hapus(); window.dispatchEvent(new Event('sesi-habis')); }
    if (e.kode === 'SESI_TUTUP') window.dispatchEvent(new Event('sesi-tutup'));
    throw e;
  }
}
