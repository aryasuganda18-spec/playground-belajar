import fs from 'node:fs';
import path from 'node:path';

const akar = path.resolve(import.meta.dirname, '..');
const tujuan = path.join(akar, 'app/www/vendor');
fs.mkdirSync(tujuan, { recursive: true });
const salin = [
  ['node_modules/xlsx/dist/xlsx.full.min.js', 'xlsx.js'],
  ['node_modules/mammoth/mammoth.browser.min.js', 'mammoth.js'],
  ['node_modules/pdfjs-dist/build/pdf.min.mjs', 'pdf.mjs'],
  ['node_modules/pdfjs-dist/build/pdf.worker.min.mjs', 'pdf.worker.mjs']
];
for (const [dari, ke] of salin) fs.copyFileSync(path.join(akar, dari), path.join(tujuan, ke));

const url = process.env.APPS_SCRIPT_URL;
if (url) {
  const f = path.join(akar, 'app/www/js/konfig.js');
  fs.writeFileSync(f, `export const API_URL = ${JSON.stringify(url)};\n`);
}
console.log('vendor siap' + (url ? ', alamat server dipasang' : ''));
