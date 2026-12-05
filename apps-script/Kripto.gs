var Kripto = (function () {
  function prima(jumlah) {
    var hasil = [];
    for (var n = 2; hasil.length < jumlah; n++) {
      var bagi = true;
      for (var i = 0; i < hasil.length; i++) if (n % hasil[i] === 0) { bagi = false; break; }
      if (bagi) hasil.push(n);
    }
    return hasil;
  }
  function pecahan(x) { return Math.floor((x - Math.floor(x)) * 4294967296); }
  var K = prima(64).map(function (p) { return pecahan(Math.pow(p, 1 / 3)); });
  var H0 = prima(8).map(function (p) { return pecahan(Math.sqrt(p)); });
  function putar(x, n) { return (x >>> n) | (x << (32 - n)); }

  function utf8(teks) {
    var out = [];
    for (var i = 0; i < teks.length; i++) {
      var c = teks.charCodeAt(i);
      if (c >= 0xd800 && c < 0xdc00 && i + 1 < teks.length) {
        c = 0x10000 + ((c - 0xd800) << 10) + (teks.charCodeAt(++i) - 0xdc00);
      }
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
      else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
      else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return out;
  }

  function sha256Bytes(pesan) {
    var panjang = pesan.length;
    var total = ((panjang + 9 + 63) >> 6) << 6;
    var blok = new Array(total);
    for (var i = 0; i < total; i++) blok[i] = i < panjang ? pesan[i] : 0;
    blok[panjang] = 0x80;
    var bit = panjang * 8;
    var tinggi = Math.floor(bit / 4294967296);
    var rendah = bit >>> 0;
    for (var j = 0; j < 4; j++) {
      blok[total - 8 + j] = (tinggi >>> (24 - 8 * j)) & 255;
      blok[total - 4 + j] = (rendah >>> (24 - 8 * j)) & 255;
    }
    var h = H0.slice();
    var w = new Array(64);
    for (var awal = 0; awal < total; awal += 64) {
      for (var t = 0; t < 16; t++) {
        var p = awal + t * 4;
        w[t] = ((blok[p] << 24) | (blok[p + 1] << 16) | (blok[p + 2] << 8) | blok[p + 3]) >>> 0;
      }
      for (var u = 16; u < 64; u++) {
        var s0 = putar(w[u - 15], 7) ^ putar(w[u - 15], 18) ^ (w[u - 15] >>> 3);
        var s1 = putar(w[u - 2], 17) ^ putar(w[u - 2], 19) ^ (w[u - 2] >>> 10);
        w[u] = (w[u - 16] + s0 + w[u - 7] + s1) >>> 0;
      }
      var a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], hh = h[7];
      for (var r = 0; r < 64; r++) {
        var S1 = putar(e, 6) ^ putar(e, 11) ^ putar(e, 25);
        var ch = (e & f) ^ (~e & g);
        var t1 = (hh + S1 + ch + K[r] + w[r]) >>> 0;
        var S0 = putar(a, 2) ^ putar(a, 13) ^ putar(a, 22);
        var maj = (a & b) ^ (a & c) ^ (b & c);
        var t2 = (S0 + maj) >>> 0;
        hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      var m = [a, b, c, d, e, f, g, hh];
      for (var q = 0; q < 8; q++) h[q] = (h[q] + m[q]) >>> 0;
    }
    var out = [];
    for (var z = 0; z < 8; z++) out.push((h[z] >>> 24) & 255, (h[z] >>> 16) & 255, (h[z] >>> 8) & 255, h[z] & 255);
    return out;
  }

  function hex(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i++) s += (bytes[i] < 16 ? '0' : '') + bytes[i].toString(16);
    return s;
  }

  function sha256Hex(teks) { return hex(sha256Bytes(utf8(String(teks)))); }

  function hmacHex(kunci, teks) {
    var k = utf8(String(kunci));
    if (k.length > 64) k = sha256Bytes(k);
    while (k.length < 64) k.push(0);
    var dalam = [], luar = [];
    for (var i = 0; i < 64; i++) { dalam.push(k[i] ^ 0x36); luar.push(k[i] ^ 0x5c); }
    var inti = sha256Bytes(dalam.concat(utf8(String(teks))));
    return hex(sha256Bytes(luar.concat(inti)));
  }

  function hashIterasi(teks, iterasi) {
    var nilai = sha256Hex(teks);
    for (var i = 1; i < iterasi; i++) nilai = sha256Hex(nilai + ':' + teks);
    return nilai;
  }

  function samaWaktuTetap(a, b) {
    a = String(a); b = String(b);
    if (a.length !== b.length) return false;
    var beda = 0;
    for (var i = 0; i < a.length; i++) beda |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return beda === 0;
  }

  return { sha256Hex: sha256Hex, hmacHex: hmacHex, hashIterasi: hashIterasi, samaWaktuTetap: samaWaktuTetap };
})();
