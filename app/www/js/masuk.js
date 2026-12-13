import { el, ganti, medan, jalankanForm, modal, toast } from './dom.js';
import { panggil, sesi } from './api.js';
import { ikon } from './ikon.js';

async function formDaftar(kolomId, kolomPin) {
  let daftar = [];
  try { daftar = (await panggil('daftarKelas')).kelas; } catch (g) { toast(g.message, 'galat'); return; }
  if (!daftar.length) return toast('Belum ada kelas. Hubungi guru atau operator sekolah.', 'galat');
  const f = {
    kode: el('input', { autocomplete: 'off', autocapitalize: 'none', placeholder: 'Kode dari guru / operator' }),
    nis: el('input', { autocapitalize: 'none', placeholder: 'NIS' }), nama: el('input', { placeholder: 'Nama lengkap' }),
    kelas: el('select', {}, daftar.map((k) => el('option', { value: k }, k))),
    pin: el('input', { type: 'password', autocomplete: 'new-password' }), pin2: el('input', { type: 'password', autocomplete: 'new-password' })
  };
  const pesan = el('p', { kelas: 'galat' });
  const kirim = el('button', { type: 'button', kelas: 'tombol', onclick: () => jalankanForm(kirim, pesan, async () => {
    if (f.pin.value !== f.pin2.value) throw new Error('PIN dan ulangannya tidak sama.');
    await panggil('daftarSiswa', { kode: f.kode.value, nis: f.nis.value, nama: f.nama.value, kelas: f.kelas.value, pin: f.pin.value });
    tutup();
    kolomId.value = f.nis.value.trim().toLowerCase();
    kolomPin.value = f.pin.value;
    toast('Akun dibuat. Tekan Masuk.', 'sukses');
  }) }, 'Buat akun');
  const tutup = modal('Daftar akun siswa', el('div', {}, medan('Kode rahasia sekolah', f.kode), medan('NIS', f.nis), medan('Nama lengkap', f.nama), medan('Kelas', f.kelas), medan('PIN (minimal 6 karakter)', f.pin), medan('Ulangi PIN', f.pin2), pesan), [kirim]);
}

export function tampilMasuk(app, selesai) {
  const pesan = el('p', { kelas: 'galat' });
  const id = el('input', { autocomplete: 'username', autocapitalize: 'none', required: true });
  const pin = el('input', { type: 'password', autocomplete: 'current-password', required: true, inputMode: 'text' });
  const tombol = el('button', { kelas: 'tombol', type: 'submit' }, 'Masuk');

  const form = el('form', {
    kelas: 'kartu',
    onsubmit: (e) => {
      e.preventDefault();
      jalankanForm(tombol, pesan, async () => {
        const h = await panggil('masuk', { id: id.value, pin: pin.value });
        sesi.simpan({ token: h.token, pengguna: h.pengguna, konfig: h.konfig });
        selesai();
      });
    }
  },
  el('h2', {}, 'Ayo masuk!'),
  medan('NIS atau email', id), medan('PIN / kata sandi', pin), tombol, pesan,
  el('button', { type: 'button', kelas: 'tombol-teks', onclick: () => formDaftar(id, pin) }, 'Siswa baru? Buat akun'));
  ganti(app, el('div', { kelas: 'masuk' },
    ['b1', 'b2', 'b3', 'b4'].map((k) => el('i', { kelas: 'masuk-bentuk ' + k, 'aria-hidden': 'true' })),
    el('div', { kelas: 'masuk-hero' },
      el('div', { kelas: 'masuk-lambang' }, ikon('kuis', 40)),
      el('h1', {}, 'Playground ', el('span', {}, 'Belajar')),
      el('span', { kelas: 'stiker' }, 'SMP Sains Lombok Islamic School')),
    form));
}
