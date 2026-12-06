import { el, ganti, kartu, medan, formatSisa, toast, jalankanForm, kosong, langkah } from './dom.js';
import { panggil } from './api.js';
import { unduhXlsx } from './impor.js';

const tunggu = (ms) => new Promise((r) => setTimeout(r, ms));

export async function tabKuis(isi, ctx, pindah) {
  const aktifId = localStorage.getItem('kuisGuruAktif');
  if (aktifId) return tuanRumah(isi, ctx, aktifId);
  const [{ paket }, { kuis }] = await Promise.all([panggil('paketDaftar'), panggil('kuisDaftar')]);
  const pilih = el('select', {}, paket.map((p) => el('option', { value: p.id }, `${p.judul} (${p.jumlah} soal)`)));
  const durasi = el('select', {}, [[10, '10 detik'], [20, '20 detik (umum)'], [30, '30 detik'], [60, '1 menit'], [120, '2 menit']].map(([v, t]) => el('option', { value: v, selected: v === 20 }, t)));
  const pesan = el('p', { kelas: 'galat' });
  const tombol = el('button', { kelas: 'tombol besar', type: 'submit' }, 'Mulai kuis');
  ganti(isi, el('div', { kelas: 'kisi' },
    kartu('Kuis live baru', paket.length ? el('form', { onsubmit: (e) => { e.preventDefault(); jalankanForm(tombol, pesan, async () => {
      const h = await panggil('kuisBuat', { paketId: pilih.value, durasi: Number(durasi.value) });
      localStorage.setItem('kuisGuruAktif', h.id);
      tuanRumah(isi, ctx, h.id);
    }); } }, medan('Pakai paket soal', pilih), medan('Waktu menjawab tiap soal', durasi), tombol, pesan, el('p', { kelas: 'redup kecil' }, 'Setelah ditekan, muncul kode 6 angka untuk siswa. Kuis baru dimulai saat kamu menekan Mulai di ruang tunggu.')) : kosong('Belum ada paket soal', 'Kuis butuh paket soal lebih dulu.', el('button', { kelas: 'tombol', onclick: () => pindah('paket') }, 'Buat paket soal'))),
    kartu('Kuis terakhir', kuis.length ? el('ul', { kelas: 'daftar' }, kuis.slice(0, 8).map((k) => el('li', {}, el('div', {}, el('b', {}, k.judul || k.kode), el('div', { kelas: 'redup kecil' }, k.fase)),
      k.fase === 'selesai' ? el('button', { kelas: 'tombol sekunder kecil', onclick: () => ekspor(k.id) }, 'Ekspor nilai') : el('button', { kelas: 'tombol sekunder kecil', onclick: () => { localStorage.setItem('kuisGuruAktif', k.id); tuanRumah(isi, ctx, k.id); } }, 'Buka')))) : el('p', { kelas: 'redup' }, 'Belum ada kuis.'))));
}

async function ekspor(id) {
  const h = await panggil('kuisHasil', { id });
  await unduhXlsx(`nilai-${h.judul}.xlsx`, [['Peringkat', 'Nama', 'Skor'], ...h.peringkat.map((x) => [x.rank, x.nama, x.skor])]);
}

async function tuanRumah(isi, ctx, id) {
  let berhenti = false;
  const keluarMode = () => { berhenti = true; localStorage.removeItem('kuisGuruAktif'); tabKuis(isi, ctx); };
  const layar = el('div', {});
  ganti(isi, layar);
  let terakhir = null, terima = 0, kunciGambar = '';
  const waktu = el('div', { kelas: 'waktu' });

  const aksi = (nama) => async () => { try { await panggil(nama, { id }); kunciGambar = ''; } catch (g) { toast(g.message, 'galat'); } };

  function gambar() {
    const s = terakhir;
    const kunci = JSON.stringify([s.fase, s.indeks, s.peserta.map((p) => [p.u, p.terhubung, p.sudahJawab, p.skor, p.terkunci])]);
    if (kunci === kunciGambar) return;
    kunciGambar = kunci;
    const terhubung = s.peserta.filter((p) => p.terhubung).length;
    const menjawab = s.peserta.filter((p) => p.sudahJawab).length;
    const kontrol = {
      lobi: el('button', { kelas: 'tombol besar', disabled: !s.peserta.length, onclick: aksi('kuisMulai') }, 'Mulai kuis' + (s.peserta.length ? ` (${s.peserta.length} siswa)` : ' (menunggu siswa)')),
      soal: el('button', { kelas: 'tombol', onclick: aksi('kuisTutup') }, 'Tutup soal sekarang'),
      hasil_soal: el('button', { kelas: 'tombol', onclick: aksi('kuisLanjut') }, s.indeks + 1 >= s.total ? 'Selesaikan kuis' : 'Soal berikutnya'),
      selesai: el('button', { kelas: 'tombol', onclick: keluarMode }, 'Tutup')
    }[s.fase];
    const so = s.soal;
    ganti(layar,
      kartu(null, el('div', { kelas: 'baris spasi' }, el('b', {}, s.judul), el('span', { kelas: 'lencana' }, s.fase)), s.fase === 'lobi' ? el('div', {}, el('p', { kelas: 'redup', style: 'text-align:center' }, 'Tulis angka ini di papan tulis:'), el('div', { kelas: 'kode-besar' }, s.kode),
          langkah(['Siswa buka aplikasi, masuk, lihat Beranda.', 'Ketik 6 angka di atas pada kotak "Kode kuis".', 'Nama mereka muncul di daftar bawah. Tekan Mulai kalau sudah lengkap.'])) : null,
        s.fase === 'soal' ? waktu : null, kontrol),
      so && s.fase !== 'lobi' && s.fase !== 'selesai' ? kartu(`Soal ${s.indeks + 1} dari ${s.total}`, el('p', { kelas: 'soal-teks' }, so.teks),
        so.jenis === 'pg' ? el('ol', { type: 'A' }, so.opsi.map((o, i) => el('li', { kelas: i === so.kunci ? 'sukses' : '' }, o))) : el('p', { kelas: 'sukses' }, 'Kunci: ' + [].concat(so.kunci).join(' / ')),
        s.fase === 'soal' ? el('p', { kelas: 'redup' }, `${menjawab} dari ${terhubung} siswa terhubung sudah menjawab.`) : null) : null,
      s.fase === 'selesai' ? kartu('Peringkat akhir', el('ol', { kelas: 'daftar peringkat' }, (s.akhir || []).map((x) => el('li', {}, x.nama, el('b', {}, x.skor)))), el('button', { kelas: 'tombol sekunder', onclick: () => ekspor(id) }, 'Ekspor nilai (Excel)')) : null,
      kartu(`Peserta (${terhubung}/${s.peserta.length} terhubung)`, s.peserta.length ? el('ul', { kelas: 'daftar' }, s.peserta.map((p) => el('li', {}, el('span', {}, p.nama, ' ', el('span', { kelas: `lencana ${p.terhubung ? 'ok' : 'waspada'}` }, p.terhubung ? (p.sudahJawab ? 'sudah jawab' : 'terhubung') : 'terputus'), p.terhubung && !p.terkunci ? el('span', { kelas: 'lencana waspada' }, 'kunci lepas') : null),
        el('span', { kelas: 'baris' }, el('b', {}, p.skor), el('button', { kelas: 'tombol-teks', onclick: () => panggil('keluarkan', { siswa: p.u }).then(() => toast(`${p.nama} dikeluarkan.`, 'sukses')) }, 'Keluarkan'))))) : el('p', { kelas: 'redup' }, 'Belum ada yang masuk. Pastikan siswa mengetik kode di atas.')));
  }

  const pewaktu = setInterval(() => {
    if (berhenti) { clearInterval(pewaktu); return; }
    if (terakhir?.fase === 'soal') waktu.textContent = formatSisa(Math.max(0, terakhir.sisaMs - (performance.now() - terima)));
  }, 250);

  while (!berhenti && isi.isConnected) {
    try { terakhir = await panggil('kuisPantau', { id }, { batas: 8000 }); terima = performance.now(); gambar(); } catch (g) { if (g.kode === 'TIDAK_ADA' || g.kode === 'DILARANG') { keluarMode(); return; } }
    await tunggu(2000 + Math.random() * 500);
  }
  clearInterval(pewaktu);
}
