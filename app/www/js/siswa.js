import { el, ganti, buatTab, kartu, medan, toast, jalankanForm, tanggalJam } from './dom.js';
import { panggil } from './api.js';
import { jalankanKuis } from './kuis-siswa.js';
import { kerjakanTugas } from './tugas-siswa.js';
import { bukaMateri } from './materi-baca.js';
import { bukaPeramban } from './peramban.js';
import { muatTiket } from './kunci.js';

const labelStatus = { belum: 'Belum', berjalan: 'Sedang dikerjakan', selesai: 'Selesai', perlu_dinilai: 'Menunggu nilai' };

export function mulaiSiswa(wadah, ctx) {
  muatTiket();
  const kembali = () => mulaiSiswa(wadah, ctx);
  const awal = localStorage.getItem('kuisAktif');
  if (awal) {
    jalankanKuis(wadah, ctx, awal, kembali);
    return;
  }

  buatTab(wadah, [
    { id: 'beranda', label: 'Beranda', render: (isi) => beranda(isi, wadah, ctx, kembali) },
    { id: 'peramban', label: 'Peramban', render: (isi) => peramban(isi, ctx) },
    { id: 'ai', label: 'Tanya AI', render: (isi) => tanyaAi(isi, ctx) }
  ]);
}

async function beranda(isi, wadah, ctx, kembali) {
  const kode = el('input', { inputMode: 'numeric', maxLength: 6, placeholder: '6 angka', autocomplete: 'off' });
  const pesan = el('p', { kelas: 'galat' });
  const tombol = el('button', { kelas: 'tombol', type: 'submit' }, 'Gabung');
  const [tugas, materi] = await Promise.all([panggil('tugasDaftar'), panggil('materiDaftar')]);

  ganti(isi, el('div', { kelas: 'kisi' },
    kartu('Gabung kuis live', el('form', {
      onsubmit: (e) => {
        e.preventDefault();
        jalankanForm(tombol, pesan, async () => {
          const h = await panggil('kuisGabung', { kode: kode.value });
          jalankanKuis(wadah, ctx, h.id, kembali);
        });
      }
    }, medan('Kode dari guru', kode), tombol, pesan)),
    kartu('Tugas', tugas.tugas.length ? el('ul', { kelas: 'daftar' }, tugas.tugas.map((t) => {
      const buka = Date.now() >= Date.parse(t.buka) && Date.now() <= Date.parse(t.tutup);
      return el('li', {}, el('div', {}, el('b', {}, t.judul), el('div', { kelas: 'redup kecil' }, `Tutup ${tanggalJam(t.tutup)} · ${t.durasi} menit`), el('span', { kelas: 'lencana' }, labelStatus[t.status] + (t.nilai !== null ? ` · ${t.nilai}` : ''))),
        ['belum', 'berjalan'].includes(t.status) ? el('button', { kelas: 'tombol kecil', disabled: !buka, onclick: () => kerjakanTugas(wadah, ctx, t, kembali).catch((g) => toast(g.message, 'galat')) }, t.status === 'berjalan' ? 'Lanjutkan' : 'Mulai') : null);
    })) : el('p', { kelas: 'redup' }, 'Belum ada tugas.')),
    kartu('Materi', materi.materi.length ? el('ul', { kelas: 'daftar' }, materi.materi.map((m) => el('li', {}, el('div', {}, el('b', {}, m.judul), el('div', { kelas: 'redup kecil' }, m.jenis)), el('button', { kelas: 'tombol sekunder kecil', onclick: () => bukaMateri(m, ctx) }, 'Buka')))) : el('p', { kelas: 'redup' }, 'Belum ada materi untuk kelasmu.'))));
}

export function peramban(isi, ctx) {
  const q = el('input', { placeholder: 'Cari atau ketik alamat situs', autocomplete: 'off' });
  ganti(isi, kartu('Peramban belajar',
    el('p', { kelas: 'redup' }, 'Pencarian memakai SafeSearch. Situs game dan media sosial diblokir.'),
    el('form', { kelas: 'baris', onsubmit: (e) => { e.preventDefault(); bukaPeramban(ctx.konfig, q.value); } }, el('div', { style: 'flex:1' }, q), el('button', { kelas: 'tombol', type: 'submit' }, 'Buka')),
    el('h3', { style: 'margin-top:1rem' }, 'Situs belajar'),
    el('div', { kelas: 'baris' }, ctx.konfig.bookmark.map((b) => el('button', { kelas: 'tombol sekunder kecil', onclick: () => bukaPeramban(ctx.konfig, b.url) }, b.nama)))));
}

function tanyaAi(isi, ctx) {
  if (!ctx.konfig.ai.siswa) { ganti(isi, kartu('Tanya AI', el('p', { kelas: 'redup' }, 'AI belum diaktifkan oleh sekolah.'))); return; }
  const q = el('textarea', { placeholder: 'Tanya tentang pelajaran. AI memberi petunjuk, bukan jawaban soal.', maxLength: 500 });
  const hasil = el('div', { kelas: 'catatan' });
  const pesan = el('p', { kelas: 'galat' });
  const tombol = el('button', { kelas: 'tombol', type: 'submit' }, 'Tanya');
  ganti(isi, kartu('Tanya AI', el('form', {
    onsubmit: (e) => {
      e.preventDefault();
      jalankanForm(tombol, pesan, async () => { hasil.textContent = (await panggil('aiTanya', { pertanyaan: q.value }, { batas: 60000 })).jawaban; });
    }
  }, q, tombol, pesan), hasil, el('p', { kelas: 'redup kecil' }, 'AI dimatikan selama kuis live. Kuota harian terbatas.')));
}
