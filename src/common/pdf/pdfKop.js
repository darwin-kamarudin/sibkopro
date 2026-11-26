// Mesin font & kop global SIBKO (port dari SAGULI pdfKop, tanpa GAS).
// Font di-cache setelah ensureKopFont(); createDokumen() bersifat sinkron.
import jsPDF from 'jspdf';

export const FONT_FAMILY = 'KopFont';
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

const cache = {};
export async function ensureKopFont(kopFont) {
    const cfg = resolveFontConfig(kopFont);
    for (const url of [cfg.regular, cfg.bold]) {
        if (cache[url]) continue;
        const res = await fetch(url);
        if (!res.ok) throw new Error('Gagal memuat font: ' + url);
        const buf = new Uint8Array(await res.arrayBuffer());
        let bin = '';
        for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
        cache[url] = btoa(bin);
    }
    return true;
}
export const fontSiap = (kopFont) => {
    const cfg = resolveFontConfig(kopFont);
    return !!(cache[cfg.regular] && cache[cfg.bold]);
};

const PAPER = { a4: 'a4', f4: [215, 330] };

// Membuat dokumen dengan font global. Jika font belum dimuat, memakai Helvetica.
export function createDokumen({ paper = 'a4', orientation = 'portrait', kopFont } = {}) {
    const doc = new jsPDF({
        unit: 'mm',
        format: PAPER[paper] || 'a4',
        orientation: orientation === 'landscape' ? 'landscape' : 'portrait',
        compress: true,
    });
    const cfg = resolveFontConfig(kopFont);
    const r = cache[cfg.regular], b = cache[cfg.bold];
    if (r && b) {
        doc.addFileToVFS('KopFont-Regular.ttf', r);
        doc.addFont('KopFont-Regular.ttf', FONT_FAMILY, 'normal');
        doc.addFileToVFS('KopFont-Bold.ttf', b);
        doc.addFont('KopFont-Bold.ttf', FONT_FAMILY, 'bold');
        return { doc, font: FONT_FAMILY };
    }
    return { doc, font: 'helvetica' };
}

export const parseJSON = (s, fb) => { try { return s ? JSON.parse(s) : fb; } catch (e) { return fb; } };
export const hasImg = (v) => typeof v === 'string' && v.startsWith('data:image');
const imgFormat = (d) => (/^data:image\/png/i.test(d) ? 'PNG' : 'JPEG');

// Kop: logo kiri & kanan, tiga baris kop (dinamis), baris alamat, dan garis bawah
export function drawKop(doc, font, settings, { ML = 20, MR = 20 } = {}) {
    const W = doc.internal.pageSize.getWidth();
    const logo = 22, top = 15, centerX = W / 2;
    const logoKiri = settings.logo, logoKanan = settings.logo2;
    if (hasImg(logoKiri)) doc.addImage(logoKiri, imgFormat(logoKiri), ML, top, logo, logo, 'sibko_kop_kiri', 'FAST');
    if (hasImg(logoKanan)) doc.addImage(logoKanan, imgFormat(logoKanan), W - MR - logo, top, logo, logo, 'sibko_kop_kanan', 'FAST');
    const textW = (W - ML - MR) - logo * 2 - 8;
    let prevSize = null;
    let ty = top + 4;
    const tulis = (text, size, bold) => {
        if (!text) return;
        doc.setFont(font, bold ? 'bold' : 'normal'); doc.setFontSize(size); doc.setTextColor(0);
        doc.splitTextToSize(String(text), textW).forEach((line) => {
            if (prevSize !== null) ty += size * 0.75 * 0.3528 + prevSize * 0.25 * 0.3528 + Math.max(prevSize, size) * 0.25 * 0.3528;
            doc.text(line, centerX, ty, { align: 'center' });
            prevSize = size;
        });
    };
    const rows = [settings.kopBaris, null];
    const baris = (settings.kopBaris && settings.kopBaris.length) ? settings.kopBaris : [
        { text: settings.government, size: 10, bold: true },
        { text: settings.department, size: 11, bold: true },
        { text: settings.name, size: 13, bold: true },
    ];
    baris.forEach((b) => { if (b && b.text) tulis(b.text, Number(b.size) || 12, !!b.bold); });
    const alamat = (settings.kopAlamat && settings.kopAlamat.length) ? settings.kopAlamat : [
        { text: settings.address, size: 9 }, { text: settings.address2, size: 9 },
    ];
    alamat.forEach((a) => { if (a && a.text) tulis(a.text, Number(a.size) || 9, !!a.bold); });
    const lineY = Math.max(ty, top + logo) + 2;
    doc.setDrawColor(0); doc.setLineWidth(0.8);
    doc.line(ML, lineY, W - MR, lineY);
    return { lineY, contentY: lineY + 9, centerX, ML, MR, W };
}
