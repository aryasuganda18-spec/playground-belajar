import { el, ganti, langkah, toast } from './dom.js';
import { panggil, sesi } from './api.js';
import { cocokKode } from './sha256.js';
import { kodeKeluarBenar } from './kodekeluar.js';

// Model kunci: aplikasi bebas sampai guru menekan Kunci untuk kelas siswa.
// Selama siswa berada di halaman siswa, aplikasi mengirim denyut tiap beberapa detik (sekaligus menjadi "hadir"
// di layar guru) dan menerima perintah kunci/buka dari server. Kunci layar baru dipasang setelah server memerintahkan.
const INTERVAL_MS = Number(localStorage.getItem('denyutMs')) || 5000;
const GAGAL_PUTUS = 3;
const TIKET = 'tiketKode';
const TERTUNDA = 'kodeTertunda';

let p = null; // kehadiran di halaman siswa
let kunci = null; // ada selagi guru mengunci kelas ini, atau selagi siswa mengerjakan tugas berkunci
let dariServer = false; // perintah kunci dari guru (lewat denyut)
let lokal = false; // kunci karena tugas (kotak "kunci perangkat" saat tugas dibuat)
let infoServer = null;

const penutup = () => document.getElementById('penutup');
const plugin = () => window.Capacitor?.Plugins?.KunciBelajar;
const tunggu = (ms) => new Promise((r) => setTimeout(r, ms));
const baca = (nama, cadangan) => {
  try { return JSON.parse(localStorage.getItem(nama)) ?? cadangan; } catch { return cadangan; }
};

export const kunciAktif = () => kunci !== null;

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

function lencana() {
  const e = document.getElementById('lencana-kunci');
  if (!e) return;
  e.hidden = !kunci;
  e.textContent = kunci ? 'Terkunci' + (kunci.info?.mapel ? ' · ' + kunci.info.mapel : '') : '';
}

function sembunyi() {
  penutup().hidden = true;
  penutup().replaceChildren();
}

function tampilPutus() {
  const w = penutup();
  w.hidden = false;
  ganti(w, el('div', { kelas: 'kartu penutup-isi' },
    el('h2', {}, 'Koneksi terputus'),
    el('p', {}, 'Perangkat tetap terkunci sampai tersambung lagi. Jangan tutup aplikasi. Bila ada masalah, minta kode rahasia ke guru.'),
    el('button', { kelas: 'tombol sekunder', onclick: () => dialogOperator() }, 'Masukkan kode rahasia')));
}

function teksKeluar() {
  const akun = sesi.ambil()?.pengguna;
  return {
    judul: 'Keluar dari akun dan buka kunci',
    penjelasan: `${akun ? `Kamu masuk sebagai ${akun.nama}. ` : ''}Dengan kode rahasia dari guru, kunci dibuka dan akun ini dikeluarkan. Tanpa kode, aplikasi tetap terkunci sampai guru membuka kunci kelas.`,
    tombol: 'Buka kunci dan keluar akun'
  };
}

export function dialogOperator(opsi = {}) {
  const awal = teksKeluar();
  const { judul = awal.judul, penjelasan = awal.penjelasan, tombol = awal.tombol, hasil } = opsi;
  const galat = el('p', { kelas: 'galat', role: 'alert' });
  const masukan = el('input', { type: 'text', autocomplete: 'off', autocapitalize: 'none', placeholder: 'Kode rahasia' });
  const kembali = () => (p?.putus ? tampilPutus() : (kunci?.perluKunci ? tampilWajibKunci() : sembunyi()));
  const keluarAkun = () => { const aksi = p?.ketikaLogoutPaksa; selesaiKunci(); aksi?.(); };
  const w = penutup();
  w.hidden = false;
  ganti(w, el('form', {
    kelas: 'kartu penutup-isi',
    onsubmit: (e) => {
      e.preventDefault();
      if (kodeKeluarBenar(masukan.value)) {
        if (hasil) { sembunyi(); hasil(); return; }
        keluarAkun();
        return;
      }
      const { tiket = [] } = baca(TIKET, {});
      const cocok = tiket.find((t) => t.berlakuSampai > Date.now() && cocokKode(t, masukan.value));
      if (!cocok) { galat.textContent = 'Kode salah. Minta kode rahasia ke guru.'; masukan.select(); return; }
      localStorage.setItem(TERTUNDA, JSON.stringify([...baca(TERTUNDA, []), { id: cocok.id, kode: masukan.value, luring: true, token: sesi.ambil()?.token }]));
      kirimKodeTertunda();
      if (hasil) { sembunyi(); hasil(); return; }
      keluarAkun();
    }
  },
  el('h2', {}, judul),
  el('p', { kelas: 'redup' }, penjelasan),
  masukan, galat,
  el('div', { kelas: 'baris' }, el('button', { kelas: 'tombol bahaya', type: 'submit' }, tombol), el('button', { kelas: 'tombol sekunder', type: 'button', onclick: kembali }, 'Batal'))));
  masukan.focus();
}

function tampilWajibKunci(cobaLagi, pesanGalat) {
  if (!kunci) return;
  if (cobaLagi) kunci.cobaLagi = cobaLagi;
  if (pesanGalat !== undefined) kunci.pesanKunci = pesanGalat;
  const w = penutup();
  w.hidden = false;
  ganti(w, el('div', { kelas: 'kartu penutup-isi' },
    el('h2', {}, 'Guru mengunci kelas ini'),
    el('p', {}, 'Aplikasi dikunci di layar sampai guru membuka kunci. Tombol Beranda dan Terbaru akan nonaktif. Untuk keluar lebih awal, perlu kode rahasia.'),
    langkah(['Tekan "Aktifkan kunci".', 'Android menampilkan dialog "Sematkan aplikasi" atau "Layar disematkan". Tekan Mulai / Dimengerti.']),
    kunci.pesanKunci ? el('p', { kelas: 'galat' }, kunci.pesanKunci) : null,
    el('button', { kelas: 'tombol besar', onclick: () => kunci?.cobaLagi?.() }, 'Aktifkan kunci'),
    el('button', { kelas: 'tombol-teks', onclick: () => dialogOperator({ judul: 'Lanjut tanpa kunci?', penjelasan: 'Hanya guru yang boleh mengizinkan. Masukkan kode rahasia.', tombol: 'Lanjut tanpa kunci', hasil: () => { if (kunci) { kunci.tanpaKunci = true; kunci.perluKunci = false; } sembunyi(); } }) }, 'Perangkat ini tidak bisa dikunci')));
}

const statusKunci = async () => {
  try { return !!(await plugin().status()).terkunci; } catch { return false; }
};

function pasangPenjaga(ini) {
  const tambah = (s, n, f) => { s.addEventListener(n, f); ini.pelepas.push(() => s.removeEventListener(n, f)); };
  tambah(document, 'contextmenu', (e) => e.preventDefault());
  history.pushState({ kunci: 1 }, '');
  tambah(window, 'popstate', () => { history.pushState({ kunci: 1 }, ''); dialogOperator(); });
  tambah(window, 'beforeunload', (e) => { e.preventDefault(); e.returnValue = ''; });
}

async function pasangKunci(info) {
  const ini = { info, pelepas: [], perluKunci: false, tanpaKunci: false };
  kunci = ini;
  pasangPenjaga(ini);
  lencana();
  toast(info.lokal ? 'Perangkat dikunci selama kamu mengerjakan tugas.' : `Kelas dikunci${info.guru ? ' oleh ' + info.guru : ''}${info.mapel ? ' (' + info.mapel + ')' : ''}.`, 'sukses');
  if (!plugin()) return; // di peramban tanpa plugin: hanya penanda dan penjaga tombol kembali
  const coba = async () => {
    try { await plugin().mulai(); } catch (g) { tampilWajibKunci(coba, g.message); return; }
    await tunggu(800);
  };
  await coba();
  if (kunci !== ini) return;
  if (!(await statusKunci())) { ini.perluKunci = true; tampilWajibKunci(coba, ''); }
  ini.pantau = setInterval(async () => {
    if (kunci !== ini) { clearInterval(ini.pantau); return; }
    if (ini.tanpaKunci) return;
    if (await statusKunci()) {
      if (ini.perluKunci) { ini.perluKunci = false; if (!p?.putus) sembunyi(); }
      return;
    }
    plugin().mulai().catch(() => {});
    if (!ini.perluKunci) panggil('laporLepas', { ket: 'sematan dilepas' }, { batas: 4000 }).catch(() => {});
    ini.perluKunci = true;
    if (!p?.putus && penutup().hidden) tampilWajibKunci(coba, '');
  }, 1000);
}

function lepasKunci(diam = false) {
  if (!kunci) return;
  const { pelepas, pantau } = kunci;
  clearInterval(pantau);
  pelepas.forEach((f) => f());
  kunci = null;
  sembunyi();
  lencana();
  plugin()?.selesai?.().catch?.(() => {});
  if (!diam) toast('Kunci dibuka. Kamu boleh memakai aplikasi lain.', 'sukses');
}

// Kunci dipasang bila guru memerintahkan ATAU siswa sedang mengerjakan tugas berkunci; dilepas bila keduanya tidak ada
async function sinkron() {
  const mau = dariServer || lokal;
  if (mau && !kunci) await pasangKunci(infoServer || { lokal: true, mapel: 'Tugas' });
  else if (!mau && kunci) lepasKunci();
  else if (kunci) { if (infoServer) kunci.info = infoServer; lencana(); }
}
export const kunciTugas = (aktif) => { lokal = !!aktif; return sinkron(); };

const kunciNyata = () => !!kunci && !kunci.perluKunci && !kunci.tanpaKunci;

async function denyut() {
  if (!p) return;
  const ini = p;
  try {
    const h = await panggil('denyut', { terkunci: kunciNyata(), hadir: true }, { batas: 4000 });
    if (p !== ini) return;
    ini.gagal = 0;
    if (ini.putus) { ini.putus = false; if (kunci?.perluKunci) tampilWajibKunci(); else sembunyi(); }
    if (h.keluar) { const aksi = ini.ketikaLogoutPaksa; selesaiKunci(); aksi?.(); return; }
    dariServer = !!h.kunci;
    infoServer = h.kunci ? h : null;
    await sinkron();
  } catch (g) {
    if (p !== ini || !g.jaringan) return;
    ini.gagal += 1;
    if (kunci && ini.gagal >= GAGAL_PUTUS && !ini.putus) { ini.putus = true; tampilPutus(); }
  }
}

// Dipanggil saat siswa berada di halaman siswa. Aman dipanggil berulang.
export function mulaiPresensi({ ketikaLogoutPaksa } = {}) {
  if (p) { if (ketikaLogoutPaksa) p.ketikaLogoutPaksa = ketikaLogoutPaksa; return; }
  p = { gagal: 0, putus: false, ketikaLogoutPaksa };
  muatTiket();
  kirimKodeTertunda();
  p.pewaktu = setInterval(denyut, INTERVAL_MS);
  p.pewaktuTiket = setInterval(muatTiket, 300000);
  const saatTampil = () => { if (!document.hidden) denyut(); };
  document.addEventListener('visibilitychange', saatTampil);
  p.lepasTampil = () => document.removeEventListener('visibilitychange', saatTampil);
  denyut();
}

// Dipanggil saat keluar akun, atau ketika bukan siswa. Melepas kunci dan menandai tidak hadir.
export function selesaiKunci() {
  if (p) {
    clearInterval(p.pewaktu);
    clearInterval(p.pewaktuTiket);
    p.lepasTampil?.();
    p = null;
    dariServer = false; lokal = false; infoServer = null;
    if (sesi.ambil()) panggil('denyut', { terkunci: false, hadir: false }, { batas: 3000 }).catch(() => {});
  }
  lepasKunci(true);
  sembunyi();
  lencana();
}
