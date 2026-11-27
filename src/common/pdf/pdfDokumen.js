// Alur dokumen PDF SIBKO: kop -> judul -> isi -> blok TTD -> nomor halaman.
// Semua dokumen cetak memakai alur ini agar kop, font, dan TTD seragam.
import { createDokumen, drawKop } from './pdfKop';
import { gambarTtd, tinggiTtd } from './ttdLayout';
import { getPrintConfig, semuaPeople, teksTitimangsa } from './printConfig';

// Jarak vertikal standar (mm). Dipakai semua dokumen agar tata letak proporsional.
export const JARAK = {
    antarBagian: 13,     // dari tabel sebelumnya ke judul bagian berikutnya
    judulKeTabel: 4,     // dari baris judul bagian ke tabelnya
    tabelKeTeks: 7,      // dari tabel ke tabel/teks berikutnya dalam bagian yang sama
    tabelKeTtd: 4,       // dari tabel terakhir ke area titimangsa
    ttdSetelahTabel: 4,  // dari area titimangsa ke blok TTD (total tabel-ke-TTD ~8 mm)
};

// Membuka dokumen baru: kertas, font, kop (opsional), dan judul.
export function mulaiDokumen({ jenisDokumen, settings, student, guruNama, opsi = {} }) {
    const cfg = { ...getPrintConfig(settings, jenisDokumen), ...opsi };
    const { doc, font } = createDokumen({ paper: cfg.paper, orientation: cfg.orientation, kopFont: cfg.kopFont });
    const W = doc.internal.pageSize.getWidth();
    const H = doc.internal.pageSize.getHeight();
    const ML = 14, MR = 14;
    let y = 12, centerX = W / 2;
    if (cfg.kop) {
        const k = drawKop(doc, font, { ...cfg.settings, kopBaris: cfg.kopBaris, kopAlamat: cfg.kopAlamat }, { ML, MR });
        y = k.contentY; centerX = k.centerX;
    }
    return { doc, font, cfg, W, H, ML, MR, usable: W - ML - MR, centerX, y, student, guruNama, settings };
}

// Menutup dokumen: blok TTD sesuai pilihan lalu nomor halaman.
export function tutupDokumen(ctx, { dipilih }) {
    const { doc, font, cfg, W, H, ML, MR, settings, student, guruNama } = ctx;
    const people = semuaPeople(settings, student, guruNama);
    let y = ctx.y + JARAK.ttdSetelahTabel;
    const ttdList = (dipilih || cfg.ttdDefault || []).filter((k) => k !== 'siswa' || cfg.siswaTtdAktif);
    const adaTitimangsa = !!teksTitimangsa(cfg) && ttdList.length > 0;
    const butuhRuang = tinggiTtd(ttdList, adaTitimangsa) + 4;
    if (ttdList.length && y + butuhRuang > H - 15) { doc.addPage(); y = 20; }
    gambarTtd(doc, font, { y, ML, MR, titimangsa: teksTitimangsa(cfg), dipilih: ttdList, people });

    const n = doc.getNumberOfPages();
    for (let i = 1; i <= n; i++) {
        doc.setPage(i);
        doc.setFont(font, 'normal'); doc.setFontSize(7); doc.setTextColor(120);
        doc.text(`Halaman ${i} dari ${n}`, W / 2, H - 7, { align: 'center' });
    }
    return doc;
}

// Judul dokumen di tengah (dengan garis bawah judul), mengembalikan y berikutnya
export function tulisJudul(ctx, judul, sub) {
    const { doc, font, centerX } = ctx;
    let y = ctx.y;
    doc.setFont(font, 'bold'); doc.setFontSize(12); doc.setTextColor(0);
    doc.text(judul, centerX, y, { align: 'center' });
    const lw = doc.getTextWidth(judul);
    doc.setLineWidth(0.4); doc.line(centerX - lw / 2, y + 1.2, centerX + lw / 2, y + 1.2);
    y += 6.5;
    if (sub) {
        doc.setFont(font, 'normal'); doc.setFontSize(9);
        doc.text(sub, centerX, y, { align: 'center' });
        y += 5;
    }
    ctx.y = y + 2;
    return ctx;
}
