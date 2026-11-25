// AUTO-GENERATED dari Code GAS/Aturan_Presensi.gs. Jangan diedit langsung.
// ==========================================
// ATURAN PRESENSI (sumber tunggal)
// Dipakai server (Apps Script) dan klien (lewat scripts/build-aturan.mjs).
// Fungsi murni: tanpa akses sheet, tanpa jam sistem (waktu dan tanggal selalu diberikan).
// ==========================================
const ATURAN_ZONA = { WIT: 'Asia/Jayapura', WITA: 'Asia/Makassar', WIB: 'Asia/Jakarta' };

function aturanMenit(hhmm) {
  var p = String(hhmm).split(':');
  return Number(p[0]) * 60 + Number(p[1]);
}

function aturanJamValid(v) {
  return /^\d{2}:\d{2}$/.test(String(v || ''));
}

function aturanLiburAda(libur, tgl) {
  if (!libur) return false;
  if (typeof libur.has === 'function') return libur.has(tgl);
  return !!libur[tgl];
}

// Hari efektif: bukan Minggu, bukan hari libur tercatat, dan Sabtu hanya bila diatur masuk
function aturanHariEfektif(tgl, cfg, libur) {
  var p = String(tgl).split('-');
  var hari = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2])).getDay();
  if (hari === 0) return false;
  if (aturanLiburAda(libur, tgl)) return false;
  if (hari === 6 && cfg.sabtu_efektif !== 'ya') return false;
  return true;
}

// Hari sudah tutup bila tanggalnya sudah lewat, atau hari ini dan jam sudah melewati batas akhir
function aturanSudahTutup(tgl, nowTgl, nowJam, cfg) {
  if (tgl < nowTgl) return true;
  if (tgl > nowTgl) return false;
  return nowJam >= cfg.batas_akhir;
}

function aturanSelisihPulang(waktu, cfg) {
  var sel = aturanMenit(waktu) - aturanMenit(cfg.jam_pulang);
  return { menit_pulang_awal: sel < 0 ? -sel : 0, menit_pulang_terlambat: sel > 0 ? sel : 0 };
}

// Klasifikasi satu scan terhadap catatan yang sudah ada (ada = null bila belum ada).
// Mengembalikan { aksi, sudah, status, ... } atau { error } bila scan ditolak.
function aturanKlasifikasiScan(waktu, ada, cfg) {
  var m = aturanMenit(waktu);
  var statusAda = ada ? String(ada.status || '') : '';
  var masuk = statusAda === 'hadir' || statusAda === 'terlambat';
  var batasLewat = m > aturanMenit(cfg.batas_akhir);
  var batasErr = 'Batas akhir presensi pulang (pukul ' + cfg.batas_akhir + ') sudah lewat.';

  // Bolos manual sudah berstatus masuk
  if (ada && statusAda === 'bolos') return { aksi: 'masuk', sudah: true, status: 'bolos' };

  // Sebelum sesi pulang dibuka: scan tidak mengubah presensi masuk
  if (ada && masuk && m < aturanMenit(cfg.buka_pulang)) return { aksi: 'masuk', sudah: true, status: statusAda };

  // Sesi pulang untuk presensi masuk yang sudah ada
  if (ada && masuk) {
    if (ada.waktu_pulang) return { aksi: 'pulang', sudah: true, status: statusAda, waktu_pulang: String(ada.waktu_pulang) };
    if (batasLewat) return { error: batasErr };
    var s1 = aturanSelisihPulang(waktu, cfg);
    return { aksi: 'pulang', sudah: false, status: statusAda, menit_pulang_awal: s1.menit_pulang_awal, menit_pulang_terlambat: s1.menit_pulang_terlambat, tanpa_masuk: false };
  }

  var tanpaMasuk = !ada || statusAda === 'alpa';
  if (tanpaMasuk && ada && ada.waktu_pulang) return { aksi: 'pulang', sudah: true, status: 'alpa', waktu_pulang: String(ada.waktu_pulang) };

  // Tanpa presensi masuk, lalu scan di sesi pulang: masuk dianggap alpa
  if (tanpaMasuk && m >= aturanMenit(cfg.buka_pulang)) {
    if (batasLewat) return { error: batasErr };
    var s2 = aturanSelisihPulang(waktu, cfg);
    return { aksi: 'pulang', sudah: false, status: 'alpa', menit_pulang_awal: s2.menit_pulang_awal, menit_pulang_terlambat: s2.menit_pulang_terlambat, tanpa_masuk: true };
  }

  // Sakit, izin, dan dispensasi yang dicatat manual tidak ditimpa scan
  if (ada && (statusAda === 'sakit' || statusAda === 'izin' || statusAda === 'dispensasi')) {
    return { aksi: 'masuk', sudah: true, status: statusAda };
  }

  // Presensi masuk biasa: hadir, atau terlambat dengan jumlah menit
  var selM = m - aturanMenit(cfg.jam_masuk);
  var terlambat = selM > 0;
  return { aksi: 'masuk', sudah: false, status: terlambat ? 'terlambat' : 'hadir', menit_terlambat: terlambat ? selM : 0 };
}

export { ATURAN_ZONA, aturanMenit, aturanJamValid, aturanLiburAda, aturanHariEfektif, aturanSudahTutup, aturanSelisihPulang, aturanKlasifikasiScan };
