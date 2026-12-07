import { el, modal, langkah } from './dom.js';

const isi = {
  guru: [
    ['Mengunci kelas saat mengajar', ['Di Beranda, cari kelas yang Anda ajar lalu tekan Kunci. Isi mata pelajaran dan lamanya.', 'Siswa yang sedang berada di halaman siswa terkunci dalam beberapa detik. Angka di bawah nama kelas menunjukkan berapa yang sudah masuk dan terkunci.', 'Setelah selesai, tekan Buka kunci. Kunci juga berakhir sendiri saat waktunya habis.', 'Bergantian dengan guru lain? Tekan Ambil alih di kelas yang sama.']],
    ['Mengadakan kuis live', ['Buka menu Soal, buat paket soal (ketik, impor Excel/Word, atau minta AI).', 'Buka menu Kuis, pilih paket, tekan Mulai kuis.', 'Tulis angka 6 digit di layar ke papan tulis. Siswa mengetiknya di Beranda mereka.', 'Setelah siswa muncul di daftar, tekan Mulai. Lanjutkan soal demi soal.']],
    ['Memberi PR / tugas mandiri', ['Pastikan paket soal sudah ada.', 'Buka menu Tugas, pilih paket dan kelas, atur waktu tutup.', 'Siswa melihatnya di Beranda. Nilai pilihan ganda otomatis.']],
    ['Siswa tidak bisa masuk kuis?', ['Pastikan kuis sudah dibuat dan layar guru menampilkan 6 angka.', 'Pastikan siswa mengetik angka yang sama persis.', 'Kuis yang sudah selesai tidak bisa dimasuki lagi. Buat kuis baru.']]
  ],
  siswa: [
    ['Ikut kuis live', ['Tunggu guru menampilkan kode 6 angka.', 'Ketik kode itu di kotak besar di Beranda. Masuk otomatis.', 'Bila guru menekan Kunci, perangkat terkunci di aplikasi ini sampai guru membukanya.']],
    ['Mengerjakan tugas', ['Lihat daftar Tugas di Beranda.', 'Tekan Mulai. Waktu berjalan sampai batas durasi.', 'Jawaban tersimpan otomatis, tekan Kumpulkan saat selesai.']],
    ['Lupa PIN?', ['Minta guru atau admin mengatur ulang PIN kamu.']]
  ],
  admin: [
    ['Menyiapkan sekolah', ['Buka Pengguna, impor akun guru dan siswa dari Excel/CSV.', 'Unduh daftar PIN yang muncul, hanya tampil sekali.', 'Buka Pengaturan untuk mengisi kunci AI jika ingin memakai AI.']],
    ['Kode operator', ['Dipakai untuk membuka kunci perangkat siswa yang macet.', 'Buat di menu Kode, catat, simpan di tempat aman.']],
    ['Lupa PIN guru?', ['Buka Pengguna, tekan Reset PIN pada baris orangnya.']]
  ]
};

export function bukaBantuan(peran) {
  modal('Cara memakai', el('div', { kelas: 'bantuan' }, (isi[peran] || isi.siswa).map(([judul, daftar]) => el('section', {}, el('h3', {}, judul), langkah(daftar)))));
}
