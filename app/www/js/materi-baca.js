import { el, modal, toast } from './dom.js';
import { panggil } from './api.js';
import { bukaPeramban } from './peramban.js';
import { unduhBlob } from './impor.js';

function keBlob(b64, mime) {
  const bin = atob(b64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}

async function tampilPdf(wadah, blob) {
  const pdfjs = await import('../vendor/pdf.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdf.worker.mjs', import.meta.url).href;
  const dok = await pdfjs.getDocument({ data: await blob.arrayBuffer() }).promise;
  const lebar = Math.min(wadah.clientWidth || 600, 900);
  for (let n = 1; n <= dok.numPages; n++) {
    const hal = await dok.getPage(n);
    const awal = hal.getViewport({ scale: 1 });
    const vp = hal.getViewport({ scale: (lebar / awal.width) * (window.devicePixelRatio || 1) });
    const kanvas = el('canvas', { kelas: 'pdf-halaman' });
    kanvas.width = vp.width;
    kanvas.height = vp.height;
    wadah.append(kanvas);
    await hal.render({ canvasContext: kanvas.getContext('2d'), viewport: vp }).promise;
  }
}

export async function bukaMateri(m, ctx) {
  if (m.jenis === 'tautan') return bukaPeramban(ctx.konfig, m.isi);
  if (m.jenis === 'catatan') { modal(m.judul, el('div', { kelas: 'catatan' }, m.isi)); return; }
  const badan = el('div', {}, el('p', { kelas: 'redup' }, 'Mengunduh berkas...'));
  modal(m.judul, badan);
  try {
    const b = await panggil('berkasAmbil', { id: m.isi }, { batas: 60000 });
    const blob = keBlob(b.base64, b.mime);
    badan.replaceChildren();
    if (b.mime === 'application/pdf') {
      await tampilPdf(badan, blob);
    } else if (b.mime.startsWith('image/')) {
      badan.append(el('img', { src: URL.createObjectURL(blob), style: 'max-width:100%' }));
    } else {
      badan.append(el('button', { kelas: 'tombol', onclick: () => unduhBlob(b.nama, blob) }, 'Unduh ' + b.nama));
    }
  } catch (g) {
    badan.replaceChildren(el('p', { kelas: 'galat' }, g.message));
    toast(g.message, 'galat');
  }
}
