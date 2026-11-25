import { simpanPresensiSiswa, prosesScanNisn } from './presensiFirestoreService';

const queueKey = (guruBkId) => `sibko.presensi.antrean.${String(guruBkId || '').trim()}`;
let sedangMemproses = false;

export function muatAntreanFirestore(guruBkId) {
  if (!guruBkId || typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(queueKey(guruBkId));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function simpanAntreanFirestore(guruBkId, items = []) {
  if (!guruBkId || typeof window === 'undefined') return;
  try {
    if (!items.length) {
      window.localStorage.removeItem(queueKey(guruBkId));
    } else {
      window.localStorage.setItem(queueKey(guruBkId), JSON.stringify(items));
    }
  } catch {
    // Abaikan error penyimpanan lokal
  }
}

export function tambahAntreanScan(guruBkId, { tanggal, nisn, waktu, jamMasuk }) {
  if (!guruBkId || !nisn) return;
  const items = muatAntreanFirestore(guruBkId);
  items.push({
    id: `q_scan_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    tipe: 'scan',
    tanggal,
    nisn: String(nisn).trim(),
    waktu,
    jamMasuk: jamMasuk || '07:15',
    dibuat: Date.now(),
  });
  simpanAntreanFirestore(guruBkId, items);
}

export function tambahAntreanManual(guruBkId, record) {
  if (!guruBkId || !record?.student?.id) return;
  const items = muatAntreanFirestore(guruBkId);
  const filtered = items.filter(
    (it) =>
      !(
        it.tipe === 'manual' &&
        it.tanggal === record.tanggal &&
        it.student?.id === record.student.id
      )
  );
  filtered.push({
    id: `q_man_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    tipe: 'manual',
    ...record,
    dibuat: Date.now(),
  });
  simpanAntreanFirestore(guruBkId, filtered);
}

export async function kirimAntreanFirestore({
  guruBkId,
  students = [],
  liburSet = {},
  sabtuEfektif = false,
}) {
  if (!guruBkId || sedangMemproses) return 0;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 0;

  sedangMemproses = true;
  let terkirim = 0;

  try {
    let items = muatAntreanFirestore(guruBkId);
    while (items.length > 0) {
      const current = items[0];

      if (current.tipe === 'scan') {
        const res = await prosesScanNisn({
          guruBkId,
          students,
          rawNisn: current.nisn,
          tanggal: current.tanggal,
          waktu: current.waktu,
          jamMasuk: current.jamMasuk || '07:15',
          liburSet,
          sabtuEfektif,
        });
        if (!res.ok && res.reason === 'network') break;
      } else if (current.tipe === 'manual') {
        await simpanPresensiSiswa({
          guruBkId,
          student: current.student,
          tanggal: current.tanggal,
          status: current.status,
          waktuMasuk: current.waktuMasuk,
          waktuPulang: current.waktuPulang,
          menitTerlambat: current.menitTerlambat,
          sumber: 'manual',
          keterangan: current.keterangan,
          liburSet,
          sabtuEfektif,
        });
      }

      items = items.slice(1);
      simpanAntreanFirestore(guruBkId, items);
      terkirim += 1;
    }
  } finally {
    sedangMemproses = false;
  }

  return terkirim;
}