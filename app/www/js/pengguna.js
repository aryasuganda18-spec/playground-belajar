import { el, ganti, kartu, medan, modal, toast, jalankanForm, tanya } from './dom.js';
import { panggil } from './api.js';
import { muatXlsx } from './impor.js';
import { eksporDialog } from './ekspor.js';
import { dialogTambahKelas } from './kelas-dialog.js';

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

const tampilKredensial = (judul, aoa, ket) => modal(judul, el('div', {}, el('p', {}, ket), el('div', { kelas: 'tabel-gulung' }, el('table', { kelas: 'tabel' }, el('tbody', {}, aoa.map((b, i) => el('tr', {}, b.map((s) => el(i ? 'td' : 'th', {}, s ?? ''))))))),
  el('div', { kelas: 'baris', style: 'margin-top:1rem' }, el('button', { kelas: 'tombol', onclick: () => eksporDialog('akun-baru', aoa) }, 'Simpan / salin'))));

// Dipakai admin (semua pengguna) dan guru (siswa di kelas yang diampu)
export async function tabPengguna(isi, ctx) {
  const admin = ctx.pengguna.peran === 'admin';
  const [{ pengguna }, { kelas }] = await Promise.all([panggil('penggunaDaftar'), panggil('kelasDaftar')]);
  const muat = () => tabPengguna(isi, ctx);
  const cari = el('input', { type: 'search', placeholder: 'Cari nama atau ID', oninput: gambar });
  const sKelas = el('select', { onchange: gambar }, el('option', { value: '' }, 'Semua kelas'), kelas.map((k) => el('option', { value: k.id }, `${k.id} (${k.jumlah})`)));
  const sPeran = admin ? el('select', { onchange: gambar }, [['', 'Semua peran'], ['siswa', 'Siswa'], ['guru', 'Guru'], ['admin', 'Admin']].map(([v, t]) => el('option', { value: v }, t))) : null;
  const wadah = el('div', { kelas: 'tabel-gulung' });
  const jumlah = el('p', { kelas: 'redup kecil' });

  const opsiKelas = (nilai) => el('select', {}, kelas.map((k) => el('option', { value: k.id, selected: k.id === nilai }, k.id)));

  function formUbah(p) {
    const nama = el('input', { value: p.nama });
    const kls = opsiKelas(p.kelas);
    const peran = el('select', {}, ['siswa', 'guru', 'admin'].map((v) => el('option', { value: v, selected: v === p.peran }, v)));
    const pesan = el('p', { kelas: 'galat' });
    const simpan = el('button', { kelas: 'tombol', onclick: () => jalankanForm(simpan, pesan, async () => {
      const d = { id: p.id, nama: nama.value };
      if (p.peran === 'siswa' && kelas.length) d.kelas = kls.value;
      if (admin && peran.value !== p.peran) d.peran = peran.value;
      await panggil('penggunaUbah', d);
      tutup(); toast('Perubahan disimpan.', 'sukses'); muat();
    }) }, 'Simpan');
    const tutup = modal(`Ubah ${p.id}`, el('div', {}, medan('Nama', nama), p.peran === 'siswa' && kelas.length ? medan('Kelas', kls) : null, admin ? medan('Peran', peran) : null, pesan), [simpan]);
  }

  async function resetPin(p) {
    if (!(await tanya(`Buat ${p.peran === 'siswa' ? 'PIN' : 'kata sandi'} baru untuk ${p.nama}? Yang lama tidak berlaku lagi.`))) return;
    try {
      const r = await panggil('penggunaPin', { id: p.id });
      tampilKredensial('Kredensial baru', [['ID', 'Nama', p.peran === 'siswa' ? 'PIN' : 'Kata sandi'], [p.id, p.nama, r.pin]], 'Tampil sekali saja. Catat atau bagikan ke yang bersangkutan.');
    } catch (g) { toast(g.message, 'galat'); }
  }
  const ubahAktif = async (p) => {
    if (p.aktif && !(await tanya(`Nonaktifkan ${p.nama}? Akun tidak bisa masuk sampai diaktifkan lagi.`))) return;
    try { await panggil('penggunaUbah', { id: p.id, aktif: !p.aktif }); toast(p.aktif ? 'Akun dinonaktifkan.' : 'Akun diaktifkan.', 'sukses'); muat(); } catch (g) { toast(g.message, 'galat'); }
  };
  const hapus = async (p) => {
    if (!(await tanya(`Hapus akun ${p.nama} (${p.id}) secara permanen? ${p.peran === 'siswa' ? 'Nilai dan jawabannya ikut terhapus.' : 'Paket, tugas, dan materinya dialihkan ke Anda.'}`))) return;
    try { await panggil('penggunaHapus', { id: p.id }); toast('Akun dihapus.', 'sukses'); muat(); } catch (g) { toast(g.message, 'galat'); }
  };

  function gambar() {
    const q = cari.value.trim().toLowerCase();
    const daftar = pengguna.filter((p) => (!q || p.nama.toLowerCase().includes(q) || p.id.toLowerCase().includes(q)) && (!sKelas.value || p.kelas === sKelas.value) && (!sPeran || !sPeran.value || p.peran === sPeran.value));
    jumlah.textContent = `${daftar.length} dari ${pengguna.length} akun`;
    ganti(wadah, daftar.length ? el('table', { kelas: 'tabel' }, el('thead', {}, el('tr', {}, ['ID', 'Nama', 'Kelas', 'Peran', ''].map((t) => el('th', {}, t)))),
      el('tbody', {}, daftar.map((p) => el('tr', {}, el('td', {}, p.id), el('td', {}, p.nama, p.aktif ? null : el('span', { kelas: 'lencana waspada', style: 'margin-left:.4rem' }, 'nonaktif')), el('td', {}, p.kelas || '-'), el('td', {}, p.peran),
        el('td', {}, el('div', { kelas: 'baris' },
          el('button', { type: 'button', kelas: 'tombol-teks', onclick: () => formUbah(p) }, 'Ubah'),
          el('button', { type: 'button', kelas: 'tombol-teks', onclick: () => resetPin(p) }, 'Reset PIN'),
          admin ? el('button', { type: 'button', kelas: 'tombol-teks', onclick: () => ubahAktif(p) }, p.aktif ? 'Nonaktifkan' : 'Aktifkan') : null,
          admin ? el('button', { type: 'button', kelas: 'tombol-teks', onclick: () => hapus(p) }, 'Hapus') : null)))))) : el('p', { kelas: 'redup' }, 'Tidak ada akun yang cocok.'));
  }

  function formTambah() {
    const f = {
      peran: admin ? el('select', { onchange: ubahPeran }, [['siswa', 'Siswa'], ['guru', 'Guru'], ['admin', 'Admin']].map(([v, t]) => el('option', { value: v }, t))) : null,
      nama: el('input', { placeholder: 'Nama lengkap' }), nis: el('input', { autocapitalize: 'none', placeholder: 'NIS atau ID' }),
      email: el('input', { type: 'email', autocapitalize: 'none', placeholder: 'email@sekolah.sch.id' }), kelas: opsiKelas(), sandi: el('input', { placeholder: 'Kosongkan agar dibuat otomatis' })
    };
    const bidang = el('div', {});
    const peranSekarang = () => (f.peran ? f.peran.value : 'siswa');
    function ubahPeran() {
      const s = peranSekarang() === 'siswa';
      ganti(bidang, medan('Nama', f.nama), medan(s ? 'NIS (jadi ID masuk)' : 'ID (boleh kosong)', f.nis), s ? medan('Kelas', f.kelas) : medan('Email (untuk masuk)', f.email), medan(s ? 'PIN (minimal 6)' : 'Kata sandi (minimal 8)', f.sandi));
    }
    ubahPeran();
    const pesan = el('p', { kelas: 'galat' });
    const buat = el('button', { kelas: 'tombol', onclick: () => jalankanForm(buat, pesan, async () => {
      const s = peranSekarang() === 'siswa';
      if (s && !kelas.length) throw new Error('Belum ada kelas. Buat kelas dulu atau minta admin menetapkan kelas untuk Anda.');
      const r = await panggil('akunBuat', { peran: peranSekarang(), nama: f.nama.value, nis: f.nis.value, email: f.email.value, kelas: s ? f.kelas.value : undefined, sandi: f.sandi.value });
      tutup();
      tampilKredensial('Akun dibuat', [['ID', 'Nama', 'Peran', s ? 'PIN' : 'Kata sandi'], [r.id, r.nama, r.peran, r.pin]], 'Catat sekarang. PIN atau kata sandi ini tidak ditampilkan lagi.');
      muat();
    }) }, 'Buat akun');
    const tutup = modal('Tambah akun', el('div', {}, f.peran ? medan('Peran', f.peran) : null, bidang, pesan), [buat]);
  }

  const berkas = el('input', { type: 'file', accept: '.csv,.xlsx,.xls', hidden: true, onchange: async () => {
    try {
      const baris = (await bacaTabel(berkas.files[0])).map((r) => ({ id: r.nis || r.id, nama: r.nama, kelas: r.kelas, peran: r.peran || 'siswa', pin: r.pin, email: r.email }));
      const h = await panggil('penggunaImpor', { baris });
      const aoa = [['ID', 'Nama', 'Peran', 'Kelas', 'PIN / kata sandi'], ...h.akun.map((a) => [a.id, a.nama, a.peran, a.kelas, a.pin])];
      tampilKredensial('Hasil impor', aoa, `${h.akun.length} akun dibuat${h.gagal.length ? `, ${h.gagal.length} gagal: ${h.gagal.map((x) => `${x.id} (${x.alasan})`).join('; ')}` : ''}. PIN hanya tampil sekali.`);
      muat();
    } catch (g) { toast(g.message, 'galat'); }
    berkas.value = '';
  } });

  ganti(isi, kartu(admin ? 'Pengguna' : 'Siswa saya',
    el('p', { kelas: 'redup' }, admin ? 'Kelola semua akun. Impor CSV/Excel dengan kolom: nis (atau id), nama, kelas, peran, email (guru/admin), pin (boleh kosong).' : 'Buat dan kelola akun siswa di kelas yang Anda ampu. Impor CSV/Excel dengan kolom: nis, nama, kelas, pin (boleh kosong).'),
    el('div', { kelas: 'baris', style: 'margin-bottom:1rem' }, el('button', { type: 'button', kelas: 'tombol', onclick: formTambah }, 'Tambah akun'), el('button', { type: 'button', kelas: 'tombol sekunder', onclick: () => dialogTambahKelas(muat) }, 'Tambah kelas'), el('button', { type: 'button', kelas: 'tombol sekunder', onclick: () => berkas.click() }, 'Impor CSV / Excel'), berkas),
    el('div', { kelas: 'baris', style: 'margin-bottom:.5rem' }, cari, sKelas, sPeran), jumlah, wadah));
  gambar();
}
