import test from 'node:test';
import assert from 'node:assert/strict';

const mem = {};
globalThis.localStorage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } };
const kejadian = [];
globalThis.window = { dispatchEvent: (e) => kejadian.push(e.type) };
globalThis.Event = class { constructor(t) { this.type = t; } };

const log = [];
let balasRpc = {};
globalThis.fetch = async (u, o) => {
  const b = o.body ? JSON.parse(o.body) : null;
  const ok = (j) => ({ ok: true, json: async () => j });
  const gagal = (status, j) => ({ ok: false, status, json: async () => j });
  log.push({ u, b });
  if (u.includes('grant_type=password')) {
    const sah = (b.email === 'guru@smpsains.com' && b.password === 'rahasia') || (b.email === '1001@sekolah.local' && b.password === 'pin:123456');
    return sah ? ok({ access_token: 'A', refresh_token: 'R', expires_in: 3600, user: { id: 'u1' } }) : gagal(400, {});
  }
  if (u.includes('/functions/v1/gerbang')) {
    log.at(-1).auth = o.headers.Authorization || null;
    if (b.a === 'aiTanya') return gagal(400, { kode: 'AI_BELUM', galat: 'Kunci AI belum dipasang.' });
    if (b.a === 'daftarKelas') return ok({ kelas: ['7A', '7B'] });
    return ok({ ok: true });
  }
  if (u.includes('/profiles')) return ok([{ nis: '1001', nama: 'Andi', peran: 'siswa', kelas: '7A', aktif: true }]);
  if (u.includes('/pengaturan')) return ok([{ nilai: { sekolah: 'S', modeSiswa: 'terfilter', blok: ['x.com'], aiBatasSiswa: 5 } }]);
  const rpc = u.split('/rpc/')[1];
  if (rpc && balasRpc[rpc]) return balasRpc[rpc]();
  return ok({});
};

const { panggil, GalatApi } = await import('../app/www/js/api.js');

test('siswa masuk dengan NIS: awalan pin: ditambah otomatis', async () => {
  const h = await panggil('masuk', { id: '1001', pin: '123456' });
  assert.equal(h.pengguna.id, '1001');
  assert.equal(h.konfig.peramban.mode, 'terfilter');
});

test('staf masuk dengan email dan kata sandi apa adanya', async () => {
  const h = await panggil('masuk', { id: 'guru@smpsains.com', pin: 'rahasia' });
  assert.equal(h.token, 'sb');
});

test('PIN salah memberi galat MASUK', async () => {
  await assert.rejects(panggil('masuk', { id: '1001', pin: '000000' }), (e) => e.kode === 'MASUK');
});

test('galat server membawa kode dari details', async () => {
  balasRpc.kuis_gabung = () => ({ ok: false, status: 400, json: async () => ({ message: 'Kode tidak terdaftar', details: 'TIDAK_ADA' }) });
  await assert.rejects(panggil('kuisGabung', { kode: '999999' }), (e) => e instanceof GalatApi && e.kode === 'TIDAK_ADA');
});

test('parameter RPC tugasNilai dan kuisJawab dipetakan benar', async () => {
  await panggil('tugasNilai', { pengerjaanId: 'P', soalId: 'S', skor: 0.5 });
  assert.deepEqual(log.at(-1).b, { p_pengerjaan: 'P', p_soal: 'S', p_skor: 0.5 });
  await panggil('kuisJawab', { id: 'K', indeks: 2, jawab: 1 });
  assert.deepEqual(log.at(-1).b, { p_id: 'K', p_indeks: 2, p_jawab: '1' });
});

test('fungsi server: galat membawa kode aslinya dan tidak mengeluarkan pengguna', async () => {
  kejadian.length = 0;
  await assert.rejects(panggil('aiTanya', {}), (e) => e.kode === 'AI_BELUM');
  assert.deepEqual(kejadian, []);
});

test('daftar kelas dan daftar siswa dipanggil tanpa token (sebelum masuk)', async () => {
  const k = await panggil('daftarKelas');
  assert.deepEqual(k.kelas, ['7A', '7B']);
  assert.equal(log.at(-1).auth, null);
});

test('akun dan sesi per kelas: parameter dipetakan benar', async () => {
  await panggil('kunciPasang', { kelas: '7A', mapel: 'IPA', menit: 40 });
  assert.deepEqual(log.at(-1).b, { p_kelas: '7A', p_mapel: 'IPA', p_menit: 40 });
  await panggil('kunciLepas', { kelas: '7A' });
  assert.deepEqual(log.at(-1).b, { p_kelas: '7A' });
  await panggil('kunciHadir', { kelas: '7A' });
  assert.deepEqual(log.at(-1).b, { p_kelas: '7A' });
  await panggil('denyut', { terkunci: true, hadir: true });
  assert.deepEqual(log.at(-1).b, { p_terkunci: true, p_hadir: true });
  await panggil('denyut', { terkunci: false, hadir: false });
  assert.deepEqual(log.at(-1).b, { p_terkunci: false, p_hadir: false });
  await panggil('keluarkan', { siswa: '1001' });
  assert.deepEqual(log.at(-1).b, { p_nis: '1001' });
  await panggil('akunBuat', { peran: 'siswa', nama: 'A', nis: 'a1' });
  assert.equal(log.at(-1).auth, 'Bearer A');
});

test('aksi sesi lama dan log sudah dihapus', async () => {
  await assert.rejects(panggil('sesiBuka', {}), (e) => e.kode === 'AKSI');
  await assert.rejects(panggil('pengampuSimpan', {}), (e) => e.kode === 'AKSI');
});

test('muat daftar model gratis dipanggil dengan token admin', async () => {
  await panggil('aiModel', { penyedia: 'groq' });
  assert.equal(log.at(-1).auth, 'Bearer A');
  assert.deepEqual(log.at(-1).b, { a: 'aiModel', p: { penyedia: 'groq' } });
});

test('uji koneksi AI dipanggil dengan token admin', async () => {
  await panggil('aiUji');
  assert.equal(log.at(-1).auth, 'Bearer A');
});

test('aksi log sudah dihapus', async () => {
  await assert.rejects(panggil('logDaftar', {}), (e) => e.kode === 'AKSI');
});

test('aksi tak dikenal ditolak di klien', async () => {
  await assert.rejects(panggil('hapusSemua', {}), (e) => e.kode === 'AKSI');
});
