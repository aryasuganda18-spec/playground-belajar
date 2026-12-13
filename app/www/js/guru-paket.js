import { el, ganti, kartu, medan, modal, toast, jalankanForm, tanya } from './dom.js';
import { panggil } from './api.js';
import { bacaBerkasSoal, TEMPLAT_SOAL } from './impor.js';
import { eksporDialog } from './ekspor.js';

const kosong = (jenis = 'pg') => ({ jenis, teks: '', opsi: ['', '', '', ''], kunci: jenis === 'pg' ? 0 : jenis === 'isian' ? [] : '', bobot: 1, pembahasan: '' });

export async function tabPaket(isi, ctx) {
  const { paket } = await panggil('paketDaftar');
  ganti(isi, kartu('Paket soal',
    el('button', { type: 'button', kelas: 'tombol', onclick: () => editor(isi, ctx, null) }, 'Paket baru'),
    paket.length ? el('ul', { kelas: 'daftar', style: 'margin-top:1rem' }, paket.map((p) => el('li', {}, el('div', {}, el('b', {}, p.judul), el('div', { kelas: 'redup kecil' }, `${p.mapel || '-'} · ${p.jumlah} soal`)),
      el('div', { kelas: 'baris' },
        el('button', { type: 'button', kelas: 'tombol sekunder kecil', onclick: () => editor(isi, ctx, p.id) }, 'Ubah'),
        el('button', { type: 'button', kelas: 'tombol bahaya kecil', onclick: async () => { if (await tanya(`Hapus paket "${p.judul}"?`)) { await panggil('paketHapus', { id: p.id }); tabPaket(isi, ctx); } } }, 'Hapus'))))) : el('p', { kelas: 'redup' }, 'Belum ada paket soal.')));
}

async function editor(isi, ctx, id) {
  let judul = '', mapel = '';
  let soal = [];
  if (id) {
    const p = await panggil('paketAmbil', { id });
    judul = p.judul; mapel = p.mapel; soal = p.soal;
  } else soal = [kosong()];

  const daftar = el('div', {});
  const pesan = el('p', { kelas: 'galat' });
  const tJudul = el('input', { value: judul, placeholder: 'Judul paket' });
  const tMapel = el('input', { value: mapel, placeholder: 'Mata pelajaran' });

  const gambarSoal = () => ganti(daftar, soal.map((s, i) => {
    const jenis = el('select', { onchange: () => { Object.assign(soal[i], { ...kosong(jenis.value), teks: s.teks, bobot: s.bobot }); gambarSoal(); } },
      [['pg', 'Pilihan ganda'], ['isian', 'Isian singkat'], ['uraian', 'Uraian']].map(([v, t]) => el('option', { value: v, selected: s.jenis === v }, t)));
    const teks = el('textarea', { value: s.teks, placeholder: 'Teks soal', oninput: () => { s.teks = teks.value; } });
    let kunci;
    if (s.jenis === 'pg') {
      kunci = el('div', {}, s.opsi.map((o, j) => el('div', { kelas: 'baris', style: 'margin-bottom:.4rem' },
        el('input', { type: 'radio', name: 'k' + i, checked: s.kunci === j, style: 'width:auto;min-height:0', onchange: () => { s.kunci = j; } }),
        el('div', { style: 'flex:1' }, el('input', { value: o, placeholder: `Opsi ${'ABCDEF'[j]}`, oninput: (e) => { s.opsi[j] = e.target.value; } })))),
      s.opsi.length < 6 ? el('button', { type: 'button', kelas: 'tombol-teks', onclick: () => { s.opsi.push(''); gambarSoal(); } }, '+ opsi') : null,
      el('p', { kelas: 'redup kecil' }, 'Pilih bulatan di samping opsi yang benar.'));
    } else if (s.jenis === 'isian') {
      kunci = medan('Jawaban yang diterima (pisahkan dengan |)', el('input', { value: [].concat(s.kunci).join('|'), oninput: (e) => { s.kunci = e.target.value.split('|'); } }));
    } else {
      kunci = medan('Rubrik / kunci penilaian', el('textarea', { value: s.kunci, oninput: (e) => { s.kunci = e.target.value; } }));
    }
    return el('div', { kelas: 'soal-editor' },
      el('div', { kelas: 'baris spasi' }, el('b', {}, `Soal ${i + 1}`), el('div', { kelas: 'baris' }, jenis,
        el('button', { type: 'button', kelas: 'tombol-teks', onclick: () => { soal.splice(i, 1); gambarSoal(); } }, 'Hapus'))),
      teks, kunci,
      el('div', { kelas: 'baris' }, medan('Bobot', el('input', { type: 'number', min: 1, max: 10, value: s.bobot, style: 'width:90px', oninput: (e) => { s.bobot = Number(e.target.value) || 1; } })),
        el('div', { style: 'flex:1' }, medan('Pembahasan (opsional)', el('input', { value: s.pembahasan || '', oninput: (e) => { s.pembahasan = e.target.value; } })))));
  }));

  const berkas = el('input', { type: 'file', accept: '.xlsx,.xls,.csv,.docx,.txt', hidden: true, onchange: async () => {
    try {
      const baru = await bacaBerkasSoal(berkas.files[0]);
      if (!baru.length) throw new Error('Tidak ada soal yang terbaca. Cek format berkas.');
      soal = soal.filter((s) => s.teks.trim()).concat(baru);
      gambarSoal();
      toast(`${baru.length} soal diimpor. Periksa lalu simpan.`, 'sukses');
    } catch (g) { toast(g.message, 'galat'); }
    berkas.value = '';
  } });

  const simpan = el('button', { type: 'button', kelas: 'tombol', onclick: () => jalankanForm(simpan, pesan, async () => {
    await panggil('paketSimpan', { id, judul: tJudul.value, mapel: tMapel.value, soal });
    toast('Paket tersimpan.', 'sukses');
    tabPaket(isi, ctx);
  }) }, 'Simpan paket');

  gambarSoal();
  ganti(isi, kartu(id ? 'Ubah paket' : 'Paket baru',
    medan('Judul', tJudul), medan('Mata pelajaran', tMapel),
    el('div', { kelas: 'baris', style: 'margin-bottom:1rem' },
      el('button', { type: 'button', kelas: 'tombol sekunder', onclick: () => { soal.push(kosong()); gambarSoal(); } }, '+ Soal'),
      el('button', { type: 'button', kelas: 'tombol sekunder', onclick: () => berkas.click() }, 'Impor Excel / Word'),
      el('button', { type: 'button', kelas: 'tombol-teks', onclick: () => eksporDialog('Templat soal', TEMPLAT_SOAL) }, 'Unduh templat Excel'),
      el('button', { type: 'button', kelas: 'tombol sekunder', onclick: () => dialogAi(ctx, (baru) => { soal = soal.filter((s) => s.teks.trim()).concat(baru); gambarSoal(); }) }, 'Buat dengan AI'), berkas),
    daftar, pesan,
    el('div', { kelas: 'baris' }, simpan, el('button', { type: 'button', kelas: 'tombol sekunder', onclick: () => tabPaket(isi, ctx) }, 'Batal'))));
}

function dialogAi(ctx, tambah) {
  const topik = el('input', { placeholder: 'Topik, misalnya: sistem peredaran darah' });
  const jumlah = el('input', { type: 'number', min: 1, max: 40, value: 10 });
  const tingkat = el('input', { value: 'SMP kelas 7' });
  const jenis = { pg: true, isian: false, uraian: false };
  const kotak = Object.keys(jenis).map((j) => el('label', { kelas: 'baris' }, el('input', { type: 'checkbox', checked: jenis[j], style: 'width:auto;min-height:0', onchange: (e) => { jenis[j] = e.target.checked; } }), { pg: 'Pilihan ganda', isian: 'Isian', uraian: 'Uraian' }[j]));
  const sumberWadah = el('div', {});
  const terpilih = new Map();
  const pesan = el('p', { kelas: 'galat' });
  const cari = el('button', { type: 'button', kelas: 'tombol sekunder', onclick: () => jalankanForm(cari, pesan, async () => {
    const { sumber } = await panggil('aiCariSumber', { q: topik.value }, { batas: 30000 });
    terpilih.clear();
    ganti(sumberWadah, sumber.length ? el('ul', { kelas: 'daftar' }, sumber.map((s) => el('li', {}, el('label', { kelas: 'baris' }, el('input', { type: 'checkbox', style: 'width:auto;min-height:0', onchange: (e) => (e.target.checked ? terpilih.set(s.judul, s.ekstrak) : terpilih.delete(s.judul)) }),
      el('span', {}, el('b', {}, s.judul), el('div', { kelas: 'redup kecil' }, s.ekstrak.slice(0, 140) + '...'), el('a', { href: s.url, target: '_blank', rel: 'noopener' }, 'Sumber'))))) ) : el('p', { kelas: 'redup' }, 'Tidak ada sumber ditemukan.'));
  }) }, 'Cari sumber (Wikipedia)');
  const buat = el('button', { type: 'button', kelas: 'tombol', onclick: () => jalankanForm(buat, pesan, async () => {
    const sumber = [...terpilih.entries()].map(([j, e]) => `${j}: ${e}`).join('\n\n');
    const h = await panggil('aiBuatSoal', { topik: topik.value, jumlah: Number(jumlah.value), tingkat: tingkat.value, jenis: Object.keys(jenis).filter((j) => jenis[j]), sumber }, { batas: 170000 });
    tambah(h.soal);
    tutup();
    toast(h.kurang ? `AI hanya menghasilkan ${h.soal.length} dari ${h.diminta} soal yang valid. Tambahkan sisanya dengan menekan Buat dengan AI sekali lagi.` : `${h.soal.length} soal dibuat AI. Periksa kebenarannya sebelum dipakai.`, h.kurang ? undefined : 'sukses');
  }) }, 'Buat soal');
  const tutup = modal('Buat soal dengan AI', el('div', {}, medan('Topik', topik), el('div', { kelas: 'baris' }, medan('Jumlah soal (1-40)', jumlah), medan('Tingkat', tingkat)), el('div', { kelas: 'baris' }, kotak),
    el('p', { kelas: 'redup kecil' }, 'Maksimal 40 soal. Lebih dari 10 soal dibuat bertahap sehingga bisa memakan 30 sampai 60 detik; tunggu sampai selesai. Opsional: cari sumber dulu supaya AI memakai fakta dari sumber itu. Hasil AI harus selalu diperiksa guru.'), cari, sumberWadah, pesan), [buat]);
}
