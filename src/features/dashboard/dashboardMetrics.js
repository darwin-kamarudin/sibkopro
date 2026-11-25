// Perhitungan dashboard SIBKO (fungsi murni + satu pengambilan data presensi).
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '../../common/config/firebase';

const pad = (n) => String(n).padStart(2, '0');

// Tanggal lokal YYYY-MM-DD
export const tanggalLokal = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const tanggalMundur = (hari, dari = new Date()) => {
    const d = new Date(dari);
    d.setDate(d.getDate() - hari);
    return tanggalLokal(d);
};

// Status sesi masuk dari satu entri (mendukung data lama)
export const statusMasukDari = (e = {}) => {
    if (e.statusMasuk) return e.statusMasuk;
    if (String(e.status || '').toLowerCase() === 'bolos') return 'hadir';
    return String(e.status || '').toLowerCase();
};

// Ambil dokumen presensi_harian dalam rentang tanggal (memakai index guruBkId + tanggal)
export async function ambilPresensiRentang(guruBkId, dari, sampai) {
    if (!guruBkId) return [];
    const q = query(
        collection(db, 'presensi_harian'),
        where('guruBkId', '==', String(guruBkId)),
        where('tanggal', '>=', dari),
        where('tanggal', '<=', sampai)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data());
}

// Ringkasan presensi sesi masuk per kelas untuk satu tanggal
export function ringkasHariIni(students, docs, tanggal) {
    const perKelas = {};
    students.forEach((s) => {
        const k = String(s.class || s.kelas || '-').trim() || '-';
        if (!perKelas[k]) perKelas[k] = { kelas: k, total: 0, sudah: 0, hadir: 0, terlambat: 0, alpa: 0 };
        perKelas[k].total += 1;
    });
    docs.filter((d) => d.tanggal === tanggal).forEach((d) => {
        const row = perKelas[d.kelas];
        if (!row) return;
        Object.values(d.entries || {}).forEach((e) => {
            const st = statusMasukDari(e);
            if (!st) return;
            row.sudah += 1;
            if (st === 'hadir') row.hadir += 1;
            else if (st === 'terlambat') row.terlambat += 1;
            else if (st === 'alpa') row.alpa += 1;
        });
    });
    return Object.values(perKelas)
        .map((r) => ({
            ...r,
            status: r.total > 0 && r.sudah >= r.total ? 'lengkap' : r.sudah > 0 ? 'sebagian' : 'belum',
        }))
        .sort((a, b) => a.kelas.localeCompare(b.kelas, 'id'));
}

// Jumlah alpa berurutan (hanya hari yang sudah tercatat di kelas siswa, jadi hari libur ikut terlewati)
export function alpaBerurutan(docs, studentId, kelas, tanggal) {
    const hari = docs
        .filter((d) => d.kelas === kelas && d.tanggal <= tanggal)
        .sort((a, b) => b.tanggal.localeCompare(a.tanggal));
    let n = 0;
    for (const d of hari) {
        const e = d.entries?.[studentId];
        if (e && statusMasukDari(e) === 'alpa') n += 1;
        else break;
    }
    return n;
}

const sumPoin = (logs, type) => logs
    .filter((p) => p.type === type)
    .reduce((acc, p) => acc + parseInt(p.value || 0, 10), 0);

// Siswa yang perlu pantauan, beserta alasannya
export function siswaPerluPantauan({ students, pointLogs, sanctionRules = [], docs, tanggal, alpaMin = 3, hariPoin = 7 }) {
    const batas = Date.now() - hariPoin * 24 * 60 * 60 * 1000;
    return students
        .map((s) => {
            const logs = pointLogs.filter((p) => p.studentId === s.id);
            const net = sumPoin(logs, 'violation') - sumPoin(logs, 'achievement');
            const alasan = [];

            const rule = net > 0 ? (sanctionRules || []).find((r) => net >= r.min && net <= r.max) : null;
            if (rule) {
                const nama = rule.name || rule.label || rule.title || `${rule.min}-${rule.max} poin`;
                alasan.push({ tipe: 'sanksi', teks: `Sanksi aktif: ${nama} (${net} poin)` });
            }

            const poinBaru = logs
                .filter((p) => p.type === 'violation' && new Date(p.date).getTime() >= batas)
                .reduce((acc, p) => acc + parseInt(p.value || 0, 10), 0);
            if (poinBaru > 0) alasan.push({ tipe: 'poin', teks: `+${poinBaru} poin pelanggaran ${hariPoin} hari terakhir` });

            const alpa = alpaBerurutan(docs, s.id, s.class || s.kelas, tanggal);
            if (alpa >= alpaMin) alasan.push({ tipe: 'alpa', teks: `Alpa ${alpa} hari berurutan` });

            return { student: s, net, alasan };
        })
        .filter((x) => x.alasan.length > 0)
        .sort((a, b) => b.alasan.length - a.alasan.length || b.net - a.net);
}

// ---------- TAHAP 2: REKAP BULAN INI & KELENGKAPAN ----------

export const awalBulan = (tanggal) => `${tanggal.slice(0, 7)}-01`;

const adaDiBulan = (tanggalStr, ym) => String(tanggalStr || '').slice(0, 7) === ym;

// Rekap bulan berjalan: layanan, poin, dan kehadiran per kelas
export function rekapBulanIni({ students, docs, pointLogs, journals, tanggal }) {
    const ym = tanggal.slice(0, 7);

    // Layanan (jurnal) per jenis
    const layananMap = {};
    journals.filter((j) => adaDiBulan(j.date, ym)).forEach((j) => {
        const jenis = j.serviceType || 'Lainnya';
        layananMap[jenis] = (layananMap[jenis] || 0) + 1;
    });
    const layanan = Object.entries(layananMap)
        .map(([jenis, jumlah]) => ({ jenis, jumlah }))
        .sort((a, b) => b.jumlah - a.jumlah);
    const totalLayanan = layanan.reduce((a, r) => a + r.jumlah, 0);

    // Poin bulan ini
    const logBulan = pointLogs.filter((p) => {
        if (adaDiBulan(p.date, ym)) return true;
        const d = new Date(p.date);
        return !isNaN(d) && tanggalLokal(d).slice(0, 7) === ym;
    });
    const pelanggaran = logBulan.filter((p) => p.type === 'violation');
    const prestasi = logBulan.filter((p) => p.type === 'achievement');

    // Kehadiran per kelas (hadir + terlambat dibanding seluruh sesi masuk yang tercatat)
    const perKelas = {};
    docs.filter((d) => adaDiBulan(d.tanggal, ym)).forEach((d) => {
        const k = d.kelas || '-';
        if (!perKelas[k]) perKelas[k] = { kelas: k, total: 0, hadir: 0 };
        Object.values(d.entries || {}).forEach((e) => {
            const st = statusMasukDari(e);
            if (!st) return;
            perKelas[k].total += 1;
            if (st === 'hadir' || st === 'terlambat') perKelas[k].hadir += 1;
        });
    });
    const kehadiranKelas = Object.values(perKelas)
        .map((r) => ({ ...r, persen: r.total ? Math.round((r.hadir / r.total) * 100) : 0 }))
        .sort((a, b) => a.persen - b.persen || a.kelas.localeCompare(b.kelas, 'id'));
    const totalSesi = kehadiranKelas.reduce((a, r) => a + r.total, 0);
    const totalHadir = kehadiranKelas.reduce((a, r) => a + r.hadir, 0);

    // Kelas yang belum punya data presensi bulan ini
    const kelasSemua = [...new Set(students.map((s) => String(s.class || s.kelas || '-')))];
    const kelasBelum = kelasSemua.filter((k) => !perKelas[k]);

    return {
        layanan,
        totalLayanan,
        pelanggaran: pelanggaran.length,
        prestasi: prestasi.length,
        kehadiranKelas,
        kehadiranRata: totalSesi ? Math.round((totalHadir / totalSesi) * 100) : null,
        kelasBelum,
    };
}

// Kelengkapan data siswa untuk administrasi
export function kelengkapanSiswa(students) {
    const cek = [
        { id: 'nisn', label: 'Belum ada NISN', ok: (s) => String(s.nisn || '').trim() !== '' },
        { id: 'gender', label: 'Belum ada jenis kelamin', ok: (s) => ['L', 'P'].includes(String(s.gender || '').toUpperCase()) },
        { id: 'agama', label: 'Belum ada agama', ok: (s) => String(s.religion || '').trim() !== '' },
        { id: 'kelas', label: 'Belum ada kelas', ok: (s) => String(s.class || '').trim() !== '' },
    ];
    return cek.map((c) => {
        const daftar = students.filter((s) => !c.ok(s));
        return { id: c.id, label: c.label, jumlah: daftar.length, siswa: daftar };
    });
}

// ---------- TAHAP 3: TREN KEHADIRAN ----------

// Persentase hadir (hadir + terlambat) per hari untuk N hari terakhir yang punya data
export function trenKehadiran(docs, tanggal, hari = 14) {
    const peta = {};
    docs.forEach((d) => {
        if (!d.tanggal || d.tanggal > tanggal) return;
        if (!peta[d.tanggal]) peta[d.tanggal] = { tanggal: d.tanggal, total: 0, hadir: 0, alpa: 0 };
        Object.values(d.entries || {}).forEach((e) => {
            const st = statusMasukDari(e);
            if (!st) return;
            peta[d.tanggal].total += 1;
            if (st === 'hadir' || st === 'terlambat') peta[d.tanggal].hadir += 1;
            if (st === 'alpa') peta[d.tanggal].alpa += 1;
        });
    });
    const awal = tanggalMundur(hari - 1, new Date(`${tanggal}T00:00:00`));
    return Object.values(peta)
        .filter((r) => r.total > 0 && r.tanggal >= awal)
        .sort((a, b) => a.tanggal.localeCompare(b.tanggal))
        .map((r) => ({ ...r, persen: Math.round((r.hadir / r.total) * 100) }));
}
