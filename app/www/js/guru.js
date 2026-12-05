import { el, ganti, buatTab, kartu, kosong, toast } from './dom.js';
import { panggil } from './api.js';
import { ikon } from './ikon.js';
import { bukaBantuan } from './bantuan.js';
import { tabKuis } from './guru-kuis.js';
import { tabPaket } from './guru-paket.js';
import { tabTugas } from './guru-tugas.js';
import { tabMateri } from './guru-materi.js';
import { peramban } from './siswa.js';

export function mulaiGuru(wadah, ctx) {
  let nav;
  const pindah = (id) => nav.pindah(id);
  const sub = (judul, render) => (isi) => {
    const balik = () => nav.pindah('lainnya');
    const kepala = el('button', { kelas: 'kembali', onclick: balik }, ikon('kembali', 18), 'Lainnya');
    const badan = el('div', {});
    ganti(isi, kepala, badan);
    return render(badan, ctx);
  };
  nav = buatTab(wadah, [
    { id: 'beranda', label: 'Beranda', render: (i) => beranda(i, ctx, pindah) },
    { id: 'kuis', label: 'Kuis', ikon: 'kuis', render: (i) => tabKuis(i, ctx, pindah) },
    { id: 'paket', label: 'Soal', ikon: 'soal', render: (i) => tabPaket(i, ctx) },
    { id: 'tugas', label: 'Tugas', render: (i) => tabTugas(i, ctx) },
    { id: 'lainnya', label: 'Lainnya', render: (i) => lainnya(i, ctx, sub) }
  ]);
}

async function beranda(isi, ctx, pindah) {
  const r = await panggil('ringkasan');
  const aktif = r.kuisAktif;
  const langkahAwal = r.paket === 0;
  ganti(isi,
    el('h1', {}, `Halo, ${ctx.pengguna.nama.split(' ')[0]}`),
    aktif ? el('section', { kelas: 'kartu sorot' }, el('div', { kelas: 'redup kecil' }, 'Kuis sedang berjalan'), el('h2', {}, aktif.judul || 'Kuis live'),
      el('div', { kelas: 'kode-kecil' }, aktif.kode),
      el('button', { kelas: 'tombol', onclick: () => { localStorage.setItem('kuisGuruAktif', aktif.id); pindah('kuis'); } }, 'Lanjut ke kuis')) : null,
    el('section', { kelas: 'kartu' }, el('h2', {}, 'Mau ngapain hari ini?'),
      el('div', { kelas: 'aksi-besar' },
        aksiBesar('kuis', 'Mulai kuis live', langkahAwal ? 'Buat paket soal dulu' : 'Siswa ikut pakai kode 6 angka', () => pindah(langkahAwal ? 'paket' : 'kuis')),
        aksiBesar('soal', 'Buat soal', `${r.paket} paket tersimpan`, () => pindah('paket')),
        aksiBesar('tugas', 'Beri PR', `${r.tugas} tugas dibuat`, () => pindah('tugas')),
        aksiBesar('materi', 'Bagikan materi', `${r.materi} materi`, () => { localStorage.setItem('lainnyaBuka', 'materi'); pindah('lainnya'); }))),
    langkahAwal ? kosong('Mulai dari sini', 'Belum ada paket soal. Paket soal adalah kumpulan pertanyaan yang dipakai ulang untuk kuis live maupun PR.', el('button', { kelas: 'tombol', onclick: () => pindah('paket') }, 'Buat paket soal pertama')) : null,
    el('button', { kelas: 'tombol-teks', onclick: () => bukaBantuan('guru') }, 'Lihat cara memakai'));
}

export function aksiBesar(namaIkon, judul, ket, klik) {
  return el('button', { kelas: 'aksi', onclick: klik }, el('span', { kelas: 'aksi-ikon' }, ikon(namaIkon, 26)), el('b', {}, judul), el('span', { kelas: 'redup kecil' }, ket));
}

function lainnya(isi, ctx, sub) {
  const buka = localStorage.getItem('lainnyaBuka');
  const tampil = {
    materi: sub('Materi', tabMateri),
    peramban: sub('Peramban', peramban)
  };
  if (buka && tampil[buka]) { localStorage.removeItem('lainnyaBuka'); return tampil[buka](isi); }
  ganti(isi, el('h1', {}, 'Lainnya'), el('div', { kelas: 'aksi-besar' },
    aksiBesar('materi', 'Materi', 'PDF, tautan, catatan untuk kelas', () => tampil.materi(isi)),
    aksiBesar('peramban', 'Peramban', 'Cari di web, bookmark resmi', () => tampil.peramban(isi)),
    aksiBesar('bantuan', 'Cara memakai', 'Panduan singkat untuk guru', () => bukaBantuan('guru')),
    aksiBesar('lainnya', 'Keluar', 'Akhiri sesi di perangkat ini', ctx.keluar)));
}
