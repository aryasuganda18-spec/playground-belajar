import { el, ganti, kartu, medan, toast, jalankanForm, tanya, modal } from './dom.js';
import { panggil } from './api.js';

export async function tabKelas(isi) {
  const [{ kelas }, { pengguna }] = await Promise.all([panggil('kelasSemua'), panggil('penggunaDaftar')]);
  const guru = pengguna.filter((p) => p.peran === 'guru');
  const muat = () => tabKelas(isi);
  const nama = el('input', { placeholder: 'Nama kelas, misalnya 7A' });
  const pesan = el('p', { kelas: 'galat' });
  const tambah = el('button', { kelas: 'tombol', type: 'submit' }, 'Tambah kelas');
  const coba = async (fn, ok) => { try { await fn(); toast(ok, 'sukses'); muat(); } catch (g) { toast(g.message, 'galat'); } };

  const ubahNama = (k) => {
    const n = el('input', { value: k.nama });
    const simpan = el('button', { kelas: 'tombol', onclick: () => { tutup(); coba(() => panggil('kelasUbah', { id: k.id, nama: n.value }), 'Nama kelas diubah.'); } }, 'Simpan');
    const tutup = modal(`Ubah kelas ${k.nama}`, el('div', {}, medan('Nama baru', n), el('p', { kelas: 'redup kecil' }, 'Siswa, tugas, materi, dan sesi di kelas ini ikut berganti nama.')), [simpan]);
  };

  ganti(isi, el('div', { kelas: 'kisi' },
    kartu('Kelas', el('form', { onsubmit: (e) => { e.preventDefault(); jalankanForm(tambah, pesan, async () => { await panggil('kelasBuat', { nama: nama.value }); nama.value = ''; toast('Kelas ditambahkan.', 'sukses'); muat(); }); } }, medan('Kelas baru', nama), tambah, pesan),
      kelas.length ? el('ul', { kelas: 'daftar', style: 'margin-top:1rem' }, kelas.map((k) => el('li', {}, el('div', {}, el('b', {}, k.nama), el('div', { kelas: 'redup kecil' }, `${k.siswa} siswa · guru: ${k.guru.length ? k.guru.join(', ') : 'belum ada'}`)),
        el('div', { kelas: 'baris' }, el('button', { type: 'button', kelas: 'tombol-teks', onclick: () => ubahNama(k) }, 'Ubah nama'),
          el('button', { type: 'button', kelas: 'tombol-teks', onclick: async () => { if (await tanya(`Hapus kelas ${k.nama}?`)) coba(() => panggil('kelasHapus', { id: k.id }), 'Kelas dihapus.'); } }, 'Hapus'))))) : el('p', { kelas: 'redup' }, 'Belum ada kelas.')),
    kartu('Guru pengampu', el('p', { kelas: 'redup' }, 'Centang kelas yang diampu tiap guru. Guru hanya bisa membuat tugas, materi, sesi, dan akun siswa untuk kelasnya.'),
      guru.length && kelas.length ? guru.map((g) => {
        const kotak = kelas.map((k) => ({ nama: k.nama, el: el('input', { type: 'checkbox', checked: k.guru.includes(g.id), style: 'width:auto;min-height:0' }) }));
        return el('div', { kelas: 'soal-editor' }, el('b', {}, g.nama), el('span', { kelas: 'redup kecil' }, ` (${g.id})`),
          el('div', { kelas: 'baris', style: 'margin:.5rem 0' }, kotak.map((c) => el('label', { kelas: 'baris' }, c.el, c.nama))),
          el('button', { type: 'button', kelas: 'tombol kecil', onclick: () => coba(() => panggil('pengampuSimpan', { nis: g.id, kelas: kotak.filter((c) => c.el.checked).map((c) => c.nama) }), `Kelas ${g.nama} disimpan.`) }, 'Simpan'));
      }) : el('p', { kelas: 'redup' }, guru.length ? 'Buat kelas dulu.' : 'Belum ada akun guru. Tambahkan di tab Pengguna.'))));
}
