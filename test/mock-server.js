import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buatSistem } from './muat-inti.js';

const akar = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'app', 'www');
const tipe = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };

export function jalankanMock(port = 0) {
  const ambilUrl = (url) => {
    if (url.includes('wikipedia')) return { kode: 200, teks: JSON.stringify({ query: { pages: { 1: { title: 'Fotosintesis', fullurl: 'https://id.wikipedia.org/wiki/Fotosintesis', extract: 'Fotosintesis adalah proses...', index: 1 } } } }) };
    const soal = [{ jenis: 'pg', teks: 'Organel tempat fotosintesis?', opsi: ['Mitokondria', 'Kloroplas', 'Ribosom', 'Nukleus'], kunci: 1, pembahasan: 'Kloroplas berisi klorofil.' }];
    return { kode: 200, teks: JSON.stringify({ choices: [{ message: { content: JSON.stringify(soal) } }] }) };
  };
  const sistem = buatSistem({ ambilUrl, props: { OPENROUTER_KEY: 'uji' } });
  sistem.env.sekarang = () => Date.now();
  const server = http.createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    if (req.method === 'POST' && req.url === '/api') {
      let b = '';
      req.on('data', (d) => (b += d));
      req.on('end', () => {
        let hasil;
        try { hasil = sistem.inti.tangani(JSON.parse(b)); } catch { hasil = { ok: false, kode: 'FORMAT', galat: 'Format salah' }; }
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(hasil));
      });
      return;
    }
    let f = path.join(akar, decodeURIComponent(req.url.split('?')[0]));
    if (f.endsWith(path.sep)) f += 'index.html';
    if (!f.startsWith(akar) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.statusCode = 404; res.end('tidak ada'); return; }
    res.setHeader('Content-Type', tipe[path.extname(f)] || 'application/octet-stream');
    res.end(fs.readFileSync(f));
  });
  return new Promise((ok) => server.listen(port, '127.0.0.1', () => ok({ server, sistem, port: server.address().port })));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { port, sistem } = await jalankanMock(Number(process.env.PORT) || 8787);
  console.log(`Mock di http://127.0.0.1:${port}/  (admin PIN: ${sistem.adminPin}, alamat server: http://127.0.0.1:${port}/api)`);
}
