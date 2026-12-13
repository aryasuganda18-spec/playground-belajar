// Pembuat berkas Excel (.xlsx) sederhana tanpa pustaka: tabel teks dan angka dengan baris judul tebal.
// Berkas .xlsx adalah arsip ZIP berisi beberapa XML; di sini ZIP ditulis tanpa kompresi (method "store").
const enc = new TextEncoder();
const tabelCrc = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
const crc32 = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = tabelCrc[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const gabung = (bagian) => {
  const hasil = new Uint8Array(bagian.reduce((n, b) => n + b.length, 0));
  let p = 0;
  for (const b of bagian) { hasil.set(b, p); p += b.length; }
  return hasil;
};

function zip(berkas) {
  const isi = [], pusat = [];
  let offset = 0;
  for (const f of berkas) {
    const nama = enc.encode(f.nama), data = typeof f.isi === 'string' ? enc.encode(f.isi) : f.isi, crc = crc32(data), n = data.length;
    const lokal = new Uint8Array(30 + nama.length), dl = new DataView(lokal.buffer);
    dl.setUint32(0, 0x04034b50, true); dl.setUint16(4, 20, true); dl.setUint16(6, 0x0800, true); dl.setUint16(8, 0, true);
    dl.setUint16(10, 0, true); dl.setUint16(12, 0x21, true); dl.setUint32(14, crc, true); dl.setUint32(18, n, true); dl.setUint32(22, n, true);
    dl.setUint16(26, nama.length, true); lokal.set(nama, 30);
    const pus = new Uint8Array(46 + nama.length), dp = new DataView(pus.buffer);
    dp.setUint32(0, 0x02014b50, true); dp.setUint16(4, 20, true); dp.setUint16(6, 20, true); dp.setUint16(8, 0x0800, true);
    dp.setUint16(14, 0x21, true); dp.setUint32(16, crc, true); dp.setUint32(20, n, true); dp.setUint32(24, n, true);
    dp.setUint16(28, nama.length, true); dp.setUint32(42, offset, true); pus.set(nama, 46);
    isi.push(lokal, data); pusat.push(pus);
    offset += lokal.length + n;
  }
  const ukuranPusat = pusat.reduce((n, b) => n + b.length, 0);
  const akhir = new Uint8Array(22), da = new DataView(akhir.buffer);
  da.setUint32(0, 0x06054b50, true); da.setUint16(8, berkas.length, true); da.setUint16(10, berkas.length, true);
  da.setUint32(12, ukuranPusat, true); da.setUint32(16, offset, true);
  return gabung([...isi, ...pusat, akhir]);
}

const namaKolom = (i) => { let s = ''; for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s; return s; };
const esc = (t) => String(t).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';

export function buatXlsx(aoa, namaSheet = 'Data') {
  const nama = esc(String(namaSheet).replace(/[\\/?*[\]:]/g, ' ').trim().slice(0, 31) || 'Data');
  const lebar = [];
  aoa.forEach((r) => r.forEach((v, j) => { lebar[j] = Math.min(45, Math.max(lebar[j] || 8, String(v ?? '').length + 2)); }));
  const baris = aoa.map((r, i) => `<row r="${i + 1}">` + r.map((v, j) => {
    const ref = namaKolom(j) + (i + 1), gaya = i === 0 ? ' s="1"' : '';
    if (typeof v === 'number' && Number.isFinite(v)) return `<c r="${ref}"${gaya}><v>${v}</v></c>`;
    if (v === null || v === undefined || v === '') return '';
    return `<c r="${ref}"${gaya} t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
  }).join('') + '</row>').join('');
  const sheet = `${XML}<worksheet xmlns="${NS}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${lebar.map((w, j) => `<col min="${j + 1}" max="${j + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${baris}</sheetData></worksheet>`;
  const gayaXml = `${XML}<styleSheet xmlns="${NS}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  return zip([
    { nama: '[Content_Types].xml', isi: `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>` },
    { nama: '_rels/.rels', isi: `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
    { nama: 'xl/workbook.xml', isi: `${XML}<workbook xmlns="${NS}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${nama}" sheetId="1" r:id="rId1"/></sheets></workbook>` },
    { nama: 'xl/_rels/workbook.xml.rels', isi: `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` },
    { nama: 'xl/styles.xml', isi: gayaXml },
    { nama: 'xl/worksheets/sheet1.xml', isi: sheet }
  ]);
}
