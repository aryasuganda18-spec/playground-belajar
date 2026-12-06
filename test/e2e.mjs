import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import { jalankanMock } from './mock-server.js';

const { server, sistem, port } = await jalankanMock(0);
const dasar = `http://127.0.0.1:${port}`;
const api = (aksi, token, data) => sistem.inti.tangani({ aksi, token, data });
const tunggu = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync('/tmp/e2e', { recursive: true });

const admin = api('masuk', null, { id: 'admin', pin: sistem.adminPin }).data;
api('penggunaImpor', admin.token, { baris: [
  { id: 'guru1', nama: 'Bu Guru', peran: 'guru', pin: '111111' },
  { id: '1001', nama: 'Ani', peran: 'siswa', kelas: '7A', pin: '222222' },
  { id: '1002', nama: 'Budi', peran: 'siswa', kelas: '7A', pin: '333333' }
] });
const kodeOperator = api('operatorBuatKode', admin.token, { jumlah: 1 }).data.kode[0].kode;

const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-gpu'] });
let lulus = 0;
const cek = (nama, kondisi) => { if (!kondisi) throw new Error('GAGAL: ' + nama); lulus++; console.log('ok  ' + nama); };

async function halaman(nama, lebar = 400) {
  const ctx = await browser.createBrowserContext();
  const p = await ctx.newPage();
  await p.setViewport({ width: lebar, height: 800, deviceScaleFactor: 1 });
  p.on('pageerror', (e) => { console.log(`[${nama}] pageerror`, e.message); throw e; });
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) console.log(`[${nama}] console.error`, m.text()); });
  p.on('dialog', (d) => d.accept());
  await p.goto(dasar + '/');
  await p.evaluate((u) => { localStorage.setItem('urlServer', u + '/api'); localStorage.setItem('denyutMs', '1000'); }, dasar);
  await p.reload();
  return p;
}
const teksAda = (p, t, ms = 8000) => p.waitForFunction((x) => document.body.innerText.includes(x), { timeout: ms }, t);
const klikTeks = async (p, t, selektor = 'button') => {
  await p.waitForFunction((x, s) => [...document.querySelectorAll(s)].some((b) => b.innerText.trim() === x && !b.disabled), { timeout: 8000 }, t, selektor);
  await p.evaluate((x, s) => [...document.querySelectorAll(s)].find((b) => b.innerText.trim() === x && !b.disabled).click(), t, selektor);
};
async function masuk(p, id, pin) {
  await p.waitForSelector('form input');
  const kolom = await p.$$('form input');
  await kolom[0].type(id); await kolom[1].type(pin);
  await klikTeks(p, 'Masuk');
  await teksAda(p, 'Keluar');
}

try {
  const guru = await halaman('guru', 900);
  await masuk(guru, 'guru1', '111111');
  await klikTeks(guru, 'Soal', 'nav button');
  await klikTeks(guru, 'Paket baru');
  await guru.type('input[placeholder="Judul paket"]', 'Uji Live');
  const areas = await guru.$$('textarea[placeholder="Teks soal"]');
  await areas[0].type('Berapa 2 + 2?');
  const opsi = await guru.$$('input[placeholder^="Opsi"]');
  for (const [i, t] of ['3', '4', '5', '6'].entries()) await opsi[i].type(t);
  await (await guru.$$('input[type=radio]'))[1].click();
  await klikTeks(guru, '+ Soal');
  await guru.evaluate(() => { const s = document.querySelectorAll('.soal-editor select')[1]; s.value = 'isian'; s.dispatchEvent(new Event('change')); });
  const areas2 = await guru.$$('textarea[placeholder="Teks soal"]');
  await areas2[1].type('Ibu kota Indonesia?');
  await guru.evaluate(() => {
    const l = [...document.querySelectorAll('label.medan')].find((x) => x.innerText.includes('Jawaban yang diterima'));
    const i = l.querySelector('input');
    i.value = 'Jakarta';
    i.dispatchEvent(new Event('input'));
  });
  await guru.screenshot({ path: '/tmp/e2e/guru-editor.png', fullPage: true });
  await klikTeks(guru, 'Simpan paket');
  await teksAda(guru, 'Uji Live');
  cek('guru membuat paket lewat UI', true);

  await klikTeks(guru, 'Kuis', 'nav button');
  await guru.waitForSelector('select');
  await klikTeks(guru, 'Mulai kuis');
  await guru.waitForSelector('.kode-besar');
  const kode = await guru.$eval('.kode-besar', (e) => e.innerText);
  cek('kode kuis 6 angka', /^\d{6}$/.test(kode));

  const ani = await halaman('ani');
  const budi = await halaman('budi');
  await masuk(ani, '1001', '222222');
  await masuk(budi, '1002', '333333');
  for (const p of [ani, budi]) {
    await p.waitForSelector('.kode-input');
    await p.type('.kode-input', kode);
    await teksAda(p, 'Kamu sudah masuk');
  }
  cek('dua siswa bergabung ke lobi', true);
  await teksAda(guru, 'Budi');
  await ani.screenshot({ path: '/tmp/e2e/ani-lobi.png' });
  await klikTeks(guru, 'Mulai kuis (2 siswa)');

  await ani.waitForSelector('.opsi');
  await budi.waitForSelector('.opsi');
  await klikTeks(ani, '4', '.opsi');
  await teksAda(ani, 'Jawaban terkirim');
  await tunggu(3500);
  cek('peringkat tidak muncul sebelum semua menjawab', !(await ani.evaluate(() => document.body.innerText.includes('Peringkat sementara'))));
  await klikTeks(budi, '3', '.opsi');
  await teksAda(ani, 'Peringkat sementara', 8000);
  cek('peringkat muncul setelah semua menjawab', true);
  cek('jawaban benar ditandai', await ani.evaluate(() => /Benar! \+\d+/.test(document.body.innerText)));
  await budi.screenshot({ path: '/tmp/e2e/budi-hasil.png' });
  await klikTeks(guru, 'Soal berikutnya');
  await ani.waitForSelector('input[placeholder="Ketik jawabanmu"]');
  await ani.type('input[placeholder="Ketik jawabanmu"]', ' jakarta ');
  await klikTeks(ani, 'Kirim');

  const cdp = await budi.createCDPSession();
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
  await teksAda(budi, 'Koneksi terputus', 12000);
  cek('perangkat terkunci saat koneksi putus', true);
  await budi.screenshot({ path: '/tmp/e2e/budi-putus.png' });
  await klikTeks(budi, 'Masukkan kode rahasia');
  await budi.type('#penutup input', 'SALAHSALAH');
  await klikTeks(budi, 'Buka kunci dan keluar akun', '#penutup button');
  await teksAda(budi, 'Kode salah');
  cek('kode operator salah ditolak (luring)', true);
  await budi.$eval('#penutup input', (i) => { i.value = ''; });
  await budi.type('#penutup input', kodeOperator.toLowerCase());
  await klikTeks(budi, 'Buka kunci dan keluar akun', '#penutup button');
  await teksAda(budi, 'Atur alamat server');
  cek('kode operator benar melepas kunci dan logout paksa', true);
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  await tunggu(1800);
  await budi.evaluate(() => import('./js/kunci.js').then((m) => m.kirimKodeTertunda()));
  await tunggu(500);
  const terpakai = sistem.env.tabel.kode_operator[0].dipakai_oleh;
  cek('kode dihanguskan di server setelah online', terpakai === '1002');

  await teksAda(ani, 'Peringkat sementara', 30000);
  cek('soal ditutup tanpa menunggu siswa yang putus', true);
  await klikTeks(guru, 'Selesaikan kuis');
  await teksAda(ani, 'Kuis selesai');
  await ani.screenshot({ path: '/tmp/e2e/ani-selesai.png' });
  await klikTeks(ani, 'Selesai');
  await teksAda(ani, 'Ikut kuis live');
  cek('kunci terbuka setelah kuis selesai', !(await ani.evaluate(() => document.getElementById('penutup').innerHTML.length)));

  const paketId = sistem.env.tabel.paket[0].id;
  const tg = api('tugasBuat', api('masuk', null, { id: 'guru1', pin: '111111' }).data.token, { paketId, kelas: '7A', buka: new Date(Date.now() - 1000).toISOString(), tutup: new Date(Date.now() + 3600000).toISOString(), durasi: 20 });
  cek('tugas dibuat', tg.ok);
  await ani.reload();
  await klikTeks(ani, 'Mulai');
  await ani.waitForSelector('.soal-teks');
  await ani.evaluate(() => {
    const kartu = [...document.querySelectorAll('section.kartu')];
    for (const k of kartu) {
      const r = [...k.querySelectorAll('label')].find((l) => l.innerText.trim() === '4');
      if (r) r.querySelector('input').click();
      const t = k.querySelector('input:not([type=radio])');
      if (t) { t.value = 'Jakarta'; t.dispatchEvent(new Event('input')); }
    }
  });
  await ani.screenshot({ path: '/tmp/e2e/ani-tugas.png', fullPage: true });
  await klikTeks(ani, 'Kumpulkan');
  await klikTeks(ani, 'Ya');
  await teksAda(ani, 'Nilai kamu: 100');
  cek('tugas mandiri dinilai otomatis', true);
  await ani.reload(); await teksAda(ani, 'Ikut kuis live'); await ani.screenshot({ path: '/tmp/e2e/ani-beranda.png' });
  await klikTeks(guru, 'Beranda', 'nav button'); await teksAda(guru, 'Mau ngapain'); await guru.screenshot({ path: '/tmp/e2e/guru-beranda.png' });

  const ai = await guru.evaluate(() => 1);
  // tombol keluar siswa wajib kode rahasia
  await klikTeks(ani, 'Keluar');
  await teksAda(ani, 'Keluar dari akun dan buka kunci');
  await ani.type('#penutup input', 'salah banget');
  await klikTeks(ani, 'Buka kunci dan keluar akun', '#penutup button');
  await teksAda(ani, 'Kode salah');
  cek('kode rahasia salah ditolak', true);
  await ani.click('#penutup input', { clickCount: 3 });
  await ani.type('#penutup input', 'SMP Sains 5500');
  await klikTeks(ani, 'Buka kunci dan keluar akun', '#penutup button');
  await teksAda(ani, 'NIS / ID pengguna');
  cek('kode rahasia benar membuka kunci dan keluar', true);
  // tombol kembali memunculkan popup
  await masuk(ani, '1001', '222222');
  await ani.evaluate(() => history.back());
  await teksAda(ani, 'Keluar dari akun dan buka kunci');
  cek('tombol kembali memunculkan popup kode', true);
  await ani.screenshot({ path: '/tmp/e2e/ani-popup-keluar.png' });
  // guru menutup sesi: siswa keluar otomatis
  await klikTeks(ani, 'Batal', '#penutup button');
  const tokenGuru = api('masuk', null, { id: 'guru1', pin: '111111' }).data.token;
  api('sesiTutup', tokenGuru, {});
  await teksAda(ani, 'NIS / ID pengguna', 15000);
  cek('sesi ditutup guru: siswa keluar otomatis', true);
  await masuk(ani, '1001', '222222');
  await teksAda(ani, 'Sesi belajar belum dibuka');
  cek('login saat sesi tutup: tidak ada fitur, tidak terkunci', true);
  console.log(`\nSemua ${lulus} pemeriksaan lulus.`);
} catch (e) {
  console.error('\n' + e.message);
  process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}
