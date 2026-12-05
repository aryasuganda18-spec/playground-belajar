import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { buatSistem, Kripto } from './muat-inti.js';

function klien(sistem) {
  const { inti } = sistem;
  return async (aksi, token, data) => inti.tangani({ aksi, token, data });
}

async function siapkanKelas(opsi) {
  const sistem = buatSistem(opsi);
  const api = klien(sistem);
  const admin = (await api('masuk', null, { id: 'admin', pin: sistem.adminPin })).data;
  const impor = await api('penggunaImpor', admin.token, {
    baris: [
      { id: 'guru1', nama: 'Bu Guru', peran: 'guru', pin: '111111' },
      { id: '1001', nama: 'Ani', peran: 'siswa', kelas: '7A', pin: '222222' },
      { id: '1002', nama: 'Budi', peran: 'siswa', kelas: '7A', pin: '333333' },
      { id: '1003', nama: 'Cici', peran: 'siswa', kelas: '7B', pin: '444444' }
    ]
  });
  assert.equal(impor.ok, true);
  const masuk = async (id, pin) => (await api('masuk', null, { id, pin })).data.token;
  const guruToken = await masuk('guru1', '111111');
  await api('sesiBuka', guruToken, { jam: 8 });
  return { sistem, api, admin, guru: guruToken, ani: await masuk('1001', '222222'), budi: await masuk('1002', '333333'), cici: await masuk('1003', '444444') };
}

const soalContoh = [
  { jenis: 'pg', teks: '2+2?', opsi: ['3', '4', '5'], kunci: 1 },
  { jenis: 'isian', teks: 'Ibu kota Indonesia', kunci: ['Jakarta', 'DKI Jakarta'] },
  { jenis: 'uraian', teks: 'Jelaskan fotosintesis', kunci: 'sebut cahaya dan klorofil' }
];

test('sha256 dan hmac sama dengan Node', () => {
  for (const s of ['', 'abc', 'Halo dunia ✓ 😀', 'x'.repeat(200)]) {
    assert.equal(Kripto.sha256Hex(s), crypto.createHash('sha256').update(s).digest('hex'));
    assert.equal(Kripto.hmacHex('kunci', s), crypto.createHmac('sha256', 'kunci').update(s).digest('hex'));
  }
});

test('login benar, salah, dan throttling', async () => {
  const k = await siapkanKelas();
  assert.equal((await k.api('masuk', null, { id: '1001', pin: 'salah' })).ok, false);
  for (let i = 0; i < 5; i++) await k.api('masuk', null, { id: '1002', pin: 'x' });
  const r = await k.api('masuk', null, { id: '1002', pin: '333333' });
  assert.equal(r.kode, 'TERKUNCI');
  assert.equal((await k.api('saya', 'palsu.token')).kode, 'TOKEN');
});

test('peran dibatasi', async () => {
  const k = await siapkanKelas();
  assert.equal((await k.api('paketDaftar', k.ani)).kode, 'DILARANG');
  assert.equal((await k.api('penggunaImpor', k.guru, { baris: [] })).kode, 'DILARANG');
  assert.equal((await k.api('kuisBuat', k.ani, {})).kode, 'DILARANG');
});

test('paket: validasi soal dan kepemilikan', async () => {
  const k = await siapkanKelas();
  const buruk = await k.api('paketSimpan', k.guru, { judul: 'x', soal: [{ jenis: 'pg', teks: 'a', opsi: ['1', '2'], kunci: 5 }] });
  assert.equal(buruk.kode, 'SOAL');
  const ok = await k.api('paketSimpan', k.guru, { judul: 'Uji', soal: soalContoh });
  assert.equal(ok.data.jumlah, 3);
  const ambil = await k.api('paketAmbil', k.guru, { id: ok.data.id });
  assert.equal(ambil.data.soal[1].kunci.length, 2);
});

test('kuis live: papan peringkat hanya setelah semua menjawab; terputus tidak ditunggu', async () => {
  const k = await siapkanKelas();
  const { env } = k.sistem;
  const paket = (await k.api('paketSimpan', k.guru, { judul: 'Live', soal: soalContoh })).data.id;
  const kuis = (await k.api('kuisBuat', k.guru, { paketId: paket, durasi: 20 })).data;
  const gabung = async (t) => (await k.api('kuisGabung', t, { kode: kuis.kode })).data.id;
  await gabung(k.ani); await gabung(k.budi);
  assert.equal((await k.api('kuisMulai', k.guru, { id: kuis.id })).ok, true);

  const s1 = (await k.api('kuisStatus', k.ani, { id: kuis.id })).data;
  assert.equal(s1.fase, 'soal');
  assert.equal(s1.soal.kunci, undefined);
  assert.equal(JSON.stringify(s1).includes('"kunci"'), false);

  env.jam.t += 5000;
  await k.api('kuisJawab', k.ani, { id: kuis.id, indeks: 0, jawab: '1' });
  env.jam.t += 2000;
  assert.equal((await k.api('kuisStatus', k.ani, { id: kuis.id })).data.fase, 'soal');
  assert.equal((await k.api('kuisStatus', k.ani, { id: kuis.id })).data.hasil, undefined);

  await k.api('kuisJawab', k.budi, { id: kuis.id, indeks: 0, jawab: '0' });
  env.jam.t += 2000;
  const s2 = (await k.api('kuisStatus', k.ani, { id: kuis.id })).data;
  assert.equal(s2.fase, 'hasil_soal');
  assert.equal(s2.hasil.benar, true);
  assert.ok(s2.hasil.poin >= 500);
  assert.equal(s2.hasil.saya.rank, 1);
  assert.equal((await k.api('kuisJawab', k.ani, { id: kuis.id, indeks: 0, jawab: '1' })).kode, 'TERLAMBAT');

  await k.api('kuisLanjut', k.guru, { id: kuis.id });
  env.jam.t += 1000;
  await k.api('kuisStatus', k.ani, { id: kuis.id });
  await k.api('kuisStatus', k.budi, { id: kuis.id });
  env.jam.t += 25000;
  await k.api('kuisStatus', k.ani, { id: kuis.id });
  await k.api('kuisJawab', k.ani, { id: kuis.id, indeks: 1, jawab: 'jakarta' }).then((r) => assert.equal(r.kode, 'TERLAMBAT'));
});

test('kuis live: Budi mati, Ani menjawab, soal ditutup tanpa menunggu Budi', async () => {
  const k = await siapkanKelas();
  const { env } = k.sistem;
  const paket = (await k.api('paketSimpan', k.guru, { judul: 'L', soal: soalContoh.slice(0, 2) })).data.id;
  const kuis = (await k.api('kuisBuat', k.guru, { paketId: paket, durasi: 60 })).data;
  await k.api('kuisGabung', k.ani, { kode: kuis.kode });
  await k.api('kuisGabung', k.budi, { kode: kuis.kode });
  await k.api('kuisMulai', k.guru, { id: kuis.id });
  env.jam.t += 22000;
  await k.api('kuisStatus', k.ani, { id: kuis.id });
  await k.api('kuisJawab', k.ani, { id: kuis.id, indeks: 0, jawab: '1' });
  env.jam.t += 2000;
  const s = (await k.api('kuisStatus', k.ani, { id: kuis.id })).data;
  assert.equal(s.fase, 'hasil_soal');
  const pantau = (await k.api('kuisPantau', k.guru, { id: kuis.id })).data;
  assert.equal(pantau.peserta.find((p) => p.u === '1002').terhubung, false);
});

test('kuis live: kode salah, siswa asing, dan hasil akhir', async () => {
  const k = await siapkanKelas();
  const paket = (await k.api('paketSimpan', k.guru, { judul: 'L', soal: soalContoh.slice(0, 1) })).data.id;
  const kuis = (await k.api('kuisBuat', k.guru, { paketId: paket })).data;
  assert.equal((await k.api('kuisGabung', k.ani, { kode: '000000' })).kode, 'TIDAK_ADA');
  assert.equal((await k.api('kuisStatus', k.ani, { id: kuis.id })).kode, 'DILARANG');
  await k.api('kuisGabung', k.ani, { kode: kuis.kode });
  await k.api('kuisMulai', k.guru, { id: kuis.id });
  await k.api('kuisJawab', k.ani, { id: kuis.id, indeks: 0, jawab: '1' });
  await k.api('kuisTutup', k.guru, { id: kuis.id });
  const akhir = await k.api('kuisLanjut', k.guru, { id: kuis.id });
  assert.equal(akhir.data.fase, 'selesai');
  const hasil = (await k.api('kuisHasil', k.guru, { id: kuis.id })).data;
  assert.equal(hasil.peringkat[0].nama, 'Ani');
  assert.equal(hasil.jawaban.length, 1);
});

test('tugas mandiri: acak deterministik, jendela waktu, penilaian otomatis dan manual', async () => {
  const k = await siapkanKelas();
  const { env } = k.sistem;
  const paket = (await k.api('paketSimpan', k.guru, { judul: 'PR', soal: soalContoh })).data.id;
  const buka = new Date(env.jam.t - 1000).toISOString();
  const tutup = new Date(env.jam.t + 3600000).toISOString();
  const tg = (await k.api('tugasBuat', k.guru, { paketId: paket, kelas: '7A', buka, tutup, durasi: 30 })).data.id;

  assert.equal((await k.api('tugasMulai', k.cici, { id: tg })).kode, 'TIDAK_ADA');
  const mulai1 = (await k.api('tugasMulai', k.ani, { id: tg })).data;
  const mulai2 = (await k.api('tugasMulai', k.ani, { id: tg })).data;
  assert.deepEqual(mulai1.soal.map((s) => s.id), mulai2.soal.map((s) => s.id));
  assert.equal(JSON.stringify(mulai1).includes('"kunci"'), false);

  const pg = mulai1.soal.find((s) => s.jenis === 'pg');
  const opsiBenar = pg.opsi.find((o) => o.t === '4').i;
  const isian = mulai1.soal.find((s) => s.jenis === 'isian');
  const uraian = mulai1.soal.find((s) => s.jenis === 'uraian');
  const kumpul = await k.api('tugasKumpul', k.ani, { id: tg, jawab: { [pg.id]: String(opsiBenar), [isian.id]: ' jakarta. ', [uraian.id]: 'cahaya dan klorofil' } });
  assert.equal(kumpul.data.status, 'perlu_dinilai');
  assert.equal((await k.api('tugasKumpul', k.ani, { id: tg, jawab: {} })).kode, 'SUDAH');

  const hasil = (await k.api('tugasHasil', k.guru, { id: tg })).data;
  const baris = hasil.baris.find((b) => b.siswa === '1001');
  assert.equal(baris.status, 'perlu_dinilai');
  const nilai = await k.api('tugasNilai', k.guru, { pengerjaanId: baris.pengerjaanId, soalId: uraian.id, skor: 0.5 });
  assert.equal(nilai.data.status, 'selesai');
  assert.equal(nilai.data.nilai, 83.3);
  assert.equal(hasil.baris.find((b) => b.siswa === '1002').status, 'belum');

  env.jam.t += 2 * 3600000;
  assert.equal((await k.api('tugasMulai', k.budi, { id: tg })).kode, 'DITUTUP');
});

test('tugas: waktu pengerjaan habis menolak kumpul', async () => {
  const k = await siapkanKelas();
  const { env } = k.sistem;
  const paket = (await k.api('paketSimpan', k.guru, { judul: 'PR', soal: soalContoh.slice(0, 1) })).data.id;
  const tg = (await k.api('tugasBuat', k.guru, { paketId: paket, kelas: '7A', buka: new Date(env.jam.t - 1000).toISOString(), tutup: new Date(env.jam.t + 7200000).toISOString(), durasi: 10 })).data.id;
  await k.api('tugasMulai', k.ani, { id: tg });
  env.jam.t += 11 * 60000;
  assert.equal((await k.api('tugasKumpul', k.ani, { id: tg, jawab: {} })).kode, 'DITUTUP');
});

test('materi: terlihat hanya oleh kelas tujuan, berkas dibatasi', async () => {
  const k = await siapkanKelas();
  await k.api('materiSimpan', k.guru, { judul: 'Catatan', jenis: 'catatan', isi: 'Isi', kelas: ['7A'] });
  assert.equal((await k.api('materiSimpan', k.guru, { judul: 'T', jenis: 'tautan', isi: 'javascript:alert(1)', kelas: ['7A'] })).kode, 'MATERI');
  assert.equal((await k.api('materiDaftar', k.ani)).data.materi.length, 1);
  assert.equal((await k.api('materiDaftar', k.cici)).data.materi.length, 0);
  const b = (await k.api('berkasUnggah', k.guru, { nama: 'a.pdf', mime: 'application/pdf', base64: 'QUJD' })).data.id;
  await k.api('materiSimpan', k.guru, { judul: 'PDF', jenis: 'berkas', isi: b, kelas: ['7A'] });
  assert.equal((await k.api('berkasAmbil', k.ani, { id: b })).ok, true);
  assert.equal((await k.api('berkasAmbil', k.cici, { id: b })).kode, 'DILARANG');
});

test('kode operator: sekali pakai, kedaluwarsa, tidak terlihat guru', async () => {
  const k = await siapkanKelas();
  const { env } = k.sistem;
  assert.equal((await k.api('operatorBuatKode', k.guru, { jumlah: 2 })).kode, 'DILARANG');
  const dibuat = (await k.api('operatorBuatKode', k.admin.token, { jumlah: 2, jam: 1 })).data.kode;
  assert.equal(dibuat[0].kode.length, 8);
  assert.equal(JSON.stringify(env.tabel.kode_operator).includes(dibuat[0].kode), false);
  const tiket = (await k.api('kodeTiket', k.ani)).data.tiket;
  assert.equal(tiket.length, 2);
  const t = tiket.find((x) => x.id === dibuat[0].id);
  assert.equal(Kripto.hashIterasi(`${t.salt}:${dibuat[0].kode}`, t.iterasi), t.hash);
  assert.equal((await k.api('kodePakai', k.ani, { id: t.id, kode: 'SALAH123' })).kode, 'KODE');
  assert.equal((await k.api('kodePakai', k.ani, { id: t.id, kode: dibuat[0].kode.toLowerCase() })).ok, true);
  assert.equal((await k.api('kodePakai', k.budi, { id: t.id, kode: dibuat[0].kode })).kode, 'KODE');
  assert.equal((await k.api('kodeTiket', k.ani)).data.tiket.length, 1);
  env.jam.t += 2 * 3600000;
  assert.equal((await k.api('kodeTiket', k.ani)).data.tiket.length, 0);
});

test('denyut dan keluarkan jarak jauh', async () => {
  const k = await siapkanKelas();
  assert.equal((await k.api('denyut', k.ani)).data.keluar, false);
  await k.api('keluarkan', k.guru, { siswa: '1001' });
  assert.equal((await k.api('denyut', k.ani)).data.keluar, true);
  assert.equal((await k.api('denyut', k.ani)).data.keluar, false);
});

test('AI: tanpa kunci ditolak, kuota, parsing JSON, dan mati saat kuis', async () => {
  let panggilan = 0;
  const ambilUrl = (url) => {
    panggilan++;
    if (url.includes('wikipedia')) return { kode: 200, teks: JSON.stringify({ query: { pages: { 1: { title: 'Fotosintesis', fullurl: 'https://id.wikipedia.org/wiki/Fotosintesis', extract: 'Proses...', index: 1 } } } }) };
    const isi = '```json\n[{"jenis":"pg","teks":"Apa itu?","opsi":["a","b","c","d"],"kunci":2},{"jenis":"pg","teks":"rusak","opsi":["a"],"kunci":9}]\n```';
    return { kode: 200, teks: JSON.stringify({ choices: [{ message: { content: url.includes('x') ? isi : isi } }] }) };
  };
  const tanpa = await siapkanKelas();
  assert.equal((await tanpa.api('aiBuatSoal', tanpa.guru, { topik: 'x' })).kode, 'AI_BELUM');

  const k = await siapkanKelas({ ambilUrl, props: { OPENROUTER_KEY: 'k' } });
  const r = await k.api('aiBuatSoal', k.guru, { topik: 'Fotosintesis', jumlah: 5 });
  assert.equal(r.data.soal.length, 1);
  assert.equal(r.data.dibuang, 1);
  const sumber = await k.api('aiCariSumber', k.guru, { q: 'fotosintesis' });
  assert.equal(sumber.data.sumber[0].judul, 'Fotosintesis');

  const paket = (await k.api('paketSimpan', k.guru, { judul: 'L', soal: soalContoh.slice(0, 1) })).data.id;
  const kuis = (await k.api('kuisBuat', k.guru, { paketId: paket })).data;
  await k.api('kuisGabung', k.ani, { kode: kuis.kode });
  assert.equal((await k.api('aiTanya', k.ani, { pertanyaan: 'apa itu sel?' })).kode, 'AI_KUNCI');
  const bebas = await k.api('aiTanya', k.budi, { pertanyaan: 'apa itu sel?' });
  assert.equal(bebas.ok, true);

  for (let i = 0; i < 4; i++) await k.api('aiTanya', k.budi, { pertanyaan: 'lagi' });
  assert.equal((await k.api('aiTanya', k.budi, { pertanyaan: 'lagi' })).kode, 'AI_HABIS');
});

test('AI: 429 dari OpenRouter dipetakan ke pesan ramah', async () => {
  const k = await siapkanKelas({ ambilUrl: () => ({ kode: 429, teks: '' }), props: { OPENROUTER_KEY: 'k' } });
  assert.equal((await k.api('aiBuatSoal', k.guru, { topik: 'x' })).kode, 'AI_SIBUK');
});

test('AI: batas per menit', async () => {
  const k = await siapkanKelas({ ambilUrl: () => ({ kode: 200, teks: JSON.stringify({ choices: [{ message: { content: '[]' } }] }) }), props: { OPENROUTER_KEY: 'k' } });
  await k.api('pengaturanSimpan', k.admin.token, { nilai: { aiBatasMenit: 2, aiBatasGuru: 50 } });
  await k.api('aiBuatSoal', k.guru, { topik: 'x' });
  await k.api('aiBuatSoal', k.guru, { topik: 'x' });
  assert.equal((await k.api('aiBuatSoal', k.guru, { topik: 'x' })).kode, 'AI_SIBUK');
});

test('ringkasan per peran dan pesan galat gabung kuis', async () => {
  const k = await siapkanKelas();
  const paket = (await k.api('paketSimpan', k.guru, { judul: 'P', soal: soalContoh })).data.id;
  const kuis = (await k.api('kuisBuat', k.guru, { paketId: paket })).data;
  assert.match(kuis.kode, /^[1-9]\d{5}$/);
  const g = (await k.api('ringkasan', k.guru)).data;
  assert.equal(g.paket, 1);
  assert.equal(g.kuisAktif.kode, kuis.kode);
  const a = (await k.api('ringkasan', k.admin.token)).data;
  assert.equal(a.siswa, 3);
  assert.equal(a.guru, 1);
  assert.equal((await k.api('ringkasan', k.ani)).ok, true);
  const pendek = await k.api('kuisGabung', k.ani, { kode: '12' });
  assert.equal(pendek.kode, 'TIDAK_ADA');
  assert.match(pendek.galat, /6 angka/);
  const salah = await k.api('kuisGabung', k.ani, { kode: kuis.kode === '999999' ? '111111' : '999999' });
  assert.match(salah.galat, /belum terdaftar/);
  assert.equal((await k.api('kuisGabung', k.ani, { kode: ` ${kuis.kode} ` })).ok, true);
});

test('sesi harian: siswa dikunci keluar dari fitur saat sesi tutup, denyut memberi tahu', async () => {
  const k = await siapkanKelas();
  assert.equal((await k.api('denyut', k.ani, {})).data.sesi, true);
  assert.equal((await k.api('tugasDaftar', k.ani, {})).ok, true);
  assert.equal((await k.api('sesiTutup', k.ani, {})).kode, 'DILARANG');
  assert.equal((await k.api('sesiTutup', k.guru, {})).data.aktif, false);
  assert.equal((await k.api('denyut', k.ani, {})).data.sesi, false);
  const ditolak = await k.api('tugasDaftar', k.ani, {});
  assert.equal(ditolak.kode, 'SESI_TUTUP');
  assert.equal((await k.api('saya', k.ani, {})).data.konfig.sesi.aktif, false);
  assert.equal((await k.api('tugasDaftar', k.guru, {})).ok, true);
  const paket = (await k.api('paketSimpan', k.guru, { judul: 'P', soal: soalContoh })).data.id;
  await k.api('kuisBuat', k.guru, { paketId: paket });
  assert.equal((await k.api('denyut', k.ani, {})).data.sesi, true);
});
