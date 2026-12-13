import { ikon } from './ikon.js';

const laporGalat = (g) => toast((g && g.message) || 'Terjadi kesalahan.', 'galat');

export function el(tag, atribut = {}, ...anak) {
  const node = document.createElement(tag);
  for (const [nama, nilai] of Object.entries(atribut)) {
    if (nilai === false || nilai === null || nilai === undefined) continue;
    if (nama === 'kelas') node.className = nilai;
    else if (nama === 'untuk') node.htmlFor = nilai;
    else if (/^on/.test(nama) && typeof nilai === 'function') {
      // Galat dari pengendali (termasuk yang async) selalu ditampilkan, bukan ditelan diam-diam
      node[nama] = function (e) {
        try { const r = nilai.call(this, e); if (r && typeof r.then === 'function') r.catch(laporGalat); return r; } catch (g) { laporGalat(g); }
      };
    } else if (nama in node) node[nama] = nilai;
    else node.setAttribute(nama, nilai === true ? '' : nilai);
  }
  for (const a of anak.flat(Infinity)) {
    if (a === null || a === undefined || a === false) continue;
    node.append(a instanceof Node ? a : String(a));
  }
  return node;
}

export function jam(iso) {
  return new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}

export function tanggalJam(iso) {
  return new Date(iso).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function formatSisa(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const j = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const d = total % 60;
  const dua = (n) => String(n).padStart(2, '0');
  return j > 0 ? `${j}:${dua(m)}:${dua(d)}` : `${dua(m)}:${dua(d)}`;
}

export async function jalankanForm(tombol, penampilPesan, tugas) {
  tombol.disabled = true;
  penampilPesan.className = 'redup';
  penampilPesan.textContent = 'Memproses...';
  try {
    await tugas();
    penampilPesan.textContent = '';
  } catch (galat) {
    penampilPesan.className = 'galat';
    penampilPesan.textContent = galat.message;
  } finally {
    tombol.disabled = false;
  }
}

export function ganti(node, ...anak) {
  node.replaceChildren(...anak.flat(Infinity).filter((a) => a !== null && a !== undefined && a !== false));
}

export function toast(isi, jenis = 'info') {
  const wadah = document.getElementById('toast');
  const n = el('div', { kelas: `toast ${jenis}` }, isi);
  wadah.append(n);
  setTimeout(() => n.remove(), 4000);
}

export function modal(judul, isi, tombol = []) {
  const wadah = document.getElementById('modal');
  const tutup = () => { wadah.hidden = true; wadah.replaceChildren(); };
  wadah.hidden = false;
  ganti(wadah, el('div', { kelas: 'kartu modal-isi' },
    el('div', { kelas: 'modal-kepala' }, el('h2', {}, judul), el('button', { kelas: 'ikon-tombol', onclick: tutup, 'aria-label': 'Tutup' }, ikon('tutup', 20))),
    el('div', { kelas: 'modal-badan' }, isi),
    tombol.length ? el('div', { kelas: 'baris' }, tombol) : null));
  return tutup;
}

const PEMILIH_ANIMASI = 'h1, .sapa, .kartu, .aksi, .daftar > li, .cek, .kosong, .kembali';

// Memberi nomor urut ke elemen tab yang baru tampil lalu menyalakan animasi masuk (CSS: .isi-tab.baru).
function animasiMasuk(isi) {
  isi.classList.remove('baru');
  [...isi.querySelectorAll(PEMILIH_ANIMASI)].forEach((n, i) => n.style.setProperty('--i', Math.min(i, 14)));
  void isi.offsetWidth;
  isi.classList.add('baru');
  clearTimeout(isi._animasi);
  isi._animasi = setTimeout(() => isi.classList.remove('baru'), 1400);
}

export const pemuat = () => el('div', { kelas: 'memuat', role: 'status', 'aria-label': 'Memuat' }, el('i'), el('i'), el('i'));

export function buatTab(wadah, daftar, awal) {
  const bar = el('nav', { kelas: 'navbawah', 'aria-label': 'Menu utama' });
  const isi = el('div', { kelas: 'isi-tab' });
  const kunciSimpan = 'tabAktif:' + wadah.dataset.peran;
  let nomor = 0;
  const pilih = (t) => {
    const saya = ++nomor;
    [...bar.children].forEach((b) => {
      const aktif = b.dataset.id === t.id;
      b.classList.toggle('aktif', aktif);
      b.setAttribute('aria-current', aktif ? 'page' : 'false');
    });
    localStorage.setItem(kunciSimpan, t.id);
    isi.classList.remove('baru');
    ganti(isi, pemuat());
    Promise.resolve(t.render(isi))
      .catch((g) => { if (saya === nomor) ganti(isi, el('div', { kelas: 'kosong' }, el('p', { kelas: 'galat' }, g.message), el('button', { kelas: 'tombol sekunder', onclick: () => pilih(t) }, 'Coba lagi'))); })
      .then(() => { if (saya === nomor) animasiMasuk(isi); });
  };
  daftar.forEach((t) => bar.append(el('button', { 'data-id': t.id, onclick: () => pilih(t) }, el('span', { kelas: 'nav-ikon' }, ikon(t.ikon || t.id)), el('span', { kelas: 'nav-label' }, t.label))));
  ganti(wadah, isi, bar);
  const pindah = (id) => { const t = daftar.find((x) => x.id === id); if (t) pilih(t); };
  const simpan = localStorage.getItem(kunciSimpan);
  pilih(daftar.find((t) => t.id === (awal || simpan)) || daftar[0]);
  return { pindah };
}

export function kosong(judul, keterangan, tombol) {
  return el('div', { kelas: 'kosong' }, el('div', { kelas: 'kosong-ikon' }, ikon('kosong', 36)), el('b', {}, judul), keterangan ? el('p', { kelas: 'redup' }, keterangan) : null, tombol || null);
}

export function langkah(daftar) {
  return el('ol', { kelas: 'langkah' }, daftar.map((t) => el('li', {}, t)));
}

export function kartu(judul, ...isi) {
  return el('section', { kelas: 'kartu' }, judul ? el('h3', {}, judul) : null, ...isi);
}

export function medan(label, kontrol) {
  return el('label', { kelas: 'medan' }, el('span', {}, label), kontrol);
}

export function tanya(pesan) {
  return new Promise((selesai) => {
    const tutup = modal('Konfirmasi', el('p', {}, pesan), [
      el('button', { kelas: 'tombol bahaya', onclick: () => { tutup(); selesai(true); } }, 'Ya'),
      el('button', { kelas: 'tombol sekunder', onclick: () => { tutup(); selesai(false); } }, 'Batal')
    ]);
  });
}

// Sapaan di Beranda: judul besar + stiker tanggal.
export function sapa(nama, kata = 'Halo') {
  const hari = new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short' });
  return el('div', { kelas: 'sapa' }, el('h1', {}, `${kata}, ${nama}!`), el('span', { kelas: 'stiker' }, hari));
}
