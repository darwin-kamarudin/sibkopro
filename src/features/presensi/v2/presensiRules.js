// Aturan murni berbasis tanggal & waktu yang diberikan (tanpa ketergantungan Realtime Database)

export function formatTanggalLokal(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function jamSekarangHHMM(date = new Date()) {
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export function menitDariHHMM(hhmm) {
  if (!/^\d{2}:\d{2}$/.test(String(hhmm || ''))) return 0;
  const [h, m] = String(hhmm).split(':').map(Number);
  return h * 60 + m;
}

export function isHariEfektif(tanggal, liburSet = {}, sabtuEfektif = false) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(tanggal || ''))) return false;
  const [y, m, d] = tanggal.split('-').map(Number);
  const hari = new Date(y, m - 1, d).getDay(); // 0 = Minggu, 6 = Sabtu
  if (hari === 0) return false;
  if (liburSet && liburSet[tanggal]) return false;
  if (hari === 6 && !sabtuEfektif) return false;
  return true;
}

export function normalisasiNisn(rawValue) {
  return String(rawValue ?? '').trim();
}

export function cariSiswaBimbinganByNisn(students = [], guruBkId, rawNisn) {
  const targetNisn = normalisasiNisn(rawNisn);
  if (!targetNisn) {
    return { status: 'empty', message: 'Kode QR / NISN kosong.' };
  }

  const siswaCocokNisn = (students || []).filter(
    (s) => normalisasiNisn(s.nisn) === targetNisn
  );

  if (siswaCocokNisn.length === 0) {
    return {
      status: 'not_found',
      nisn: targetNisn,
      message: `NISN ${targetNisn} tidak ditemukan pada data siswa.`,
    };
  }

  const milikGuruBk = siswaCocokNisn.find(
    (s) => String(s.teacherId || s.guruBkId || '') === String(guruBkId || '')
  );

  if (!milikGuruBk) {
    return {
      status: 'other_counselor',
      nisn: targetNisn,
      student: siswaCocokNisn[0],
      message: `Siswa dengan NISN ${targetNisn} bukan siswa bimbingan Anda.`,
    };
  }

  const kelas = String(milikGuruBk.class || milikGuruBk.kelas || '').trim();
  if (!kelas) {
    return {
      status: 'missing_class',
      nisn: targetNisn,
      student: milikGuruBk,
      message: `Kelas siswa ${milikGuruBk.name || milikGuruBk.nama || targetNisn} belum terpetakan.`,
    };
  }

  return {
    status: 'ok',
    student: milikGuruBk,
    studentId: milikGuruBk.id,
    nisn: targetNisn,
    studentName: milikGuruBk.name || milikGuruBk.nama || 'Tanpa Nama',
    kelas,
  };
}

export function klasifikasiScanHarian(existingEntry = null, waktuHHMM = '07:00', jamMasuk = '07:15') {
  const statusLama = String(existingEntry?.status || '').toLowerCase();

  // Status manual izin/sakit/dispensasi tidak ditimpa otomatis oleh scan
  if (['sakit', 'izin', 'dispensasi'].includes(statusLama)) {
    return {
      aksi: 'dipertahankan',
      sudahTercatat: true,
      status: statusLama,
      waktuMasuk: existingEntry.waktuMasuk || '',
      waktuPulang: existingEntry.waktuPulang || '',
      menitTerlambat: Number(existingEntry.menitTerlambat || 0),
      message: `Status ${statusLama.toUpperCase()} sudah tercatat manual dan tidak ditimpa scan.`,
    };
  }

  // Jika belum ada catatan masuk, proses sebagai presensi masuk
  if (!existingEntry || !existingEntry.waktuMasuk) {
    const selisih = menitDariHHMM(waktuHHMM) - menitDariHHMM(jamMasuk);
    const terlambat = selisih > 0;
    return {
      aksi: 'masuk',
      sudahTercatat: false,
      status: terlambat ? 'terlambat' : 'hadir',
      waktuMasuk: waktuHHMM,
      waktuPulang: existingEntry?.waktuPulang || '',
      menitTerlambat: terlambat ? selisih : 0,
      message: terlambat
        ? `Tercatat TERLAMBAT (${selisih} menit) pukul ${waktuHHMM}.`
        : `Tercatat HADIR pukul ${waktuHHMM}.`,
    };
  }

  // Jika sudah ada waktuMasuk dan belum ada waktuPulang, catat waktuPulang
  if (!existingEntry.waktuPulang) {
    return {
      aksi: 'pulang',
      sudahTercatat: false,
      status: statusLama || 'hadir',
      waktuMasuk: existingEntry.waktuMasuk,
      waktuPulang: waktuHHMM,
      menitTerlambat: Number(existingEntry.menitTerlambat || 0),
      message: `Presensi PULANG tercatat pukul ${waktuHHMM}.`,
    };
  }

  // Jika masuk dan pulang sudah tercatat
  return {
    aksi: 'selesai',
    sudahTercatat: true,
    status: statusLama || 'hadir',
    waktuMasuk: existingEntry.waktuMasuk,
    waktuPulang: existingEntry.waktuPulang,
    menitTerlambat: Number(existingEntry.menitTerlambat || 0),
    message: `Presensi masuk (${existingEntry.waktuMasuk}) dan pulang (${existingEntry.waktuPulang}) sudah tercatat.`,
  };
}