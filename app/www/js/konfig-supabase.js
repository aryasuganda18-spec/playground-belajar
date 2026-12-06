// Dipisah dari konfig.js karena scripts/sinkron-web.mjs menimpa konfig.js saat build APK.
// Kunci publishable aman di klien (RLS + fungsi RPC menjaga data).
export const SUPABASE_URL = 'https://uextywwsnjduuumkuugd.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_rFp1Mdx_Q_DQEfokHxpeuw_-3CF-_kI';
export const DOMAIN_EMAIL = '@sekolah.local';
export const AWALAN_PIN = 'pin:'; // Supabase menolak password < 6 karakter, jadi PIN siswa diberi awalan tetap
