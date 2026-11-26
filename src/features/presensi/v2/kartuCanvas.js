// Port dari SAGULI lib/barcodeCard.js. Ukuran, koordinat, dan tata letak sama.
// Perbedaan: tidak ada foto siswa, QR dibuat dengan paket "qrcode".
import QRCode from 'qrcode';
import jsPDF from 'jspdf';
import { parseJSON } from './pdfKop';
import { pengaturanDariSettings } from './cetakPresensi';
import { namaTitleCase } from './namaFormat';

export const CARD_W = 640;
export const CARD_H = 380;
const RADIUS = 24;

export const TEMA = {
  merah: { nama: 'Merah Marun', utama: '#7f1d1d', aksen: '#fbbf24', lembut: '#fef2f2' },
  biru: { nama: 'Biru Laut', utama: '#1e3a8a', aksen: '#38bdf8', lembut: '#eff6ff' },
  hijau: { nama: 'Hijau Hutan', utama: '#14532d', aksen: '#bef264', lembut: '#f0fdf4' },
  ungu: { nama: 'Ungu Royal', utama: '#4c1d95', aksen: '#e9d5ff', lembut: '#faf5ff' },
  oranye: { nama: 'Oranye Senja', utama: '#9a3412', aksen: '#fed7aa', lembut: '#fff7ed' },
  tosca: { nama: 'Tosca', utama: '#134e4a', aksen: '#99f6e4', lembut: '#f0fdfa' },
  abu: { nama: 'Abu Arang', utama: '#1e293b', aksen: '#cbd5e1', lembut: '#f8fafc' },
};

export const LATAR = [
  { id: 'polos', nama: 'Polos (putih)' },
  { id: 'garis', nama: 'Garis' },
  { id: 'kotak', nama: 'Kotak' },
  { id: 'blok', nama: 'Blok Selang-seling' },
  { id: 'titik', nama: 'Titik' },
  { id: 'diagonal', nama: 'Diagonal' },
  { id: 'segitiga', nama: 'Segitiga' },
  { id: 'hexagon', nama: 'Heksagon' },
  { id: 'silang', nama: 'Silang' },
  { id: 'lingkaran', nama: 'Lingkaran' },
];

export const DEFAULT_OPSI = { tema: 'merah', latar: 'polos' };

const hasImg = (v) => typeof v === 'string' && v.startsWith('data:image');

function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function loadImg(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function fitText(g, teks, maxW) {
  const asli = String(teks || '-');
  let t = asli;
  while (g.measureText(t).width > maxW && t.length > 3) t = t.slice(0, -2);
  return t === asli ? t : t + '...';
}

// Mengecilkan huruf sampai muat, tanpa memotong teks (untuk blok TTD)
function fillTextShrink(g, text, x, y, maxW, weight, defSize, minSize) {
  let size = defSize;
  g.font = `${weight} ${size}px Arial, sans-serif`;
  let w = g.measureText(text).width;
  while (w > maxW && size > minSize) {
    size -= 0.5;
    g.font = `${weight} ${size}px Arial, sans-serif`;
    w = g.measureText(text).width;
  }
  g.fillText(text, x, y, maxW);
  return Math.min(w, maxW);
}

function wrapLines(g, teks, maxW, maxLines) {
  const kata = String(teks || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  kata.forEach((w) => {
    const test = cur ? cur + ' ' + w : w;
    if (g.measureText(test).width <= maxW) cur = test;
    else { if (cur) lines.push(cur); cur = w; }
  });
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const sisa = lines.slice(maxLines - 1).join(' ');
    lines.length = maxLines - 1;
    lines.push(fitText(g, sisa, maxW));
  }
  return lines;
}

function drawRoundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.lineTo(x + w - r, y);
  g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r);
  g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r);
  g.quadraticCurveTo(x, y, x + r, y);
  g.closePath();
}

function gambarLatar(g, latar, warna) {
  g.save();
  switch (latar) {
    case 'garis':
      g.strokeStyle = hexA(warna, 0.10);
      g.lineWidth = 1.5;
      for (let y = 100; y < CARD_H; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(CARD_W, y); g.stroke(); }
      break;
    case 'kotak':
      g.strokeStyle = hexA(warna, 0.10);
      g.lineWidth = 1;
      for (let x = 0; x < CARD_W; x += 24) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, CARD_H); g.stroke(); }
      for (let y = 0; y < CARD_H; y += 24) { g.beginPath(); g.moveTo(0, y); g.lineTo(CARD_W, y); g.stroke(); }
      break;
    case 'blok':
      g.fillStyle = hexA(warna, 0.06);
      for (let x = 0; x < CARD_W; x += 24) for (let y = 0; y < CARD_H; y += 24) {
        if (((x / 24) + (y / 24)) % 2 === 0) g.fillRect(x, y, 24, 24);
      }
      break;
    case 'titik':
      g.fillStyle = hexA(warna, 0.14);
      for (let x = 14; x < CARD_W; x += 20) for (let y = 110; y < CARD_H; y += 20) {
        g.beginPath(); g.arc(x, y, 1.6, 0, Math.PI * 2); g.fill();
      }
      break;
    case 'diagonal':
      g.strokeStyle = hexA(warna, 0.09);
      g.lineWidth = 3;
      for (let x = -CARD_H; x < CARD_W; x += 26) { g.beginPath(); g.moveTo(x, CARD_H); g.lineTo(x + CARD_H, 0); g.stroke(); }
      break;
    case 'segitiga':
      g.fillStyle = hexA(warna, 0.07);
      for (let row = 0, y = 0; y < CARD_H + 28; y += 24, row++) {
        for (let x = (row % 2) * 16; x < CARD_W + 28; x += 32) {
          g.beginPath(); g.moveTo(x, y + 20); g.lineTo(x + 14, y); g.lineTo(x + 28, y + 20); g.closePath(); g.fill();
        }
      }
      break;
    case 'hexagon': {
      g.strokeStyle = hexA(warna, 0.10);
      g.lineWidth = 1;
      const r = 12, h = Math.sqrt(3) * r;
      for (let row = 0, y = 0; y < CARD_H + h; y += h / 2, row++) {
        for (let x = (row % 2) * 1.5 * r; x < CARD_W + 2 * r; x += 3 * r) {
          g.beginPath();
          for (let k = 0; k < 6; k++) {
            const ang = (Math.PI / 3) * k + Math.PI / 6;
            const px = x + r * Math.cos(ang), py = y + r * Math.sin(ang);
            if (k === 0) g.moveTo(px, py); else g.lineTo(px, py);
          }
          g.closePath(); g.stroke();
        }
      }
      break;
    }
    case 'silang':
      g.strokeStyle = hexA(warna, 0.12);
      g.lineWidth = 1.4;
      for (let x = 15; x < CARD_W; x += 30) for (let y = 110; y < CARD_H; y += 30) {
        g.beginPath(); g.moveTo(x - 4, y); g.lineTo(x + 4, y); g.moveTo(x, y - 4); g.lineTo(x, y + 4); g.stroke();
      }
      break;
    case 'lingkaran': {
      const bulatan = [[60, 140, 70], [580, 120, 90], [520, 340, 60], [110, 330, 80], [320, 200, 110]];
      bulatan.forEach(([x, y, r]) => {
        g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2);
        g.fillStyle = hexA(warna, 0.05); g.fill();
      });
      break;
    }
    default: break;
  }
  g.restore();
}

function buatCanvas(tema, latar, bgWarna = '#ffffff') {
  const c = document.createElement('canvas');
  c.width = CARD_W;
  c.height = CARD_H;
  const g = c.getContext('2d');
  drawRoundRect(g, 0, 0, CARD_W, CARD_H, RADIUS);
  g.clip();
  g.fillStyle = bgWarna;
  g.fillRect(0, 0, CARD_W, CARD_H);
  gambarLatar(g, latar, tema.utama);
  return { c, g };
}

function drawCardBorder(g, warna) {
  const lw = 6;
  drawRoundRect(g, lw / 2, lw / 2, CARD_W - lw, CARD_H - lw, RADIUS - lw / 2);
  g.strokeStyle = warna;
  g.lineWidth = lw;
  g.stroke();
}

async function buatQr(teks, size) {
  const canvas = document.createElement('canvas');
  await QRCode.toCanvas(canvas, String(teks), { width: size, margin: 1, errorCorrectionLevel: 'M' });
  return canvas;
}

function gambarDiKotak(g, img, x, y, w, h, mode = 'cover') {
  const skala = mode === 'cover'
    ? Math.max(w / img.width, h / img.height)
    : Math.min(w / img.width, h / img.height);
  const dw = img.width * skala, dh = img.height * skala;
  g.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

const jenisKelaminTeks = (v) => {
  const t = String(v || '').trim().toUpperCase();
  if (t === 'L' || t.startsWith('LAKI')) return 'Laki-laki';
  if (t === 'P' || t.startsWith('PEREM')) return 'Perempuan';
  return '-';
};

const namaSekolahDari = (p) => (parseJSON(p && p.kop_baris3, {}).text || '').trim() || 'Nama Sekolah';
const alamatSekolahDari = (p) => parseJSON(p && p.kop_alamat, [])
  .map((r) => String(r.text || '').trim()).filter(Boolean).join(', ');
const logoSekolahDari = (p) => {
  if (!p) return '';
  if (hasImg(p.logo_kanan)) return p.logo_kanan;
  if (hasImg(p.logo_kiri)) return p.logo_kiri;
  return '';
};

// ---------- SISI DEPAN (susunan desain asli SIBKO; skala kanvas mengikuti SAGULI) ----------
export async function buatDepan(s, pengaturan, guruNama, opsi = DEFAULT_OPSI) {
  const tema = TEMA[opsi.tema] || TEMA.merah;
  const { c, g } = buatCanvas(tema, opsi.latar, '#ffffff');
  const sekolah = namaSekolahDari(pengaturan);
  // Data siswa SIBKO memakai name/class/gender; field lama tetap dibaca sebagai cadangan
  const nama = s.name || s.nama_siswa || s.nama || '-';
  const kelas = s.class || s.kelas || '-';
  const nisn = s.nisn || '-';
  const jk = jenisKelaminTeks(s.gender || s.jenis_kelamin || s.jenisKelamin);
  const agama = s.religion || s.agama || '-';

  // Header: judul, nama sekolah, badge kelas
  const HEADER_H = 92;
  g.fillStyle = tema.utama;
  g.fillRect(0, 0, CARD_W, HEADER_H);
  g.textBaseline = 'alphabetic';
  g.textAlign = 'left';
  g.fillStyle = '#ffffff';
  g.font = 'bold 26px Arial, sans-serif';
  g.fillText('KARTU PRESENSI SISWA', 32, 44);
  g.font = '16px Arial, sans-serif';
  g.fillStyle = tema.aksen;
  g.fillText(fitText(g, sekolah, 400), 32, 72);

  const badge = 'Kelas ' + kelas;
  g.font = 'bold 16px Arial, sans-serif';
  const bw = g.measureText(badge).width + 28;
  const bx = CARD_W - 32 - bw;
  drawRoundRect(g, bx, 30, bw, 34, 8);
  g.fillStyle = 'rgba(255,255,255,0.15)';
  g.fill();
  g.fillStyle = '#ffffff';
  g.textAlign = 'center';
  g.fillText(badge, bx + bw / 2, 53);

  // Identitas siswa (kiri)
  const tx = 32, maxTx = 360;
  g.textAlign = 'left';
  const label = (teks, x, y) => {
    g.fillStyle = '#94a3b8';
    g.font = 'bold 11px Arial, sans-serif';
    g.fillText(teks, x, y);
  };
  const nilai = (teks, x, y, font, warna, maxW) => {
    g.fillStyle = warna;
    g.font = font;
    g.fillText(fitText(g, teks, maxW), x, y);
  };

  label('NAMA LENGKAP', tx, 124);
  g.fillStyle = '#0f172a';
  g.font = 'bold 24px Arial, sans-serif';
  wrapLines(g, nama, maxTx, 2).forEach((line, i) => g.fillText(line, tx, 150 + i * 26));

  label('NISN', tx, 214);
  label('KELAS', tx + 170, 214);
  nilai(nisn, tx, 238, 'bold 18px monospace', tema.utama, 160);
  nilai(kelas, tx + 170, 238, 'bold 18px Arial, sans-serif', '#1e293b', 160);

  label('JENIS KELAMIN', tx, 262);
  label('AGAMA', tx + 170, 262);
  nilai(jk, tx, 284, 'bold 16px Arial, sans-serif', '#1e293b', 160);
  nilai(agama, tx + 170, 284, 'bold 16px Arial, sans-serif', '#1e293b', 160);

  g.strokeStyle = 'rgba(148,163,184,0.5)';
  g.lineWidth = 1;
  g.beginPath(); g.moveTo(tx, 300); g.lineTo(tx + maxTx, 300); g.stroke();

  label('GURU BK PEMBIMBING', tx, 320);
  nilai(namaTitleCase(guruNama || '-'), tx, 342, '600 16px Arial, sans-serif', '#334155', maxTx);

  // QR dari NISN (kanan)
  const qrSize = 176, qx = 432, qy = 120;
  drawRoundRect(g, qx - 8, qy - 8, qrSize + 16, qrSize + 16, 12);
  g.fillStyle = '#ffffff';
  g.fill();
  g.strokeStyle = 'rgba(203,213,225,1)';
  g.lineWidth = 1;
  g.stroke();

  if (s.nisn) {
    try {
      const qr = await buatQr(s.nisn, qrSize);
      g.drawImage(qr, qx, qy, qrSize, qrSize);
    } catch (e) {
      g.fillStyle = '#fef2f2';
      g.fillRect(qx, qy, qrSize, qrSize);
    }
  } else {
    g.fillStyle = '#fef2f2';
    g.fillRect(qx, qy, qrSize, qrSize);
    g.fillStyle = '#b91c1c';
    g.font = '13px Arial, sans-serif';
    g.textAlign = 'center';
    g.fillText('NISN belum ada', qx + qrSize / 2, qy + qrSize / 2);
  }

  g.textAlign = 'center';
  g.fillStyle = '#64748b';
  g.font = 'bold 12px Arial, sans-serif';
  g.fillText('Scan QR NISN', qx + qrSize / 2, 330);

  drawCardBorder(g, tema.utama);
  return c.toDataURL('image/png');
}

// ---------- SISI BELAKANG (kop & pejabat dari Pengaturan Sekolah) ----------
export async function buatBelakang(pengaturan, opsi = DEFAULT_OPSI) {
  const tema = TEMA[opsi.tema] || TEMA.merah;
  const { c, g } = buatCanvas(tema, opsi.latar);

  g.fillStyle = tema.utama;
  g.fillRect(0, 0, CARD_W, 80);
  g.fillStyle = '#ffffff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = 'bold 26px Arial, sans-serif';
  g.fillText(fitText(g, namaSekolahDari(pengaturan), CARD_W - 40), CARD_W / 2, 40);

  const lx = 40, ly = 105, ls = 130;
  const logo = logoSekolahDari(pengaturan);
  if (logo) {
    try {
      const img = await loadImg(logo);
      gambarDiKotak(g, img, lx, ly, ls, ls, 'contain');
    } catch (e) { /* logo rusak: lewati */ }
  }

  const ax = 200, aw = CARD_W - ax - 30;
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  g.fillStyle = tema.utama;
  g.font = 'bold 13px Arial, sans-serif';
  g.fillText('ALAMAT SEKOLAH', ax, 120);

  g.fillStyle = '#0f172a';
  g.font = '16px Arial, sans-serif';
  const alamat = alamatSekolahDari(pengaturan) || 'Alamat sekolah belum diisi di Pengaturan';
  wrapLines(g, alamat, aw, 4).forEach((line, i) => g.fillText(line, ax, 146 + i * 22));

  const cx = 485, cw = 240;
  const kepsekJab = (pengaturan && pengaturan.kepsek_jabatan) || 'Kepala Sekolah';
  const kepsekNama = (pengaturan && pengaturan.kepsek_nama) || '-';
  const kepsekNip = (pengaturan && pengaturan.kepsek_nip) || '';

  g.textAlign = 'center';
  g.fillStyle = '#334155';
  fillTextShrink(g, kepsekJab, cx, 255, cw, 'normal', 15, 10);

  g.fillStyle = '#0f172a';
  const lebarNama = fillTextShrink(g, kepsekNama, cx, 325, cw, 'bold', 16, 9);

  g.strokeStyle = tema.utama;
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(cx - lebarNama / 2, 331);
  g.lineTo(cx + lebarNama / 2, 331);
  g.stroke();

  g.fillStyle = '#475569';
  fillTextShrink(g, kepsekNip ? 'NIP. ' + kepsekNip : 'NIP. -', cx, 348, cw, 'normal', 13, 9);

  drawCardBorder(g, tema.utama);
  return c.toDataURL('image/png');
}

/** Membuat kedua sisi kartu untuk satu siswa dengan tema dan latar tertentu. */
export async function buatKartuLengkap(s, pengaturan, guruNama, opsi = DEFAULT_OPSI) {
  return {
    depan: await buatDepan(s, pengaturan, guruNama, opsi),
    belakang: await buatBelakang(pengaturan, opsi),
  };
}

/** PDF A4: tiap baris berisi sisi depan (kiri) dan belakang (kanan) satu siswa, 4 baris per halaman. */
export function buatPdf(kartu) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
  const margin = 12, gap = 6;
  const w = (210 - margin * 2 - gap) / 2;
  const h = w * (CARD_H / CARD_W);
  const barisPerHalaman = Math.floor((297 - margin * 2) / (h + gap));

  kartu.forEach((k, i) => {
    const row = i % barisPerHalaman;
    if (i > 0 && row === 0) doc.addPage();
    const y = margin + row * (h + gap);
    doc.addImage(k.depan, 'PNG', margin, y, w, h);
    doc.addImage(k.belakang, 'PNG', margin + w + gap, y, w, h);
  });
  return doc;
}

export { pengaturanDariSettings };
