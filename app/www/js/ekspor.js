import { el, modal, toast } from './dom.js';
import { unduhXlsx, unduhCsv } from './impor.js';

const tsv = (aoa) => aoa.map((b) => b.map((v) => String(v ?? '').replace(/[\t\r\n]+/g, ' ')).join('\t')).join('\n');

// Tiga jalur: berkas Excel/CSV (menu Bagikan di HP) atau salin tabel untuk ditempel ke Excel/Sheets
export function eksporDialog(nama, aoa) {
  const coba = (fn) => async () => { try { await fn(); } catch (g) { toast(g.message || 'Gagal mengekspor.', 'galat'); } };
  modal('Ekspor', el('div', {}, el('p', { kelas: 'redup' }, 'Pilih cara menyimpan. Di HP, Excel/CSV akan membuka menu Bagikan (simpan ke Drive, WhatsApp, atau Berkas).'),
    el('div', { kelas: 'baris' },
      el('button', { type: 'button', kelas: 'tombol', onclick: coba(() => unduhXlsx(`${nama}.xlsx`, aoa)) }, 'Excel (.xlsx)'),
      el('button', { type: 'button', kelas: 'tombol sekunder', onclick: coba(() => unduhCsv(`${nama}.csv`, aoa)) }, 'CSV'),
      el('button', { type: 'button', kelas: 'tombol sekunder', onclick: coba(async () => { await navigator.clipboard.writeText(tsv(aoa)); toast('Tabel disalin. Tempel di Excel atau Google Sheets.', 'sukses'); }) }, 'Salin tabel'))));
}
