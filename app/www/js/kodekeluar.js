import { hashIterasi } from './sha256.js';

const HASH_KODE_KELUAR = '75b7fa9c4aacb52373d2945738d717133d4a7416abb83723dd88a405d331b705';

const rapikan = (teks) => String(teks || '').toLowerCase().replace(/[^a-z0-9]/g, '');

export const kodeKeluarBenar = (teks) => hashIterasi('playground-keluar:' + rapikan(teks), 2000) === HASH_KODE_KELUAR;
