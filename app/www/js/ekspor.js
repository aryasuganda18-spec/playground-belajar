import { el, ganti, modal, toast } from './dom.js';
import { buatXlsx } from './xlsx-mini.js';
import { unggahEkspor } from './api-supabase.js';

const MIME_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const tsv = (aoa) => aoa.map((b) => b.map((v) => String(v ?? '').replace(/[\t\r\n]+/g, ' ')).join('\t')).join('\n');
const aman = (t) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'data';

function bukaTautan(url) {
  const a = el('a', { href: url, target: '_blank', rel: 'noopener' });
  document.body.append(a);
  a.click();
  a.remove();
}

// Excel: dibuat di perangkat, disimpan sementara di server, lalu diunduh lewat peramban (WebView tidak bisa menyimpan berkas sendiri).
// Cadangan: "Salin tabel" untuk ditempel langsung ke Excel atau Google Sheets.
export function eksporDialog(nama, aoa) {
  const status = el('p', { kelas: 'redup kecil', role: 'status' });
  const tautan = el('div', { kelas: 'baris' });
  const excel = el('button', { type: 'button', kelas: 'tombol', onclick: async () => {
    excel.disabled = true;
    status.textContent = 'Menyiapkan berkas Excel...';
    try {
      const url = await unggahEkspor(aman(nama) + '.xlsx', new Blob([buatXlsx(aoa, nama)], { type: MIME_XLSX }));
      status.textContent = 'Berkas siap. Jika unduhan tidak mulai sendiri, tekan Unduh sekarang. Tautan berlaku 10 menit.';
      ganti(tautan,
        el('a', { href: url, target: '_blank', rel: 'noopener', kelas: 'tombol sekunder' }, 'Unduh sekarang'),
        el('button', { type: 'button', kelas: 'tombol-teks', onclick: async () => { await navigator.clipboard.writeText(url); toast('Tautan disalin. Tempel di peramban Chrome.', 'sukses'); } }, 'Salin tautan'));
      bukaTautan(url);
    } catch (g) { status.textContent = ''; toast(g.message, 'galat'); } finally { excel.disabled = false; }
  } }, 'Unduh Excel (.xlsx)');
  const salin = el('button', { type: 'button', kelas: 'tombol sekunder', onclick: async () => { await navigator.clipboard.writeText(tsv(aoa)); toast('Tabel disalin. Tempel di Excel atau Google Sheets.', 'sukses'); } }, 'Salin tabel');
  modal('Ekspor nilai', el('div', {}, el('p', { kelas: 'redup' }, `${aoa.length - 1} baris. Pilih cara menyimpan:`), el('div', { kelas: 'baris' }, excel, salin), status, tautan));
}
