import { el, ganti, medan, jalankanForm } from './dom.js';
import { panggil, sesi, alamatServer } from './api.js';

export function tampilMasuk(app, selesai) {
  const pesan = el('p', { kelas: 'galat' });
  const id = el('input', { autocomplete: 'username', autocapitalize: 'none', required: true });
  const pin = el('input', { type: 'password', autocomplete: 'current-password', required: true, inputMode: 'text' });
  const tombol = el('button', { kelas: 'tombol', type: 'submit' }, 'Masuk');
  const server = el('input', { type: 'url', placeholder: 'https://script.google.com/macros/s/.../exec', value: localStorage.getItem('urlServer') || '' });

  const form = el('form', {
    kelas: 'kartu',
    onsubmit: (e) => {
      e.preventDefault();
      jalankanForm(tombol, pesan, async () => {
        if (server.value.trim()) localStorage.setItem('urlServer', server.value.trim());
        const h = await panggil('masuk', { id: id.value, pin: pin.value });
        sesi.simpan({ token: h.token, pengguna: h.pengguna, konfig: h.konfig });
        selesai();
      });
    }
  },
  el('h1', { kelas: 'logo' }, 'Playground ', el('span', {}, 'Belajar')),
  el('p', { kelas: 'redup' }, 'SMP Sains Lombok Islamic School'),
  medan('NIS / ID pengguna', id), medan('PIN', pin), tombol, pesan,
  el('details', {}, el('summary', {}, 'Atur alamat server'), medan('Alamat Apps Script (diisi sekali oleh operator)', server),
    el('p', { kelas: 'redup kecil' }, alamatServer() ? 'Alamat server sudah terpasang.' : 'Alamat server belum terpasang.')));
  ganti(app, el('div', { kelas: 'masuk' }, form));
}
