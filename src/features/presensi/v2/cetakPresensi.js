// Port dari SAGULI lib/rekapBulananPdf.js dan lib/riwayatPdf.js.
// Data diambil dari rekap SIBKO (per sesi masuk & pulang), dipetakan ke kode H/T/S/I/A/B seperti SAGULI.
import { createPdfDoc, drawKop, pageBottom, pageSize, namaFileDokumen, parseJSON } from './pdfKop';
import { drawTtdLayout, teksTitimangsa } from './ttdLayout';
import { isHariEfektif, rekapHari } from './kalender';
import { periodeDari } from './periode';

export const ROLE_TTD = [
  { id: 'kepsek', label: 'Kepala Sekolah' },
  { id: 'waka', label: 'Waka Kesiswaan' },
  { id: 'guru', label: 'Guru BK' },
  { id: 'ortu', label: 'Orang Tua/Wali' },
  { id: 'siswa', label: 'Siswa' },
];

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const LABEL_STATUS = { hadir: 'Hadir', terlambat: 'Terlambat', sakit: 'Sakit', izin: 'Izin', dispensasi: 'Dispensasi', alpa: 'Alpa', bolos: 'Bolos' };

const labelSt = (s) => (!s || s === '-' ? '-' : LABEL_STATUS[s] || s);
const pad = (n) => String(n).padStart(2, '0');

// Pengaturan SAGULI (kop, kepsek, waka, guru) dibentuk dari Pengaturan Sekolah SIBKO
export function pengaturanDariSettings(settings = {}, guruNama = '') {
  // Kop dari Pengaturan Sekolah: kopBaris (3 baris) dan kopAlamat (banyak baris).
  // Bila belum pernah diatur, dibentuk dari field lama (government, department, name, address).
  const kopBaris = Array.isArray(settings.kopBaris) && settings.kopBaris.length
    ? settings.kopBaris
    : [
        { text: settings.government, size: 10, bold: true },
        { text: settings.department, size: 11, bold: true },
        { text: settings.name, size: 13, bold: true },
      ];
  const kopAlamat = Array.isArray(settings.kopAlamat) && settings.kopAlamat.length
    ? settings.kopAlamat
    : [
        ...String(settings.address || '').split('\n').filter(Boolean).map((t) => ({ text: t, size: 9, bold: false })),
        ...(settings.address2 ? [{ text: settings.address2, size: 9, bold: false }] : []),
      ];
  const baris = (i) => JSON.stringify({
    text: kopBaris[i]?.text || '',
    size: Number(kopBaris[i]?.size) || 12,
    bold: !!kopBaris[i]?.bold,
  });
  return {
    kop_baris1: baris(0),
    kop_baris2: baris(1),
    kop_baris3: baris(2),
    kop_alamat: JSON.stringify(kopAlamat.map((r) => ({
      text: r.text || '',
      size: Number(r.size) || 9,
      bold: !!r.bold,
    }))),
    logo_kiri: settings.logo || '',
    logo_kanan: settings.logo2 || '',
    kop_font: settings.kopFont || 'Arial',
    kepsek_jabatan: 'Kepala Sekolah',
    kepsek_nama: settings.principal || '',
    kepsek_nip: settings.nipPrincipal || '',
    waka_jabatan: 'Waka Kesiswaan',
    waka_nama: settings.studentAffairs || '',
    waka_nip: settings.nipStudentAffairs || '',
    nama: guruNama || settings.counselor || '',
    nip: settings.nipCounselor || '',
  };
}

// Hitung kehadiran per sesi, sama dengan ringkasRiwayat SAGULI
export function ringkasEntries(entries) {
  const r = { totalSesi: 0, hadir: 0, terlambat: 0, sakit: 0, izin: 0, alpa: 0, bolos: 0, hitungHadir: 0 };
  entries.forEach((e) => {
    [e.masuk, e.pulang].forEach((st) => {
      if (!st) return;
      r.totalSesi++;
      if (st === 'hadir') { r.hadir++; r.hitungHadir++; }
      else if (st === 'terlambat') { r.terlambat++; r.hitungHadir++; }
      else if (st === 'sakit') r.sakit++;
      else if (st === 'izin' || st === 'dispensasi') r.izin++;
      else if (st === 'alpa') r.alpa++;
      else if (st === 'bolos') r.bolos++;
    });
  });
  return r;
}

// Kode harian (H/T/S/I/A/B) dari dua sesi, mengikuti aturan rekap bulanan SAGULI
function kodeHarian(h) {
  if (!h) return null;
  const m = h.masuk;
  const p = h.pulang;
  if (m === 'alpa' && (p === 'hadir' || p === 'terlambat')) return 'T'; // alpa sesi 1, hadir sesi 2
  if (p === 'bolos') return 'B';
  if (m === 'hadir') return 'H';
  if (m === 'terlambat') return 'T';
  if (m === 'sakit') return 'S';
  if (m === 'izin' || m === 'dispensasi') return 'I';
  if (m === 'alpa') return 'A';
  return null;
}

function kodeJk(v) {
  const t = String(v || '').trim().toLowerCase();
  if (t === 'l' || t.startsWith('laki')) return 'L';
  if (t === 'p' || t.startsWith('perem')) return 'P';
  return '-';
}

function tanggalKolom(t) {
  const [y, m, d] = String(t).split('-').map(Number);
  if (!y || !m || !d) return String(t);
  const hari = HARI[new Date(y, m - 1, d).getDay()];
  return `${hari}\n${pad(d)}/${pad(m)}/${y}`;
}

function tglTeks(t) {
  const [y, m, d] = String(t).split('-').map(Number);
  return y && m && d ? `${d} ${BULAN[m - 1]} ${y}` : String(t);
}

// ============================================================
// REKAP BULANAN SELURUH SISWA (per kelas / semua kelas)
// ============================================================
export async function buatPdfRekapKelas({
  rows = [], dari, sampai, opsi, settings = {}, guruNama = '',
  hariLibur = [], sabtuEfektif = false, jenisKelamin = {},
}) {
  const bulan = dari.slice(0, 7);
  const [yy, mm] = bulan.split('-').map(Number);
  const jumlahHari = new Date(yy, mm, 0).getDate();
  const pengaturan = pengaturanDariSettings(settings, guruNama);
  const periode = periodeDari(dari);
  const tahunAjaran = settings.academicYear || periode.tahun_ajaran;
  const semester = settings.semester || periode.semester;
  const libur = new Set(hariLibur.map((h) => h.tanggal));
  const liburNama = Object.fromEntries(hariLibur.map((h) => [h.tanggal, h.nama]));
  const hariEfektif = (tgl) => isHariEfektif(tgl, { sabtuEfektif: !!sabtuEfektif, libur });
  const tglOf = (d) => `${yy}-${pad(mm)}-${pad(d)}`;

  const { doc, font } = await createPdfDoc({
    paper: opsi.paper || 'A4',
    orientation: opsi.orientation || 'landscape',
    kopFont: pengaturan.kop_font,
  });

  const W = pageSize(doc).W, H = pageSize(doc).H;
  const ML = 10, MR = 10, usable = W - ML - MR;
  let y, cx;

  if (opsi.kop) {
    const k = drawKop(doc, font, pengaturan, { marginLeft: ML, marginRight: MR });
    y = k.contentY; cx = k.centerX;
  } else {
    y = 12; cx = W / 2;
  }

  doc.setFont(font, 'bold'); doc.setFontSize(13); doc.setTextColor(0);
  doc.text('REKAPITULASI PRESENSI SISWA', cx, y, { align: 'center' });
  doc.setLineWidth(0.4);
  const lw = doc.getTextWidth('REKAPITULASI PRESENSI SISWA');
  doc.line(cx - lw / 2, y + 1.2, cx + lw / 2, y + 1.2);
  y += 6.5;

  doc.setFontSize(10);
  doc.text(`BULAN: ${BULAN[mm - 1].toUpperCase()} ${yy}`, cx, y, { align: 'center' }); y += 4.5;
  doc.setFont(font, 'normal'); doc.setFontSize(9);
  doc.text(`Tahun Ajaran ${tahunAjaran || '-'} - Semester ${semester || '-'}`, cx, y, { align: 'center' }); y += 5;

  const wNo = 7, wNama = 52, wPersen = 13, wTot = 8;
  const wHari = (usable - wNo - wNama - wPersen - 6 * wTot) / jumlahHari;

  const colX = [];
  let acc = ML;
  colX.push({ x: acc, w: wNo }); acc += wNo;
  colX.push({ x: acc, w: wNama }); acc += wNama;
  for (let d = 1; d <= jumlahHari; d++) { colX.push({ x: acc, w: wHari, hari: d }); acc += wHari; }
  ['H', 'T', 'S', 'I', 'A', 'B'].forEach((k) => { colX.push({ x: acc, w: wTot, total: k }); acc += wTot; });
  colX.push({ x: acc, w: wPersen, total: '%' });

  const kotak = (c, yy2, h, fill) => {
    if (fill) { doc.setFillColor(...fill); doc.rect(c.x, yy2, c.w, h, 'F'); }
    doc.setLineWidth(0.1); doc.setDrawColor(0, 0, 0); doc.rect(c.x, yy2, c.w, h);
  };
  const tulisTengah = (t, c, yy2, h, size = 7, bold = false) => {
    doc.setFont(font, bold ? 'bold' : 'normal'); doc.setTextColor(0);
    const actualSize = String(t).length > 1 && size >= 7 ? size - 1.5 : size;
    doc.setFontSize(actualSize);
    doc.text(String(t), c.x + c.w / 2, yy2 + h / 2 + actualSize * 0.13, { align: 'center' });
  };

  const HEAD_H = 5, ROW_H = 8.5;

  const headerTabel = () => {
    const top = y;
    colX.forEach((c) => { if (c.hari) return; kotak(c, top, HEAD_H * 2, [226, 232, 240]); });
    tulisTengah('No', colX[0], top, HEAD_H * 2, 7, true);
    tulisTengah('Nama Siswa / NISN', colX[1], top, HEAD_H * 2, 7, true);

    const hariCells = colX.filter((c) => c.hari);
    const xAwalHari = hariCells[0].x, xAkhirHari = hariCells[hariCells.length - 1].x + wHari;
    doc.setFillColor(226, 232, 240); doc.rect(xAwalHari, top, xAkhirHari - xAwalHari, HEAD_H, 'F');
    doc.setLineWidth(0.1); doc.rect(xAwalHari, top, xAkhirHari - xAwalHari, HEAD_H);
    tulisTengah('Tanggal', { x: xAwalHari, w: xAkhirHari - xAwalHari }, top, HEAD_H, 7, true);

    const grup = [
      { judul: 'Rekap Status', kunci: ['H', 'T', 'S', 'I', 'A', 'B'] },
      { judul: 'Total', kunci: ['%'] },
    ];
    grup.forEach((g) => {
      const cells = colX.filter((c) => g.kunci.indexOf(c.total) !== -1);
      if (!cells.length) return;
      const x0 = cells[0].x, x1 = cells[cells.length - 1].x + cells[cells.length - 1].w;
      doc.setFillColor(226, 232, 240); doc.rect(x0, top, x1 - x0, HEAD_H, 'F');
      doc.setLineWidth(0.1); doc.rect(x0, top, x1 - x0, HEAD_H);
      tulisTengah(g.judul, { x: x0, w: x1 - x0 }, top, HEAD_H, 7, true);
    });

    colX.filter((c) => c.hari).forEach((c) => {
      kotak(c, top + HEAD_H, HEAD_H, [226, 232, 240]);
      tulisTengah(c.hari, c, top + HEAD_H, HEAD_H, 6.5, true);
    });
    colX.filter((c) => c.total).forEach((c) => {
      kotak(c, top + HEAD_H, HEAD_H, [226, 232, 240]);
      tulisTengah(c.total, c, top + HEAD_H, HEAD_H, 7, true);
    });
    y = top + HEAD_H * 2;
  };

  headerTabel(); doc.setFont(font, 'normal');

  const daftar = [...rows].sort((a, b) => String(a.namaSiswa).localeCompare(String(b.namaSiswa)));

  daftar.forEach((s, idx) => {
    if (y + ROW_H > pageBottom(doc)) {
      doc.addPage(); y = 12; headerTabel(); doc.setFont(font, 'normal');
    }
    const row = {};
    (s.harian || []).forEach((h) => { row[h.tanggal] = h; });

    let hitungHadir = 0;
    const tot = { H: 0, T: 0, S: 0, I: 0, A: 0, B: 0 };

    colX.forEach((c) => {
      if (c.hari) {
        const tgl = tglOf(c.hari);
        const kode = kodeHarian(row[tgl]);
        if (kode) {
          tot[kode]++;
          if (kode === 'H' || kode === 'T') hitungHadir += 1;
          if (kode === 'B') hitungHadir += 0.5;
        }
        const libur2 = !hariEfektif(tgl);
        kotak(c, y, ROW_H, libur2 ? [254, 202, 202] : null);
        if (kode) tulisTengah(kode, c, y, ROW_H, 7, true);
      }
    });

    kotak(colX[0], y, ROW_H); tulisTengah(idx + 1, colX[0], y, ROW_H, 7);
    kotak(colX[1], y, ROW_H);
    doc.setFont(font, 'bold'); doc.setFontSize(7); doc.setTextColor(0);
    doc.text(`${s.namaSiswa || '-'} (${kodeJk(jenisKelamin[s.studentId])})`, colX[1].x + 1.2, y + 3.4, { maxWidth: wNama - 2 });
    doc.setFont(font, 'normal'); doc.setFontSize(6); doc.setTextColor(90, 90, 90);
    doc.text(`NISN ${s.nisn || '-'}   Kelas ${s.kelas || '-'}`, colX[1].x + 1.2, y + 6.6, { maxWidth: wNama - 2 });
    doc.setTextColor(0);

    const sesi = ['H', 'T', 'S', 'I', 'A', 'B'].reduce((a, k) => a + tot[k], 0);
    const persen = sesi ? Math.round((hitungHadir / sesi) * 100) + '%' : '-';

    colX.filter((c) => c.total).forEach((c) => {
      kotak(c, y, ROW_H);
      if (c.total === '%') tulisTengah(persen, c, y, ROW_H, 7, true);
      else tulisTengah(tot[c.total], c, y, ROW_H, 7, true);
    });

    y += ROW_H;
  });

  // Keterangan presensi (3 kolom)
  y += 3.5;
  if (y + 20 > pageBottom(doc)) { doc.addPage(); y = 14; }

  const KET_FONT = 6.8;
  const KET_LINE = 3.0;
  const gapCol = 4;
  const colW = (usable - gapCol * 2) / 3;
  const xCol1 = ML;
  const xCol2 = ML + colW + gapCol;
  const xCol3 = ML + (colW + gapCol) * 2;

  doc.setFont(font, 'bold'); doc.setFontSize(7.5); doc.setTextColor(0);
  doc.text('Keterangan Presensi:', ML, y);
  y += 3.4;

  const ketCol1 = [
    ['H', 'Hadir Penuh (sesi masuk & pulang, dinilai 100%)'],
    ['T', 'Terlambat (terlambat masuk / hadir sesi ke-2, dinilai 100%)'],
    ['B', 'Bolos (keluar/pulang sebelum jam selesai, dinilai 50%)'],
  ];
  const ketCol2 = [
    ['S', 'Sakit (tidak hadir karena sakit dengan keterangan)'],
    ['I', 'Izin / Dispensasi (tidak hadir dengan izin resmi)'],
    ['A', 'Alpa (tidak hadir tanpa keterangan)'],
  ];
  const ketCol3 = [['%', 'Persentase Kehadiran Aktual dari hari tercatat']];

  const tulisKolomKet = (items, xStart, maxW) => {
    let yy2 = y;
    items.forEach(([kode, desc]) => {
      doc.setFont(font, 'bold'); doc.setFontSize(KET_FONT); doc.setTextColor(0);
      doc.text(kode, xStart, yy2);
      doc.setFont(font, 'normal');
      const lines = doc.splitTextToSize(`= ${desc}`, maxW - 5);
      lines.forEach((ln, j) => doc.text(ln, xStart + 5, yy2 + j * KET_LINE));
      yy2 += lines.length * KET_LINE + 0.7;
    });
    return yy2;
  };

  const yCol1 = tulisKolomKet(ketCol1, xCol1, colW);
  const yCol2 = tulisKolomKet(ketCol2, xCol2, colW);
  let yCol3 = tulisKolomKet(ketCol3, xCol3, colW);

  doc.setFillColor(254, 202, 202); doc.rect(xCol3, yCol3 - 2.2, 3.6, 2.5, 'F');
  doc.setLineWidth(0.1); doc.setDrawColor(0, 0, 0); doc.rect(xCol3, yCol3 - 2.2, 3.6, 2.5);
  doc.setFont(font, 'normal'); doc.setFontSize(KET_FONT); doc.setTextColor(0);
  const merahLines = doc.splitTextToSize('= Hari non-efektif (Minggu, Libur Nasional, Sabtu Libur)', colW - 5);
  merahLines.forEach((ln, j) => doc.text(ln, xCol3 + 5, yCol3 + j * KET_LINE));
  yCol3 += merahLines.length * KET_LINE + 0.7;

  y = Math.max(yCol1, yCol2, yCol3) + 1.5;

  // Daftar hari libur bulan ini
  const liburBulan = [];
  for (let d = 1; d <= jumlahHari; d++) {
    const tgl = tglOf(d);
    if (liburNama[tgl]) liburBulan.push({ tanggal: `${d} ${BULAN[mm - 1]} ${yy}`, nama: String(liburNama[tgl]).trim() });
  }

  if (liburBulan.length) {
    if (y + 8 > pageBottom(doc)) { doc.addPage(); y = 14; }
    doc.setFont(font, 'bold'); doc.setFontSize(7.2); doc.setTextColor(0);
    doc.text(`Daftar Hari Libur Nasional / Cuti Bersama (${BULAN[mm - 1]} ${yy}):`, ML, y);
    y += 3.3;

    const numW = 5;
    const teksW = usable - numW;
    liburBulan.forEach((item, i) => {
      const isi = `${item.tanggal} - ${item.nama}`;
      const lines = doc.splitTextToSize(isi, teksW);
      const tinggiBaris = lines.length * KET_LINE + 0.5;
      if (y + tinggiBaris > pageBottom(doc)) { doc.addPage(); y = 14; }
      doc.setFont(font, 'bold'); doc.setFontSize(KET_FONT); doc.setTextColor(0);
      doc.text(`${i + 1}.`, ML + 0.8, y);
      doc.setFont(font, 'normal');
      lines.forEach((ln, j) => doc.text(ln, ML + numW, y + j * KET_LINE));
      y += tinggiBaris;
    });
    y += 0.8;
  }

  pasangTtd(doc, font, y, opsi, pengaturan, ML, MR, pageBottom(doc));
  halamanFooter(doc, font, W, H);
  return { doc, namaFile: namaFileDokumen('Rekapitulasi Presensi', `${BULAN[mm - 1]} ${yy}`) };
}

// ============================================================
// REKAP INDIVIDU (riwayat per siswa)
// ============================================================
export async function buatPdfRekapIndividu({
  siswa, dari, sampai, opsi, settings = {}, guruNama = '',
  hariLibur = [], sabtuEfektif = false,
}) {
  const pengaturan = pengaturanDariSettings(settings, guruNama);
  const entries = (siswa.harian || []).map((h) => ({
    tanggal: h.tanggal, masuk: h.masuk, pulang: h.pulang,
    waktu: h.waktuMasuk, waktu_pulang: h.waktuPulang, keterangan: h.keterangan || '',
  }));
  const libur = hariLibur.map((h) => h.tanggal);
  const hari = rekapHari(dari, sampai, { sabtuEfektif: !!sabtuEfektif, libur });
  const periode = periodeDari(dari);
  const tahunAjaran = settings.academicYear || periode.tahun_ajaran;
  const semester = settings.semester || periode.semester;

  const paper = opsi.paper || 'A4';
  const orientation = opsi.orientation || 'portrait';
  const kop = opsi.kop !== false;
  const ttdList = Array.isArray(opsi.ttd) ? opsi.ttd : [];

  const { doc, font } = await createPdfDoc({ paper, orientation, kopFont: pengaturan.kop_font });
  const ML = 16, MR = 16, W = pageSize(doc).W, H = pageSize(doc).H;
  const usable = W - ML - MR;
  let y, centerX;

  if (kop) {
    const k = drawKop(doc, font, pengaturan, { marginLeft: ML, marginRight: MR });
    y = k.contentY; centerX = k.centerX;
  } else {
    y = 16; centerX = W / 2;
  }

  doc.setFont(font, 'bold'); doc.setFontSize(12); doc.setTextColor(0);
  doc.text('REKAPAN PRESENSI SISWA', centerX, y, { align: 'center' });
  doc.setLineWidth(0.35);
  const lw = doc.getTextWidth('REKAPAN PRESENSI SISWA');
  doc.line(centerX - lw / 2, y + 1.2, centerX + lw / 2, y + 1.2);
  y += 6.5;

  doc.setFont(font, 'normal'); doc.setFontSize(9.5);
  doc.text(`Tahun Ajaran ${tahunAjaran || '-'}  -  Semester ${semester || '-'}`, centerX, y, { align: 'center' });
  y += 5;
  doc.text(`Periode ${tglTeks(dari)} s.d. ${tglTeks(sampai)}`, centerX, y, { align: 'center' });
  y += 10;

  const r = ringkasEntries(entries);

  // Identitas siswa
  const kiri = [['Nama Siswa', siswa.namaSiswa || '-'], ['NISN', siswa.nisn || '-'], ['Kelas', siswa.kelas || '-']];
  const kanan = [['Guru Wali', guruNama || '-'], ['Wali Kelas', '-'], ['Orang Tua/Wali', '-']];

  const colW = (usable - 6) / 2;
  doc.setFont(font, 'normal'); doc.setFontSize(9.5); doc.setTextColor(0);
  const lebarLabel = (items) => Math.max(...items.map(([k]) => doc.getTextWidth(k)));

  const tulisKolom = (items, x) => {
    const titikX = x + lebarLabel(items) + 1.5;
    const valX = titikX + 2.8;
    const valW = x + colW - valX;
    let yy = y;
    items.forEach(([k, v]) => {
      doc.setFont(font, 'normal');
      doc.text(k, x, yy);
      doc.text(':', titikX, yy);
      doc.setFont(font, 'bold');
      const baris = doc.splitTextToSize(String(v), valW);
      baris.forEach((ln, j) => doc.text(ln, valX, yy + j * 4.3));
      yy += baris.length * 4.3 + 1.1;
    });
    return yy;
  };

  const yKiri = tulisKolom(kiri, ML);
  const yKanan = tulisKolom(kanan, ML + colW + 6);
  y = Math.max(yKiri, yKanan) + 2;

  // Kartu rekapan
  const kartu = [
    ['Hadir', r.hadir], ['Terlambat', r.terlambat], ['Sakit', r.sakit],
    ['Izin/Disp', r.izin], ['Alpa', r.alpa], ['Bolos', r.bolos],
  ];
  const CARD_H = 9.5;
  const gap = 2;
  const kw = (usable - gap * (kartu.length - 1)) / kartu.length;
  kartu.forEach((k, i) => {
    const x = ML + i * (kw + gap);
    doc.setFillColor(248, 250, 252); doc.setDrawColor(203, 213, 225); doc.setLineWidth(0.2);
    doc.roundedRect(x, y, kw, CARD_H, 1.2, 1.2, 'FD');
    doc.setFont(font, 'normal'); doc.setFontSize(6); doc.setTextColor(100, 116, 139);
    doc.text(k[0].toUpperCase(), x + kw / 2, y + 3.1, { align: 'center' });
    doc.setFont(font, 'bold'); doc.setFontSize(9.5); doc.setTextColor(15, 23, 42);
    doc.text(String(k[1]), x + kw / 2, y + 7.5, { align: 'center' });
  });
  y += CARD_H + 3.5;

  // Tabel presensi harian
  y = gambarTabelPresensi(doc, font, y, entries, ML, usable);
  y += 3.5;

  // Ringkasan periode
  const kehadiran = r.totalSesi ? Math.round((r.hitungHadir / r.totalSesi) * 100) : null;
  const ringkasanKiri = [
    `Hari Efektif: ${hari.efektif} hari`,
    `Non-Efektif: ${hari.nonEfektif} hari (Minggu ${hari.minggu}, Sabtu ${hari.sabtu}, Libur Nas. ${hari.liburNasional})`,
  ];
  const ringkasanKanan = [
    `Kehadiran Aktual: ${kehadiran === null ? '-' : kehadiran + '%'}`,
    `Dasar Hitung: ${r.hitungHadir} dari ${r.totalSesi} sesi tercatat`,
  ];

  doc.setFont(font, 'normal'); doc.setFontSize(7.5);
  const wRingKiri = usable * 0.60 - 4;
  const wRingKanan = usable * 0.40 - 4;
  const linesKiri = ringkasanKiri.flatMap((t) => doc.splitTextToSize(t, wRingKiri));
  const linesKanan = ringkasanKanan.flatMap((t) => doc.splitTextToSize(t, wRingKanan));
  const boxH = Math.max(linesKiri.length, linesKanan.length) * 3.4 + 6.2;

  if (y + boxH + 4 > pageBottom(doc)) { doc.addPage(); y = 18; }
  doc.setFillColor(248, 250, 252); doc.setDrawColor(203, 213, 225); doc.setLineWidth(0.2);
  doc.roundedRect(ML, y, usable, boxH, 1.2, 1.2, 'FD');

  doc.setFont(font, 'bold'); doc.setFontSize(7.5); doc.setTextColor(15, 23, 42);
  doc.text('RINGKASAN PERIODE', ML + 2.5, y + 3.8);

  doc.setFont(font, 'normal'); doc.setFontSize(7.5); doc.setTextColor(30, 41, 59);
  linesKiri.forEach((ln, j) => doc.text(ln, ML + 2.5, y + 7.4 + j * 3.4));
  const xRingKanan = ML + usable * 0.60 + 1;
  linesKanan.forEach((ln, j) => {
    doc.setFont(font, j === 0 ? 'bold' : 'normal');
    doc.text(ln, xRingKanan, y + 7.4 + j * 3.4);
  });
  y += boxH + 3.5;

  pasangTtd(doc, font, y, { ...opsi, ttd: ttdList }, pengaturan, ML, MR, pageBottom(doc), {
    ortu: '', siswa: siswa.namaSiswa || '',
  });
  halamanFooter(doc, font, W, H, 7);
  return { doc, namaFile: namaFileDokumen('Rekapan Presensi Siswa', siswa.namaSiswa || 'Siswa') };
}

// Tabel presensi harian individu (kolom sama dengan SAGULI riwayatPdf)
function gambarTabelPresensi(doc, font, y0, entries, ML, usable) {
  const lebar = [24, 22, 22, 18, 18, usable - 104];
  const x0 = [];
  let acc = ML;
  lebar.forEach((w) => { x0.push(acc); acc += w; });
  const PAD = 1.6, LINE = 3.6, HEAD_H = 5.5, BORDER = 0.1;
  let y = y0;

  const kotak = (x, yy, w, h) => { doc.setLineWidth(BORDER); doc.setDrawColor(0, 0, 0); doc.rect(x, yy, w, h); };
  const teks = (lines, x, yy, w, h, align) => {
    const blok = lines.length * LINE;
    const yAwal = yy + (h - blok) / 2 + LINE * 0.75;
    lines.forEach((ln, j) => {
      if (align === 'center') doc.text(ln, x + w / 2, yAwal + j * LINE, { align: 'center' });
      else doc.text(ln, x + PAD, yAwal + j * LINE);
    });
  };

  const header = () => {
    doc.setFont(font, 'bold'); doc.setFontSize(8.5); doc.setTextColor(0);
    doc.setFillColor(240, 240, 240);
    const top = y;
    doc.rect(ML, top, usable, HEAD_H * 2, 'F');
    kotak(x0[0], top, lebar[0], HEAD_H * 2); teks(['Tanggal'], x0[0], top, lebar[0], HEAD_H * 2, 'center');
    kotak(x0[1], top, lebar[1] + lebar[2], HEAD_H); teks(['Status'], x0[1], top, lebar[1] + lebar[2], HEAD_H, 'center');
    kotak(x0[3], top, lebar[3] + lebar[4], HEAD_H); teks(['Jam Scan'], x0[3], top, lebar[3] + lebar[4], HEAD_H, 'center');
    kotak(x0[5], top, lebar[5], HEAD_H * 2); teks(['Keterangan'], x0[5], top, lebar[5], HEAD_H * 2, 'center');
    const top2 = top + HEAD_H;
    [1, 2, 3, 4].forEach((i) => {
      kotak(x0[i], top2, lebar[i], HEAD_H);
      teks([i === 1 || i === 3 ? 'Masuk' : 'Pulang'], x0[i], top2, lebar[i], HEAD_H, 'center');
    });
    y = top + HEAD_H * 2;
  };

  const bodyFont = () => { doc.setFont(font, 'normal'); doc.setFontSize(8); doc.setTextColor(0); };

  header();

  if (!entries.length) {
    bodyFont();
    const h = 7.5;
    kotak(ML, y, usable, h);
    doc.text('Tidak ada catatan presensi pada rentang ini.', ML + PAD, y + 4.8);
    return y + h;
  }

  entries.forEach((e) => {
    bodyFont();
    const cells = [
      tanggalKolom(e.tanggal).split('\n'),
      [labelSt(e.masuk)],
      [labelSt(e.pulang)],
      [e.waktu || '-'],
      [e.waktu_pulang || '-'],
      doc.splitTextToSize(e.keterangan || '-', lebar[5] - 2 * PAD),
    ];
    const tinggi = Math.max(...cells.map((c) => c.length)) * LINE + 2 * PAD;
    if (y + tinggi > pageBottom(doc)) {
      doc.addPage();
      y = 18;
      header();
      bodyFont();
    }
    cells.forEach((lines, i) => {
      kotak(x0[i], y, lebar[i], tinggi);
      teks(lines, x0[i], y, lebar[i], tinggi, i === 5 ? 'left' : 'center');
    });
    y += tinggi;
  });
  return y;
}

// Blok tanda tangan + titimangsa. Sama dengan SAGULI (drawTtdLayout).
function pasangTtd(doc, font, y, opsi, pengaturan, ML, MR, batas, ortuSiswa = {}) {
  const ttd = Array.isArray(opsi.ttd) ? opsi.ttd : [];
  const teksTgl = teksTitimangsa(opsi.titimangsa);
  if (!ttd.length && !teksTgl) return y;
  if (y + 50 > batas) { doc.addPage(); y = 14; }
  y += 4;
  drawTtdLayout(doc, font, {
    tanggalText: teksTgl,
    ttd,
    pejabat: {
      kepsek: { jabatan: pengaturan.kepsek_jabatan, nama: pengaturan.kepsek_nama, nip: pengaturan.kepsek_nip },
      waka: { jabatan: pengaturan.waka_jabatan, nama: pengaturan.waka_nama, nip: pengaturan.waka_nip },
      guru: { nama: pengaturan.nama, nip: pengaturan.nip },
    },
    ortu: { nama: ortuSiswa.ortu || '' },
    siswa: { nama: ortuSiswa.siswa || '' },
    y, ML, MR,
  });
  return y;
}

// Nomor halaman di bagian bawah. Sama dengan SAGULI.
function halamanFooter(doc, font, W, H, ukuran = 7) {
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    doc.setFont(font, 'normal'); doc.setFontSize(ukuran); doc.setTextColor(120);
    doc.text(`Halaman ${i} dari ${n}`, W / 2, H - (ukuran >= 7.5 ? 7 : 5), { align: 'center' });
  }
}

export { parseJSON };
