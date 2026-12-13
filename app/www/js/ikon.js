const jalur = {
  beranda: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
  kuis: 'M13 2L4 14h7l-1 8 9-12h-7z',
  soal: 'M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7',
  tugas: 'M9 5h10M9 12h10M9 19h10M4 5l1 1 2-2M4 12l1 1 2-2M4 19l1 1 2-2',
  materi: 'M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2zM4 19a2 2 0 012-2h13',
  peramban: 'M12 21a9 9 0 100-18 9 9 0 000 18zM3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18',
  ai: 'M12 3l2 5 5 2-5 2-2 5-2-5-5-2 5-2zM19 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z',
  lainnya: 'M5 12h.01M12 12h.01M19 12h.01',
  pengguna: 'M16 19v-1a4 4 0 00-4-4H8a4 4 0 00-4 4v1M10 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM20 19v-1a4 4 0 00-3-3.9M16 4.2a3.5 3.5 0 010 6.6',
  kode: 'M15 7a4 4 0 11-3.9 5H3v3h3v-3M3 12',
  atur: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19 12a7 7 0 00-.1-1.2l2-1.5-2-3.4-2.4 1a7 7 0 00-2-1.2L14 3h-4l-.5 2.7a7 7 0 00-2 1.2l-2.4-1-2 3.4 2 1.5a7 7 0 000 2.4l-2 1.5 2 3.4 2.4-1a7 7 0 002 1.2L10 21h4l.5-2.7a7 7 0 002-1.2l2.4 1 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z',
  log: 'M5 4h14v16H5zM8 9h8M8 13h8M8 17h5',
  bantuan: 'M12 21a9 9 0 100-18 9 9 0 000 18zM9.5 9.5a2.5 2.5 0 114 2c-.9.6-1.5 1-1.5 2M12 17h.01',
  kembali: 'M15 5l-7 7 7 7',
  centang: 'M5 12l5 5 9-10',
  tutup: 'M6 6l12 12M18 6L6 18',
  kosong: 'M3 8l9-5 9 5v9l-9 5-9-5zM3 8l9 5 9-5M12 13v9',
  keluar: 'M10 4H5v16h5M15 8l4 4-4 4M19 12H9',
  kelas: 'M3 20h18M5 20V9l7-5 7 5v11M10 20v-6h4v6'
};

export function ikon(nama, ukuran = 22) {
  const ns = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(ns, 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('width', ukuran);
  s.setAttribute('height', ukuran);
  s.setAttribute('fill', 'none');
  s.setAttribute('stroke', 'currentColor');
  s.setAttribute('stroke-width', '2.4');
  s.setAttribute('stroke-linecap', 'round');
  s.setAttribute('stroke-linejoin', 'round');
  s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(ns, 'path');
  p.setAttribute('d', jalur[nama] || jalur.lainnya);
  s.append(p);
  return s;
}
