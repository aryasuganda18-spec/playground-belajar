import { el, ganti, kartu, medan, toast, jalankanForm, tanya } from './dom.js';
import { panggil } from './api.js';

export async function tabMateri(isi, ctx) {
  const [{ kelas }, { materi }] = await Promise.all([panggil('kelasDaftar'), panggil('materiDaftar')]);
  const judul = el('input', { placeholder: 'Judul materi' });
  const jenis = el('select', { onchange: ubah }, [['catatan', 'Catatan'], ['tautan', 'Tautan web']].map(([v, t]) => el('option', { value: v }, t)));
  const wadahIsi = el('div', {});
  const teks = el('textarea', { placeholder: 'Tulis catatan' });
  const url = el('input', { type: 'url', placeholder: 'https://...' });
  const pilihKelas = kelas.map((k) => ({ id: k.id, kotak: el('input', { type: 'checkbox', style: 'width:auto;min-height:0' }) }));
  const pesan = el('p', { kelas: 'galat' });
  const tombol = el('button', { kelas: 'tombol', type: 'submit' }, 'Simpan materi');

  function ubah() { ganti(wadahIsi, medan('Isi', { catatan: teks, tautan: url }[jenis.value])); }
  ubah();

  ganti(isi, el('div', { kelas: 'kisi' },
    kartu('Materi baru', el('form', { onsubmit: (e) => { e.preventDefault(); jalankanForm(tombol, pesan, async () => {
      const isiMateri = { catatan: teks.value, tautan: url.value }[jenis.value];
      await panggil('materiSimpan', { judul: judul.value, jenis: jenis.value, isi: isiMateri, kelas: pilihKelas.filter((p) => p.kotak.checked).map((p) => p.id) });
      toast('Materi tersimpan.', 'sukses');
      tabMateri(isi, ctx);
    }); } }, medan('Judul', judul), medan('Jenis', jenis), wadahIsi,
    el('p', { kelas: 'redup kecil' }, kelas.length ? 'Untuk kelas:' : 'Belum ada kelas. Tambahkan kelas di menu Siswa dulu.'), el('div', { kelas: 'baris', style: 'margin-bottom:.75rem' }, pilihKelas.map((p) => el('label', { kelas: 'baris' }, p.kotak, p.id))), tombol, pesan)),
    kartu('Materi saya', materi.length ? el('ul', { kelas: 'daftar' }, materi.map((m) => el('li', {}, el('div', {}, el('b', {}, m.judul), el('div', { kelas: 'redup kecil' }, `${m.jenis} · ${m.kelas.join(', ')}`)),
      el('button', { kelas: 'tombol bahaya kecil', onclick: async () => { if (await tanya(`Hapus materi "${m.judul}"?`)) { await panggil('materiHapus', { id: m.id }); tabMateri(isi, ctx); } } }, 'Hapus')))) : el('p', { kelas: 'redup' }, 'Belum ada materi.'))));
}
