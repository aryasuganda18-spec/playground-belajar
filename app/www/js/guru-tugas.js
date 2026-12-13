import { el, ganti, kartu, medan, kosong, toast, jalankanForm, tanggalJam, tanya } from './dom.js';
import { panggil } from './api.js';
import { eksporDialog } from './ekspor.js';
import { dialogTambahKelas } from './kelas-dialog.js';

const lokal = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const labelStatus = { belum: 'Belum mulai', berjalan: 'Mengerjakan', selesai: 'Selesai', perlu_dinilai: 'Perlu dinilai' };

export async function tabTugas(isi, ctx, pindah) {
  const [{ paket }, { kelas }, { tugas }] = await Promise.all([panggil('paketDaftar'), panggil('kelasDaftar'), panggil('tugasDaftar')]);
  const muat = () => tabTugas(isi, ctx, pindah);
  if (!kelas.length || !paket.length) {
    ganti(isi, el('h1', {}, 'Tugas / PR'), kosong('Siapkan dulu sebelum memberi tugas',
      !kelas.length ? 'Belum ada kelas. Tugas diberikan ke satu kelas.' : 'Belum ada paket soal. Tugas memakai paket soal yang sudah Anda buat.',
      !kelas.length ? el('button', { type: 'button', kelas: 'tombol', onclick: () => dialogTambahKelas(muat) }, 'Tambah kelas')
        : el('button', { type: 'button', kelas: 'tombol', onclick: () => pindah('paket') }, 'Buat paket soal')));
    return;
  }
  const sekarang = new Date();
  const f = {
    paket: el('select', {}, paket.map((p) => el('option', { value: p.id }, `${p.judul} (${p.jumlah} soal)`))),
    kelas: el('select', {}, kelas.map((k) => el('option', { value: k.id }, `${k.id} (${k.jumlah} siswa)`))),
    judul: el('input', { placeholder: 'Kosongkan untuk memakai judul paket' }),
    buka: el('input', { type: 'datetime-local', value: lokal(sekarang) }),
    tutup: el('input', { type: 'datetime-local', value: lokal(new Date(sekarang.getTime() + 86400000)) }),
    durasi: el('input', { type: 'number', min: 1, max: 240, value: 30 }),
    kunci: el('input', { type: 'checkbox', style: 'width:auto;min-height:0' })
  };
  const pesan = el('p', { kelas: 'galat' });
  const tombol = el('button', { kelas: 'tombol', type: 'submit' }, 'Buat tugas');
  const hapus = async (t) => { if (await tanya(`Hapus tugas "${t.judul}"? Jawaban dan nilai siswa ikut terhapus.`)) { await panggil('tugasHapus', { id: t.id }); toast('Tugas dihapus.', 'sukses'); muat(); } };
  ganti(isi, el('h1', {}, 'Tugas / PR'), el('div', { kelas: 'kisi' },
    kartu('Buat tugas baru', el('form', { onsubmit: (e) => { e.preventDefault(); jalankanForm(tombol, pesan, async () => {
      if (new Date(f.tutup.value) <= new Date(f.buka.value)) throw new Error('Waktu ditutup harus setelah waktu dibuka.');
      await panggil('tugasBuat', { paketId: f.paket.value, kelas: f.kelas.value, judul: f.judul.value, buka: new Date(f.buka.value).toISOString(), tutup: new Date(f.tutup.value).toISOString(), durasi: Number(f.durasi.value), kunci: f.kunci.checked });
      toast('Tugas dibuat. Siswa kelas itu akan melihatnya di Beranda.', 'sukses');
      muat();
    }); } }, medan('Paket soal', f.paket),
    el('div', {}, medan('Untuk kelas', f.kelas), el('button', { type: 'button', kelas: 'tombol-teks', onclick: () => dialogTambahKelas(muat) }, '+ Tambah kelas')),
    medan('Judul (opsional)', f.judul), medan('Dibuka', f.buka), medan('Ditutup', f.tutup), medan('Waktu mengerjakan (menit)', f.durasi),
    el('label', { kelas: 'baris cek-kotak' }, f.kunci, el('span', {}, 'Kunci perangkat siswa selama mengerjakan')),
    el('p', { kelas: 'redup kecil' }, 'Bila dicentang, HP siswa terkunci di aplikasi sejak mulai mengerjakan sampai jawaban dikumpulkan atau waktu habis.'), tombol, pesan)),
    kartu('Tugas yang sudah dibuat', tugas.length ? el('ul', { kelas: 'daftar' }, tugas.map((t) => el('li', {}, el('div', {}, el('b', {}, t.judul),
      el('div', { kelas: 'redup kecil' }, `Kelas ${t.kelas} · ditutup ${tanggalJam(t.tutup)}${t.kunci ? ' · perangkat dikunci' : ''}`)),
      el('div', { kelas: 'baris' }, el('button', { type: 'button', kelas: 'tombol sekunder kecil', onclick: () => hasil(isi, ctx, t.id, pindah) }, 'Nilai & hasil'),
        el('button', { type: 'button', kelas: 'tombol-teks', onclick: () => hapus(t) }, 'Hapus'))))) : el('p', { kelas: 'redup' }, 'Belum ada tugas.'))));
}

async function hasil(isi, ctx, id, pindah) {
  const h = await panggil('tugasHasil', { id });
  const uraian = h.soal.filter((s) => s.jenis === 'uraian');
  const sel = new Map();
  const ringkas = el('p', { kelas: 'redup' });
  const aoa = () => [['NIS', 'Nama', 'Status', 'Nilai', ...h.soal.map((_, i) => `Soal ${i + 1} (%)`)],
    ...h.baris.map((b) => [b.siswa, b.nama, labelStatus[b.status], b.nilai == null ? '' : Number(b.nilai), ...h.soal.map((s) => (typeof b.skor?.[s.id] === 'number' ? Math.round(b.skor[s.id] * 100) : ''))])];
  const hitung = () => {
    const n = (st) => h.baris.filter((b) => b.status === st).length;
    ringkas.textContent = `${n('selesai')} selesai · ${n('perlu_dinilai')} perlu dinilai · ${n('berjalan')} sedang mengerjakan · ${n('belum')} belum mulai`;
  };
  // Setelah nilai disimpan, tabel dan data ekspor ikut diperbarui (sebelumnya tetap "Perlu dinilai")
  const segar = (b) => {
    const c = sel.get(b.siswa);
    if (!c) return;
    c.status.textContent = labelStatus[b.status];
    c.status.className = 'lencana ' + (b.status === 'selesai' ? 'ok' : b.status === 'perlu_dinilai' ? 'waspada' : '');
    c.nilai.textContent = b.nilai == null || b.status === 'belum' ? '-' : String(Number(b.nilai));
    hitung();
  };

  const penilaian = (b) => (b.pengerjaanId && b.status !== 'belum' && b.status !== 'berjalan' && uraian.length ? el('details', { open: b.status === 'perlu_dinilai' }, el('summary', {}, 'Nilai soal uraian'),
    uraian.map((s) => {
      const skor = el('select', {}, [0, 0.25, 0.5, 0.75, 1].map((v) => el('option', { value: v, selected: b.skor?.[s.id] === v }, `${v * 100}%`)));
      const info = el('p', { kelas: 'redup kecil' });
      const simpan = async () => {
        const r = await panggil('tugasNilai', { pengerjaanId: b.pengerjaanId, soalId: s.id, skor: Number(skor.value) });
        (b.skor = b.skor || {})[s.id] = Number(skor.value);
        b.nilai = r.nilai;
        b.status = r.status;
        segar(b);
        toast(r.status === 'selesai' ? `Tersimpan. Nilai ${b.nama}: ${r.nilai}` : 'Tersimpan. Masih ada soal uraian lain yang belum dinilai.', 'sukses');
      };
      const saran = async () => {
        const r = await panggil('aiNilai', { pengerjaanId: b.pengerjaanId, soalId: s.id }, { batas: 90000 });
        skor.value = r.skor;
        info.textContent = `Saran AI: ${r.skor * 100}%. ${r.alasan} (periksa, lalu tekan Simpan)`;
      };
      return el('div', { kelas: 'soal-editor' }, el('p', {}, el('b', {}, s.teks)), el('p', { kelas: 'redup kecil' }, 'Rubrik: ' + s.kunci), el('p', { kelas: 'catatan' }, b.jawab?.[s.id] || '(kosong)'),
        el('div', { kelas: 'baris' }, skor, el('button', { type: 'button', kelas: 'tombol kecil', onclick: simpan }, 'Simpan nilai'),
          el('button', { type: 'button', kelas: 'tombol sekunder kecil', onclick: saran }, 'Minta saran AI')), info);
    })) : null);

  const baris = h.baris.map((b) => {
    const status = el('span', { kelas: 'lencana' }), nilai = el('td', {});
    sel.set(b.siswa, { status, nilai });
    return el('tr', {}, el('td', {}, b.nama, el('div', { kelas: 'redup kecil' }, b.siswa), penilaian(b)), el('td', {}, status), nilai);
  });
  ganti(isi,
    el('div', { kelas: 'baris spasi' }, el('button', { type: 'button', kelas: 'kembali', onclick: () => tabTugas(isi, ctx, pindah) }, '‹ Kembali ke daftar tugas'),
      el('button', { type: 'button', kelas: 'tombol', onclick: () => eksporDialog(`Nilai ${h.tugas.judul}`, aoa()) }, 'Ekspor nilai')),
    kartu(h.tugas.judul, el('p', { kelas: 'redup kecil' }, `Kelas ${h.tugas.kelas}`), ringkas,
      el('div', { kelas: 'tabel-gulung' }, el('table', { kelas: 'tabel' }, el('thead', {}, el('tr', {}, ['Siswa', 'Status', 'Nilai'].map((t) => el('th', {}, t)))), el('tbody', {}, baris)))));
  h.baris.forEach(segar);
}
