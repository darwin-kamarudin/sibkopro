// Pemetaan URL SIBKO (sumber acuan). Semua navigasi memakai path di bawah ini.
// Path lama (mis. /points) dialihkan otomatis ke path baru di GuruRoutes.
export const ROUTES = {
    dashboard: '/dashboard/ringkasan',
    dashboardTab: {
        ringkasan: '/dashboard/ringkasan',
        trenKehadiran: '/dashboard/tren-kehadiran',
        tindakLanjut: '/dashboard/tindak-lanjut',
        rekap: '/dashboard/rekap',
        aktivitas: '/dashboard/aktivitas',
    },
    layananCatat: '/layanan/catat',
    rekamJejak: {
        catatPoin: '/rekam-jejak/catat-poin',
        bukuSiswa: '/rekam-jejak/buku-siswa',
        bukuPrestasi: '/rekam-jejak/buku-prestasi',
        bukuSanksi: '/rekam-jejak/buku-sanksi',
    },
    presensi: {
        hariIni: '/presensi/hari-ini',
        rekapan: '/presensi/rekapan',
        kartu: '/presensi/kartu',
        waktu: '/presensi/waktu',
        libur: '/presensi/libur',
    },
    laporan: '/laporan',
    surat: '/surat',
    master: {
        siswa: '/master/siswa',
        poinSanksi: '/master/poin-sanksi',
    },
    pengaturan: {
        periode: '/pengaturan/periode',
        kopSurat: '/pengaturan/kop-surat',
        pejabat: '/pengaturan/pejabat',
    },
    akun: '/akun',
};

// URL lama -> URL baru
export const LEGACY_REDIRECTS = {
    '/journal': ROUTES.layananCatat,
    '/points': ROUTES.rekamJejak.catatPoin,
    '/point-book': ROUTES.rekamJejak.bukuSiswa,
    '/achievement-book': ROUTES.rekamJejak.bukuPrestasi,
    '/sanction-book': ROUTES.rekamJejak.bukuSanksi,
    '/presensi': ROUTES.presensi.hariIni,
    '/reports': ROUTES.laporan,
    '/letters': ROUTES.surat,
    '/students': ROUTES.master.siswa,
    '/master-points': ROUTES.master.poinSanksi,
    '/settings': ROUTES.pengaturan.periode,
    '/account': ROUTES.akun,
};
