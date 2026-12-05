function lembarData() {
  var id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  if (id) return SpreadsheetApp.openById(id);
  var aktif = SpreadsheetApp.getActiveSpreadsheet();
  if (aktif) return aktif;
  var baru = SpreadsheetApp.create('Playground Belajar - Data');
  PropertiesService.getScriptProperties().setProperty('SHEET_ID', baru.getId());
  return baru;
}

function buatAdaptorSheets(ss) {
  var memo = {};
  var cache = CacheService.getScriptCache();
  var BISA_DICACHE = { pengguna: 1, paket: 1, materi: 1, tugas: 1, pengaturan: 1 };

  function lembar(nama) {
    var sh = ss.getSheetByName(nama);
    if (!sh) {
      sh = ss.insertSheet(nama);
      sh.getRange(1, 1, 1, SKEMA[nama].length).setValues([SKEMA[nama]]);
      sh.getRange(1, 1, 1000, SKEMA[nama].length).setNumberFormat('@');
      sh.setFrozenRows(1);
    }
    return sh;
  }

  function teks(v) {
    if (v === null || v === undefined) return '';
    if (v instanceof Date) return v.toISOString();
    return typeof v === 'string' ? v : String(v);
  }

  function ubahKeObjek(kolom, nilai) {
    var o = {};
    for (var i = 0; i < kolom.length; i++) o[kolom[i]] = teks(nilai[i]);
    return o;
  }

  function versi(nama) { return cache.get('v:' + nama) || '0'; }

  function baca(nama) {
    if (memo[nama]) return memo[nama];
    var kolom = SKEMA[nama];
    var v = versi(nama);
    if (BISA_DICACHE[nama]) {
      var dariCache = cache.get('tbl:' + nama);
      if (dariCache) {
        var isi = JSON.parse(dariCache);
        if (isi.v === v) { memo[nama] = isi.baris; return isi.baris; }
      }
    }
    var sh = lembar(nama);
    var n = sh.getLastRow() - 1;
    var baris = n > 0 ? sh.getRange(2, 1, n, kolom.length).getValues().map(function (r) { return ubahKeObjek(kolom, r); }) : [];
    memo[nama] = baris;
    if (BISA_DICACHE[nama]) { try { cache.put('tbl:' + nama, JSON.stringify({ v: v, baris: baris }), 30); } catch (e) {} }
    return baris;
  }

  function basi(nama) {
    delete memo[nama];
    cache.put('v:' + nama, String(Date.now()) + Math.random().toString(36).slice(2, 6), 21600);
  }

  function keBaris(kolom, o) {
    return kolom.map(function (k) { return o[k] === undefined || o[k] === null ? '' : o[k]; });
  }

  return {
    baca: baca,
    tambah: function (nama, o) {
      lembar(nama).appendRow(keBaris(SKEMA[nama], o));
      basi(nama);
      SpreadsheetApp.flush();
    },
    tambahBanyak: function (nama, daftar) {
      if (!daftar.length) return;
      var sh = lembar(nama);
      var kolom = SKEMA[nama];
      sh.getRange(sh.getLastRow() + 1, 1, daftar.length, kolom.length).setValues(daftar.map(function (o) { return keBaris(kolom, o); }));
      basi(nama);
    },
    ubah: function (nama, cocok, patch) {
      var kolom = SKEMA[nama];
      var sh = lembar(nama);
      var n = sh.getLastRow() - 1;
      if (n < 1) return 0;
      var semua = sh.getRange(2, 1, n, kolom.length).getValues();
      var jumlah = 0;
      semua.forEach(function (r, i) {
        var o = ubahKeObjek(kolom, r);
        if (!cocok(o)) return;
        Object.keys(patch).forEach(function (k) { o[k] = patch[k]; });
        sh.getRange(i + 2, 1, 1, kolom.length).setValues([keBaris(kolom, o)]);
        jumlah++;
      });
      if (jumlah) { basi(nama); SpreadsheetApp.flush(); }
      return jumlah;
    },
    hapus: function (nama, cocok) {
      var kolom = SKEMA[nama];
      var sh = lembar(nama);
      var n = sh.getLastRow() - 1;
      if (n < 1) return 0;
      var semua = sh.getRange(2, 1, n, kolom.length).getValues();
      var jumlah = 0;
      for (var i = semua.length - 1; i >= 0; i--) {
        if (cocok(ubahKeObjek(kolom, semua[i]))) { sh.deleteRow(i + 2); jumlah++; }
      }
      if (jumlah) basi(nama);
      return jumlah;
    },
    siapkanSemua: function () { Object.keys(SKEMA).forEach(lembar); }
  };
}

function buatEnv() {
  var ss = lembarData();
  var props = PropertiesService.getScriptProperties();
  var cache = CacheService.getScriptCache();
  var db = buatAdaptorSheets(ss);

  function folder() {
    var id = props.getProperty('FOLDER_ID');
    if (id) return DriveApp.getFolderById(id);
    var f = DriveApp.createFolder('Playground Belajar - Berkas');
    props.setProperty('FOLDER_ID', f.getId());
    return f;
  }

  return {
    db: db,
    cache: {
      ambil: function (k) { var v = cache.get(k); return v === null ? null : JSON.parse(v); },
      simpan: function (k, v, detik) { cache.put(k, JSON.stringify(v), Math.min(21600, detik || 600)); },
      hapus: function (k) { cache.remove(k); }
    },
    kunci: function (fn) {
      var lock = LockService.getScriptLock();
      lock.waitLock(20000);
      try { return fn(); } finally { lock.releaseLock(); }
    },
    sekarang: function () { return Date.now(); },
    uuid: function () { return Utilities.getUuid(); },
    prop: function (k) { return props.getProperty(k); },
    setProp: function (k, v) { props.setProperty(k, v); },
    base64: function (s) { return Utilities.base64EncodeWebSafe(s, Utilities.Charset.UTF_8); },
    dariBase64: function (s) { return Utilities.newBlob(Utilities.base64DecodeWebSafe(s)).getDataAsString('UTF-8'); },
    ambilUrl: function (url, opsi) {
      var r = UrlFetchApp.fetch(url, opsi || {});
      return { kode: r.getResponseCode(), teks: r.getContentText() };
    },
    drive: {
      simpan: function (nama, mime, base64) {
        var blob = Utilities.newBlob(Utilities.base64Decode(base64), mime, nama);
        return folder().createFile(blob).getId();
      },
      baca: function (id) {
        var f = DriveApp.getFileById(id);
        return { nama: f.getName(), mime: f.getMimeType(), base64: Utilities.base64Encode(f.getBlob().getBytes()) };
      },
      hapus: function (id) { try { DriveApp.getFileById(id).setTrashed(true); } catch (e) {} }
    }
  };
}

function jawab(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  var badan;
  try { badan = JSON.parse(e.postData.contents); } catch (x) { return jawab({ ok: false, kode: 'FORMAT', galat: 'Permintaan tidak valid.' }); }
  return jawab(buatInti(buatEnv()).tangani(badan));
}

function doGet() {
  return jawab({ ok: true, data: { nama: 'Playground Belajar', status: 'siap' } });
}

function siapkan() {
  var env = buatEnv();
  env.db.siapkanSemua();
  var hasil = buatInti(env).siapkan();
  var pesan = hasil.admin
    ? 'Akun operator dibuat. ID: admin, PIN: ' + hasil.admin.pin + ' (catat sekarang, tidak ditampilkan lagi).'
    : 'Server sudah siap, akun admin sudah ada.';
  Logger.log(pesan);
  return pesan;
}
