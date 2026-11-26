// Konfigurasi cetak GLOBAL SIBKO. Sumber tunggal untuk kop, font, kertas,
// orientasi, titimangsa, blok TTD siswa, dan default TTD per jenis dokumen.
import { KEY_TTD } from './ttdLayout';

export const LABEL_TTD = {
    kepsek: 'Kepala Sekolah',
    waka: 'Waka Kesiswaan',
    bk: 'Guru BK',
    wali: 'Wali Kelas',
    pendamping: 'Guru Wali',
    ortu: 'Orang Tua/Wali',
    siswa: 'Siswa',
};

// Jenis dokumen dan default TTD-nya. Default bisa diubah di Pengaturan Cetak dan di modal cetak.
export const JENIS_DOKUMEN = {
    rekamJejak: { label: 'Buku Rekam Jejak Siswa', defaultTtd: ['bk', 'ortu'] },
    prestasi: { label: 'Buku Prestasi Siswa', defaultTtd: ['bk', 'ortu'] },
    sanksi: { label: 'Buku Sanksi Siswa', defaultTtd: ['bk', 'ortu'] },
    rekapPresensi: { label: 'Rekap Presensi', defaultTtd: ['wali', 'kepsek'] },
    kartuPresensi: { label: 'Kartu Presensi', defaultTtd: [] },
    laporan: { label: 'Laporan (Jurnal, Riwayat Bimbingan)', defaultTtd: ['bk', 'kepsek'] },
};

export const DEFAULT_PRINT = {
    paper: 'a4',
    orientation: 'portrait',
    kop: false,
    titimangsaAktif: false,
    siswaTtdAktif: false,
    dokumen: Object.fromEntries(Object.entries(JENIS_DOKUMEN).map(([k, v]) => [k, { ttd: v.defaultTtd }])),
};

// Pilihan TTD yang tersedia untuk sebuah dokumen (blok siswa hanya jika diaktifkan global)
export function ttdTersedia(cfg) {
    return KEY_TTD.filter((k) => k !== 'siswa' || cfg.siswaTtdAktif);
}

// Menggabungkan pengaturan global dengan pengaturan sekolah (kop & font)
export function getPrintConfig(settings = {}, jenisDokumen) {
    const g = { ...DEFAULT_PRINT, ...(settings.printDefaults || {}) };
    g.dokumen = { ...DEFAULT_PRINT.dokumen, ...(settings.printDefaults?.dokumen || {}) };
    const per = g.dokumen[jenisDokumen] || {};
    const ttdDefault = per.ttd || JENIS_DOKUMEN[jenisDokumen]?.defaultTtd || [];
    return {
        ...g,
        ...per,
        ttdDefault,
        kopFont: settings.kopFont || 'Arial',
        kopBaris: settings.kopBaris,
        kopAlamat: settings.kopAlamat,
        settings,
    };
}

// Data pejabat dari Pengaturan Sekolah (alias withSigners didukung)
export function pejabatDari(settings = {}) {
    return {
        kepsek: { jabatan: LABEL_TTD.kepsek, nama: settings.headmaster || settings.principal || '', nip: settings.nipHeadmaster || settings.nipPrincipal || '', adaNip: true },
        waka: { jabatan: LABEL_TTD.waka, nama: settings.viceStudent || settings.studentAffairs || '', nip: settings.nipViceStudent || settings.nipStudentAffairs || '', adaNip: true },
        bk: { jabatan: 'Guru BK / Konselor', nama: settings.counselor || '', nip: settings.nipCounselor || '', adaNip: true },
    };
}

// Data penerima dari data siswa (Wali Kelas, Guru Wali, Orang Tua, Siswa)
export function penerimaDari(student = {}, guruNama = '') {
    return {
        wali: { jabatan: LABEL_TTD.wali, nama: student.homeroomTeacher || '', nip: student.homeroomTeacherNip || '', adaNip: true },
        pendamping: { jabatan: LABEL_TTD.pendamping, nama: student.guardianTeacher || '', nip: student.guardianTeacherNip || '', adaNip: true },
        ortu: { jabatan: LABEL_TTD.ortu, nama: student.parent || student.parentName || '', nip: '', adaNip: false },
        siswa: { jabatan: LABEL_TTD.siswa, nama: student.name || '', nip: '', adaNip: false },
    };
}

export const semuaPeople = (settings, student, guruNama) => ({ ...pejabatDari(settings), ...penerimaDari(student, guruNama) });

// Titimangsa "Tempat, tanggal" dari Pengaturan Sekolah (kota) dan tanggal hari ini
export function teksTitimangsa(cfg) {
    if (!cfg.titimangsaAktif) return '';
    const tempat = String(cfg.settings?.city || '').trim() || 'Tempat';
    const tgl = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
    return `${tempat}, ${tgl}`;
}
