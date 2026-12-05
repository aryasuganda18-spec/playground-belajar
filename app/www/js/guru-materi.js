import { el, ganti, kartu, medan, toast, jalankanForm, tanya } from './dom.js';
import { panggil } from './api.js';

function keBase64(file) {
  return new Promise((ok, gagal) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(',')[1]);
    r.onerror = () => gagal(new Error('Berkas tidak terbaca.'));
    r.readAsDataURL(file);
  });
}

export async function tabMateri(isi, ctx) {
  const [{ kelas }, { materi }] = await Promise.all([panggil('kelasDaftar'), panggil('materiDaftar')]);
  const judul = el('input', { placeholder: 'Judul materi' });
  const jenis = el('select', { onchange: ubah }, [['catatan', 'Catatan'], ['tautan', 'Tautan web'], ['berkas', 'Berkas (PDF/gambar/dokumen, maks ±8 MB)']].map(([v, t]) => el('option', { value: v }, t)));
  const wadahIsi = el('div', {});
  const teks = el('textarea', { placeholder: 'Tulis catatan' });
  const url = el('input', { type: 'url', placeholder: 'https://...' });
  const berkas = el('input', { type: 'file' });
  const pilihKelas = kelas.map((k) => ({ id: k.id, kotak: el('input', { type: 'checkbox', style: 'width:auto;min-height:0' }) }));
  const pesan = el('p', { kelas: 'galat' });
  const tombol = el('button', { kelas: 'tombol', type: 'submit' }, 'Simpan materi');

  function ubah() { ganti(wadahIsi, medan('Isi', { catatan: teks, tautan: url, berkas }[jenis.value])); }
  ubah();

  ganti(isi, el('div', { kelas: 'kisi' },
    kartu('Materi baru', el('form', { onsubmit: (e) => { e.preventDefault(); jalankanForm(tombol, pesan, async () => {
      let isiMateri = { catatan: teks.value, tautan: url.value }[jenis.value];
      if (jenis.value === 'berkas') {
        const f = berkas.files[0];
        if (!f) throw new Error('Pilih berkas dulu.');
        isiMateri = (await panggil('berkasUnggah', { nama: f.name, mime: f.type, base64: await keBase64(f) }, { batas: 120000 })).id;
      }
      await panggil('materiSimpan', { judul: judul.value, jenis: jenis.value, isi: isiMateri, kelas: pilihKelas.filter((p) => p.kotak.checked).map((p) => p.id) });
      toast('Materi tersimpan.', 'sukses');
      tabMateri(isi, ctx);
    }); } }, medan('Judul', judul), medan('Jenis', jenis), wadahIsi,
    el('p', { kelas: 'redup kecil' }, 'Untuk kelas:'), el('div', { kelas: 'baris', style: 'margin-bottom:.75rem' }, pilihKelas.map((p) => el('label', { kelas: 'baris' }, p.kotak, p.id))), tombol, pesan)),
    kartu('Materi saya', materi.length ? el('ul', { kelas: 'daftar' }, materi.map((m) => el('li', {}, el('div', {}, el('b', {}, m.judul), el('div', { kelas: 'redup kecil' }, `${m.jenis} · ${m.kelas.join(', ')}`)),
      el('button', { kelas: 'tombol bahaya kecil', onclick: async () => { if (await tanya(`Hapus materi "${m.judul}"?`)) { await panggil('materiHapus', { id: m.id }); tabMateri(isi, ctx); } } }, 'Hapus')))) : el('p', { kelas: 'redup' }, 'Belum ada materi.'))));
}
