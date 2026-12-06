import { el, ganti, kartu, medan, toast, jalankanForm, tanggalJam } from './dom.js';
import { panggil } from './api.js';
import { unduhXlsx, unduhCsv } from './impor.js';

const lokal = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const labelStatus = { belum: 'Belum', berjalan: 'Mengerjakan', selesai: 'Selesai', perlu_dinilai: 'Perlu dinilai' };

export async function tabTugas(isi, ctx) {
  const [{ paket }, { kelas }, { tugas }] = await Promise.all([panggil('paketDaftar'), panggil('kelasDaftar'), panggil('tugasDaftar')]);
  const sekarang = new Date();
  const f = {
    paket: el('select', {}, paket.map((p) => el('option', { value: p.id }, p.judul))),
    kelas: el('select', {}, kelas.map((k) => el('option', { value: k.id }, `${k.id} (${k.jumlah} siswa)`))),
    judul: el('input', { placeholder: 'Kosongkan untuk memakai judul paket' }),
    buka: el('input', { type: 'datetime-local', value: lokal(sekarang) }),
    tutup: el('input', { type: 'datetime-local', value: lokal(new Date(sekarang.getTime() + 86400000)) }),
    durasi: el('input', { type: 'number', min: 1, max: 240, value: 30 }),
    kunci: el('input', { type: 'checkbox', style: 'width:auto;min-height:0' })
  };
  const pesan = el('p', { kelas: 'galat' });
  const tombol = el('button', { kelas: 'tombol', type: 'submit' }, 'Buat tugas');
  ganti(isi, el('div', { kelas: 'kisi' },
    kartu('Tugas baru', el('form', { onsubmit: (e) => { e.preventDefault(); jalankanForm(tombol, pesan, async () => {
      await panggil('tugasBuat', { paketId: f.paket.value, kelas: f.kelas.value, judul: f.judul.value, buka: new Date(f.buka.value).toISOString(), tutup: new Date(f.tutup.value).toISOString(), durasi: Number(f.durasi.value), kunci: f.kunci.checked });
      toast('Tugas dibuat.', 'sukses');
      tabTugas(isi, ctx);
    }); } }, medan('Paket soal', f.paket), medan('Kelas', f.kelas), medan('Judul', f.judul), medan('Dibuka', f.buka), medan('Ditutup', f.tutup), medan('Durasi pengerjaan (menit)', f.durasi),
    el('label', { kelas: 'baris', style: 'margin-bottom:.75rem' }, f.kunci, 'Kunci perangkat siswa saat mengerjakan'), tombol, pesan)),
    kartu('Daftar tugas', tugas.length ? el('ul', { kelas: 'daftar' }, tugas.map((t) => el('li', {}, el('div', {}, el('b', {}, t.judul), el('div', { kelas: 'redup kecil' }, `${t.kelas} · tutup ${tanggalJam(t.tutup)}`)),
      el('button', { kelas: 'tombol sekunder kecil', onclick: () => hasil(isi, ctx, t.id) }, 'Hasil')))) : el('p', { kelas: 'redup' }, 'Belum ada tugas.'))));
}

async function hasil(isi, ctx, id) {
  const h = await panggil('tugasHasil', { id });
  const uraian = h.soal.filter((s) => s.jenis === 'uraian');
  const aoa = () => [['NIS', 'Nama', 'Status', 'Nilai'], ...h.baris.map((b) => [b.siswa, b.nama, labelStatus[b.status], b.nilai ?? ''])];

  const penilaian = (b) => b.pengerjaanId && b.status !== 'belum' && b.status !== 'berjalan' && uraian.length ? el('details', {}, el('summary', {}, 'Nilai uraian'),
    uraian.map((s) => {
      const skor = el('select', {}, [0, 0.25, 0.5, 0.75, 1].map((v) => el('option', { value: v, selected: b.skor[s.id] === v }, `${v * 100}%`)));
      const info = el('p', { kelas: 'redup kecil' });
      return el('div', { kelas: 'soal-editor' }, el('p', {}, el('b', {}, s.teks)), el('p', { kelas: 'redup kecil' }, 'Rubrik: ' + s.kunci), el('p', { kelas: 'catatan' }, b.jawab[s.id] || '(kosong)'),
        el('div', { kelas: 'baris' }, skor,
          el('button', { kelas: 'tombol kecil', onclick: async () => { const r = await panggil('tugasNilai', { pengerjaanId: b.pengerjaanId, soalId: s.id, skor: Number(skor.value) }); toast(`Nilai ${b.nama}: ${r.nilai}`, 'sukses'); } }, 'Simpan'),
          el('button', { kelas: 'tombol sekunder kecil', onclick: async () => { try { const r = await panggil('aiNilai', { pengerjaanId: b.pengerjaanId, soalId: s.id }, { batas: 90000 }); skor.value = r.skor; info.textContent = `Saran AI: ${r.skor * 100}%. ${r.alasan} (periksa lalu tekan Simpan)`; } catch (g) { toast(g.message, 'galat'); } } }, 'Saran AI')), info);
    })) : null;

  ganti(isi, kartu(h.tugas.judul,
    el('div', { kelas: 'baris', style: 'margin-bottom:1rem' }, el('button', { kelas: 'tombol sekunder', onclick: () => tabTugas(isi, ctx) }, 'Kembali'),
      el('button', { kelas: 'tombol', onclick: () => unduhXlsx(`nilai-${h.tugas.judul}.xlsx`, aoa()) }, 'Ekspor Excel'), el('button', { kelas: 'tombol sekunder', onclick: () => unduhCsv(`nilai-${h.tugas.judul}.csv`, aoa()) }, 'Ekspor CSV')),
    el('div', { kelas: 'tabel-gulung' }, el('table', { kelas: 'tabel' }, el('thead', {}, el('tr', {}, ['Nama', 'Status', 'Nilai'].map((t) => el('th', {}, t)))),
      el('tbody', {}, h.baris.map((b) => el('tr', {}, el('td', {}, b.nama, penilaian(b)), el('td', {}, labelStatus[b.status]), el('td', {}, b.nilai ?? '-')))))),
    ));
}
