import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { buatXlsx } from '../app/www/js/xlsx-mini.js';

// Membaca ZIP "store" buatan xlsx-mini lalu memeriksa daftar berkas, CRC, dan isi lembar
function bacaZip(b) {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const akhir = b.length - 22;
  assert.equal(dv.getUint32(akhir, true), 0x06054b50, 'penanda akhir ZIP');
  const jumlah = dv.getUint16(akhir + 10, true);
  let p = dv.getUint32(akhir + 16, true);
  const hasil = {};
  for (let i = 0; i < jumlah; i++) {
    assert.equal(dv.getUint32(p, true), 0x02014b50);
    const crc = dv.getUint32(p + 16, true), n = dv.getUint32(p + 20, true), pn = dv.getUint16(p + 28, true), off = dv.getUint32(p + 42, true);
    const nama = new TextDecoder().decode(b.subarray(p + 46, p + 46 + pn));
    const pnLokal = dv.getUint16(off + 26, true);
    const isi = b.subarray(off + 30 + pnLokal, off + 30 + pnLokal + n);
    assert.equal(zlib.crc32(isi) >>> 0, crc, 'CRC ' + nama);
    hasil[nama] = new TextDecoder().decode(isi);
    p += 46 + pn;
  }
  return hasil;
}

test('xlsx-mini menghasilkan arsip valid berisi lembar, gaya, dan nilai yang benar', () => {
  const z = bacaZip(buatXlsx([['NIS', 'Nama', 'Nilai'], ['1001', 'Andi <&> "P"', 83.3], ['1002', 'Sari', ''], ['1003', 'Budi\u0001', 100]], 'Nilai: Tugas/1?'));
  assert.deepEqual(Object.keys(z).sort(), ['[Content_Types].xml', '_rels/.rels', 'xl/_rels/workbook.xml.rels', 'xl/styles.xml', 'xl/workbook.xml', 'xl/worksheets/sheet1.xml']);
  assert.match(z['xl/workbook.xml'], /name="Nilai  Tugas 1"/, 'nama lembar dibersihkan dari karakter terlarang');
  const s = z['xl/worksheets/sheet1.xml'];
  assert.match(s, /<c r="C2"><v>83\.3<\/v><\/c>/, 'angka tetap angka');
  assert.match(s, /Andi &lt;&amp;&gt; &quot;P&quot;/, 'karakter khusus di-escape');
  assert.ok(!s.includes('\u0001'), 'karakter kontrol dibuang');
  assert.ok(!s.includes('r="C3"'), 'sel kosong dilewati');
  assert.match(s, /<c r="A1" s="1" t="inlineStr">/, 'baris judul bergaya tebal');
  assert.match(s, /state="frozen"/, 'baris judul dibekukan');
});

test('xlsx-mini menangani tabel besar dan nama kolom lebih dari Z', () => {
  const baris = Array.from({ length: 500 }, (_, i) => Array.from({ length: 30 }, (_, j) => `r${i}c${j}`));
  const z = bacaZip(buatXlsx(baris));
  assert.match(z['xl/worksheets/sheet1.xml'], /<c r="AD500"/);
});
