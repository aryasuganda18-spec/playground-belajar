import { el, ganti, kartu, medan, toast, jalankanForm, tanya, modal } from './dom.js';
import { panggil } from './api.js';

// Kelas dikelola admin. Guru tidak terikat kelas: semua guru bisa mengajar, mengunci, dan memberi tugas ke kelas mana pun.
export async function tabKelas(isi) {
  const { kelas } = await panggil('kelasSemua');
  const muat = () => tabKelas(isi);
  const nama = el('input', { placeholder: 'Nama kelas, misalnya 7A' });
  const pesan = el('p', { kelas: 'galat' });
  const tambah = el('button', { kelas: 'tombol', type: 'submit' }, 'Tambah kelas');
  const coba = async (fn, ok) => { try { await fn(); toast(ok, 'sukses'); muat(); } catch (g) { toast(g.message, 'galat'); } };

  const ubahNama = (k) => {
    const n = el('input', { value: k.nama });
    const simpan = el('button', { kelas: 'tombol', onclick: () => { tutup(); coba(() => panggil('kelasUbah', { id: k.id, nama: n.value }), 'Nama kelas diubah.'); } }, 'Simpan');
    const tutup = modal(`Ubah kelas ${k.nama}`, el('div', {}, medan('Nama baru', n), el('p', { kelas: 'redup kecil' }, 'Siswa, tugas, materi, dan kunci di kelas ini ikut berganti nama.')), [simpan]);
  };

  ganti(isi, kartu('Kelas',
    el('p', { kelas: 'redup' }, 'Tambahkan kelas di sini, lalu masukkan siswa ke kelasnya lewat tab Pengguna. Tidak perlu menetapkan guru per kelas.'),
    el('form', { onsubmit: (e) => { e.preventDefault(); jalankanForm(tambah, pesan, async () => { await panggil('kelasBuat', { nama: nama.value }); nama.value = ''; toast('Kelas ditambahkan.', 'sukses'); muat(); }); } }, medan('Kelas baru', nama), tambah, pesan),
    kelas.length ? el('ul', { kelas: 'daftar', style: 'margin-top:1rem' }, kelas.map((k) => el('li', {}, el('div', {}, el('b', {}, k.nama), el('div', { kelas: 'redup kecil' }, `${k.siswa} siswa`)),
      el('div', { kelas: 'baris' }, el('button', { type: 'button', kelas: 'tombol-teks', onclick: () => ubahNama(k) }, 'Ubah nama'),
        el('button', { type: 'button', kelas: 'tombol-teks', onclick: async () => { if (await tanya(`Hapus kelas ${k.nama}?`)) coba(() => panggil('kelasHapus', { id: k.id }), 'Kelas dihapus.'); } }, 'Hapus'))))) : el('p', { kelas: 'redup' }, 'Belum ada kelas.')));
}
