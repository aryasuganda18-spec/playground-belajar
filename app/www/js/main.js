import { el, ganti, toast } from './dom.js';
import { panggil, sesi } from './api.js';
import { tampilMasuk } from './masuk.js';
import { mulaiSiswa } from './siswa.js';
import { mulaiGuru } from './guru.js';
import { mulaiAdmin } from './admin.js';
import { selesaiKunci, kirimKodeTertunda, kunciAktif, dialogOperator } from './kunci.js';
import { ikon } from './ikon.js';
import { bukaBantuan } from './bantuan.js';

const app = document.getElementById('app');

export function keluar() {
  selesaiKunci();
  sesi.hapus();
  localStorage.removeItem('kuisAktif');
  mulai();
}

async function mulai() {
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
      el('div', { kelas: 'merek' }, el('span', { kelas: 'merek-lambang' }, ikon('kuis', 24)), el('div', { kelas: 'merek-teks' }, el('b', {}, 'Playground'), el('span', {}, konfig?.sekolah || 'Belajar'))),
      el('div', { kelas: 'baris' }, el('span', { id: 'lencana-kunci', kelas: 'lencana waspada', hidden: true }),
        el('div', { kelas: 'pengguna-chip' }, el('span', { kelas: 'avatar', 'aria-hidden': 'true' }, (pengguna.nama || '?').trim().charAt(0).toUpperCase()), el('span', { kelas: 'nama' }, `${pengguna.nama}${pengguna.kelas ? ' · ' + pengguna.kelas : ''}`)),
        el('button', { kelas: 'ikon-tombol', onclick: () => bukaBantuan(pengguna.peran), 'aria-label': 'Bantuan' }, ikon('bantuan', 22)),
        el('button', { kelas: 'ikon-tombol', onclick: () => (pengguna.peran === 'siswa' && kunciAktif() ? dialogOperator() : keluar()), 'aria-label': 'Keluar' }, ikon('keluar', 22)))),
    isi);
  const ctx = { pengguna, konfig, keluar, muatUlang: mulai };
  if (pengguna.peran === 'siswa') mulaiSiswa(isi, ctx);
  else if (pengguna.peran === 'guru') mulaiGuru(isi, ctx);
  else mulaiAdmin(isi, ctx);
}

window.addEventListener('sesi-habis', () => { toast('Sesi berakhir, silakan masuk lagi.', 'galat'); selesaiKunci(); mulai(); });
mulai();
setInterval(kirimKodeTertunda, 15000);
