import { el, ganti, medan, jalankanForm } from './dom.js';
import { panggil, sesi } from './api.js';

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
  el('h1', { kelas: 'logo' }, 'Playground ', el('span', {}, 'Belajar')),
  el('p', { kelas: 'redup' }, 'SMP Sains Lombok Islamic School'),
  medan('NIS atau email', id), medan('PIN / kata sandi', pin), tombol, pesan);
  ganti(app, el('div', { kelas: 'masuk' }, form));
}
