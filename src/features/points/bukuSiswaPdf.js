import autoTable from 'jspdf-autotable';
import { formatIndoDate } from '../../common/utils/helpers';
import { hitungStatusPasal } from '../../common/utils/tataTertib';
import { mulaiDokumen, tulisJudul, tutupDokumen } from '../../common/pdf/pdfDokumen';

// PDF Buku Rekam Jejak Siswa. Kop, font, kertas, orientasi, dan blok TTD
// berasal dari mesin cetak global (common/pdf). Fungsi ini sinkron.
export const buildBukuSiswaPdf = ({
    student, pointData, counselingHistory = [], counselingPrivacy = 'mask',
    settings = {}, isPasal, tataTertib, guruNama = '',
    showSanctionHistory = true, showCounselingHistory = true,
    cetak = {},
}) => {
    const ctx = mulaiDokumen({ jenisDokumen: 'rekamJejak', settings, student, guruNama, opsi: cetak });
    const { doc, font, ML, MR, usable } = ctx;
    const k = usable / 182;
    const w = (n) => n * k;
    const margin = ML;

    const headStyle = { fillColor: [240, 240, 240], textColor: [0, 0, 0], fontStyle: 'bold', halign: 'center', valign: 'middle', lineWidth: 0.1, lineColor: [0, 0, 0], font, cellPadding: 1 };
    const bodyStyle = { font, fontSize: 9, lineWidth: 0.1, lineColor: [0, 0, 0], cellPadding: 1.8, valign: 'top' };
    const grid = { theme: 'grid', headStyles: headStyle, styles: bodyStyle, margin: { left: ML, right: MR } };
    const sectionTitle = (text, y) => { doc.setFont(font, 'bold'); doc.setFontSize(10); doc.text(text, margin, y); };
    const ensureSpace = (y, need) => { if (y + need > ctx.H - 20) { doc.addPage(); return 20; } return y; };

    const logs = pointData?.logs || [];
    const sorted = [...logs].sort((a, b) => new Date(a.date) - new Date(b.date));
    const violations = sorted.filter(l => l.type === 'violation');
    const achievements = sorted.filter(l => l.type === 'achievement');

    // JUDUL + TAHUN AJARAN & SEMESTER
    const ta = cetak.periode?.academicYear || settings.academicYear || '-';
    const smt = cetak.periode?.semester || settings.semester || '-';
    tulisJudul(ctx, 'BUKU CATATAN REKAM JEJAK SISWA', `Tahun Ajaran: ${ta}     Semester: ${smt}`);
    let y = ctx.y;

    // IDENTITAS: kiri = identitas siswa, kanan = wali & orang tua
    const jk = student.gender === 'L' ? 'Laki-laki' : student.gender === 'P' ? 'Perempuan' : '-';
    const kelasNisn = `${student.class || '-'} / ${student.nisn || '-'}`;
    autoTable(doc, {
        startY: y,
        body: [
            ['Nama Siswa', `: ${student.name || '-'}`, 'Wali Kelas', `: ${student.homeroomTeacher || '-'}`],
            ['Kelas / NISN', `: ${kelasNisn}`, 'Guru Wali', `: ${student.guardianTeacher || '-'}`],
            ['Jenis Kelamin', `: ${jk}`, 'Orang Tua/Wali', `: ${student.parent || student.parentName || '-'}`],
            ['Agama', `: ${student.religion || '-'}`, '', ''],
        ],
        theme: 'plain',
        styles: { font, fontSize: 9, cellPadding: 1.2 },
        columnStyles: { 0: { cellWidth: w(30), fontStyle: 'bold' }, 1: { cellWidth: w(61) }, 2: { cellWidth: w(30), fontStyle: 'bold' }, 3: { cellWidth: w(61) } },
        margin: { left: ML, right: MR },
    });
    y = doc.lastAutoTable.finalY + 6;

    // RINGKASAN
    sectionTitle('RINGKASAN', y); y += 2;
    if (isPasal) {
        const st = hitungStatusPasal(logs, tataTertib?.pasal || [], tataTertib?.spRules || []);
        autoTable(doc, {
            ...grid, startY: y,
            head: [['Pelanggaran Ringan', 'Pelanggaran Sedang', 'Pelanggaran Berat', 'Prestasi']],
            body: [[st.raw.ringan, st.efektif.sedang, st.efektif.berat, achievements.length]],
            bodyStyles: { ...bodyStyle, halign: 'center', fontStyle: 'bold', fontSize: 10 },
        });
        y = doc.lastAutoTable.finalY + 6;
        if (showSanctionHistory && st.totalPelanggaran > 0) {
            sectionTitle('STATUS SANKSI (BERBASIS PASAL)', y); y += 2;
            autoTable(doc, {
                ...grid, startY: y,
                headStyles: { ...headStyle, fillColor: [254, 242, 242], textColor: [185, 28, 28] },
                head: [['Ambang SP Tercapai', 'Tindakan', 'Menuju SP Berikutnya']],
                body: [[
                    st.spTercapai ? st.spTercapai.level : 'Belum mencapai SP',
                    st.spTercapai ? (st.spTercapai.tindakan || '-') : '-',
                    st.menujuSp ? `${st.menujuSp.level}: kurang ${st.menujuSp.kurang}` : 'Tertinggi',
                ]],
            });
            y = doc.lastAutoTable.finalY + 6;
        }
    } else {
        autoTable(doc, {
            ...grid, startY: y,
            head: [['Total Poin Pelanggaran', 'Total Poin Prestasi', 'Poin Bersih']],
            body: [[pointData?.violationTotal ?? 0, pointData?.achievementTotal ?? 0, pointData?.netScoreRaw ?? 0]],
            bodyStyles: { ...bodyStyle, halign: 'center', fontStyle: 'bold', fontSize: 10 },
        });
        y = doc.lastAutoTable.finalY + 6;
        const rule = pointData?.activeSanction;
        if (showSanctionHistory && rule) {
            sectionTitle('KETENTUAN SANKSI (BERBASIS POIN)', y); y += 2;
            autoTable(doc, {
                ...grid, startY: y,
                headStyles: { ...headStyle, fillColor: [254, 242, 242], textColor: [185, 28, 28] },
                head: [['Rentang Poin', 'Tindakan', 'Sanksi Siswa']],
                body: [[`${rule.min} - ${rule.max}`, rule.action || '-', rule.penalty || '-']],
            });
            y = doc.lastAutoTable.finalY + 6;
        }
    }

    // A. PELANGGARAN
    y = ensureSpace(y, 30);
    sectionTitle('A. CATATAN PELANGGARAN', y); y += 2;
    autoTable(doc, {
        ...grid, startY: y,
        headStyles: { ...headStyle, fillColor: [254, 242, 242], textColor: [185, 28, 28] },
        didParseCell: (d) => { if (d.section === 'body' && d.column.index === 3) d.cell.styles.textColor = [220, 38, 38]; },
        head: [['No', 'Tanggal', 'Uraian Pelanggaran', isPasal ? 'Kategori' : 'Poin']],
        body: violations.length
            ? violations.map((l, i) => [i + 1, formatIndoDate(l.date), l.description || '-', isPasal ? (l.kategori ? (l.kategori.charAt(0).toUpperCase() + l.kategori.slice(1)) : '-') : l.value])
            : [['-', '-', 'Tidak ada catatan pelanggaran.', '-']],
        columnStyles: { 0: { cellWidth: w(12), halign: 'center' }, 1: { cellWidth: w(30), halign: 'center' }, 3: { cellWidth: w(28), halign: 'center' } },
    });
    y = doc.lastAutoTable.finalY + 6;

    // B. PRESTASI
    y = ensureSpace(y, 30);
    sectionTitle('B. CATATAN PRESTASI', y); y += 2;
    autoTable(doc, {
        ...grid, startY: y,
        headStyles: { ...headStyle, fillColor: [240, 253, 244], textColor: [21, 128, 61] },
        didParseCell: (d) => { if (d.section === 'body' && d.column.index === 3) d.cell.styles.textColor = [22, 163, 74]; },
        head: [['No', 'Tanggal', 'Uraian Prestasi', isPasal ? 'Bidang' : 'Poin']],
        body: achievements.length
            ? achievements.map((l, i) => [i + 1, formatIndoDate(l.date), l.description || '-', isPasal ? (l.bidang || '-') : l.value])
            : [['-', '-', 'Tidak ada catatan prestasi.', '-']],
        columnStyles: { 0: { cellWidth: w(12), halign: 'center' }, 1: { cellWidth: w(30), halign: 'center' }, 3: { cellWidth: w(28), halign: 'center' } },
    });
    y = doc.lastAutoTable.finalY + 6;

    // C. KONSELING
    if (showCounselingHistory && counselingHistory.length) {
        y = ensureSpace(y, 30);
        sectionTitle('C. RIWAYAT LAYANAN KONSELING', y); y += 2;
        if (counselingPrivacy === 'mask') {
            doc.setFont(font, 'italic'); doc.setFontSize(8);
            doc.text('*Topik yang bersifat privasi disamarkan.', margin, y + 3);
            y += 5;
        }
        autoTable(doc, {
            ...grid, startY: y,
            headStyles: { ...headStyle, fillColor: [239, 246, 255], textColor: [29, 78, 216] },
            head: [['No', 'Tanggal', 'Layanan', 'Topik / Uraian', 'Hasil']],
            body: counselingHistory.map((h, i) => {
                const isPrivate = h.isPrivate || (h.serviceType && h.serviceType.toLowerCase().includes('pribadi'));
                const masked = isPrivate && counselingPrivacy === 'mask';
                return [i + 1, formatIndoDate(h.date), h.serviceType || '-', masked ? '--- Privasi (Disamarkan) ---' : (h.description || '-'), masked ? '-' : (h.resultEval || '-')];
            }),
            columnStyles: { 0: { cellWidth: w(10), halign: 'center' }, 1: { cellWidth: w(26), halign: 'center' }, 2: { cellWidth: w(32) } },
        });
        y = doc.lastAutoTable.finalY + 6;
    }

    ctx.y = y;
    return tutupDokumen(ctx, { dipilih: cetak.ttd });
};

export default buildBukuSiswaPdf;
