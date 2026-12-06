import { el, ganti, toast } from './dom.js';
import { panggil, sesi } from './api.js';
import { tampilMasuk } from './masuk.js';
import { mulaiSiswa } from './siswa.js';
import { mulaiGuru } from './guru.js';
import { mulaiAdmin } from './admin.js';
import { selesaiKunci, kirimKodeTertunda, kunciAktif, dialogOperator, pastikanTerkunci } from './kunci.js';
import { ikon } from './ikon.js';
import { bukaBantuan } from './bantuan.js';

const app = document.getElementById('app');

export function keluar() {
  selesaiKunci();
  sesi.hapus();
  localStorage.removeItem('kuisAktif');
  mulai();
}

let gerbangSelesai = false;

async function mulai() {
  if (!gerbangSelesai) {
    gerbangSelesai = true;
    if (window.Capacitor?.Plugins?.KunciBelajar) await pastikanTerkunci({ denyut: false });
  }
  const s = sesi.ambil();
  if (!s) { tampilMasuk(app, mulai); return; }
  let konteks = s;
  try {
    konteks = { ...s, ...(await panggil('saya')) };
    sesi.simpan({ token: s.token, ...konteks });
  } catch (g) {
    if (!sesi.ambil()) return;
    toast(g.jaringan ? 'Offline: memakai data tersimpan.' : g.message, 'galat');
  }
  const { pengguna, konfig } = konteks;
  if (pengguna.peran !== 'siswa') selesaiKunci();
  const isi = el('main', { 'data-peran': pengguna.peran });
  ganti(app,
    el('header', { kelas: 'kepala' },
      el('div', { kelas: 'merek' }, el('b', {}, 'Playground Belajar'), el('span', {}, `${konfig?.sekolah || ''}`, konfig?.versi ? ` · server ${konfig.versi}` : ' · server lama')),
      el('div', { kelas: 'baris' }, el('span', { kelas: 'redup kecil nama' }, `${pengguna.nama}${pengguna.kelas ? ' · ' + pengguna.kelas : ''}`),
        el('button', { kelas: 'ikon-tombol', onclick: () => bukaBantuan(pengguna.peran), 'aria-label': 'Bantuan' }, ikon('bantuan')),
        el('button', { kelas: 'tombol sekunder kecil', onclick: () => (pengguna.peran === 'siswa' && kunciAktif() ? dialogOperator() : keluar()) }, 'Keluar'))),
    isi);
  const ctx = { pengguna, konfig, keluar, muatUlang: mulai };
  if (pengguna.peran === 'siswa') mulaiSiswa(isi, ctx);
  else if (pengguna.peran === 'guru') mulaiGuru(isi, ctx);
  else mulaiAdmin(isi, ctx);
}

let sesiTutupDitangani = false;
window.addEventListener('sesi-tutup', () => {
  if (sesiTutupDitangani || sesi.ambil()?.pengguna?.peran !== 'siswa') return;
  sesiTutupDitangani = true;
  toast('Sesi belajar hari ini sudah ditutup guru. Terima kasih!', 'sukses');
  selesaiKunci();
  sesi.hapus();
  localStorage.removeItem('kuisAktif');
  mulai();
  setTimeout(() => { sesiTutupDitangani = false; }, 3000);
});
window.addEventListener('sesi-habis', () => { toast('Sesi berakhir, silakan masuk lagi.', 'galat'); selesaiKunci(); mulai(); });
mulai();
setInterval(kirimKodeTertunda, 15000);
