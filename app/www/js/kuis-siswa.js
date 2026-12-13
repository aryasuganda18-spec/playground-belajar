import { el, ganti, formatSisa, toast } from './dom.js';
import { panggil } from './api.js';


const tunggu = (ms) => new Promise((r) => setTimeout(r, ms));
const daftarPeringkat = (isi, saya) => el('ol', { kelas: 'daftar peringkat' }, isi.map((x) => el('li', { kelas: saya && x.u === saya.u ? 'saya' : '' }, x.nama, el('b', {}, x.skor))));

export async function jalankanKuis(wadah, ctx, id, selesai) {
  localStorage.setItem('kuisAktif', id);
  const layar = el('div', { kelas: 'kuis-layar' });
  ganti(wadah, layar);
  let berhenti = false;
  let status = null;
  let terima = 0;
  let kunciGambar = '';
  let kirim = {};
  const teksWaktu = el('div', { kelas: 'waktu' });
  const isiBilah = el('div', {});

  function akhiri() {
    berhenti = true;
    clearInterval(pewaktu);
    localStorage.removeItem('kuisAktif');
    selesai();
  }

  async function jawab(nilai) {
    const indeks = status.indeks;
    kirim[indeks] = true;
    kunciGambar = '';
    gambar();
    try {
      await panggil('kuisJawab', { id, indeks, jawab: nilai }, { batas: 6000 });
    } catch (g) {
      if (g.kode === 'TERLAMBAT') toast(g.message, 'galat');
      else { kirim[indeks] = false; toast('Jawaban belum terkirim, coba lagi.', 'galat'); kunciGambar = ''; gambar(); }
    }
  }

  function sisaMs() { return Math.max(0, status.sisaMs - (performance.now() - terima)); }

  function gambar() {
    if (!status) return;
    const s = status;
    const kunci = `${s.fase}:${s.indeks}:${s.sudahJawab || kirim[s.indeks] || ''}`;
    if (kunci === kunciGambar) return;
    kunciGambar = kunci;
    const judul = el('div', { kelas: 'baris spasi' }, el('b', {}, s.judul), el('span', { kelas: 'lencana' }, `Skor ${s.skor}`));
    if (s.fase === 'lobi') {
      ganti(layar, judul, el('div', { kelas: 'kartu' }, el('h2', {}, 'Kamu sudah masuk!'), el('p', { kelas: 'redup' }, `Menunggu guru memulai kuis. ${s.jumlahPeserta} peserta di ruangan.`)));
    } else if (s.fase === 'soal') {
      const sudah = s.sudahJawab || kirim[s.indeks];
      const so = s.soal;
      let kontrol;
      if (sudah) kontrol = el('div', { kelas: 'kartu' }, el('h2', {}, 'Jawaban terkirim'), el('p', { kelas: 'redup' }, 'Peringkat muncul setelah semua teman selesai menjawab.'));
      else if (so.jenis === 'pg') kontrol = el('div', { kelas: 'opsi-kisi' }, so.opsi.map((o, n) => el('button', { kelas: 'opsi', onclick: () => jawab(String(o.i)) }, el('span', { kelas: 'opsi-huruf' }, 'ABCD'[n] || n + 1), el('span', {}, o.t))));
      else {
        const m = el('input', { placeholder: 'Ketik jawabanmu', autocomplete: 'off' });
        kontrol = el('form', { kelas: 'baris', onsubmit: (e) => { e.preventDefault(); if (m.value.trim()) jawab(m.value); } }, el('div', { style: 'flex:1' }, m), el('button', { kelas: 'tombol', type: 'submit' }, 'Kirim'));
      }
      ganti(layar, judul, el('div', { kelas: 'baris spasi redup kecil' }, `Soal ${s.indeks + 1} dari ${s.total}`), el('div', { kelas: 'bilah' }, isiBilah), teksWaktu, el('p', { kelas: 'soal-teks' }, so.teks), kontrol);
    } else if (s.fase === 'hasil_soal') {
      const h = s.hasil;
      const kunciTeks = h.jenis === 'pg' ? h.opsi[h.kunci] : [].concat(h.kunci).join(' / ');
      ganti(layar, judul,
        el('div', { kelas: 'kartu' },
          el('div', { kelas: 'ledakan ' + (h.benar ? '' : h.jawabanSaya === null ? 'netral' : 'salah') }, el('span', {}, h.benar ? 'BENAR!' : (h.jawabanSaya === null ? 'KOSONG' : 'YAH!'), h.benar ? el('small', {}, `+${h.poin}`) : null)),
          el('p', {}, h.teks), el('p', { kelas: 'redup' }, 'Jawaban benar: ', el('b', {}, kunciTeks)), h.pembahasan ? el('p', { kelas: 'redup' }, h.pembahasan) : null),
        el('div', { kelas: 'kartu' }, el('h3', {}, 'Peringkat sementara'), daftarPeringkat(h.top, h.saya), h.saya && !h.top.some((x) => x.u === h.saya.u) ? el('p', { kelas: 'redup' }, `Kamu di peringkat ${h.saya.rank} dengan ${h.saya.skor} poin.`) : null),
        el('p', { kelas: 'redup' }, 'Menunggu guru melanjutkan...'));
    } else {
      const h = s.hasil;
      ganti(layar, judul, el('div', { kelas: 'kartu' }, el('h2', {}, 'Kuis selesai'), h.saya ? el('p', {}, `Kamu peringkat ${h.saya.rank} dengan ${h.saya.skor} poin.`) : null, daftarPeringkat(h.top, h.saya)), el('button', { kelas: 'tombol', onclick: akhiri }, 'Selesai'));
    }
  }

  const pewaktu = setInterval(() => {
    if (!status || status.fase !== 'soal') return;
    const sisa = sisaMs();
    teksWaktu.textContent = formatSisa(sisa);
    teksWaktu.classList.toggle('genting', sisa > 0 && sisa <= 5000);
    isiBilah.style.width = `${Math.min(100, (sisa / (status.durasi * 1000)) * 100)}%`;
  }, 250);

  while (!berhenti) {
    try {
      status = await panggil('kuisStatus', { id }, { batas: 5000 });
      terima = performance.now();
      gambar();
    } catch (g) {
      if (g.kode === 'DILARANG' || g.kode === 'TIDAK_ADA') { toast('Kuis tidak tersedia lagi.', 'galat'); akhiri(); return; }
    }
    await tunggu(2000 + Math.random() * 800);
  }
}
