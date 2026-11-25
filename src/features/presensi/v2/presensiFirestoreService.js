import { aturanKlasifikasiScan, aturanHariEfektif } from './aturanPresensi';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  deleteDoc,
  where,
} from 'firebase/firestore';
import { db } from '../../../common/config/firebase';
import {
  cariSiswaBimbinganByNisn,
  formatTanggalLokal,
  jamSekarangHHMM,
  isHariEfektif,
  klasifikasiScanHarian,
} from './presensiRules';

const COL_HARIAN = 'presensi_harian';
const COL_BULANAN = 'presensi_bulanan';
const COL_LIBUR = 'presensi_libur';

function encodeKeyPart(val) {
  return encodeURIComponent(String(val || 'umum').trim());
}

export function buildHarianDocId(guruBkId, tanggal, kelas) {
  return `${String(guruBkId).trim()}_${String(tanggal).trim()}_${encodeKeyPart(kelas)}`;
}

export function buildBulananDocId(guruBkId, yyyyMm, kelas) {
  return `${String(guruBkId).trim()}_${String(yyyyMm).trim()}_${encodeKeyPart(kelas)}`;
}

export function subscribePresensiHarianByGuru(guruBkId, tanggal, onChange, onError) {
  if (!guruBkId || !tanggal) return () => {};
  const q = query(
    collection(db, COL_HARIAN),
    where('guruBkId', '==', String(guruBkId)),
    where('tanggal', '==', String(tanggal))
  );

  return onSnapshot(
    q,
    (snap) => {
      const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      onChange(docs);
    },
    (err) => {
      console.error('Error subscribePresensiHarianByGuru:', err);
      onError?.(err);
    }
  );
}

export function subscribeHariLiburByGuru(guruBkId, onChange, onError) {
  if (!guruBkId) return () => {};
  const q = query(
    collection(db, COL_LIBUR),
    where('guruBkId', '==', String(guruBkId))
  );

  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      onChange(list);
    },
    (err) => {
      console.error('Error subscribeHariLiburByGuru:', err);
      onError?.(err);
    }
  );
}

export async function simpanHariLibur(guruBkId, { tanggal, nama }) {
  if (!guruBkId) throw new Error('ID Guru BK tidak valid.');
  const tgl = String(tanggal || '').trim();
  const label = String(nama || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tgl)) throw new Error('Format tanggal harus YYYY-MM-DD.');
  if (!label) throw new Error('Nama/keterangan hari libur wajib diisi.');

  const docId = `${String(guruBkId).trim()}_${tgl}`;
  await setDoc(doc(db, COL_LIBUR, docId), {
    guruBkId: String(guruBkId).trim(),
    tanggal: tgl,
    nama: label,
    updatedAt: new Date().toISOString(),
  });
}

export async function hapusHariLibur(guruBkId, tanggal) {
  if (!guruBkId || !tanggal) return;
  const docId = `${String(guruBkId).trim()}_${String(tanggal).trim()}`;
  await deleteDoc(doc(db, COL_LIBUR, docId));
}

export async function simpanPresensiSiswa({
  guruBkId,
  student,
  tanggal = formatTanggalLokal(),
  status = 'hadir',
  waktuMasuk = '',
  waktuPulang = '',
  menitTerlambat = 0,
  sumber = 'manual',
  keterangan = '',
  liburSet = {},
  sabtuEfektif = false,
  statusMasuk,
  statusPulang,
  menitPulangTerlambat,
}) {
  if (!guruBkId) throw new Error('ID Guru BK tidak valid.');
  if (!student?.id) throw new Error('Data siswa tidak valid.');

  const milikGuru = String(student.teacherId || student.guruBkId || '') === String(guruBkId);
  if (!milikGuru) throw new Error('Siswa bukan bagian dari bimbingan Guru BK ini.');

  const kelas = String(student.class || student.kelas || '').trim();
  if (!kelas) throw new Error('Kelas siswa belum terpetakan.');

  if (!isHariEfektif(tanggal, liburSet, sabtuEfektif)) {
    throw new Error(`Tanggal ${tanggal} bukan hari efektif presensi.`);
  }

  const harianRef = doc(db, COL_HARIAN, buildHarianDocId(guruBkId, tanggal, kelas));
  const snap = await getDoc(harianRef);
  const existingData = snap.exists() ? snap.data() : {};
  const existingEntries = existingData.entries || {};
  const prevEntry = existingEntries[student.id] || {};

  const statusBersih = String(status || 'hadir').toLowerCase();
  const nextEntry = {
    studentId: student.id,
    nisn: String(student.nisn || '').trim(),
    namaSiswa: student.name || student.nama || '',
    kelas,
    status: statusBersih,
    statusMasuk: statusMasuk !== undefined ? statusMasuk : (prevEntry.statusMasuk || ''),
    statusPulang: statusPulang !== undefined ? statusPulang : (prevEntry.statusPulang || ''),
    menitPulangTerlambat: Number(menitPulangTerlambat ?? prevEntry.menitPulangTerlambat ?? 0),
    sumber,
    waktuMasuk: waktuMasuk !== undefined ? waktuMasuk : (prevEntry.waktuMasuk || ''),
    waktuPulang: waktuPulang !== undefined ? waktuPulang : (prevEntry.waktuPulang || ''),
    menitTerlambat: Number(menitTerlambat ?? prevEntry.menitTerlambat ?? 0),
    keterangan: String(keterangan || '').trim(),
    updatedAt: new Date().toISOString(),
  };

  const nextEntries = {
    ...existingEntries,
    [student.id]: nextEntry,
  };

  await setDoc(
    harianRef,
    {
      guruBkId: String(guruBkId).trim(),
      tanggal,
      kelas,
      entries: nextEntries,
      updatedAt: new Date().toISOString(),
    },
    { merge: true }
  );

  await sinkronkanRekapanBulanan({
    guruBkId,
    tahunBulan: tanggal.slice(0, 7),
    kelas,
  });

  return nextEntry;
}

export async function prosesScanNisn({
  guruBkId,
  students = [],
  rawNisn,
  tanggal = formatTanggalLokal(),
  waktu = jamSekarangHHMM(),
  pengaturan = {},
  liburSet = {},
}) {
  const cfg = { jamMasuk: '07:30', bukaPulang: '13:00', jamPulang: '14:00', batasAkhir: '16:00', sabtuEfektif: false, ...pengaturan };
  const acfg = {
    jam_masuk: cfg.jamMasuk,
    jam_pulang: cfg.jamPulang,
    buka_pulang: cfg.bukaPulang,
    batas_akhir: cfg.batasAkhir,
    sabtu_efektif: cfg.sabtuEfektif ? 'ya' : 'tidak',
  };

  if (!aturanHariEfektif(tanggal, acfg, liburSet)) {
    return { ok: false, reason: 'non_effective_day', message: `Tanggal ${tanggal} adalah hari libur / non-efektif.` };
  }

  const lookup = cariSiswaBimbinganByNisn(students, guruBkId, rawNisn);
  if (lookup.status !== 'ok') {
    return { ok: false, reason: lookup.status, message: lookup.message };
  }

  const harianRef = doc(db, COL_HARIAN, buildHarianDocId(guruBkId, tanggal, lookup.kelas));
  const snap = await getDoc(harianRef);
  const existingEntry = snap.exists() ? snap.data()?.entries?.[lookup.studentId] || null : null;

  const ada = existingEntry
    ? { status: statusSesiDariEntry(existingEntry).masuk, waktu_pulang: existingEntry.waktuPulang || '' }
    : null;

  const keputusan = aturanKlasifikasiScan(waktu, ada, acfg);
  if (keputusan.error) {
    return { ok: false, reason: 'batas_akhir', message: keputusan.error };
  }

  if (keputusan.sudah) {
    return {
      ok: true,
      alreadyRecorded: true,
      student: lookup.student,
      nisn: lookup.nisn,
      studentName: lookup.studentName,
      kelas: lookup.kelas,
      aksi: keputusan.aksi,
      status: keputusan.status,
    };
  }

  let fields;
  if (keputusan.aksi === 'masuk') {
    fields = {
      statusMasuk: keputusan.status,
      waktuMasuk: waktu,
      menitTerlambat: keputusan.menit_terlambat || 0,
      statusPulang: undefined,
      menitPulangTerlambat: undefined,
    };
  } else {
    fields = {
      statusPulang: keputusan.menit_pulang_terlambat > 0 ? 'terlambat' : 'hadir',
      waktuPulang: waktu,
      menitPulangTerlambat: keputusan.menit_pulang_terlambat || 0,
      statusMasuk: keputusan.tanpa_masuk ? 'alpa' : undefined,
    };
  }

  const statusGabungan = fields.statusMasuk && fields.statusMasuk !== 'alpa'
    ? fields.statusMasuk
    : (fields.statusPulang || fields.statusMasuk || 'alpa');

  const savedEntry = await simpanPresensiSiswa({
    guruBkId,
    student: lookup.student,
    tanggal,
    status: statusGabungan,
    waktuMasuk: keputusan.aksi === 'masuk' ? waktu : undefined,
    waktuPulang: keputusan.aksi === 'pulang' ? waktu : undefined,
    menitTerlambat: fields.menitTerlambat,
    menitPulangTerlambat: fields.menitPulangTerlambat,
    statusMasuk: fields.statusMasuk,
    statusPulang: fields.statusPulang,
    sumber: 'scan',
    keterangan: existingEntry?.keterangan || `Scan QR NISN (${lookup.nisn})`,
    liburSet,
    sabtuEfektif: cfg.sabtuEfektif,
  });

  return {
    ok: true,
    alreadyRecorded: false,
    student: lookup.student,
    nisn: lookup.nisn,
    studentName: lookup.studentName,
    kelas: lookup.kelas,
    aksi: keputusan.aksi,
    status: statusGabungan,
    entry: savedEntry,
  };
}

export async function hapusPresensiSiswa({ guruBkId, studentId, kelas, tanggal }) {
  if (!guruBkId || !studentId || !kelas || !tanggal) return;
  const harianRef = doc(db, COL_HARIAN, buildHarianDocId(guruBkId, tanggal, kelas));
  const snap = await getDoc(harianRef);
  if (!snap.exists()) return;

  const entries = { ...(snap.data().entries || {}) };
  delete entries[studentId];

  await setDoc(
    harianRef,
    {
      guruBkId: String(guruBkId).trim(),
      tanggal,
      kelas,
      entries,
      updatedAt: new Date().toISOString(),
    },
    { merge: true }
  );

  await sinkronkanRekapanBulanan({
    guruBkId,
    tahunBulan: tanggal.slice(0, 7),
    kelas,
  });
}

// Menentukan status per sesi dari satu entri. Data lama (hanya field `status`) tetap dibaca.
export function statusSesiDariEntry(e = {}) {
  const adaMasuk = Object.prototype.hasOwnProperty.call(e, 'statusMasuk');
  const adaPulang = Object.prototype.hasOwnProperty.call(e, 'statusPulang');
  const legacyBolos = String(e.status || '').toLowerCase() === 'bolos';
  let masuk = adaMasuk ? String(e.statusMasuk || '') : '';
  if (!adaMasuk) {
    if (legacyBolos) masuk = Number(e.menitTerlambat) > 0 ? 'terlambat' : 'hadir';
    else masuk = String(e.status || '').toLowerCase();
  }
  let pulang = adaPulang ? String(e.statusPulang || '') : '';
  if (!adaPulang) {
    if (legacyBolos) pulang = 'bolos';
    else if (e.waktuPulang) pulang = 'hadir';
  }
  if (pulang === 'hadir' && Number(e.menitPulangTerlambat) > 0) pulang = 'terlambat';
  return { masuk, pulang };
}

// H T S I A B dihitung per SESI (masuk dan pulang), sesuai riwayat SAGULI
export function hitungKolom(entries) {
  const hasil = { hadir: 0, terlambat: 0, sakit: 0, izin: 0, alpa: 0, bolos: 0, totalSesi: 0, hitungHadir: 0 };
  entries.forEach((e) => {
    const { masuk, pulang } = statusSesiDariEntry(e);
    [masuk, pulang].forEach((st) => {
      if (!st) return;
      hasil.totalSesi += 1;
      if (st === 'hadir') { hasil.hadir += 1; hasil.hitungHadir += 1; }
      else if (st === 'terlambat') { hasil.terlambat += 1; hasil.hitungHadir += 1; }
      else if (st === 'sakit') hasil.sakit += 1;
      else if (st === 'izin' || st === 'dispensasi') hasil.izin += 1;
      else if (st === 'alpa') hasil.alpa += 1;
      else if (st === 'bolos') hasil.bolos += 1;
    });
  });
  return hasil;
}

export async function sinkronkanRekapanBulanan({ guruBkId, tahunBulan, kelas }) {
  if (!guruBkId || !tahunBulan || !kelas) return;
  const startDate = `${tahunBulan}-01`;
  const endDate = `${tahunBulan}-31`;

  const q = query(
    collection(db, COL_HARIAN),
    where('guruBkId', '==', String(guruBkId)),
    where('kelas', '==', String(kelas)),
    where('tanggal', '>=', startDate),
    where('tanggal', '<=', endDate)
  );

  const snap = await getDocs(q);
  const perSiswa = {};
  snap.docs.forEach((d) => {
    const entries = d.data()?.entries || {};
    Object.values(entries).forEach((item) => {
      if (!item?.studentId) return;
      (perSiswa[item.studentId] = perSiswa[item.studentId] || { meta: item, list: [] }).list.push(item);
    });
  });

  const rekapMap = {};
  Object.entries(perSiswa).forEach(([sid, { meta, list }]) => {
    rekapMap[sid] = {
      studentId: sid,
      nisn: meta.nisn || '',
      namaSiswa: meta.namaSiswa || '',
      kelas: meta.kelas || kelas,
      ...hitungKolom(list),
    };
  });

  const bulananRef = doc(db, COL_BULANAN, buildBulananDocId(guruBkId, tahunBulan, kelas));
  await setDoc(bulananRef, {
    guruBkId: String(guruBkId).trim(),
    periode: tahunBulan,
    kelas: String(kelas).trim(),
    rekap: rekapMap,
    updatedAt: new Date().toISOString(),
  });
}

// Rekap per siswa untuk rentang tanggal bebas, beserta detail harian (tab Rekapan Presensi)
export async function ambilRekapRentang({ guruBkId, dari, sampai }) {
  if (!guruBkId || !dari || !sampai) return [];
  const q = query(
    collection(db, COL_HARIAN),
    where('guruBkId', '==', String(guruBkId)),
    where('tanggal', '>=', dari),
    where('tanggal', '<=', sampai)
  );
  const snap = await getDocs(q);
  const perSiswa = {};
  snap.docs.forEach((d) => {
    const data = d.data();
    const entries = data.entries || {};
    Object.values(entries).forEach((item) => {
      if (!item?.studentId) return;
      const rec = (perSiswa[item.studentId] = perSiswa[item.studentId] || {
        studentId: item.studentId,
        nisn: item.nisn || '',
        namaSiswa: item.namaSiswa || '',
        kelas: item.kelas || data.kelas || '',
        list: [],
        harian: [],
      });
      rec.list.push(item);
      const { masuk, pulang } = statusSesiDariEntry(item);
      rec.harian.push({
        tanggal: data.tanggal,
        masuk,
        pulang,
        waktuMasuk: item.waktuMasuk || '',
        waktuPulang: item.waktuPulang || item.waktuBolos || '',
        keterangan: item.keterangan || '',
      });
    });
  });

  return Object.values(perSiswa)
    .map(({ list, harian, ...meta }) => ({
      ...meta,
      ...hitungKolom(list),
      harian: harian.sort((a, b) => String(a.tanggal).localeCompare(String(b.tanggal))),
    }))
    .sort((a, b) => String(a.namaSiswa).localeCompare(String(b.namaSiswa)));
}

export async function ambilRekapanBulanan({ guruBkId, tahunBulan, kelas = '' }) {
  if (!guruBkId || !tahunBulan) return [];
  const constraints = [
    where('guruBkId', '==', String(guruBkId)),
    where('periode', '==', String(tahunBulan)),
  ];
  if (kelas && kelas !== 'ALL') {
    constraints.push(where('kelas', '==', String(kelas)));
  }

  const snap = await getDocs(query(collection(db, COL_BULANAN), ...constraints));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}