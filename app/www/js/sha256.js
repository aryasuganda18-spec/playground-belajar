function bilanganPrima(jumlah) {
  const hasil = [];
  for (let n = 2; hasil.length < jumlah; n++) {
    if (hasil.every((p) => n % p !== 0)) hasil.push(n);
  }
  return hasil;
}

const pecahan = (x) => Math.floor((x % 1) * 2 ** 32);
const K = bilanganPrima(64).map((p) => pecahan(Math.cbrt(p)));
const H_AWAL = bilanganPrima(8).map((p) => pecahan(Math.sqrt(p)));
const putar = (x, n) => (x >>> n) | (x << (32 - n));
const penyandi = new TextEncoder();

export function sha256Hex(teks) {
  const pesan = penyandi.encode(teks);
  const panjangBit = pesan.length * 8;
  const total = ((pesan.length + 9 + 63) >> 6) << 6;
  const blok = new Uint8Array(total);
  blok.set(pesan);
  blok[pesan.length] = 0x80;
  const tampilan = new DataView(blok.buffer);
  tampilan.setUint32(total - 8, Math.floor(panjangBit / 2 ** 32));
  tampilan.setUint32(total - 4, panjangBit >>> 0);
  const h = Uint32Array.from(H_AWAL);
  const w = new Uint32Array(64);
  for (let awal = 0; awal < total; awal += 64) {
    for (let i = 0; i < 16; i++) w[i] = tampilan.getUint32(awal + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = putar(w[i - 15], 7) ^ putar(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = putar(w[i - 2], 17) ^ putar(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = w[i - 16] + s0 + w[i - 7] + s1;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const S1 = putar(e, 6) ^ putar(e, 11) ^ putar(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (hh + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = putar(a, 2) ^ putar(a, 13) ^ putar(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    [a, b, c, d, e, f, g, hh].forEach((nilai, i) => { h[i] += nilai; });
  }
  return Array.from(h, (x) => x.toString(16).padStart(8, '0')).join('');
}

export function hashIterasi(teks, iterasi) {
  let nilai = sha256Hex(teks);
  for (let i = 1; i < iterasi; i++) nilai = sha256Hex(`${nilai}:${teks}`);
  return nilai;
}

export const normalisasiKode = (kode) => String(kode || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

export function cocokKode(tiket, kode) {
  return hashIterasi(`${tiket.salt}:${normalisasiKode(kode)}`, tiket.iterasi) === tiket.hash;
}
