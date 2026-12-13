import { el, ganti, formatSisa, toast, tanya } from './dom.js';
import { panggil } from './api.js';
import { kunciTugas } from './kunci.js';

export async function kerjakanTugas(wadah, ctx, tugas, selesai) {
  const data = await panggil('tugasMulai', { id: tugas.id });
  if (tugas.kunci) await kunciTugas(true); // guru mencentang "kunci perangkat saat mengerjakan"
  const jawab = { ...data.draf };
  const terima = performance.now();
  let sudahKumpul = false;
  const teksWaktu = el('div', { kelas: 'waktu' });
  const pesan = el('p', { kelas: 'galat' });

  const kontrol = (s) => {
    if (s.jenis === 'pg') {
      return el('div', { kelas: 'daftar' }, s.opsi.map((o) => el('li', {}, el('label', { kelas: 'baris', style: 'width:100%' },
        el('input', { type: 'radio', name: s.id, style: 'width:auto;min-height:0', checked: jawab[s.id] === String(o.i), onchange: () => { jawab[s.id] = String(o.i); } }), o.t))));
    }
    const a = s.jenis === 'uraian' ? el('textarea', { value: jawab[s.id] || '' }) : el('input', { value: jawab[s.id] || '', autocomplete: 'off' });
    a.oninput = () => { jawab[s.id] = a.value; };
    return a;
  };

  async function kumpul(otomatis) {
    if (sudahKumpul) return;
    if (!otomatis && !(await tanya('Kumpulkan jawaban sekarang? Setelah dikumpulkan tidak bisa diubah.'))) return;
    sudahKumpul = true;
    try {
      const h = await panggil('tugasKumpul', { id: tugas.id, jawab }, { batas: 30000 });
      clearInterval(pewaktu);
      clearInterval(pewaktuDraf);
      kunciTugas(false); // sudah dikumpulkan: kunci tugas dilepas
      ganti(wadah, el('div', { kelas: 'kartu' }, el('h2', {}, 'Jawaban terkumpul'),
        el('p', {}, h.status === 'selesai' ? `Nilai kamu: ${h.nilai}` : 'Ada soal uraian yang menunggu dinilai guru.'),
        el('button', { kelas: 'tombol', onclick: selesai }, 'Kembali')));
    } catch (g) {
      sudahKumpul = false;
      pesan.textContent = g.message;
      toast(g.message, 'galat');
    }
  }

  const pewaktu = setInterval(() => {
    const sisa = data.sisaMs - (performance.now() - terima);
    teksWaktu.textContent = formatSisa(sisa);
    if (sisa <= 0) kumpul(true);
  }, 500);
  const pewaktuDraf = setInterval(() => { panggil('tugasDraf', { id: tugas.id, jawab }, { batas: 5000 }).catch(() => {}); }, 20000);

  ganti(wadah, el('div', { kelas: 'baris spasi' }, el('h2', {}, data.judul), teksWaktu),
    data.soal.map((s, i) => el('section', { kelas: 'kartu' }, el('p', { kelas: 'soal-teks' }, `${i + 1}. ${s.teks}`), kontrol(s))),
    pesan, el('button', { kelas: 'tombol', onclick: () => kumpul(false) }, 'Kumpulkan'));
}
