import { el, ganti, buatTab, kartu, kosong, toast, tanya, jam, medan, modal } from './dom.js';
import { panggil } from './api.js';
import { ikon } from './ikon.js';
import { bukaBantuan } from './bantuan.js';
import { tabKuis } from './guru-kuis.js';
import { tabPaket } from './guru-paket.js';
import { tabTugas } from './guru-tugas.js';
import { tabMateri } from './guru-materi.js';
import { peramban } from './siswa.js';
import { tabPengguna } from './pengguna.js';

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
    kartuKunci(ctx),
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

// Kunci kelas: guru berganti kelas tiap mapel, jadi semua guru bisa mengunci/membuka kelas mana pun.
export function kartuKunci(ctx) {
  const admin = ctx.pengguna.peran === 'admin';
  const wadah = el('section', { kelas: 'kartu' }, el('p', { kelas: 'redup' }, 'Memuat kelas...'));
  let data = null;
  const jalan = async (fn, ok) => { try { await fn(); if (ok) toast(ok, 'sukses'); await muat(); } catch (g) { toast(g.message, 'galat'); } };
  const muat = async () => { try { data = await panggil('kunciRingkas'); gambar(); } catch (g) { if (!data) ganti(wadah, el('p', { kelas: 'galat' }, g.message)); } };
  const akhir = (ms) => jam(new Date(ms).toISOString());

  function dialogKunci(k) {
    const mapel = el('input', { value: localStorage.getItem('mapelTerakhir') || '', placeholder: 'Mata pelajaran, mis. Matematika' });
    const menit = el('select', {}, [[40, '40 menit'], [60, '60 menit'], [80, '80 menit'], [120, '2 jam'], [240, '4 jam']].map(([v, t]) => el('option', { value: v, selected: v === 60 }, t)));
    const ok = el('button', { type: 'button', kelas: 'tombol', onclick: () => { tutup(); localStorage.setItem('mapelTerakhir', mapel.value.trim()); jalan(() => panggil('kunciPasang', { kelas: k.kelas, mapel: mapel.value, menit: Number(menit.value) }), `Kelas ${k.kelas} dikunci.`); } }, 'Kunci kelas');
    const tutup = modal(`Kunci kelas ${k.kelas}`, el('div', {}, medan('Mata pelajaran', mapel), medan('Berlaku selama', menit),
      el('p', { kelas: 'redup kecil' }, 'Siswa yang sedang berada di halaman siswa terkunci dalam beberapa detik. Siswa yang masuk setelahnya ikut terkunci. Kunci berakhir otomatis saat waktu habis atau saat Anda membukanya.')), [ok]);
  }
  async function kunci(k) {
    if (k.kunci && k.kunci.guru !== ctx.pengguna.nama && !(await tanya(`Kelas ${k.kelas} sedang dikunci ${k.kunci.guru}${k.kunci.mapel ? ' (' + k.kunci.mapel + ')' : ''}. Ambil alih kunci ini?`))) return;
    dialogKunci(k);
  }
  const buka = async (k) => { if (await tanya(`Buka kunci kelas ${k.kelas}? HP siswa langsung terbuka.`)) jalan(() => panggil('kunciLepas', { kelas: k.kelas }), `Kelas ${k.kelas} dibuka.`); };

  async function lihatSiswa(k) {
    try {
      const { siswa } = await panggil('kunciHadir', { kelas: k.kelas });
      const hadir = siswa.filter((x) => x.hadir), belum = siswa.filter((x) => !x.hadir);
      const baris = (x) => el('li', {}, el('span', {}, x.nama), x.hadir ? el('span', { kelas: 'lencana ' + (x.terkunci ? 'ok' : 'waspada') }, x.terkunci ? 'terkunci' : 'belum terkunci') : null);
      modal(`Kelas ${k.kelas}`, el('div', {}, el('h3', {}, `Di halaman siswa (${hadir.length})`), hadir.length ? el('ul', { kelas: 'daftar' }, hadir.map(baris)) : el('p', { kelas: 'redup' }, 'Belum ada.'),
        el('h3', { style: 'margin-top:1rem' }, `Belum masuk (${belum.length})`), belum.length ? el('p', { kelas: 'redup' }, belum.map((x) => x.nama).join(', ')) : el('p', { kelas: 'redup' }, 'Semua sudah masuk.')));
    } catch (g) { toast(g.message, 'galat'); }
  }

  function gambar() {
    const total = data.kelas.reduce((n, k) => n + Number(k.hadir), 0);
    const baris = (k) => {
      const x = k.kunci;
      return el('li', {},
        el('div', {}, el('b', {}, k.kelas), ' ', el('span', { kelas: 'lencana ' + (x ? 'waspada' : 'ok') }, x ? 'Terkunci' : 'Bebas'),
          el('div', { kelas: 'redup kecil' }, x ? `${x.guru}${x.mapel ? ' · ' + x.mapel : ''} · sampai ${akhir(x.berakhir)}` : 'Tidak dikunci'),
          el('div', { kelas: 'redup kecil' }, `${k.hadir} di halaman siswa${x ? `, ${k.terkunci} sudah terkunci` : ''} · dari ${k.siswa} siswa`)),
        el('div', { kelas: 'baris' },
          el('button', { type: 'button', kelas: 'tombol-teks', onclick: () => lihatSiswa(k) }, 'Lihat siswa'),
          x ? el('button', { type: 'button', kelas: 'tombol bahaya kecil', onclick: () => buka(k) }, 'Buka kunci') : null,
          el('button', { type: 'button', kelas: x ? 'tombol sekunder kecil' : 'tombol kecil', onclick: () => kunci(k) }, x ? 'Ambil alih' : 'Kunci')));
    };
    ganti(wadah, el('div', { kelas: 'baris spasi' }, el('h2', {}, 'Kunci kelas'), el('span', { kelas: 'lencana' }, `${total} siswa di halaman siswa`)),
      el('p', { kelas: 'redup' }, 'Tekan Kunci saat mulai mengajar dan Buka kunci saat selesai. Hanya siswa yang sedang berada di halaman siswa yang terkunci. Kunci berakhir sendiri bila lupa dibuka.'),
      admin ? el('div', { kelas: 'baris', style: 'margin-bottom:.75rem' },
        el('button', { type: 'button', kelas: 'tombol sekunder kecil', onclick: async () => { if (await tanya('Kunci semua kelas selama 60 menit?')) jalan(() => panggil('kunciSemua', { menit: 60 }), 'Semua kelas dikunci.'); } }, 'Kunci semua kelas'),
        el('button', { type: 'button', kelas: 'tombol sekunder kecil', onclick: async () => { if (await tanya('Buka kunci semua kelas?')) jalan(() => panggil('kunciLepasSemua'), 'Semua kelas dibuka.'); } }, 'Buka semua')) : null,
      data.kelas.length ? el('ul', { kelas: 'daftar' }, data.kelas.map(baris)) : el('p', { kelas: 'redup' }, 'Belum ada kelas. Minta admin menambahkannya di menu Kelas.'));
  }

  muat();
  const pewaktu = setInterval(() => { if (!wadah.isConnected) { clearInterval(pewaktu); return; } muat(); }, 4000);
  return wadah;
}

export function aksiBesar(namaIkon, judul, ket, klik) {
  return el('button', { kelas: 'aksi', onclick: klik }, el('span', { kelas: 'aksi-ikon' }, ikon(namaIkon, 26)), el('b', {}, judul), el('span', { kelas: 'redup kecil' }, ket));
}

function lainnya(isi, ctx, sub) {
  const buka = localStorage.getItem('lainnyaBuka');
  const tampil = {
    materi: sub('Materi', tabMateri),
    peramban: sub('Peramban', peramban),
    siswa: sub('Siswa', tabPengguna)
  };
  if (buka && tampil[buka]) { localStorage.removeItem('lainnyaBuka'); return tampil[buka](isi); }
  ganti(isi, el('h1', {}, 'Lainnya'), el('div', { kelas: 'aksi-besar' },
    aksiBesar('materi', 'Materi', 'PDF, tautan, catatan untuk kelas', () => tampil.materi(isi)),
    aksiBesar('pengguna', 'Siswa', 'Buat akun, reset PIN, impor', () => tampil.siswa(isi)),
    aksiBesar('peramban', 'Peramban', 'Cari di web, bookmark resmi', () => tampil.peramban(isi)),
    aksiBesar('bantuan', 'Cara memakai', 'Panduan singkat untuk guru', () => bukaBantuan('guru')),
    aksiBesar('lainnya', 'Keluar', 'Akhiri sesi di perangkat ini', ctx.keluar)));
}
