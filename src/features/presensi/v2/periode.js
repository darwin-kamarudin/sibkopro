// src/lib/periode.js
// Satu sumber untuk tahun ajaran dan semester.
// Periode aktif diambil dari Pengaturan (tahun_ajaran & semester). Bila belum diisi,
// dihitung dari tanggal: Juli-Desember = Ganjil, Januari-Juni = Genap.

export const SEMESTER = ['Ganjil', 'Genap'];

const pad = (n) => String(n).padStart(2, '0');

// Tahun ajaran dari tanggal, misalnya 2026-08-10 -> "2026/2027"; 2027-03-01 -> "2026/2027"
export function tahunAjaranDari(tanggal) {
  const [y, m] = String(tanggal).slice(0, 7).split('-').map(Number);
  if (!y || !m) return '';
  return m >= 7 ? `${y}/${y + 1}` : `${y - 1}/${y}`;
}

export function semesterDari(tanggal) {
  const m = Number(String(tanggal).slice(5, 7));
  if (!m) return '';
  return m >= 7 ? 'Ganjil' : 'Genap';
}

// Periode dari tanggal (cadangan bila Pengaturan belum diisi)
export function periodeDari(tanggal) {
  return { tahun_ajaran: tahunAjaranDari(tanggal), semester: semesterDari(tanggal) };
}

// Periode aktif: dari Pengaturan bila lengkap, selain itu dari tanggal hari ini
export function periodeAktif(pengaturan, hariIni = new Date().toISOString().slice(0, 10)) {
  const ta = String((pengaturan && pengaturan.tahun_ajaran) || '').trim();
  const sem = String((pengaturan && pengaturan.semester) || '').trim();
  const cadangan = periodeDari(hariIni);
  return {
    tahun_ajaran: /^\d{4}\/\d{4}$/.test(ta) ? ta : cadangan.tahun_ajaran,
    semester: SEMESTER.includes(sem) ? sem : cadangan.semester
  };
}

// Label untuk tampilan dan dokumen, misalnya "Ganjil 2026/2027"
export function labelPeriode(p) {
  return p && p.tahun_ajaran ? `${p.semester} ${p.tahun_ajaran}` : '-';
}

// Berada di periode yang sama?
export function samaPeriode(a, b) {
  return !!a && !!b && a.tahun_ajaran === b.tahun_ajaran && a.semester === b.semester;
}
