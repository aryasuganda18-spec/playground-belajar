import { hashIterasi } from './sha256.js';

// Kode bawaan; admin bisa menggantinya lewat Atur > Kode rahasia (hash dikirim saat login dan disimpan di perangkat)
const HASH_BAWAAN = '75b7fa9c4aacb52373d2945738d717133d4a7416abb83723dd88a405d331b705';

const rapikan = (teks) => String(teks || '').toLowerCase().replace(/[^a-z0-9]/g, '');

export const hashKodeKeluar = (teks) => hashIterasi('playground-keluar:' + rapikan(teks), 2000);
export const kodeValid = (teks) => rapikan(teks).length >= 6;
export const kodeKeluarBenar = (teks) => hashKodeKeluar(teks) === (localStorage.getItem('kodeKeluarHash') || HASH_BAWAAN);
