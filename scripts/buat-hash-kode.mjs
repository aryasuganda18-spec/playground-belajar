import { hashIterasi } from '../app/www/js/sha256.js';

const kode = process.argv.slice(2).join(' ');
if (!kode) { console.error('Pakai: node scripts/buat-hash-kode.mjs "kode rahasia baru"'); process.exit(1); }
const rapi = kode.toLowerCase().replace(/[^a-z0-9]/g, '');
console.log('Ganti nilai HASH_KODE_KELUAR di app/www/js/kodekeluar.js dengan:');
console.log(hashIterasi('playground-keluar:' + rapi, 2000));
