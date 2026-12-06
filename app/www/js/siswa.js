import { el, ganti, buatTab, kartu, toast, tanggalJam, kosong, jalankanForm } from './dom.js';
import { bukaBantuan } from './bantuan.js';
import { panggil } from './api.js';
import { jalankanKuis } from './kuis-siswa.js';
import { kerjakanTugas } from './tugas-siswa.js';
import { bukaMateri } from './materi-baca.js';
import { bukaPeramban } from './peramban.js';
import { pastikanTerkunci, selesaiKunci } from './kunci.js';

const labelStatus = { belum: 'Belum', berjalan: 'Sedang dikerjakan', selesai: 'Selesai', perlu_dinilai: 'Menunggu nilai' };

export async function mulaiSiswa(wadah, ctx) {
  if (ctx.konfig?.sesi && !ctx.konfig.sesi.aktif) {
    selesaiKunci();
    ganti(wadah, el('div', { kelas: 'kartu sorot kosong' }, el('h2', {}, 'Sesi belajar belum dibuka'),
      el('p', { kelas: 'redup' }, 'Tunggu guru membuka sesi belajar, lalu tekan Cek lagi. Setelah sesi dibuka, aplikasi akan terkunci sampai guru menutupnya.'),
      el('button', { kelas: 'tombol besar', onclick: () => ctx.muatUlang() }, 'Cek lagi')));
    return;
  }
  ganti(wadah, el('div', { kelas: 'kosong' }, el('b', {}, 'Menyiapkan mode terkunci...'), el('p', { kelas: 'redup' }, 'Setujui permintaan kunci layar dari Android bila muncul.')));
  await pastikanTerkunci({ ketikaLogoutPaksa: ctx.keluar });
  const kembali = () => mulaiSiswa(wadah, ctx);
  const awal = localStorage.getItem('kuisAktif');
  if (awal) {
    jalankanKuis(wadah, ctx, awal, kembali);
    return;
  }

  buatTab(wadah, [
    { id: 'beranda', label: 'Beranda', render: (isi) => beranda(isi, wadah, ctx, kembali) },
    { id: 'peramban', label: 'Peramban', render: (isi) => peramban(isi, ctx) },
    { id: 'ai', label: 'Tanya AI', ikon: 'ai', render: (isi) => tanyaAi(isi, ctx) }
  ]);
}

async function beranda(isi, wadah, ctx, kembali) {
  const kode = el('input', { kelas: 'kode-input', inputMode: 'numeric', maxLength: 6, placeholder: '000000', autocomplete: 'off', 'aria-label': 'Kode kuis 6 angka' });
  const pesan = el('p', { kelas: 'galat', role: 'alert' });
  const tombol = el('button', { kelas: 'tombol besar', type: 'submit' }, 'Masuk kuis');
  let sibuk = false;
  const gabung = async () => {
    if (sibuk) return;
    sibuk = true; tombol.disabled = true; pesan.className = 'redup'; pesan.textContent = 'Mencari kuis...';
    try {
      const h = await panggil('kuisGabung', { kode: kode.value });
      jalankanKuis(wadah, ctx, h.id, kembali);
    } catch (g) {
      pesan.className = 'galat'; pesan.textContent = g.jaringan ? 'Tidak ada internet. Cek koneksi lalu coba lagi.' : g.message;
    } finally { sibuk = false; tombol.disabled = false; }
  };
  kode.addEventListener('input', () => {
    kode.value = kode.value.replace(/\D/g, '').slice(0, 6);
    pesan.textContent = '';
    if (kode.value.length === 6) gabung();
  });

  const [tugas, materi] = await Promise.all([panggil('tugasDaftar'), panggil('materiDaftar')]);
  const terbuka = tugas.tugas.filter((t) => ['belum', 'berjalan'].includes(t.status));

  ganti(isi,
    el('h1', {}, `Halo, ${ctx.pengguna.nama.split(' ')[0]}`),
    el('form', { kelas: 'kartu sorot', onsubmit: (e) => { e.preventDefault(); gabung(); } },
      el('h2', {}, 'Ikut kuis live'), el('p', { kelas: 'redup' }, 'Ketik 6 angka yang ditulis guru di papan tulis.'),
      kode, tombol, pesan),
    el('section', { kelas: 'kartu' }, el('div', { kelas: 'baris spasi' }, el('h2', {}, 'Tugas'), terbuka.length ? el('span', { kelas: 'lencana ok' }, `${terbuka.length} perlu dikerjakan`) : null),
      tugas.tugas.length ? el('ul', { kelas: 'daftar' }, tugas.tugas.map((t) => {
        const buka = Date.now() >= Date.parse(t.buka) && Date.now() <= Date.parse(t.tutup);
        const mulai = ['belum', 'berjalan'].includes(t.status);
        return el('li', {}, el('div', {}, el('b', {}, t.judul), el('div', { kelas: 'redup kecil' }, buka || !mulai ? `Tutup ${tanggalJam(t.tutup)} · ${t.durasi} menit` : `Dibuka ${tanggalJam(t.buka)}`), el('span', { kelas: 'lencana' }, labelStatus[t.status] + (t.nilai !== null ? ` · ${t.nilai}` : ''))),
          mulai ? el('button', { kelas: 'tombol kecil', disabled: !buka, onclick: () => kerjakanTugas(wadah, ctx, t, kembali).catch((g) => toast(g.message, 'galat')) }, t.status === 'berjalan' ? 'Lanjutkan' : 'Mulai') : null);
      })) : kosong('Belum ada tugas', 'Kalau guru memberi PR, muncul di sini.')),
    el('section', { kelas: 'kartu' }, el('h2', {}, 'Materi'),
      materi.materi.length ? el('ul', { kelas: 'daftar' }, materi.materi.map((m) => el('li', {}, el('div', {}, el('b', {}, m.judul), el('div', { kelas: 'redup kecil' }, m.jenis)), el('button', { kelas: 'tombol sekunder kecil', onclick: () => bukaMateri(m, ctx) }, 'Buka')))) : kosong('Belum ada materi', 'Materi dari guru untuk kelasmu muncul di sini.')),
    el('button', { kelas: 'tombol-teks', onclick: () => bukaBantuan('siswa') }, 'Cara memakai aplikasi'));
}

export function peramban(isi, ctx) {
  const q = el('input', { placeholder: 'Cari atau ketik alamat situs', autocomplete: 'off' });
  ganti(isi, kartu('Peramban belajar',
    el('p', { kelas: 'redup' }, 'Pencarian memakai SafeSearch. Situs game dan media sosial diblokir.'),
    el('form', { kelas: 'baris', onsubmit: (e) => { e.preventDefault(); bukaPeramban(ctx.konfig, q.value); } }, el('div', { style: 'flex:1' }, q), el('button', { kelas: 'tombol', type: 'submit' }, 'Buka')),
    el('h3', { style: 'margin-top:1rem' }, 'Situs belajar'),
    el('div', { kelas: 'baris' }, ctx.konfig.bookmark.map((b) => el('button', { kelas: 'tombol sekunder kecil', onclick: () => bukaPeramban(ctx.konfig, b.url) }, b.nama)))));
}

function tanyaAi(isi, ctx) {
  if (!ctx.konfig.ai.siswa) { ganti(isi, kartu('Tanya AI', el('p', { kelas: 'redup' }, 'AI belum diaktifkan oleh sekolah.'))); return; }
  const q = el('textarea', { placeholder: 'Tanya tentang pelajaran. AI memberi petunjuk, bukan jawaban soal.', maxLength: 500 });
  const hasil = el('div', { kelas: 'catatan' });
  const pesan = el('p', { kelas: 'galat' });
  const tombol = el('button', { kelas: 'tombol', type: 'submit' }, 'Tanya');
  ganti(isi, kartu('Tanya AI', el('form', {
    onsubmit: (e) => {
      e.preventDefault();
      jalankanForm(tombol, pesan, async () => { hasil.textContent = (await panggil('aiTanya', { pertanyaan: q.value }, { batas: 60000 })).jawaban; });
    }
  }, q, tombol, pesan), hasil, el('p', { kelas: 'redup kecil' }, 'AI dimatikan selama kuis live. Kuota harian terbatas.')));
}
