export function el(tag, atribut = {}, ...anak) {
  const node = document.createElement(tag);
  for (const [nama, nilai] of Object.entries(atribut)) {
    if (nilai === false || nilai === null || nilai === undefined) continue;
    if (nama === 'kelas') node.className = nilai;
    else if (nama === 'untuk') node.htmlFor = nilai;
    else if (nama in node) node[nama] = nilai;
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

export function pilihanKelas(daftar, atribut = {}) {
  return el('select', atribut, daftar.map((k) => el('option', { value: k.id }, k.nama)));
}

export function pesan(jenis, isi) {
  return el('p', { kelas: jenis }, isi);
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
    el('div', { kelas: 'baris spasi' }, el('h2', {}, judul), el('button', { kelas: 'tombol-teks', onclick: tutup, 'aria-label': 'Tutup' }, 'Tutup')),
    el('div', { kelas: 'modal-badan' }, isi),
    tombol.length ? el('div', { kelas: 'baris' }, tombol) : null));
  return tutup;
}

export function buatTab(wadah, daftar, awal) {
  const bar = el('nav', { kelas: 'tab' });
  const isi = el('div', { kelas: 'isi-tab' });
  const pilih = (t) => {
    [...bar.children].forEach((b) => b.classList.toggle('aktif', b.dataset.id === t.id));
    localStorage.setItem('tabAktif:' + wadah.dataset.peran, t.id);
    ganti(isi, el('p', { kelas: 'redup' }, 'Memuat...'));
    Promise.resolve(t.render(isi)).catch((g) => ganti(isi, el('p', { kelas: 'galat' }, g.message)));
  };
  daftar.forEach((t) => bar.append(el('button', { 'data-id': t.id, onclick: () => pilih(t) }, t.label)));
  ganti(wadah, bar, isi);
  const simpan = localStorage.getItem('tabAktif:' + wadah.dataset.peran);
  pilih(daftar.find((t) => t.id === (awal || simpan)) || daftar[0]);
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
