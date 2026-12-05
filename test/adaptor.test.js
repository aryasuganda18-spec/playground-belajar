import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const akar = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'apps-script');

function fakeSheets() {
  const lembar = new Map();
  const buatLembar = (nama) => {
    const data = [];
    const sh = {
      getLastRow: () => data.length,
      appendRow: (r) => { data.push(r.slice()); },
      getRange: (r, c, n = 1, m = 1) => ({
        getValues: () => Array.from({ length: n }, (_, i) => Array.from({ length: m }, (_, j) => (data[r - 1 + i] || [])[c - 1 + j] ?? '')),
        setValues: (v) => v.forEach((baris, i) => baris.forEach((x, j) => { (data[r - 1 + i] ||= [])[c - 1 + j] = x; })),
        setNumberFormat: () => {}
      }),
      deleteRow: (r) => { data.splice(r - 1, 1); },
      setFrozenRows: () => {}
    };
    return sh;
  };
  return {
    getSheetByName: (n) => lembar.get(n) || null,
    insertSheet: (n) => { const s = buatLembar(n); lembar.set(n, s); return s; },
    getId: () => 'ss1'
  };
}

function muat() {
  const ss = fakeSheets();
  const props = new Map();
  const kv = new Map();
  const ctx = vm.createContext({
    SpreadsheetApp: { getActiveSpreadsheet: () => ss, openById: () => ss, create: () => ss },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props.get(k) ?? null, setProperty: (k, v) => props.set(k, v) }) },
    CacheService: { getScriptCache: () => ({ get: (k) => kv.get(k) ?? null, put: (k, v) => kv.set(k, v), remove: (k) => kv.delete(k) }) },
    LockService: { getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) },
    Utilities: {
      getUuid: () => crypto.randomUUID(),
      base64EncodeWebSafe: (s) => Buffer.from(s).toString('base64url'),
      base64DecodeWebSafe: (s) => [...Buffer.from(s, 'base64url')],
      newBlob: (b) => ({ getDataAsString: () => Buffer.from(b).toString('utf8') }),
      Charset: { UTF_8: 'UTF-8' }
    },
    ContentService: { createTextOutput: (t) => ({ teks: t, setMimeType() { return this; } }), MimeType: { JSON: 'json' } },
    Logger: { log: () => {} },
    JSON, Date, Math, Object, Array, String, Number, Error, parseInt, isFinite
  });
  for (const f of ['Kripto.gs', 'Inti.gs', 'Code.gs']) vm.runInContext(fs.readFileSync(path.join(akar, f), 'utf8'), ctx);
  return ctx;
}

test('adaptor Sheets: siapkan, masuk, simpan paket lewat doPost', () => {
  const ctx = muat();
  const pesan = vm.runInContext('siapkan()', ctx);
  const pin = /PIN: (\d+)/.exec(pesan)[1];
  const kirim = (obj) => JSON.parse(vm.runInContext('doPost', ctx)({ postData: { contents: JSON.stringify(obj) } }).teks);
  const masuk = kirim({ aksi: 'masuk', data: { id: 'admin', pin } });
  assert.equal(masuk.ok, true, JSON.stringify(masuk));
  const impor = kirim({ aksi: 'penggunaImpor', token: masuk.data.token, data: { baris: [{ id: 'g', peran: 'guru', pin: '123456' }] } });
  assert.equal(impor.ok, true);
  const guru = kirim({ aksi: 'masuk', data: { id: 'g', pin: '123456' } }).data.token;
  const simpan = kirim({ aksi: 'paketSimpan', token: guru, data: { judul: 'A', soal: [{ jenis: 'pg', teks: 'q', opsi: ['a', 'b'], kunci: 0 }] } });
  assert.equal(simpan.ok, true, JSON.stringify(simpan));
  const daftar = kirim({ aksi: 'paketDaftar', token: guru, data: {} });
  assert.equal(daftar.data.paket.length, 1);
  assert.equal(kirim({ aksi: 'paketHapus', token: guru, data: { id: simpan.data.id } }).ok, true);
  assert.equal(kirim({ aksi: 'paketDaftar', token: guru, data: {} }).data.paket.length, 0);
  assert.match(vm.runInContext('siapkan()', ctx), /sudah ada/);
});
