// Penyusun data Buku Sanksi per siswa, dipakai bersama oleh halaman Buku Sanksi dan Poin.
import { buildBukuSiswaPdf } from './bukuSiswaPdf';

export const SIGNER_OPTIONS_DEFAULT = { parent: true, counselor: true };

export const susunDataBuku = (student, pointLogs, journals, sanctionRules) => {
    const logs = (pointLogs || []).filter(p => p.studentId === student.id)
        .sort((a, b) => new Date(b.date) - new Date(a.date));
    const violationTotal = logs.filter(p => p.type === 'violation').reduce((acc, c) => acc + parseInt(c.value || 0), 0);
    const achievementTotal = logs.filter(p => p.type === 'achievement').reduce((acc, c) => acc + parseInt(c.value || 0), 0);
    const netScoreRaw = violationTotal - achievementTotal;
    const activeSanction = [...(sanctionRules || [])].sort((a, b) => b.max - a.max)
        .find(rule => netScoreRaw >= rule.min && netScoreRaw <= rule.max);
    const pointData = { logs, violationTotal, achievementTotal, netScoreRaw, activeSanction };
    const counselingHistory = (journals || [])
        .filter(j => j.studentId === student.id || (j.studentIds && j.studentIds.includes(student.id)))
        .sort((a, b) => String(b.date).localeCompare(String(a.date)));
    return { pointData, counselingHistory };
};

// Membangun PDF buku sanksi untuk satu siswa
export const bangunBukuSanksi = ({ student, pointLogs, journals, sanctionRules, settings, tataTertib, sanctionMode, signOptions = SIGNER_OPTIONS_DEFAULT, counselingPrivacy = 'mask' }) => {
    const { pointData, counselingHistory } = susunDataBuku(student, pointLogs, journals, sanctionRules);
    return buildBukuSiswaPdf({
        student, pointData, counselingHistory, counselingPrivacy, settings,
        isPasal: sanctionMode === 'pasal', tataTertib, signOptions,
        showSanctionHistory: true, showCounselingHistory: true,
    });
};
