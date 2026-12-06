import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTeksSoal, parseBaris } from '../app/www/js/impor.js';

test('parse teks Word: pg, isian, uraian', () => {
  const s = parseTeksSoal(`1. Hasil 2+2?
A. 3
B. 4
C. 5
Jawaban: B
Pembahasan: dasar
2) Ibu kota Indonesia
Jawaban: Jakarta | DKI Jakarta
3. Jelaskan fotosintesis
Rubrik: cahaya dan klorofil`);
  assert.equal(s.length, 3);
  assert.deepEqual(s[0], { jenis: 'pg', teks: 'Hasil 2+2?', opsi: ['3', '4', '5'], kunci: 1, pembahasan: 'dasar' });
  assert.deepEqual(s[1].kunci, ['Jakarta', 'DKI Jakarta']);
  assert.equal(s[2].jenis, 'uraian');
});

test('parse baris Excel', () => {
  const s = parseBaris([
    { Jenis: 'pg', Soal: 'q', A: 'x', B: 'y', Kunci: 'b' },
    { Soal: 'isian?', Kunci: 'a|b' },
    { Soal: '' }
  ]);
  assert.equal(s.length, 2);
  assert.equal(s[0].kunci, 1);
  assert.deepEqual(s[1].kunci, ['a', 'b']);
  assert.equal(s[1].jenis, 'isian');
});
