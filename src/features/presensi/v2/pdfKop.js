// Port dari SAGULI src/lib/pdfKop.js (tanpa GAS dan store).
// Kop dan titimangsa diambil dari Pengaturan Sekolah SIBKO lewat pengaturanDariSettings().
import jsPDF from 'jspdf';

export const PT = 0.3528;              // 1 pt dalam mm
export const FONT_FAMILY = 'KopFont';  // nama family font yang dipakai di seluruh dokumen

// File TTF ada di public/fonts/ (sama dengan SAGULI)
const KOP_FONTS = {
  sans: { regular: '/fonts/LiberationSans-Regular.ttf', bold: '/fonts/LiberationSans-Bold.ttf' },
  serif: { regular: '/fonts/LiberationSerif-Regular.ttf', bold: '/fonts/LiberationSerif-Bold.ttf' },
  tahoma: { regular: '/fonts/DejaVuSansCondensed-Regular.ttf', bold: '/fonts/DejaVuSansCondensed-Bold.ttf' },
  bookman: { regular: '/fonts/TeXGyreBonum-Regular.ttf', bold: '/fonts/TeXGyreBonum-Bold.ttf' },
};

export function resolveFontConfig(kopFont) {
  const f = String(kopFont || '');
  if (/Times/i.test(f)) return KOP_FONTS.serif;
  if (/Arial/i.test(f)) return KOP_FONTS.sans;
  if (/Tahoma/i.test(f)) return KOP_FONTS.tahoma;
  if (/Bookman/i.test(f)) return KOP_FONTS.bookman;
  return KOP_FONTS.sans;
}

const fontCache = {};

async function fetchFontBase64(url) {
  if (fontCache[url]) return fontCache[url];
  const res = await fetch(url);
  if (!res.ok) throw new Error('HTTP ' + res.status + ' saat memuat ' + url);
  const buf = new Uint8Array(await res.arrayBuffer());
  let binary = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < buf.length; i += CHUNK) {
    binary += String.fromCharCode.apply(null, buf.subarray(i, i + CHUNK));
  }
  fontCache[url] = btoa(binary);
  return fontCache[url];
}

export async function registerKopFont(doc, kopFont) {
  const cfg = resolveFontConfig(kopFont);
  const [regB64, boldB64] = await Promise.all([fetchFontBase64(cfg.regular), fetchFontBase64(cfg.bold)]);
  doc.addFileToVFS('KopFont-Regular.ttf', regB64);
  doc.addFont('KopFont-Regular.ttf', FONT_FAMILY, 'normal');
  doc.addFileToVFS('KopFont-Bold.ttf', boldB64);
  doc.addFont('KopFont-Bold.ttf', FONT_FAMILY, 'bold');
  return FONT_FAMILY;
}

// F4 = 215 × 330 mm. Landscape ditangani otomatis oleh jsPDF.
const PAPER_FORMATS = { A4: 'a4', F4: [215, 330] };

export async function createPdfDoc({ paper = 'A4', orientation = 'portrait', kopFont } = {}) {
  const doc = new jsPDF({
    unit: 'mm',
    format: PAPER_FORMATS[paper] || 'a4',
    orientation: orientation === 'landscape' ? 'landscape' : 'portrait',
    compress: true,
  });
  const font = await registerKopFont(doc, kopFont);
  return { doc, font };
}

export function pageSize(doc) {
  return { W: doc.internal.pageSize.getWidth(), H: doc.internal.pageSize.getHeight() };
}

// Batas bawah area isi sebelum pindah halaman
export function pageBottom(doc, margin = 17) {
  return doc.internal.pageSize.getHeight() - margin;
}

export function namaFileDokumen(jenisDokumen, namaSiswa) {
  const bersih = String(namaSiswa || '').replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, ' ').trim();
  return `${jenisDokumen} - ${bersih || 'Siswa'}.pdf`;
}

export const parseJSON = (str, fallback) => {
  try { return str ? JSON.parse(str) : fallback; } catch (e) { return fallback; }
};

export const hasImg = (v) => typeof v === 'string' && v.startsWith('data:image');

export function imageFormat(dataUrl) {
  return /^data:image\/png/i.test(dataUrl) ? 'PNG' : 'JPEG';
}

export const orDash = (v) => (v === undefined || v === null || v === '' ? '-' : v);

export function formatTanggal(value) {
  if (!value) return '-';
  const d = new Date(value);
  if (isNaN(d)) return String(value);
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}

export function tanggalSekarang() {
  return new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}

// Kop surat: logo kiri & kanan, baris kop tengah, garis bawah. Sama dengan SAGULI.
export function drawKop(doc, font, p, opt = {}) {
  const o = {
    marginLeft: 20,
    marginRight: 20,
    top: 15,
    logoSize: 22,
    gapRatio: 0.25,
    lineWidth: 0.8,
    gapAfter: 9,
    ...opt,
  };
  const { W } = pageSize(doc);
  const ML = o.marginLeft, MR = o.marginRight, logo = o.logoSize;
  const centerX = W / 2;
  const textW = (W - ML - MR) - logo * 2 - 8;

  if (hasImg(p.logo_kiri)) {
    doc.addImage(p.logo_kiri, imageFormat(p.logo_kiri), ML, o.top, logo, logo, 'sibko_kop_kiri', 'FAST');
  }
  if (hasImg(p.logo_kanan)) {
    doc.addImage(p.logo_kanan, imageFormat(p.logo_kanan), W - MR - logo, o.top, logo, logo, 'sibko_kop_kanan', 'FAST');
  }

  let prevSize = null;
  const writeCentered = (text, size, bold, yy) => {
    if (!text) return yy;
    doc.setFont(font, bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    doc.setTextColor(0);
    const lines = doc.splitTextToSize(String(text), textW);
    lines.forEach((line) => {
      if (prevSize !== null) {
        const ascent = size * 0.75 * PT;
        const descent = prevSize * 0.25 * PT;
        const gap = Math.max(prevSize, size) * o.gapRatio * PT;
        yy += ascent + descent + gap;
      }
      doc.text(line, centerX, yy, { align: 'center' });
      prevSize = size;
    });
    return yy;
  };

  let ty = o.top + 4;
  [p.kop_baris1, p.kop_baris2, p.kop_baris3].forEach((str) => {
    const b = parseJSON(str, {});
    ty = writeCentered(b.text, Number(b.size) || 12, !!b.bold, ty);
  });
  parseJSON(p.kop_alamat, []).forEach((r) => {
    ty = writeCentered(r.text, Number(r.size) || 10, !!r.bold, ty);
  });

  const lineY = Math.max(ty, o.top + logo) + 2;
  doc.setDrawColor(0);
  doc.setLineWidth(o.lineWidth);
  doc.line(ML, lineY, W - MR, lineY);

  return { lineY, contentY: lineY + o.gapAfter, left: ML, right: W - MR, centerX };
}
