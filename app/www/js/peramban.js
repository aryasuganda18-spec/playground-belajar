import { toast } from './dom.js';

export function ubahKeUrl(masukan) {
  const teks = String(masukan || '').trim();
  if (!teks) return '';
  if (/^https?:\/\//i.test(teks)) return teks;
  if (!/\s/.test(teks) && /^[\w-]+(\.[\w-]+)+(\/.*)?$/.test(teks)) return 'https://' + teks;
  return 'https://www.google.com/search?safe=active&q=' + encodeURIComponent(teks);
}

export async function bukaPeramban(konfig, masukan) {
  const url = ubahKeUrl(masukan) || 'https://www.google.com/';
  const plugin = window.Capacitor?.Plugins?.SafeBrowser;
  if (!plugin) {
    toast('Peramban aman hanya aktif di aplikasi Android. Membuka tab biasa.', 'info');
    window.open(url, '_blank', 'noopener');
    return;
  }
  await plugin.buka({ url, ...konfig.peramban, bookmark: konfig.bookmark });
}
