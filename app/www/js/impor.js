const HURUF = 'ABCDEF';

export function parseTeksSoal(teks) {
  const baris = String(teks).replace(/\r/g, '').split('\n').map((b) => b.trim()).filter(Boolean);
  const soal = [];
  let s = null;
  const tutup = () => { if (s) soal.push(s); s = null; };
  for (const b of baris) {
    const nomor = /^\d+\s*[.)]\s+(.*)$/.exec(b);
    const opsi = /^([A-Fa-f])\s*[.)]\s+(.*)$/.exec(b);
    const kunci = /^(?:jawaban|kunci)\s*[:=]\s*(.+)$/i.exec(b);
    const bahas = /^pembahasan\s*[:=]\s*(.+)$/i.exec(b);
    const rubrik = /^rubrik\s*[:=]\s*(.+)$/i.exec(b);
    if (nomor) { tutup(); s = { teks: nomor[1], opsi: [], kunci: '', pembahasan: '', rubrik: '' }; }
    else if (!s) continue;
    else if (opsi && s.opsi.length < HURUF.indexOf(opsi[1].toUpperCase()) + 1) s.opsi.push(opsi[2]);
    else if (kunci) s.kunci = kunci[1];
    else if (rubrik) s.rubrik = rubrik[1];
    else if (bahas) s.pembahasan = bahas[1];
    else if (!s.opsi.length && !s.kunci) s.teks += ' ' + b;
  }
  tutup();
  return soal.map((x) => {
    if (x.rubrik) return { jenis: 'uraian', teks: x.teks, kunci: x.rubrik, pembahasan: x.pembahasan };
    if (x.opsi.length >= 2) return { jenis: 'pg', teks: x.teks, opsi: x.opsi, kunci: kunciKeIndeks(x.kunci), pembahasan: x.pembahasan };
    return { jenis: 'isian', teks: x.teks, kunci: x.kunci.split('|').map((k) => k.trim()).filter(Boolean), pembahasan: x.pembahasan };
  });
}

export function kunciKeIndeks(k) {
  const t = String(k).trim().toUpperCase();
  if (/^[A-F]$/.test(t)) return HURUF.indexOf(t);
  if (/^\d+$/.test(t)) return Number(t) - 1;
  return -1;
}

export function parseBaris(baris) {
  const norm = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [String(k).trim().toLowerCase(), v]));
  return baris.map(norm).filter((r) => String(r.soal || r.teks || '').trim()).map((r) => {
    const opsi = ['a', 'b', 'c', 'd', 'e', 'f'].map((h) => String(r[h] ?? r['opsi ' + h] ?? '').trim()).filter(Boolean);
    const jenis = String(r.jenis || '').toLowerCase() || (opsi.length >= 2 ? 'pg' : 'isian');
    const dasar = { jenis, teks: String(r.soal || r.teks).trim(), bobot: Number(r.bobot) || 1, pembahasan: String(r.pembahasan || '') };
    if (jenis === 'pg') return { ...dasar, opsi, kunci: kunciKeIndeks(r.kunci) };
    if (jenis === 'uraian') return { ...dasar, kunci: String(r.kunci || r.rubrik || '') };
    return { ...dasar, kunci: String(r.kunci).split('|').map((k) => k.trim()).filter(Boolean) };
  });
}

function muatSkrip(src, global) {
  if (window[global]) return Promise.resolve(window[global]);
  return new Promise((ok, gagal) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = () => ok(window[global]);
    s.onerror = () => gagal(new Error('Gagal memuat pustaka ' + global));
    document.head.append(s);
  });
}

export const muatXlsx = () => muatSkrip('vendor/xlsx.js', 'XLSX');

export async function bacaBerkasSoal(file) {
  const nama = file.name.toLowerCase();
  const data = await file.arrayBuffer();
  if (nama.endsWith('.xlsx') || nama.endsWith('.xls') || nama.endsWith('.csv')) {
    const XLSX = await muatXlsx();
    const buku = XLSX.read(data, { type: 'array' });
    return parseBaris(XLSX.utils.sheet_to_json(buku.Sheets[buku.SheetNames[0]], { defval: '' }));
  }
  if (nama.endsWith('.docx')) {
    const mammoth = await muatSkrip('vendor/mammoth.js', 'mammoth');
    const { value } = await mammoth.extractRawText({ arrayBuffer: data });
    return parseTeksSoal(value);
  }
  if (nama.endsWith('.txt')) return parseTeksSoal(new TextDecoder().decode(data));
  throw new Error('Format berkas harus .xlsx, .csv, .docx, atau .txt');
}

export async function templatSoalXlsx() {
  const XLSX = await muatXlsx();
  const aoa = [
    ['jenis', 'soal', 'A', 'B', 'C', 'D', 'kunci', 'bobot', 'pembahasan'],
    ['pg', 'Hasil 2 + 2 adalah...', '3', '4', '5', '6', 'B', 1, 'Penjumlahan dasar'],
    ['isian', 'Ibu kota Indonesia adalah...', '', '', '', '', 'Jakarta|DKI Jakarta', 1, ''],
    ['uraian', 'Jelaskan proses fotosintesis.', '', '', '', '', 'Menyebut cahaya matahari, klorofil, CO2, air, glukosa', 2, '']
  ];
  const buku = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(buku, XLSX.utils.aoa_to_sheet(aoa), 'Soal');
  unduhBlob('templat-soal.xlsx', new Blob([XLSX.write(buku, { type: 'array', bookType: 'xlsx' })]));
}

export async function unduhBlob(nama, blob) {
  // WebView Android tidak memproses tautan unduh; Web Share membuka menu Simpan/Drive/WhatsApp
  const berkas = new File([blob], nama, { type: blob.type });
  try {
    if (navigator.canShare && navigator.canShare({ files: [berkas] })) { await navigator.share({ files: [berkas], title: nama }); return; }
  } catch (g) { if (g && g.name === 'AbortError') return; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nama;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

export async function unduhXlsx(nama, aoa) {
  const XLSX = await muatXlsx();
  const buku = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(buku, XLSX.utils.aoa_to_sheet(aoa), 'Nilai');
  unduhBlob(nama, new Blob([XLSX.write(buku, { type: 'array', bookType: 'xlsx' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
}

export function unduhCsv(nama, aoa) {
  const sel = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  unduhBlob(nama, new Blob(['﻿' + aoa.map((b) => b.map(sel).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' }));
}
