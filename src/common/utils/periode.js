// Periode akademik SIBKO (satu sumber kebenaran).
// Tahun ajaran : 1 Juli - 30 Juni   (contoh 2025/2026)
// Semester     : Ganjil = Juli-Desember, Genap = Januari-Juni
// Periode dihitung dari TANGGAL catatan, sehingga tidak berubah saat pengaturan diganti.

const pad = (n) => String(n).padStart(2, '0');

export function tahunAjaranDari(tanggal) {
    const [y, m] = String(tanggal || '').slice(0, 7).split('-').map(Number);
    if (!y || !m) return '';
    return m >= 7 ? `${y}/${y + 1}` : `${y - 1}/${y}`;
}

export function semesterDari(tanggal) {
    const m = Number(String(tanggal || '').slice(5, 7));
    if (!m) return '';
    return m >= 7 ? 'Ganjil' : 'Genap';
}

// { academicYear, semester } dari satu tanggal (YYYY-MM-DD); kosong jika tanggal tidak valid
export function periodeDari(tanggal) {
    return { academicYear: tahunAjaranDari(tanggal), semester: semesterDari(tanggal) };
}

// Periode sebuah catatan: pakai field tersimpan bila ada, selain itu hitung dari tanggalnya (data lama)
// Aturan periode selalu ditentukan oleh tanggal, jadi tanggal valid didahulukan.
// Field tersimpan hanya dipakai bila tanggal tidak ada (mis. catatan lama tanpa tanggal).
export function periodeCatatan(rec = {}) {
    const dariTanggal = periodeDari(String(rec.date || '').slice(0, 10));
    if (dariTanggal.academicYear) return dariTanggal;
    if (rec.academicYear && rec.semester) return { academicYear: rec.academicYear, semester: rec.semester };
    return { academicYear: '', semester: '' };
}

// Label tampilan: "Genap 2025/2026"; strip jika tidak diketahui
export function labelPeriode(p) {
    return p && p.academicYear ? `${p.semester} ${p.academicYear}` : '-';
}

// Tanggal hari ini (lokal) dalam format YYYY-MM-DD
export const tanggalHariIniLokal = () => {
    const d = new Date();
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

// Kunci periode untuk pemilih: "2025/2026|Genap". Kosong = semua periode
export const kunciPeriode = (p) => (p && p.academicYear ? `${p.academicYear}|${p.semester}` : '');
export const periodeDariKunci = (k) => {
    if (!k) return null;
    const [academicYear, semester] = k.split('|');
    return { academicYear, semester };
};

// Daftar periode unik dari kumpulan catatan, terbaru di atas. Periode aktif selalu ikut.
export function daftarPeriode(kumpulan = [], tanggalAktif = tanggalHariIniLokal()) {
    const set = new Map();
    const tambah = (p) => { if (p && p.academicYear) set.set(kunciPeriode(p), p); };
    tambah(periodeDari(tanggalAktif));
    kumpulan.forEach((rec) => tambah(periodeCatatan(rec)));
    return [...set.values()].sort((a, b) => (a.academicYear === b.academicYear ? (a.semester === 'Genap' ? -1 : 1) : b.academicYear.localeCompare(a.academicYear)));
}

// Rentang tanggal sebuah periode: Ganjil = Juli-Desember, Genap = Januari-Juni
export function rentangPeriode(p) {
    if (!p || !p.academicYear) return null;
    const y1 = Number(p.academicYear.split('/')[0]);
    if (p.semester === 'Ganjil') return { dari: `${y1}-07-01`, sampai: `${y1}-12-31` };
    return { dari: `${y1 + 1}-01-01`, sampai: `${y1 + 1}-06-30` };
}

// Apakah sebuah catatan termasuk periode terpilih (null = semua)
export function cocokPeriode(rec, p) {
    if (!p) return true;
    const c = periodeCatatan(rec);
    return c.academicYear === p.academicYear && c.semester === p.semester;
}
