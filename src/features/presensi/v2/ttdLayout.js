// src/lib/ttdLayout.js
// Tata letak blok tanda tangan GLOBAL untuk semua dokumen PDF.
// Kunci: 'kepsek' (Kepala Sekolah), 'waka' (Waka Kesiswaan), 'guru' (Guru Wali),
//        'ortu' (Orang Tua/Wali), 'siswa' (Siswa)
//
// Aturan:
//  - Satu blok: selalu kanan bawah.
//  - Guru Wali di sisi kanan baris bawah; penerima lain (ortu/siswa) di kiri/tengah.
//  - "Mengetahui," hanya di atas Kepala Sekolah. Waka Kesiswaan hanya diberi
//    "Mengetahui," bila Kepala Sekolah tidak dicetak.
//  - Kepsek + Waka sejajar: "Mengetahui," berada di tengah di atas kedua blok;
//    Waka di kiri, Kepsek di kanan.
//  - Nama, jabatan, dan NIP setiap blok dalam satu baris selalu sejajar.
import { orDash, formatTanggal } from './pdfKop.js';

const ORDER_BAWAH = ['ortu', 'siswa', 'guru'];
const ORDER_SEKOLAH = ['waka', 'kepsek'];
const JARAK_MENGETAHUI = 5;

// Teks titimangsa dari pengaturan cetak global: "Tempat, tanggal".
// Mengembalikan '' bila titimangsa tidak aktif.
export function teksTitimangsa(t) {
  if (!t || !t.aktif) return '';
  const tempat = String(t.tempat || '').trim() || 'Bobong';
  const tanggal = t.tanggal || new Date().toISOString().slice(0, 10);
  return `${tempat}, ${formatTanggal(tanggal)}`;
}
const TINGGI_BLOK = 40;

// Posisi horizontal relatif terhadap area cetak (0..1)
function posisi(n, tengah) {
  if (n === 1) return [tengah ? 0.5 : 0.75];
  if (n === 2) return [0.25, 0.75];
  return [1 / 6, 0.5, 5 / 6];
}

function tulisBlok(doc, font, { cx, yJab, jabatan, nama, nip, adaNip }) {
  doc.setFont(font, 'normal'); doc.setFontSize(10); doc.setTextColor(0);
  doc.text(orDash(jabatan), cx, yJab, { align: 'center' });
  const yNama = yJab + 20;
  doc.setFont(font, 'bold');
  if (nama) {
    doc.text(nama, cx, yNama, { align: 'center' });
    const w = doc.getTextWidth(nama);
    doc.setLineWidth(0.2);
    doc.line(cx - w / 2, yNama + 1, cx + w / 2, yNama + 1);
  } else {
    doc.setLineWidth(0.2);
    doc.line(cx - 22, yNama + 1, cx + 22, yNama + 1);
  }
  doc.setFont(font, 'normal');
  if (adaNip) doc.text(nip ? `NIP. ${nip}` : 'NIP. -', cx, yNama + 5, { align: 'center' });
}

/**
 * @returns {number} posisi y setelah baris terakhir
 */
export function drawTtdLayout(doc, font, o) {
  const pageW = doc.internal.pageSize.getWidth();
  const usable = pageW - o.ML - o.MR;
  const xAt = (f) => o.ML + usable * f;
  const has = (k) => (o.ttd || []).includes(k);
  const gRow = ORDER_BAWAH.filter(has);
  const sRow = ORDER_SEKOLAH.filter(has);
  const adaKepsek = has('kepsek');

  // Baris: { items: [{k, tengah?}], mengetahui: 'single'|'shared'|null, mengetahuiItem? }
  const baris = [];
  if (!gRow.length && !sRow.length) {
    // Tanpa blok TTD: hanya titimangsa di kanan
    if (o.tanggalText) {
      doc.setFont(font, 'normal'); doc.setFontSize(10); doc.setTextColor(0);
      doc.text(o.tanggalText, xAt(0.75), o.y, { align: 'center' });
      return o.y + 6;
    }
    return o.y;
  }

  if (gRow.length === 1 && sRow.length === 1) {
    baris.push({ items: [{ k: sRow[0] }, { k: gRow[0] }], mengetahui: sRow[0] === 'kepsek' ? 'single' : 'single', mengetahuiIdx: 0 });
  } else if (gRow.length === 1 && sRow.length === 2) {
    baris.push({ items: [{ k: 'waka' }, { k: 'guru' }], mengetahui: null });
    baris.push({ items: [{ k: 'kepsek', tengah: true }], mengetahui: 'single', mengetahuiIdx: 0 });
  } else if (!gRow.length) {
    if (sRow.length === 1) baris.push({ items: [{ k: sRow[0] }], mengetahui: 'single', mengetahuiIdx: 0 });
    else baris.push({ items: [{ k: 'waka' }, { k: 'kepsek' }], mengetahui: 'shared' });
  } else {
    baris.push({ items: gRow.map(k => ({ k })), mengetahui: null });
    if (sRow.length === 1) baris.push({ items: [{ k: sRow[0], tengah: true }], mengetahui: 'single', mengetahuiIdx: 0 });
    else if (sRow.length === 2) baris.push({ items: [{ k: 'waka' }, { k: 'kepsek' }], mengetahui: 'shared' });
  }

  // Waka dengan Kepsek: Waka tidak diberi "Mengetahui," (hanya Kepsek)
  baris.forEach(b => {
    if (b.mengetahui === 'single' && b.items[b.mengetahuiIdx].k === 'waka' && adaKepsek) b.mengetahui = null;
  });

  const dataPejabat = (k) => {
    if (k === 'kepsek') return { jabatan: o.pejabat.kepsek.jabatan, nama: o.pejabat.kepsek.nama, nip: o.pejabat.kepsek.nip, adaNip: true };
    if (k === 'waka') return { jabatan: o.pejabat.waka.jabatan, nama: o.pejabat.waka.nama, nip: o.pejabat.waka.nip, adaNip: true };
    if (k === 'guru') return { jabatan: 'Guru Wali', nama: o.pejabat.guru.nama, nip: o.pejabat.guru.nip, adaNip: true };
    if (k === 'ortu') return { jabatan: 'Orang Tua/Wali', nama: (o.ortu && o.ortu.nama) || '', nip: '', adaNip: false };
    if (k === 'siswa') return { jabatan: 'Siswa', nama: (o.siswa && o.siswa.nama) || '', nip: '', adaNip: false };
    return {};
  };

  let y = o.y;
  baris.forEach((b, idx) => {
    const posList = posisi(b.items.length, b.items.length === 1 && b.items[0].tengah);
    if (idx === 0 && o.tanggalText) {
      doc.setFont(font, 'normal'); doc.setFontSize(10); doc.setTextColor(0);
      doc.text(o.tanggalText, xAt(posList[posList.length - 1]), y, { align: 'center' });
      y += 6;
    }
    const adaMengetahui = b.mengetahui !== null;
    // Semua blok dalam satu baris memakai garis jabatan yang sama agar nama sejajar
    const yJab = y + (adaMengetahui ? JARAK_MENGETAHUI : 0);
    if (b.mengetahui === 'single') {
      const cx = xAt(posList[b.mengetahuiIdx]);
      doc.setFont(font, 'normal'); doc.setFontSize(10);
      doc.text('Mengetahui,', cx, y, { align: 'center' });
    } else if (b.mengetahui === 'shared') {
      doc.setFont(font, 'normal'); doc.setFontSize(10);
      doc.text('Mengetahui,', xAt(0.5), y, { align: 'center' });
    }
    b.items.forEach((it, i) => {
      tulisBlok(doc, font, { cx: xAt(posList[i]), yJab, ...dataPejabat(it.k) });
    });
    y += TINGGI_BLOK + (adaMengetahui ? JARAK_MENGETAHUI : 0);
  });

  return y;
}

export const SEMUA_KUNCI_TTD = ['kepsek', 'waka', 'guru', 'ortu', 'siswa'];
