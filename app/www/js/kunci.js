import { el, ganti, langkah } from './dom.js';
import { panggil, sesi } from './api.js';
import { cocokKode } from './sha256.js';
import { kodeKeluarBenar } from './kodekeluar.js';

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
    el('p', {}, 'Perangkat terkunci sampai tersambung lagi. Jangan tutup aplikasi. Bila ada masalah, minta kode rahasia ke guru.'),
    el('button', { kelas: 'tombol sekunder', onclick: dialogOperator }, 'Masukkan kode rahasia')));
}

function sembunyi() {
  penutup().hidden = true;
  penutup().replaceChildren();
}

export function dialogOperator({ judul = 'Keluar dari aplikasi', penjelasan, tombol = 'Keluar', hasil } = {}) {
  const galat = el('p', { kelas: 'galat', role: 'alert' });
  const masukan = el('input', { type: 'text', autocomplete: 'off', autocapitalize: 'none', placeholder: 'Kode rahasia' });
  const kembali = () => (k?.putus ? tampilPutus() : (k?.perluKunci ? tampilWajibKunci() : sembunyi()));
  const w = penutup();
  w.hidden = false;
  ganti(w, el('form', {
    kelas: 'kartu penutup-isi',
    onsubmit: (e) => {
      e.preventDefault();
      if (kodeKeluarBenar(masukan.value)) {
        if (hasil) { sembunyi(); hasil(); return; }
        const aksi = k?.ketikaLogoutPaksa;
        selesaiKunci('kode_rahasia');
        aksi?.();
        return;
      }
      const { tiket = [] } = baca(TIKET, {});
      const cocok = tiket.find((t) => t.berlakuSampai > Date.now() && cocokKode(t, masukan.value));
      if (!cocok) { galat.textContent = 'Kode salah. Minta kode rahasia ke guru.'; masukan.select(); return; }
      localStorage.setItem(TERTUNDA, JSON.stringify([...baca(TERTUNDA, []), { id: cocok.id, kode: masukan.value, luring: true, token: sesi.ambil()?.token }]));
      kirimKodeTertunda();
      if (hasil) { sembunyi(); hasil(); return; }
      const aksi = k?.ketikaLogoutPaksa;
      selesaiKunci('kode_operator');
      aksi?.();
    }
  },
  el('h2', {}, judul),
  el('p', { kelas: 'redup' }, penjelasan || 'Untuk keluar, masukkan kode rahasia dari guru. Tanpa kode, aplikasi tetap terkunci sampai guru menutup sesi belajar.'),
  masukan, galat,
  el('div', { kelas: 'baris' }, el('button', { kelas: 'tombol bahaya', type: 'submit' }, tombol), el('button', { kelas: 'tombol sekunder', type: 'button', onclick: kembali }, 'Batal'))));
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
    if (h.sesi === false) { const aksi = k.ketikaLogoutPaksa; selesaiKunci('sesi_tutup'); window.dispatchEvent(new Event('sesi-tutup')); aksi?.(); return; }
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
  if (plugin()?.addListener) {
    Promise.resolve(plugin().addListener('tombolDitekan', () => { if (k && penutup().querySelector('form') === null) dialogOperator(); })).then((h) => { if (h?.remove) k?.pelepas.push(() => h.remove()); });
  }
  tambah(document, 'contextmenu', (e) => e.preventDefault());
  history.pushState({ kunci: 1 }, '');
  tambah(window, 'popstate', () => { history.pushState({ kunci: 1 }, ''); dialogOperator(); });
  tambah(window, 'beforeunload', (e) => { e.preventDefault(); e.returnValue = ''; });
}

export async function mulaiKunci({ ketikaLogoutPaksa, denyut: pakaiDenyut = true } = {}) {
  if (!k) {
    k = { gagal: 0, putus: false, pelanggaran: 0, pelepas: [], ketikaLogoutPaksa };
    pasang();
    try { await plugin()?.mulai(); } catch { /* tanpa plugin: hanya pantau denyut */ }
  }
  if (ketikaLogoutPaksa) k.ketikaLogoutPaksa = ketikaLogoutPaksa;
  if (pakaiDenyut && !k.pewaktu) {
    await muatTiket();
    kirimKodeTertunda();
    k.pewaktu = setInterval(denyut, INTERVAL_MS);
    k.pewaktuTiket = setInterval(muatTiket, 300000);
    denyut();
  }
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

const statusKunci = async () => {
  try { return !!(await plugin().status()).terkunci; } catch { return false; }
};

function tampilWajibKunci(cobaLagi, pesanGalat) {
  if (cobaLagi) k.cobaLagi = cobaLagi;
  if (pesanGalat !== undefined) k.pesanKunci = pesanGalat;
  const w = penutup();
  w.hidden = false;
  ganti(w, el('div', { kelas: 'kartu penutup-isi' },
    el('h2', {}, 'Aktifkan kunci aplikasi'),
    el('p', {}, 'Aplikasi baru bisa dipakai setelah dikunci. Tombol Beranda, Terbaru, dan aplikasi lain akan diblokir. Untuk keluar, harus memasukkan kode rahasia.'),
    langkah(['Tekan "Aktifkan kunci".', 'Di halaman Aksesibilitas, pilih "Playground Belajar - Kunci", lalu nyalakan dan setujui.', 'Kembali ke aplikasi. Kunci aktif otomatis.']),
    el('p', { kelas: 'redup kecil' }, 'Kalau tombol nyala tidak bisa ditekan (abu-abu), buka Info aplikasi, tekan titik tiga di kanan atas, pilih "Izinkan pengaturan terbatas", lalu ulangi.'),
    k.pesanKunci ? el('p', { kelas: 'galat' }, k.pesanKunci) : null,
    el('button', { kelas: 'tombol besar', onclick: k.cobaLagi }, 'Aktifkan kunci'),
    el('button', { kelas: 'tombol sekunder', onclick: () => plugin()?.bukaInfoAplikasi?.() }, 'Buka info aplikasi'),
    el('button', { kelas: 'tombol-teks', onclick: () => dialogOperator({ judul: 'Lanjut tanpa kunci?', penjelasan: 'Hanya guru yang boleh mengizinkan. Masukkan kode rahasia.', tombol: 'Lanjut tanpa kunci', hasil: () => { k.tanpaKunci = true; k.perluKunci = false; sembunyi(); k.lanjut?.(); } }) }, 'Saya guru / HP tidak bisa dikunci')));
}

export async function pastikanTerkunci(opsi) {
  await mulaiKunci(opsi);
  if (!plugin() || !k) return;
  const ini = k;
  const coba = async () => {
    try {
      const h = await plugin().mulai();
      if (!h?.aksesibilitas) await plugin().bukaPengaturanAksesibilitas();
    } catch (g) { tampilWajibKunci(coba, g.message); return; }
    await new Promise((r) => setTimeout(r, 800));
  };
  const batal = () => k !== ini || ini.tanpaKunci;
  if (!(await statusKunci())) { ini.perluKunci = true; tampilWajibKunci(coba, ''); }
  await new Promise((selesai) => {
    const t = setInterval(async () => {
      if (batal()) { clearInterval(t); selesai(); return; }
      if (await statusKunci()) { ini.perluKunci = false; if (!ini.putus) sembunyi(); clearInterval(t); selesai(); }
    }, 1000);
    ini.pelepas.push(() => { clearInterval(t); selesai(); });
    ini.lanjut = () => { clearInterval(t); selesai(); };
  });
  const pantau = setInterval(async () => {
    if (batal()) { clearInterval(pantau); return; }
    if (!(await statusKunci())) { ini.perluKunci = true; if (!ini.putus && penutup().hidden) tampilWajibKunci(coba, ''); }
  }, 3000);
  ini.pelepas.push(() => clearInterval(pantau));
}
