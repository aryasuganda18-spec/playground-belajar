import { el, ganti } from './dom.js';
import { panggil, sesi } from './api.js';
import { cocokKode } from './sha256.js';

const INTERVAL_MS = Number(localStorage.getItem('denyutMs')) || 5000;
const GAGAL_PUTUS = 3;
const TIKET = 'tiketKode';
const TERTUNDA = 'kodeTertunda';

let k = null;
const penutup = () => document.getElementById('penutup');
const plugin = () => window.Capacitor?.Plugins?.KunciBelajar;

const baca = (kunci, cadangan) => {
  try { return JSON.parse(localStorage.getItem(kunci)) ?? cadangan; } catch { return cadangan; }
};

export async function muatTiket() {
  try {
    const { tiket } = await panggil('kodeTiket', {}, { batas: 6000 });
    localStorage.setItem(TIKET, JSON.stringify({ waktu: Date.now(), tiket }));
  } catch { /* pakai tiket tersimpan */ }
}

export async function kirimKodeTertunda() {
  const sisa = [];
  for (const item of baca(TERTUNDA, [])) {
    const { token, ...data } = item;
    try { await panggil('kodePakai', data, { batas: 5000, token }); } catch (g) { if (g.jaringan) sisa.push(item); }
  }
  localStorage.setItem(TERTUNDA, JSON.stringify(sisa));
}

export const kunciAktif = () => k !== null;

function tampilPutus() {
  const w = penutup();
  w.hidden = false;
  ganti(w, el('div', { kelas: 'kartu penutup-isi' },
    el('h2', {}, 'Koneksi terputus'),
    el('p', {}, 'Perangkat terkunci sampai tersambung lagi. Jangan tutup aplikasi. Bila ada masalah, minta kode operator ke petugas sekolah.'),
    el('button', { kelas: 'tombol sekunder', onclick: dialogOperator }, 'Masukkan kode operator')));
}

function sembunyi() {
  penutup().hidden = true;
  penutup().replaceChildren();
}

export function dialogOperator() {
  const galat = el('p', { kelas: 'galat' });
  const masukan = el('input', { type: 'text', autocomplete: 'off', autocapitalize: 'characters', placeholder: 'KODE OPERATOR' });
  const kembali = () => (k?.putus ? tampilPutus() : sembunyi());
  const w = penutup();
  w.hidden = false;
  ganti(w, el('form', {
    kelas: 'kartu penutup-isi',
    onsubmit: (e) => {
      e.preventDefault();
      const { tiket = [] } = baca(TIKET, {});
      const cocok = tiket.find((t) => t.berlakuSampai > Date.now() && cocokKode(t, masukan.value));
      if (!cocok) { galat.textContent = 'Kode salah atau sudah tidak berlaku.'; return; }
      localStorage.setItem(TERTUNDA, JSON.stringify([...baca(TERTUNDA, []), { id: cocok.id, kode: masukan.value, luring: true, token: sesi.ambil()?.token }]));
      kirimKodeTertunda();
      const aksi = k?.ketikaLogoutPaksa;
      selesaiKunci('kode_operator');
      aksi?.();
    }
  },
  el('h2', {}, 'Kode operator'),
  el('p', { kelas: 'redup' }, 'Kode hanya diketahui operator sekolah. Memasukkan kode akan melepas kunci dan mengeluarkan Anda dari akun.'),
  masukan, galat,
  el('div', { kelas: 'baris' }, el('button', { kelas: 'tombol bahaya', type: 'submit' }, 'Lepas kunci'), el('button', { kelas: 'tombol sekunder', type: 'button', onclick: kembali }, 'Batal'))));
  masukan.focus();
}

async function denyut() {
  if (!k) return;
  const ini = k;
  try {
    const h = await panggil('denyut', {}, { batas: 4000 });
    if (k !== ini) return;
    k.gagal = 0;
    if (k.putus) { k.putus = false; sembunyi(); }
    if (h.keluar) { const aksi = k.ketikaLogoutPaksa; selesaiKunci('dikeluarkan'); aksi?.(); }
  } catch (g) {
    if (k !== ini || !g.jaringan) return;
    k.gagal += 1;
    if (k.gagal >= GAGAL_PUTUS && !k.putus) { k.putus = true; tampilPutus(); }
  }
}

function pasang() {
  const tambah = (s, n, f) => { s.addEventListener(n, f); k.pelepas.push(() => s.removeEventListener(n, f)); };
  if (!plugin()) {
    tambah(document, 'visibilitychange', () => { if (document.hidden) k.pelanggaran += 1; });
  }
  tambah(document, 'contextmenu', (e) => e.preventDefault());
  tambah(window, 'beforeunload', (e) => { e.preventDefault(); e.returnValue = ''; });
}

export async function mulaiKunci({ ketikaLogoutPaksa } = {}) {
  if (k) return;
  k = { gagal: 0, putus: false, pelanggaran: 0, pelepas: [], ketikaLogoutPaksa };
  pasang();
  await muatTiket();
  kirimKodeTertunda();
  k.pewaktu = setInterval(denyut, INTERVAL_MS);
  k.pewaktuTiket = setInterval(muatTiket, 300000);
  try { await plugin()?.mulai(); } catch { /* perangkat tanpa dukungan: tetap pantau denyut */ }
  denyut();
}

export function selesaiKunci() {
  if (!k) return;
  const { pelepas, pewaktu, pewaktuTiket } = k;
  k = null;
  clearInterval(pewaktu);
  clearInterval(pewaktuTiket);
  pelepas.forEach((f) => f());
  sembunyi();
  plugin()?.selesai?.().catch?.(() => {});
}
