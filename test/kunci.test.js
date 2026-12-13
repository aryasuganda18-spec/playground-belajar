import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

register('./stub-loader.mjs', import.meta.url);

const mem = { denyutMs: '20' };
globalThis.localStorage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } };
const layar = { hidden: true, replaceChildren() { this.hidden = true; } };
globalThis.document = { getElementById: (id) => (id === 'penutup' ? layar : { hidden: true }), addEventListener() {}, removeEventListener() {} };
globalThis.window = { addEventListener() {}, removeEventListener() {} };
globalThis.history = { pushState() {} };
globalThis.__toast = [];
globalThis.__sesiAda = true;

// Plugin lock task tiruan
const jejak = { mulai: 0, selesai: 0 };
let terkunci = false;
globalThis.window.Capacitor = { Plugins: { KunciBelajar: {
  mulai: async () => { jejak.mulai++; terkunci = true; },
  selesai: async () => { jejak.selesai++; terkunci = false; },
  status: async () => ({ terkunci })
} } };

let balasan = { kunci: false, keluar: false };
const denyut = [];
globalThis.__panggil = async (aksi, data) => {
  if (aksi === 'denyut') { denyut.push(data); return balasan; }
  if (aksi === 'kodeTiket') return { tiket: [] };
  return {};
};

const { mulaiPresensi, selesaiKunci, kunciAktif, kunciTugas } = await import('../app/www/js/kunci.js');
const tunggu = (ms) => new Promise((r) => setTimeout(r, ms));

test('selama guru belum mengunci, perangkat bebas dan tidak ada kunci layar', async () => {
  mulaiPresensi({ ketikaLogoutPaksa: () => {} });
  await tunggu(150);
  assert.ok(denyut.length >= 2, 'denyut harus berjalan');
  assert.deepEqual(denyut[0], { terkunci: false, hadir: true });
  assert.equal(kunciAktif(), false);
  assert.equal(jejak.mulai, 0);
});

test('saat server memerintahkan kunci, aplikasi baru dikunci lalu melaporkan terkunci', async () => {
  balasan = { kunci: true, keluar: false, guru: 'Bu Rina', mapel: 'Matematika' };
  await tunggu(200);
  assert.equal(kunciAktif(), true);
  assert.ok(jejak.mulai >= 1);
  await tunggu(200);
  assert.equal(denyut.at(-1).terkunci, true);
  assert.equal(denyut.at(-1).hadir, true);
});

test('saat guru membuka kunci, kunci layar langsung dilepas', async () => {
  balasan = { kunci: false, keluar: false };
  await tunggu(200);
  assert.equal(kunciAktif(), false);
  assert.equal(jejak.selesai >= 1, true);
  assert.equal(terkunci, false);
});

test('dikeluarkan guru: aplikasi memanggil logout paksa', async () => {
  let dipanggil = false;
  selesaiKunci();
  mulaiPresensi({ ketikaLogoutPaksa: () => { dipanggil = true; } });
  balasan = { kunci: false, keluar: true };
  await tunggu(150);
  assert.equal(dipanggil, true);
});

test('keluar dari halaman siswa menandai tidak hadir dan menghentikan denyut', async () => {
  balasan = { kunci: false, keluar: false };
  mulaiPresensi({ ketikaLogoutPaksa: () => {} });
  await tunggu(100);
  selesaiKunci();
  const n = denyut.length;
  assert.deepEqual(denyut.at(-1), { terkunci: false, hadir: false });
  await tunggu(120);
  assert.equal(denyut.length, n, 'tidak boleh ada denyut lagi setelah keluar');
});

test('tugas berkunci: perangkat terkunci walau guru tidak mengunci kelas, dan terbuka setelah dikumpulkan', async () => {
  balasan = { kunci: false, keluar: false };
  mulaiPresensi({ ketikaLogoutPaksa: () => {} });
  await tunggu(80);
  assert.equal(kunciAktif(), false);
  const sebelum = jejak.mulai;
  await kunciTugas(true);
  assert.equal(kunciAktif(), true, 'terkunci saat mengerjakan tugas');
  assert.ok(jejak.mulai > sebelum);
  await tunggu(120); // denyut berikutnya menjawab "tidak dikunci": kunci tugas tidak boleh terlepas sendiri
  assert.equal(kunciAktif(), true);
  assert.equal(denyut.at(-1).terkunci, true);
  await kunciTugas(false);
  assert.equal(kunciAktif(), false, 'terbuka setelah tugas dikumpulkan');
  selesaiKunci();
});

test('kunci tugas tidak melepas kunci kelas dari guru', async () => {
  balasan = { kunci: true, keluar: false, guru: 'Bu Rina' };
  mulaiPresensi({ ketikaLogoutPaksa: () => {} });
  await tunggu(120);
  await kunciTugas(true);
  await kunciTugas(false);
  assert.equal(kunciAktif(), true, 'guru masih mengunci kelas');
  balasan = { kunci: false, keluar: false };
  await tunggu(120);
  assert.equal(kunciAktif(), false);
  selesaiKunci();
});
