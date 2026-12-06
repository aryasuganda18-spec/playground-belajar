import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const akar = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'apps-script');
const sumber = ['Kripto.gs', 'Inti.gs'].map((f) => fs.readFileSync(path.join(akar, f), 'utf8')).join('\n');
const ctx = vm.createContext({});
vm.runInContext(sumber, ctx);
export const Kripto = vm.runInContext('Kripto', ctx);
export const SKEMA = vm.runInContext('SKEMA', ctx);
const buatInti = vm.runInContext('buatInti', ctx);

export function buatEnvMemori(opsi = {}) {
  const tabel = Object.fromEntries(Object.keys(SKEMA).map((k) => [k, []]));
  const kv = new Map();
  const props = new Map([['RAHASIA', 'rahasia-uji'], ...Object.entries(opsi.props || {})]);
  const berkas = new Map();
  const jam = { t: opsi.mulai ?? 1_800_000_000_000 };
  const salin = (x) => JSON.parse(JSON.stringify(x));
  const env = {
    jam,
    tabel,
    db: {
      baca: (n) => tabel[n].map(salin),
      tambah: (n, o) => { tabel[n].push(Object.fromEntries(SKEMA[n].map((k) => [k, o[k] ?? '']))); },
      tambahBanyak: (n, l) => l.forEach((o) => env.db.tambah(n, o)),
      ubah: (n, cocok, patch) => {
        let c = 0;
        tabel[n].forEach((r) => { if (cocok(salin(r))) { Object.assign(r, patch); c++; } });
        return c;
      },
      hapus: (n, cocok) => {
        const sebelum = tabel[n].length;
        tabel[n] = tabel[n].filter((r) => !cocok(salin(r)));
        return sebelum - tabel[n].length;
      }
    },
    cache: {
      ambil: (k) => {
        const e = kv.get(k);
        if (!e || e.exp < jam.t) return null;
        return salin(e.v);
      },
      simpan: (k, v, d) => kv.set(k, { v: salin(v), exp: jam.t + (d || 600) * 1000 }),
      hapus: (k) => kv.delete(k)
    },
    kunci: (fn) => fn(),
    sekarang: () => jam.t,
    uuid: () => crypto.randomUUID(),
    prop: (k) => props.get(k) ?? null,
    setProp: (k, v) => props.set(k, v),
    base64: (s) => Buffer.from(s, 'utf8').toString('base64url'),
    dariBase64: (s) => Buffer.from(s, 'base64url').toString('utf8'),
    ambilUrl: opsi.ambilUrl || (() => ({ kode: 500, teks: '' })),
    drive: {
      simpan: (nama, mime, b64) => { const id = 'f' + (berkas.size + 1); berkas.set(id, { nama, mime, base64: b64 }); return id; },
      baca: (id) => berkas.get(id),
      hapus: (id) => berkas.delete(id)
    }
  };
  return env;
}

export function buatSistem(opsi) {
  const env = buatEnvMemori(opsi);
  const inti = buatInti(env);
  const awal = inti.siapkan();
  return { env, inti, adminPin: awal.admin.pin };
}
