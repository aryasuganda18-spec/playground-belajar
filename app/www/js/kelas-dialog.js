import { el, medan, modal, toast, jalankanForm } from './dom.js';
import { panggil } from './api.js';

// Guru dan admin sama-sama boleh menambah kelas (guru berganti kelas tiap mata pelajaran)
export function dialogTambahKelas(sesudah) {
  const nama = el('input', { placeholder: 'Contoh: 7A', autocomplete: 'off' });
  const pesan = el('p', { kelas: 'galat' });
  const simpan = el('button', { type: 'button', kelas: 'tombol', onclick: () => jalankanForm(simpan, pesan, async () => {
    const r = await panggil('kelasBuat', { nama: nama.value });
    tutup();
    toast(`Kelas ${r.nama} ditambahkan.`, 'sukses');
    if (sesudah) sesudah(r.nama);
  }) }, 'Tambah kelas');
  const tutup = modal('Tambah kelas', el('div', {}, medan('Nama kelas', nama), el('p', { kelas: 'redup kecil' }, 'Setelah dibuat, kelas muncul di pilihan pada kunci kelas, tugas, materi, dan akun siswa.'), pesan), [simpan]);
  nama.focus();
}
