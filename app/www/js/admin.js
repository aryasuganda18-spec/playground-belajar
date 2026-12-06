import { el, ganti, buatTab, kartu, medan, toast, jalankanForm, modal, langkah } from './dom.js';
import { bukaBantuan } from './bantuan.js';
import { ikon } from './ikon.js';
import { kartuSesi } from './guru.js';
import { panggil } from './api.js';
import { muatXlsx, unduhXlsx, unduhCsv } from './impor.js';

export function mulaiAdmin(wadah, ctx) {
  let nav;
  nav = buatTab(wadah, [
    { id: 'beranda', label: 'Beranda', render: (i) => beranda(i, ctx, (id) => nav.pindah(id)) },
    { id: 'pengguna', label: 'Pengguna', render: tabPengguna },
    { id: 'kode', label: 'Kode', ikon: 'kode', render: tabKode },
    { id: 'pengaturan', label: 'Atur', ikon: 'atur', render: tabPengaturan },
    { id: 'log', label: 'Log', render: tabLog }
  ]);
}

async function beranda(isi, ctx, pindah) {
  const r = await panggil('ringkasan');
  const butir = (selesai, judul, ket, id) => el('li', { kelas: 'cek' + (selesai ? ' selesai' : '') }, el('span', { kelas: 'centang' }, selesai ? ikon('centang', 16) : ''), el('div', {}, el('b', {}, judul), el('div', { kelas: 'redup kecil' }, ket)), el('button', { kelas: 'tombol sekunder kecil', onclick: () => pindah(id) }, selesai ? 'Lihat' : 'Kerjakan'));
  ganti(isi, el('h1', {}, 'Siap-siap sekolah'), kartuSesi(r.sesi, () => beranda(isi, ctx, pindah)),
    el('section', { kelas: 'kartu' }, el('h2', {}, 'Daftar persiapan'),
      el('ul', { kelas: 'daftar' },
        butir(r.guru > 0, 'Akun guru', `${r.guru} guru terdaftar`, 'pengguna'),
        butir(r.siswa > 0, 'Akun siswa', `${r.siswa} siswa terdaftar`, 'pengguna'),
        butir(r.kodeAktif > 0, 'Kode operator', `${r.kodeAktif} kode aktif untuk buka kunci perangkat`, 'kode'),
        butir(r.aiSiap, 'Kunci AI (opsional)', r.aiSiap ? 'AI siap dipakai' : 'Belum diisi. Aplikasi tetap jalan tanpa AI', 'pengaturan'))),
    r.kuisAktif ? el('section', { kelas: 'kartu sorot' }, el('div', { kelas: 'redup kecil' }, 'Kuis sedang berjalan'), el('div', { kelas: 'kode-kecil' }, r.kuisAktif.kode)) : null,
    el('button', { kelas: 'tombol-teks', onclick: () => bukaBantuan('admin') }, 'Lihat cara memakai'));
}

function parseCsv(teks) {
  const baris = teks.replace(/\r/g, '').split('\n').map((b) => b.trim()).filter(Boolean);
  const pemisah = baris[0]?.includes(';') ? ';' : ',';
  const kepala = baris.shift().split(pemisah).map((h) => h.trim().toLowerCase());
  return baris.map((b) => Object.fromEntries(b.split(pemisah).map((v, i) => [kepala[i], v.trim()])));
}

async function bacaTabel(file) {
  if (/\.csv$/i.test(file.name)) return parseCsv(await file.text());
  const XLSX = await muatXlsx();
  const buku = XLSX.read(await file.arrayBuffer(), { type: 'array' });
  return XLSX.utils.sheet_to_json(buku.Sheets[buku.SheetNames[0]], { defval: '' }).map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k.trim().toLowerCase(), String(v).trim()])));
}

async function tabPengguna(isi) {
  const { pengguna } = await panggil('penggunaDaftar');
  const berkas = el('input', { type: 'file', accept: '.csv,.xlsx,.xls', hidden: true, onchange: async () => {
    try {
      const baris = (await bacaTabel(berkas.files[0])).map((r) => ({ id: r.nis || r.id, nama: r.nama, kelas: r.kelas, peran: r.peran || 'siswa', pin: r.pin }));
      const h = await panggil('penggunaImpor', { baris }, { batas: 90000 });
      const aoa = [['ID', 'Nama', 'Peran', 'Kelas', 'PIN'], ...h.akun.map((a) => [a.id, a.nama, a.peran, a.kelas, a.pin])];
      modal('Akun dibuat', el('div', {}, el('p', {}, `${h.akun.length} akun diproses. PIN hanya ditampilkan sekali, unduh sekarang.`),
        el('div', { kelas: 'baris' }, el('button', { kelas: 'tombol', onclick: () => unduhXlsx('pin-akun.xlsx', aoa) }, 'Unduh Excel'), el('button', { kelas: 'tombol sekunder', onclick: () => unduhCsv('pin-akun.csv', aoa) }, 'Unduh CSV'))));
      tabPengguna(isi);
    } catch (g) { toast(g.message, 'galat'); }
    berkas.value = '';
  } });
  ganti(isi, kartu('Pengguna',
    el('p', { kelas: 'redup' }, 'Impor CSV/Excel dengan kolom: nis (atau id), nama, kelas, peran (siswa/guru/admin), pin (boleh kosong, otomatis dibuat).'),
    el('div', { kelas: 'baris', style: 'margin-bottom:1rem' }, el('button', { kelas: 'tombol', onclick: () => berkas.click() }, 'Impor akun'), berkas),
    el('div', { kelas: 'tabel-gulung' }, el('table', { kelas: 'tabel' }, el('thead', {}, el('tr', {}, ['ID', 'Nama', 'Kelas', 'Peran', ''].map((t) => el('th', {}, t)))),
      el('tbody', {}, pengguna.map((p) => el('tr', {}, el('td', {}, p.id), el('td', {}, p.nama), el('td', {}, p.kelas), el('td', {}, p.peran),
        el('td', {}, el('button', { kelas: 'tombol-teks', onclick: async () => { const r = await panggil('penggunaPin', { id: p.id }); modal('PIN baru', el('p', {}, `${p.nama}: `, el('b', {}, r.pin))); } }, 'Reset PIN')))))))));
}

async function tabKode(isi) {
  const { kode } = await panggil('operatorDaftarKode');
  const jumlah = el('input', { type: 'number', min: 1, max: 20, value: 5 });
  const jam = el('input', { type: 'number', min: 1, max: 72, value: 24 });
  const pesan = el('p', { kelas: 'galat' });
  const tombol = el('button', { kelas: 'tombol', type: 'submit' }, 'Buat kode');
  ganti(isi, el('div', { kelas: 'kisi' },
    kartu('Kode operator (lepas kunci)', el('p', { kelas: 'redup' }, 'Kode sekali pakai untuk membuka kunci perangkat siswa yang bermasalah. Hanya operator yang melihatnya, dan hanya ditampilkan sekali. Simpan di tempat aman, jangan dibagikan ke siswa.'),
      el('form', { onsubmit: (e) => { e.preventDefault(); jalankanForm(tombol, pesan, async () => {
        const h = await panggil('operatorBuatKode', { jumlah: Number(jumlah.value), jam: Number(jam.value) }, { batas: 60000 });
        modal('Kode operator baru', el('div', {}, el('p', { kelas: 'redup' }, `Berlaku sampai ${new Date(h.berlakuSampai).toLocaleString('id-ID')}. Catat sekarang.`),
          el('ul', { kelas: 'daftar' }, h.kode.map((k) => el('li', {}, el('b', { style: 'font-family:ui-monospace,monospace;font-size:1.2rem;letter-spacing:.1em' }, k.kode))))));
        tabKode(isi);
      }); } }, medan('Jumlah kode', jumlah), medan('Berlaku (jam)', jam), tombol, pesan)),
    kartu('Riwayat kode', kode.length ? el('ul', { kelas: 'daftar' }, kode.slice(0, 20).map((k) => el('li', {}, el('span', { kelas: 'redup kecil' }, k.id), el('span', { kelas: `lencana ${k.dipakaiOleh ? 'waspada' : k.berlakuSampai < Date.now() ? '' : 'ok'}` }, k.dipakaiOleh ? `dipakai ${k.dipakaiOleh}` : k.berlakuSampai < Date.now() ? 'kedaluwarsa' : 'aktif')))) : el('p', { kelas: 'redup' }, 'Belum ada kode.'))));
}

async function tabPengaturan(isi) {
  const { pengaturan: c } = await panggil('pengaturanAmbil');
  const baris = (nilai) => el('textarea', { value: nilai.join('\n') });
  const f = {
    sekolah: el('input', { value: c.sekolah }),
    modeSiswa: el('select', {}, [['terfilter', 'Terfilter (SafeSearch + daftar blokir)'], ['allowlist', 'Hanya situs yang diizinkan']].map(([v, t]) => el('option', { value: v, selected: c.modeSiswa === v }, t))),
    blok: baris(c.blok), kataBlok: baris(c.kataBlok), izinSiswa: baris(c.izinSiswa),
    bookmark: el('textarea', { value: c.bookmark.map((b) => `${b.nama} | ${b.url}`).join('\n') }),
    aiBatasSiswa: el('input', { type: 'number', min: 0, value: c.aiBatasSiswa }), aiBatasGuru: el('input', { type: 'number', min: 0, value: c.aiBatasGuru }),
    aiBatasHari: el('input', { type: 'number', min: 0, value: c.aiBatasHari }), aiBatasMenit: el('input', { type: 'number', min: 1, value: c.aiBatasMenit })
  };
  const daftar = (t) => t.value.split('\n').map((x) => x.trim()).filter(Boolean);
  const pesan = el('p', { kelas: 'galat' });
  const tombol = el('button', { kelas: 'tombol', type: 'submit' }, 'Simpan');
  ganti(isi, kartu('Pengaturan', el('form', { onsubmit: (e) => { e.preventDefault(); jalankanForm(tombol, pesan, async () => {
    await panggil('pengaturanSimpan', { nilai: {
      sekolah: f.sekolah.value, modeSiswa: f.modeSiswa.value, blok: daftar(f.blok), kataBlok: daftar(f.kataBlok), izinSiswa: daftar(f.izinSiswa),
      bookmark: daftar(f.bookmark).map((l) => { const [nama, url] = l.split('|').map((x) => x.trim()); return { nama, url }; }).filter((b) => /^https?:\/\//.test(b.url || '')),
      aiBatasSiswa: Number(f.aiBatasSiswa.value), aiBatasGuru: Number(f.aiBatasGuru.value), aiBatasHari: Number(f.aiBatasHari.value), aiBatasMenit: Number(f.aiBatasMenit.value)
    } });
    toast('Pengaturan tersimpan.', 'sukses');
  }); } },
  medan('Nama sekolah', f.sekolah), medan('Mode peramban siswa', f.modeSiswa),
  medan('Domain diblokir (satu per baris)', f.blok), medan('Kata kunci diblokir di alamat', f.kataBlok), medan('Domain diizinkan (mode allowlist)', f.izinSiswa),
  medan('Bookmark resmi (Nama | URL)', f.bookmark),
  el('div', { kelas: 'baris' }, medan('AI/siswa/hari', f.aiBatasSiswa), medan('AI/guru/hari', f.aiBatasGuru), medan('AI sekolah/hari', f.aiBatasHari), medan('AI/menit', f.aiBatasMenit)),
  el('p', { kelas: 'redup kecil' }, 'Model gratis OpenRouter dibatasi 20 permintaan/menit dan 50/hari (1.000/hari bila pernah top-up kredit ≥ $10). Sesuaikan angka di atas.'),
  tombol, pesan)));
}

async function tabLog(isi) {
  const { log } = await panggil('logDaftar');
  ganti(isi, kartu('Log terbaru', el('div', { kelas: 'tabel-gulung' }, el('table', { kelas: 'tabel' }, el('tbody', {}, log.map((l) => el('tr', {}, el('td', {}, new Date(l.waktu).toLocaleString('id-ID')), el('td', {}, l.pengguna), el('td', {}, l.kejadian), el('td', {}, l.rincian))))))));
}
