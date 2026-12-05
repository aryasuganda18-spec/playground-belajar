import { buatTab } from './dom.js';
import { tabKuis } from './guru-kuis.js';
import { tabPaket } from './guru-paket.js';
import { tabTugas } from './guru-tugas.js';
import { tabMateri } from './guru-materi.js';
import { peramban } from './siswa.js';

export function mulaiGuru(wadah, ctx) {
  buatTab(wadah, [
    { id: 'kuis', label: 'Kuis Live', render: (i) => tabKuis(i, ctx) },
    { id: 'paket', label: 'Paket Soal', render: (i) => tabPaket(i, ctx) },
    { id: 'tugas', label: 'Tugas / PR', render: (i) => tabTugas(i, ctx) },
    { id: 'materi', label: 'Materi', render: (i) => tabMateri(i, ctx) },
    { id: 'peramban', label: 'Peramban', render: (i) => peramban(i, ctx) }
  ]);
}
