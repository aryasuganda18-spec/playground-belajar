import { el, modal } from './dom.js';
import { bukaPeramban } from './peramban.js';

export async function bukaMateri(m, ctx) {
  if (m.jenis === 'tautan') return bukaPeramban(ctx.konfig, m.isi);
  if (m.jenis === 'catatan') { modal(m.judul, el('div', { kelas: 'catatan' }, m.isi)); return; }
  // Materi berkas (PDF/gambar) menunggu penyimpanan Google Drive; saat ini tidak bisa dibuat guru.
  modal(m.judul, el('p', { kelas: 'redup' }, 'Materi berkas belum tersedia di versi ini.'));
}
