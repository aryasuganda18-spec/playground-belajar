import { el, ganti, buatTab, kartu, medan, toast, jalankanForm, modal, langkah, sapa } from './dom.js';
import { bukaBantuan } from './bantuan.js';
import { ikon } from './ikon.js';
import { panggil } from './api.js';
import { tabPengguna } from './pengguna.js';
import { tabKelas } from './admin-kelas.js';
import { kartuKunci } from './guru.js';
import { hashKodeKeluar, kodeValid } from './kodekeluar.js';

export function mulaiAdmin(wadah, ctx) {
  let nav;
  nav = buatTab(wadah, [
    { id: 'beranda', label: 'Beranda', render: (i) => beranda(i, ctx, (id) => nav.pindah(id)) },
    { id: 'kelas', label: 'Kelas', render: tabKelas },
    { id: 'pengguna', label: 'Pengguna', render: (i) => tabPengguna(i, ctx) },
    { id: 'kode', label: 'Kode', ikon: 'kode', render: tabKode },
    { id: 'pengaturan', label: 'Atur', ikon: 'atur', render: tabPengaturan }
  ]);
}

async function beranda(isi, ctx, pindah) {
  const r = await panggil('ringkasan');
  const butir = (selesai, judul, ket, id) => el('li', { kelas: 'cek' + (selesai ? ' selesai' : '') }, el('span', { kelas: 'centang' }, selesai ? ikon('centang', 16) : ''), el('div', {}, el('b', {}, judul), el('div', { kelas: 'redup kecil' }, ket)), el('button', { kelas: 'tombol sekunder kecil', onclick: () => pindah(id) }, selesai ? 'Lihat' : 'Kerjakan'));
  ganti(isi, sapa(ctx.pengguna.nama.split(' ')[0]), kartuKunci(ctx),
    el('section', { kelas: 'kartu' }, el('h2', {}, 'Daftar persiapan'),
      el('ul', { kelas: 'daftar' },
        butir(r.kelas.length > 0, 'Kelas', `${r.kelas.length} kelas terdaftar`, 'kelas'),
        butir(r.guru > 0, 'Akun guru', `${r.guru} guru terdaftar`, 'pengguna'),
        butir(r.siswa > 0, 'Akun siswa', `${r.siswa} siswa terdaftar`, 'pengguna'),
        butir(r.kodeAktif > 0, 'Kode operator', `${r.kodeAktif} kode aktif untuk buka kunci perangkat`, 'kode'),
        butir(r.aiSiap, 'Kunci AI (opsional)', r.aiSiap ? 'AI siap dipakai' : 'Belum diisi. Aplikasi tetap jalan tanpa AI', 'pengaturan'))),
    r.kuisAktif ? el('section', { kelas: 'kartu sorot' }, el('div', { kelas: 'redup kecil' }, 'Kuis sedang berjalan'), el('div', { kelas: 'kode-kecil' }, r.kuisAktif.kode)) : null,
    el('button', { kelas: 'tombol-teks', onclick: () => bukaBantuan('admin') }, 'Lihat cara memakai'));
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
  const { pengaturan: c, rahasia: r } = await panggil('pengaturanAmbil');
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
  tombol, pesan)), kartuRahasia(r, () => tabPengaturan(isi)));
}

function kartuRahasia(r, muat) {
  const coba = async (fn, ok) => { try { await fn(); toast(ok, 'sukses'); muat(); } catch (g) { toast(g.message, 'galat'); } };
  const tombol = (t, fn, kelas = 'tombol kecil') => el('button', { type: 'button', kelas, onclick: fn }, t);
  const sandi = (ket) => el('input', { type: 'password', autocomplete: 'off', placeholder: ket });
  // Hanya penyedia dengan tingkat gratis. Daftar modelnya diambil langsung dari penyedia, karena nama model gratis sering berganti.
  const PENYEDIA = [
    ['openrouter', 'OpenRouter', 'Daftar gratis di openrouter.ai/keys. Model gratis berakhiran :free; "openrouter/free" memilihkan otomatis. Jatah harian kecil bila belum ada saldo.'],
    ['gemini', 'Google Gemini', 'Buat kunci gratis di aistudio.google.com/apikey. Tingkat gratis hanya untuk model tertentu, jadi daftar di bawah menguji tiap model dengan kunci Anda.'],
    ['groq', 'Groq', 'Buat kunci gratis di console.groq.com/keys (tanpa kartu kredit). Sangat cepat, dengan batas permintaan.'],
    ['cerebras', 'Cerebras', 'Buat kunci gratis di cloud.cerebras.ai. Sangat cepat, dengan batas permintaan.'],
    ['mistral', 'Mistral', 'Buat kunci di console.mistral.ai; tingkat gratis memerlukan verifikasi nomor HP.'],
    ['custom', 'Lainnya (OpenAI-compatible)', 'Untuk penyedia gratis lain, misalnya NVIDIA NIM (https://integrate.api.nvidia.com/v1). Isi alamat API dan kunci.']
  ];
  if (!PENYEDIA.some(([v]) => v === r.penyedia)) PENYEDIA.push([r.penyedia, r.penyedia + ' (berbayar)', 'Penyedia berbayar yang dipasang sebelumnya.']);
  const pil = el('select', { onchange: ubah }, PENYEDIA.map(([v, t]) => el('option', { value: v, selected: v === r.penyedia }, t + (r.kunci[v] ? ' (kunci tersimpan)' : ''))));
  const kunci = sandi('');
  const url = el('input', { placeholder: 'https://api.contoh.com/v1' });
  const bidangUrl = medan('Alamat API (harus https)', url);
  const pilihModel = el('select', {});
  const manual = el('input', { placeholder: 'Atau ketik nama model sendiri (opsional)' });
  const petunjuk = el('p', { kelas: 'redup kecil' });
  const status = el('p', { kelas: 'redup kecil' });
  const isiModel = (daftar, dipilih) => {
    ganti(pilihModel, daftar.map((m) => el('option', { value: m.id, selected: m.id === dipilih }, `${m.nama}${m.nama !== m.id ? ' (' + m.id + ')' : ''}${m.info ? ' · ' + m.info : ''}`)));
    if (dipilih && !daftar.some((m) => m.id === dipilih)) pilihModel.prepend(el('option', { value: dipilih, selected: true }, dipilih + ' (tersimpan)'));
  };
  function ubah() {
    const v = pil.value;
    kunci.placeholder = r.kunci[v] ? 'Terpasang (isi hanya untuk mengganti)' : 'Tempel kunci API di sini';
    petunjuk.textContent = PENYEDIA.find(([x]) => x === v)[2];
    url.value = r.aiUrl || '';
    bidangUrl.hidden = v !== 'custom';
    manual.value = '';
    isiModel(r.model[v] ? [] : [{ id: '', nama: '(bawaan penyedia) tekan "Muat daftar model gratis"' }], r.model[v] || '');
    status.textContent = v === r.penyedia ? (r.siap ? 'Penyedia aktif. Kunci terpasang.' : 'Penyedia aktif, tetapi kunci belum dipasang.') : 'Belum aktif. Tekan "Simpan dan aktifkan" untuk memakainya.';
  }
  ubah();
  const simpanKunci = async (v) => {
    if (kunci.value.trim()) { await panggil('rahasiaSimpan', { kunci: 'KEY_' + v, nilai: kunci.value }); kunci.value = ''; r.kunci[v] = true; }
    if (v === 'custom') await panggil('rahasiaSimpan', { kunci: 'AI_URL', nilai: url.value });
  };
  const muatModel = async () => {
    const v = pil.value;
    try {
      if (!r.kunci[v] && !kunci.value.trim() && v !== 'openrouter') throw new Error('Tempel kunci API terlebih dahulu.');
      if (v === 'custom' && !url.value.trim()) throw new Error('Isi alamat API terlebih dahulu.');
      toast(v === 'gemini' ? 'Menguji model dengan kunci Anda (beberapa detik)...' : 'Memuat daftar model gratis...');
      await simpanKunci(v);
      const h = await panggil('aiModel', { penyedia: v });
      isiModel(h.model, r.model[v]);
      status.textContent = `${h.model.length} model ditemukan. ${h.catatan || ''}`.trim();
      toast(h.sumber === 'cadangan' ? 'Menampilkan daftar perkiraan.' : `${h.model.length} model gratis ditemukan.`, h.sumber === 'cadangan' ? undefined : 'sukses');
    } catch (g) { toast(g.message, 'galat'); }
  };
  const simpan = () => coba(async () => {
    const v = pil.value, model = manual.value.trim() || pilihModel.value;
    if (!r.kunci[v] && !kunci.value.trim()) throw new Error('Tempel kunci API terlebih dahulu.');
    if (v === 'custom' && !url.value.trim()) throw new Error('Isi alamat API untuk penyedia kustom.');
    if ((v === 'custom' || v === 'cerebras') && !model) throw new Error('Pilih model dulu: tekan "Muat daftar model gratis".');
    await simpanKunci(v);
    await panggil('rahasiaSimpan', { kunci: 'MODEL_' + v, nilai: model });
    await panggil('rahasiaSimpan', { kunci: 'AI_PROVIDER', nilai: v });
  }, 'Disimpan. Penyedia ini sekarang aktif. Tekan Tes koneksi untuk memastikan.');
  const uji = async () => {
    toast('Menguji koneksi...');
    try { const h = await panggil('aiUji'); toast(`Terhubung ke ${h.penyedia} (model ${h.model}).`, 'sukses'); } catch (g) { toast(g.message, 'galat'); }
  };
  const keluar = sandi('Kode baru (huruf/angka, minimal 6)');
  const daftar = sandi(r.kodeDaftar ? 'Terpasang (isi untuk mengganti)' : 'Minimal 8 karakter');
  return kartu('Kunci dan kode rahasia',
    el('p', { kelas: 'redup kecil' }, 'Bagian ini hanya bisa ditulis. Nilainya tidak pernah ditampilkan kembali dan tidak ada di dalam aplikasi.'),
    el('h3', {}, 'AI (penyedia gratis)'), medan('Penyedia', pil), petunjuk, medan('Kunci API', kunci), bidangUrl,
    el('div', { kelas: 'baris', style: 'margin:.5rem 0' }, tombol('Muat daftar model gratis', muatModel, 'tombol sekunder kecil')),
    medan('Model gratis', pilihModel), medan('Model lain', manual), status,
    el('div', { kelas: 'baris', style: 'margin-bottom:1rem' },
      tombol('Simpan dan aktifkan', simpan), tombol('Tes koneksi', uji, 'tombol sekunder kecil'),
      tombol('Hapus kunci penyedia ini', () => { if (r.kunci[pil.value]) coba(() => panggil('rahasiaSimpan', { kunci: 'KEY_' + pil.value, nilai: '' }), 'Kunci dihapus.'); }, 'tombol-teks')),
    el('p', { kelas: 'redup kecil' }, 'Urutannya: pilih penyedia, tempel kunci, Muat daftar model gratis, pilih satu, Simpan dan aktifkan, lalu Tes koneksi. Kunci tiap penyedia disimpan terpisah.'),
    el('h3', {}, 'Kode rahasia keluar (lepas kunci perangkat)'), medan('Kode baru', keluar),
    el('p', { kelas: 'redup kecil' }, 'Dipakai guru atau operator untuk membuka kunci HP siswa. Perangkat menerimanya saat siswa masuk atau membuka aplikasi.'),
    tombol('Ganti kode keluar', () => { if (!kodeValid(keluar.value)) return toast('Kode minimal 6 huruf atau angka.', 'galat'); coba(() => panggil('pengaturanSimpan', { nilai: { kodeKeluarHash: hashKodeKeluar(keluar.value) } }), 'Kode keluar diganti.'); }),
    el('h3', { style: 'margin-top:1.25rem' }, 'Kode pendaftaran siswa'), medan('Kode baru', daftar),
    el('p', { kelas: 'redup kecil' }, 'Siswa wajib memasukkan kode ini saat membuat akun sendiri, sebagai bukti mereka pelajar sekolah ini.'),
    tombol('Ganti kode pendaftaran', () => coba(() => panggil('rahasiaSimpan', { kunci: 'KODE_DAFTAR', nilai: daftar.value }), 'Kode pendaftaran diganti.')));
}
