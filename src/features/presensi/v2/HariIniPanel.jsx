import React, { useEffect, useMemo, useState } from 'react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../../../common/config/firebase';
import {
  subscribePresensiHarianByGuru,
  buildHarianDocId,
  sinkronkanRekapanBulanan,
} from './presensiFirestoreService';
import { formatTanggalLokal, isHariEfektif } from './presensiRules';
import { Check, CheckCheck } from 'lucide-react';

// ---------- Konstanta (disalin dari SAGULI today/view.js & state.js) ----------
const STATUS_LABEL = {
  hadir: 'Hadir', terlambat: 'Terlambat', sakit: 'Sakit', izin: 'Izin',
  dispensasi: 'Dispensasi', alpa: 'Alpa', bolos: 'Bolos', belum: 'Belum Diabsen',
};

const STATUS_BADGE = {
  hadir: 'bg-emerald-100 text-emerald-800',
  terlambat: 'bg-amber-100 text-amber-800',
  sakit: 'bg-sky-100 text-sky-800',
  izin: 'bg-violet-100 text-violet-800',
  dispensasi: 'bg-indigo-100 text-indigo-800',
  alpa: 'bg-red-100 text-teal-700',
  bolos: 'bg-orange-100 text-orange-800',
  belum: 'bg-slate-100 text-slate-500',
};

const PILIHAN_SESI_MASUK = [
  { key: 'hadir', short: 'Hadir', activeCls: 'bg-emerald-600 text-white border-emerald-600 shadow-xs', idleCls: 'bg-white text-slate-600 border-slate-200 hover:border-emerald-400 hover:text-emerald-700' },
  { key: 'terlambat', short: 'Terlambat', activeCls: 'bg-amber-500 text-white border-amber-500 shadow-xs', idleCls: 'bg-white text-slate-600 border-slate-200 hover:border-amber-400 hover:text-amber-700' },
  { key: 'izin', short: 'Izin', activeCls: 'bg-violet-600 text-white border-violet-600 shadow-xs', idleCls: 'bg-white text-slate-600 border-slate-200 hover:border-violet-400 hover:text-violet-700' },
  { key: 'sakit', short: 'Sakit', activeCls: 'bg-sky-600 text-white border-sky-600 shadow-xs', idleCls: 'bg-white text-slate-600 border-slate-200 hover:border-sky-400 hover:text-sky-700' },
  { key: 'alpa', short: 'Alpa', activeCls: 'bg-red-600 text-white border-red-600 shadow-xs', idleCls: 'bg-white text-slate-600 border-slate-200 hover:border-red-400 hover:text-teal-700' },
];

const PILIHAN_SESI_PULANG = [
  { key: 'hadir', short: 'Hadir', activeCls: 'bg-emerald-600 text-white border-emerald-600 shadow-xs', idleCls: 'bg-white text-slate-600 border-slate-200 hover:border-emerald-400 hover:text-emerald-700' },
  { key: 'bolos', short: 'Bolos', activeCls: 'bg-orange-600 text-white border-orange-600 shadow-xs', idleCls: 'bg-white text-slate-600 border-slate-200 hover:border-orange-400 hover:text-orange-700' },
  { key: 'izin', short: 'Izin', activeCls: 'bg-violet-600 text-white border-violet-600 shadow-xs', idleCls: 'bg-white text-slate-600 border-slate-200 hover:border-violet-400 hover:text-violet-700' },
  { key: 'sakit', short: 'Sakit', activeCls: 'bg-sky-600 text-white border-sky-600 shadow-xs', idleCls: 'bg-white text-slate-600 border-slate-200 hover:border-sky-400 hover:text-sky-700' },
  { key: 'alpa', short: 'Alpa', activeCls: 'bg-red-600 text-white border-red-600 shadow-xs', idleCls: 'bg-white text-slate-600 border-slate-200 hover:border-red-400 hover:text-teal-700' },
];

const PALET_BARIS = [
  { bg: 'bg-sky-50/70', accent: 'bg-sky-300' },
  { bg: 'bg-emerald-50/70', accent: 'bg-emerald-300' },
  { bg: 'bg-violet-50/60', accent: 'bg-violet-300' },
  { bg: 'bg-orange-50/60', accent: 'bg-orange-300' },
];

const ZONA_IANA = { WIT: 'Asia/Jayapura', WITA: 'Asia/Makassar', WIB: 'Asia/Jakarta' };
const HARI_NAMA = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const KETERANGAN_MANUAL_GURU = 'Dicatat langsung oleh guru wali';
const DEFAULT_CFG = { zona: 'WIT', jamMasuk: '07:30', bukaPulang: '13:00', jamPulang: '14:00', batasAkhir: '16:00', sabtuEfektif: false };

// ---------- Helper waktu ----------
function sekarangZona(zona) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA_IANA[zona] || ZONA_IANA.WIT,
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date());
  const g = (t) => parts.find((p) => p.type === t).value;
  return { tgl: `${g('year')}-${g('month')}-${g('day')}`, jam: `${g('hour')}:${g('minute')}` };
}

const menitDari = (hhmm) => {
  const [h, m] = String(hhmm || '00:00').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};

// Jam default presensi manual (aturan SAGULI jamDefaultUntuk)
function jamDefault(targetSesi, statusBaru, punyaMasuk, isHariIni, now, cfg) {
  if (targetSesi === 'masuk') {
    if (statusBaru === 'hadir') return isHariIni && now.jam <= cfg.jamMasuk ? now.jam : cfg.jamMasuk;
    if (statusBaru === 'terlambat') return isHariIni ? now.jam : cfg.jamMasuk;
    return '';
  }
  if (statusBaru === 'hadir') return isHariIni && now.jam >= cfg.bukaPulang ? now.jam : cfg.jamPulang;
  if (statusBaru === 'bolos' || (statusBaru === 'alpa' && punyaMasuk)) return isHariIni ? now.jam : cfg.jamPulang;
  return '';
}

// Status sesi dari data tersimpan. Data lama (hanya field `status`) tetap dibaca.
function statusTersimpan(e) {
  if (!e) return { masuk: null, pulang: null };
  const masuk = e.statusMasuk
    || (e.status === 'bolos' ? (Number(e.menitTerlambat) > 0 ? 'terlambat' : 'hadir') : e.status)
    || null;
  const pulang = e.statusPulang
    || (e.status === 'bolos' ? 'bolos' : (e.waktuPulang ? 'hadir' : null));
  return { masuk, pulang, waktuMasuk: e.waktuMasuk || '', waktuPulang: e.waktuPulang || '', waktuBolos: e.waktuBolos || '' };
}

// Evaluasi status tiap siswa per sesi (port dari evaluasiStatusSiswaPerSesi)
function evaluasi(e, dMasuk, dPulang, adaCatatan, lewatSesi1, sudahTutup) {
  const srv = statusTersimpan(e);

  // SESI 1 (MASUK)
  let stM = 'belum', selM = '', badgeM = 'Belum Diabsen', waktuDraftM = '';
  if (dMasuk) {
    stM = dMasuk.status; selM = stM; waktuDraftM = dMasuk.waktu || '';
    const tag = waktuDraftM ? ` • ${waktuDraftM}` : '';
    badgeM = stM === 'alpa' ? 'Alpa (Draf)' : `${STATUS_LABEL[stM]}${tag}`;
  } else if (srv.masuk) {
    stM = srv.masuk; selM = stM;
    badgeM = stM === 'alpa' ? 'Alpa (Belum Hadir)' : STATUS_LABEL[stM] || stM;
  } else if (adaCatatan && (lewatSesi1 || sudahTutup)) {
    stM = 'alpa'; selM = 'alpa'; badgeM = 'Alpa (Belum Diabsen)';
  }
  const punyaMasukValid = stM === 'hadir' || stM === 'terlambat';
  const sudahAbsenMasuk = !!(srv.masuk && srv.masuk !== 'alpa');

  // SESI 2 (PULANG)
  let stP = 'belum', selP = '', badgeP = 'Belum Diabsen', waktuDraftP = '';
  let isBolosEfektif = false;
  if (dPulang) {
    const s = dPulang.status === 'terlambat' ? 'hadir' : dPulang.status;
    isBolosEfektif = s === 'bolos' || (s === 'alpa' && punyaMasukValid);
    waktuDraftP = isBolosEfektif ? (dPulang.waktu_bolos || '') : (dPulang.waktu_pulang || '');
    const tag = waktuDraftP ? ` • ${waktuDraftP}` : '';
    if (s === 'alpa' && punyaMasukValid) {
      stP = 'bolos'; selP = 'alpa';
      badgeP = `Akan Tercatat Bolos${tag} (Draf)`;
    } else {
      stP = s; selP = s;
      badgeP = s === 'alpa' ? 'Alpa (Draf)' : `${STATUS_LABEL[s]}${tag}`;
    }
  } else if (srv.pulang) {
    stP = srv.pulang; selP = stP;
    if (stP === 'hadir' && srv.waktuPulang) badgeP = `Hadir (${srv.waktuPulang})`;
    else badgeP = STATUS_LABEL[stP] || stP;
  } else if (punyaMasukValid && sudahTutup) {
    stP = 'bolos'; selP = 'bolos'; badgeP = 'Bolos Otomatis (Belum Disimpan)';
  } else if (adaCatatan && sudahTutup) {
    stP = 'alpa'; selP = 'alpa'; badgeP = 'Alpa (Belum Diabsen)';
  }
  const sudahAbsenPulang = !!(srv.pulang && srv.pulang !== 'alpa');

  return {
    sudahAbsenMasuk,
    sudahAbsenPulang,
    punyaMasukValid,
    isBolosEfektif,
    masuk: {
      status: stM, selectedKey: selM, badgeLabel: badgeM, waktuDraft: waktuDraftM,
      infoSesi1: `Sesi 1: ${STATUS_LABEL[stM] || 'Belum diabsensi'}${srv.waktuMasuk ? ' (' + srv.waktuMasuk + ')' : ''}`,
      bisaEditJam: !!dMasuk && (stM === 'hadir' || stM === 'terlambat'),
      alpaSesi1: false,
    },
    pulang: {
      status: stP, selectedKey: selP, badgeLabel: badgeP, waktuDraft: waktuDraftP,
      infoSesi1: `Sesi 1: ${STATUS_LABEL[stM] || 'Belum diabsensi'}${srv.waktuMasuk ? ' (' + srv.waktuMasuk + ')' : ''}`,
      alpaSesi1: stM === 'alpa' && stM !== 'izin' && stM !== 'sakit',
      bisaEditJam: !!dPulang && (stP === 'hadir' || stP === 'bolos'),
    },
  };
}

// ---------- Komponen utama ----------
export default function HariIniPanel({
  students = [],
  guruBkId,
  hariLibur = [],          // [{ tanggal: 'YYYY-MM-DD', nama }]
  pengaturan = {},         // { zona, jamMasuk, bukaPulang, jamPulang, batasAkhir, sabtuEfektif }
  onScan,                  // fungsi (tanggal) => void, membuka modal scan QR yang sudah ada
  onSaved,                 // callback opsional setelah simpan berhasil
}) {
  const cfg = { ...DEFAULT_CFG, ...pengaturan };

  const [tanggal, setTanggal] = useState(formatTanggalLokal());
  const [sesi, setSesi] = useState(null);           // 'masuk' | 'pulang' | null (otomatis)
  const [drafts, setDrafts] = useState({ masuk: {}, pulang: {} });
  const [harian, setHarian] = useState({});         // studentId -> entry
  const [saving, setSaving] = useState(false);
  const [pesan, setPesan] = useState(null);         // { tipe: 'error'|'info', teks }
  const [kelasAktif, setKelasAktif] = useState('ALL'); // filter kelas untuk absensi manual

  const kelasList = useMemo(() => {
    const set = new Set();
    students.forEach((s) => { const k = String(s.class || s.kelas || '').trim(); if (k) set.add(k); });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [students]);

  // Daftar siswa yang tampil sesuai filter kelas. Scan QR tidak memakai filter ini.
  const studentsTampil = useMemo(
    () => (kelasAktif === 'ALL' ? students : students.filter((s) => String(s.class || s.kelas || '').trim() === kelasAktif)),
    [students, kelasAktif]
  );

  // Ganti tanggal: reset draf dan sesi
  useEffect(() => {
    setDrafts({ masuk: {}, pulang: {} });
    setSesi(null);
  }, [tanggal]);

  // Langganan data harian Firestore untuk tanggal terpilih
  useEffect(() => {
    if (!guruBkId) return undefined;
    const unsub = subscribePresensiHarianByGuru(guruBkId, tanggal, (docs) => {
      const peta = {};
      docs.forEach((d) => {
        Object.entries(d.entries || {}).forEach(([sid, e]) => { peta[String(sid)] = e; });
      });
      setHarian(peta);
    }, (err) => setPesan({ tipe: 'error', teks: `Gagal memuat data: ${err.message}` }));
    return () => unsub();
  }, [guruBkId, tanggal]);

  const liburObj = useMemo(
    () => Object.fromEntries((hariLibur || []).map((h) => [h.tanggal, h.nama])),
    [hariLibur]
  );
  const efektif = isHariEfektif(tanggal, liburObj, cfg.sabtuEfektif);
  const keteranganNonEfektif = liburObj[tanggal]
    || HARI_NAMA[new Date(tanggal + 'T00:00:00').getDay()];

  const now = sekarangZona(cfg.zona);
  const isHariIni = tanggal === now.tgl;
  const sesiAktif = sesi || (isHariIni && now.jam < cfg.bukaPulang ? 'masuk' : 'pulang');
  const lewatSesi1 = tanggal < now.tgl || (tanggal === now.tgl && now.jam >= cfg.bukaPulang);
  const sudahTutup = tanggal < now.tgl || (tanggal === now.tgl && now.jam >= cfg.batasAkhir);
  const adaCatatan = Object.keys(harian).length > 0
    || Object.keys(drafts.masuk).length > 0
    || Object.keys(drafts.pulang).length > 0;

  const { baris, cM, cP, sudahSelesai } = useMemo(() => {
    const cM = { hadir: 0, terlambat: 0, sakit: 0, izin: 0, alpa: 0 };
    const cP = { hadir: 0, alpa: 0, bolos: 0, izin: 0, sakit: 0 };
    const baris = [];
    let sudahSelesai = 0;

    [...studentsTampil]
      .sort((a, b) => String(a.name || a.nama || '').localeCompare(String(b.name || b.nama || '')))
      .forEach((s) => {
        const sid = String(s.id);
        const e = harian[sid] || null;
        const ev = evaluasi(e, drafts.masuk[sid] || null, drafts.pulang[sid] || null, adaCatatan, lewatSesi1, sudahTutup);

        if (ev.masuk.status === 'hadir') cM.hadir++;
        else if (ev.masuk.status === 'terlambat') cM.terlambat++;
        else if (ev.masuk.status === 'sakit') cM.sakit++;
        else if (ev.masuk.status === 'izin') cM.izin++;
        else if (ev.masuk.status === 'alpa') cM.alpa++;

        if (ev.pulang.status === 'hadir') cP.hadir++;
        else if (ev.pulang.status === 'bolos') cP.bolos++;
        else if (ev.pulang.status === 'sakit') cP.sakit++;
        else if (ev.pulang.status === 'izin') cP.izin++;
        else if (ev.pulang.status === 'alpa') cP.alpa++;

        const selesaiSesiIni = sesiAktif === 'pulang' ? ev.sudahAbsenPulang : ev.sudahAbsenMasuk;
        if (selesaiSesiIni) { sudahSelesai++; return; }

        baris.push({
          s,
          sid,
          info: sesiAktif === 'pulang' ? ev.pulang : ev.masuk,
          isDraft: !!(sesiAktif === 'pulang' ? drafts.pulang[sid] : drafts.masuk[sid]),
          alpaSesi1: ev.masuk.status === 'alpa',
          punyaMasuk: ev.punyaMasukValid,
          isBolosEfektif: ev.isBolosEfektif,
        });
      });

    return { baris, cM, cP, sudahSelesai };
  }, [studentsTampil, harian, drafts, sesiAktif, adaCatatan, lewatSesi1, sudahTutup]);

  const jumlahDraft = Object.keys(drafts[sesiAktif]).length;

  // Tombol Set Semua Hadir dianggap aktif bila semua siswa yang tampil sudah berstatus Hadir di draf
  const semuaHadirAktif = baris.length > 0 && baris.every((r) => drafts[sesiAktif][r.sid]?.status === 'hadir');

  const toggleSemuaHadir = () => {
    if (!efektif) return;
    if (semuaHadirAktif) {
      setDrafts((prev) => {
        const map = { ...prev[sesiAktif] };
        baris.forEach((r) => { if (map[r.sid]?.status === 'hadir') delete map[r.sid]; });
        return { ...prev, [sesiAktif]: map };
      });
    } else {
      setSemuaHadir();
    }
  };

  // ----- Aksi -----
  const pilihStatus = (sid, statusBaru, punyaMasuk) => {
    if (!efektif || saving) return;
    setDrafts((prev) => {
      const map = { ...prev[sesiAktif] };
      if (map[sid] && map[sid].status === statusBaru) {
        delete map[sid];
      } else {
        const jam = jamDefault(sesiAktif, statusBaru, punyaMasuk, isHariIni, now, cfg);
        const bolosEfektif = sesiAktif === 'pulang' && (statusBaru === 'bolos' || (statusBaru === 'alpa' && punyaMasuk));
        map[sid] = {
          id_siswa: sid,
          status: statusBaru,
          keterangan: KETERANGAN_MANUAL_GURU,
          waktu: sesiAktif === 'masuk' ? jam : '',
          waktu_pulang: sesiAktif === 'pulang' && statusBaru === 'hadir' ? jam : '',
          waktu_bolos: bolosEfektif ? jam : '',
        };
      }
      return { ...prev, [sesiAktif]: map };
    });
  };

  const ubahJam = (sid, nilai, punyaMasuk) => {
    setDrafts((prev) => {
      const map = { ...prev[sesiAktif] };
      if (!map[sid]) return prev;
      const d = { ...map[sid] };
      if (sesiAktif === 'masuk') d.waktu = nilai;
      else if (d.status === 'bolos' || (d.status === 'alpa' && punyaMasuk)) d.waktu_bolos = nilai;
      else d.waktu_pulang = nilai;
      map[sid] = d;
      return { ...prev, [sesiAktif]: map };
    });
  };

  const setSemuaHadir = () => {
    if (!efektif) return;
    const jam = jamDefault(sesiAktif, 'hadir', false, isHariIni, now, cfg);
    setDrafts((prev) => {
      const map = { ...prev[sesiAktif] };
      studentsTampil.forEach((s) => {
        const sid = String(s.id);
        const ev = evaluasi(harian[sid] || null, null, null, adaCatatan, lewatSesi1, sudahTutup);
        const sudahAbsen = sesiAktif === 'pulang' ? ev.sudahAbsenPulang : ev.sudahAbsenMasuk;
        const alpaServer = harian[sid] && harian[sid].statusMasuk === 'alpa';
        if (!sudahAbsen && !alpaServer && !map[sid]) {
          map[sid] = {
            id_siswa: sid,
            status: 'hadir',
            keterangan: KETERANGAN_MANUAL_GURU,
            waktu: sesiAktif === 'masuk' ? jam : '',
            waktu_pulang: sesiAktif === 'pulang' ? jam : '',
            waktu_bolos: '',
          };
        }
      });
      return { ...prev, [sesiAktif]: map };
    });
  };

  const batalDraft = () => setDrafts((prev) => ({ ...prev, [sesiAktif]: {} }));

  // ----- Simpan massal sesi aktif ke Firestore -----
  const simpanMassal = async () => {
    const items = Object.values(drafts[sesiAktif]);
    if (!items.length || saving) return;

    const perluJam = items.find((d) => {
      if (sesiAktif === 'masuk') return d.status === 'terlambat' && !d.waktu;
      const punyaMasuk = !!(harian[d.id_siswa] && statusTersimpan(harian[d.id_siswa]).masuk && ['hadir', 'terlambat'].includes(statusTersimpan(harian[d.id_siswa]).masuk));
      const bolos = d.status === 'bolos' || (d.status === 'alpa' && punyaMasuk);
      return bolos && !d.waktu_bolos;
    });
    if (perluJam) {
      const s = students.find((x) => String(x.id) === String(perluJam.id_siswa));
      setPesan({
        tipe: 'error',
        teks: `Silakan tentukan jam untuk ${s ? (s.name || s.nama) : 'siswa terpilih'} (${sesiAktif === 'masuk' ? 'Terlambat' : 'Bolos'}) sebelum menyimpan.`,
      });
      return;
    }

    setSaving(true);
    setPesan(null);
    try {
      // Kelompokkan per kelas karena dokumen harian dibuat per guru, tanggal, dan kelas
      const perKelas = {};
      items.forEach((d) => {
        const s = students.find((x) => String(x.id) === String(d.id_siswa));
        if (!s) return;
        const kelas = String(s.class || s.kelas || '').trim();
        if (!kelas) return;
        (perKelas[kelas] = perKelas[kelas] || []).push({ d, s });
      });

      for (const kelas of Object.keys(perKelas)) {
        const ref = doc(db, 'presensi_harian', buildHarianDocId(guruBkId, tanggal, kelas));
        const snap = await getDoc(ref);
        const existing = snap.exists() ? (snap.data().entries || {}) : {};
        const entries = { ...existing };

        perKelas[kelas].forEach(({ d, s }) => {
          const prev = existing[d.id_siswa] || {};
          const prevSrv = statusTersimpan(prev);
          const next = {
            studentId: s.id,
            nisn: String(s.nisn || '').trim(),
            namaSiswa: s.name || s.nama || '',
            kelas,
            statusMasuk: prevSrv.masuk || '',
            statusPulang: prevSrv.pulang || '',
            waktuMasuk: prev.waktuMasuk || '',
            waktuPulang: prev.waktuPulang || '',
            waktuBolos: prev.waktuBolos || '',
            menitTerlambat: Number(prev.menitTerlambat || 0),
            sumber: 'manual',
            keterangan: KETERANGAN_MANUAL_GURU,
            updatedAt: new Date().toISOString(),
          };

          if (sesiAktif === 'masuk') {
            next.statusMasuk = d.status;
            next.waktuMasuk = d.status === 'hadir' || d.status === 'terlambat' ? d.waktu : '';
            next.menitTerlambat = d.status === 'terlambat'
              ? Math.max(0, menitDari(d.waktu) - menitDari(cfg.jamMasuk))
              : 0;
          } else {
            const punyaMasuk = ['hadir', 'terlambat'].includes(prevSrv.masuk);
            const bolos = d.status === 'bolos' || (d.status === 'alpa' && punyaMasuk);
            if (bolos) {
              next.statusPulang = 'bolos';
              next.waktuBolos = d.waktu_bolos || '';
              next.keterangan = d.waktu_bolos
                ? `Bolos / keluar pukul ${d.waktu_bolos} (Dicatat langsung oleh guru wali)`
                : 'Tidak hadir di sesi pulang (Dicatat sebagai Bolos)';
            } else {
              next.statusPulang = d.status;
              next.waktuPulang = d.status === 'hadir' ? d.waktu_pulang : '';
            }
          }

          // Status gabungan untuk rekapan bulanan yang sudah ada
          const sm = next.statusMasuk;
          const sp = next.statusPulang;
          next.status = sp === 'bolos' ? 'bolos' : (sm || sp || 'alpa');
          entries[s.id] = next;
        });

        await setDoc(ref, {
          guruBkId: String(guruBkId).trim(),
          tanggal,
          kelas,
          entries,
          updatedAt: new Date().toISOString(),
        }, { merge: true });

        await sinkronkanRekapanBulanan({ guruBkId, tahunBulan: tanggal.slice(0, 7), kelas });
      }

      setDrafts((prev) => ({ ...prev, [sesiAktif]: {} }));
      setPesan({ tipe: 'info', teks: `Presensi ${sesiAktif === 'pulang' ? 'Sesi Pulang' : 'Sesi Masuk'} (${items.length} siswa) berhasil disimpan.` });
      if (onSaved) onSaved();
    } catch (err) {
      setPesan({ tipe: 'error', teks: `Gagal menyimpan: ${err.message}` });
    } finally {
      setSaving(false);
    }
  };

  // ---------- Tampilan ----------
  const kartuRingkas = (items) => (
    <div className="grid grid-cols-5 gap-1.5 sm:gap-3">
      {items.map(([label, val, cls]) => (
        <div key={label} className={`p-2 sm:p-3 rounded-xl border ${cls}`}>
          <p className="text-[9px] sm:text-[10px] font-black uppercase tracking-wide text-slate-500 truncate">{label}</p>
          <p className="text-base sm:text-xl font-black text-slate-800">{val}</p>
        </div>
      ))}
    </div>
  );

  const pilStatus = sesiAktif === 'pulang' ? PILIHAN_SESI_PULANG : PILIHAN_SESI_MASUK;
  const jamMasukLbl = cfg.jamMasuk;
  const bukaLbl = cfg.bukaPulang;
  const batasLbl = cfg.batasAkhir;

  const chip = (id, label, jml) => (
    <button
      type="button"
      onClick={() => setSesi(id)}
      className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 ${
        sesiAktif === id ? 'bg-gradient-to-r from-teal-700 to-cyan-600 text-white shadow' : 'text-slate-600 hover:bg-white'
      }`}
    >
      <span>{label}</span>
      {jml > 0 && (
        <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${sesiAktif === id ? 'bg-white/25 text-white' : 'bg-amber-100 text-amber-800'}`}>
          {jml}
        </span>
      )}
    </button>
  );

  return (
    <div className="space-y-3 sm:space-y-4 pb-16">
      {/* BAR ATAS: TANGGAL, KELAS, SCAN, SIMPAN */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-3 sm:p-4 flex flex-col lg:flex-row lg:items-end gap-3">
        <div className="flex-1 min-w-0 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Tanggal absensi</label>
            <input
              type="date"
              value={tanggal}
              onChange={(e) => setTanggal(e.target.value || formatTanggalLokal())}
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-base sm:text-sm outline-none focus:border-teal-700"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Kelas</label>
            <select
              value={kelasAktif}
              onChange={(e) => setKelasAktif(e.target.value)}
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-base sm:text-sm font-semibold outline-none focus:border-teal-700"
            >
              <option value="ALL">Semua Kelas</option>
              {kelasList.map((k) => <option key={k} value={k}>Kelas {k}</option>)}
            </select>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
          <button
            type="button"
            disabled={!efektif || !onScan}
            onClick={() => onScan && onScan(tanggal)}
            className={`flex-1 lg:flex-initial px-5 py-3 sm:py-2.5 rounded-xl bg-gradient-to-r from-teal-700 to-cyan-600 text-white font-bold text-sm shadow-md active:scale-95 transition-transform ${!efektif ? 'opacity-40' : ''}`}
          >
            Scan QR
          </button>
          <button
            type="button"
            disabled={!jumlahDraft || saving}
            onClick={simpanMassal}
            className="flex-1 lg:flex-initial px-5 py-3 sm:py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:pointer-events-none text-white font-extrabold text-sm shadow-md active:scale-95 transition-all flex items-center justify-center gap-1.5"
          >
            <span>{saving ? 'Menyimpan...' : 'Simpan Sesi'}</span>
            {jumlahDraft > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-white/25 text-white text-[11px] font-black">{jumlahDraft}</span>
            )}
          </button>
        </div>
      </div>

      {!efektif && (
        <div className="bg-slate-100 border border-slate-200 rounded-2xl p-3 sm:p-4 text-sm text-slate-700">
          <b>Hari ini hari non efektif:</b> {keteranganNonEfektif}
        </div>
      )}

      {pesan && (
        <div className={`text-xs font-bold rounded-xl p-3 border ${pesan.tipe === 'error' ? 'bg-red-50 text-teal-700 border-red-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'}`}>
          {pesan.teks}
        </div>
      )}

      {/* PILIH SESI & AKSI CEPAT */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1 p-1 bg-slate-100 rounded-xl w-fit">
          {chip('masuk', `Sesi 1: Masuk (${jamMasukLbl})`, Object.keys(drafts.masuk).length)}
          {chip('pulang', `Sesi 2: Pulang (${bukaLbl}–${batasLbl})`, Object.keys(drafts.pulang).length)}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!efektif || baris.length === 0}
            onClick={toggleSemuaHadir}
            title={semuaHadirAktif ? 'Klik untuk membatalkan pilihan Hadir massal' : 'Tandai semua siswa yang belum absen sebagai Hadir'}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold border-2 shadow-sm active:scale-95 transition-all disabled:opacity-40 disabled:pointer-events-none ${
              semuaHadirAktif
                ? 'bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700'
                : 'bg-white border-emerald-500 text-emerald-700 hover:bg-emerald-50'
            }`}
          >
            {semuaHadirAktif ? <CheckCheck size={16} /> : <Check size={16} />}
            {semuaHadirAktif
              ? `Semua Hadir Aktif (${baris.length} siswa) • Batalkan`
              : 'Set Semua Belum Absen → Hadir'}
          </button>
          {jumlahDraft > 0 && (
            <button
              type="button"
              onClick={batalDraft}
              className="px-3 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 text-xs font-bold active:scale-95 transition-all"
            >
              Reset Pilihan Sesi Ini
            </button>
          )}
        </div>
      </div>

      {/* RINGKASAN */}
      {sesiAktif === 'masuk'
        ? kartuRingkas([
            ['Hadir', cM.hadir, 'bg-emerald-50 border-emerald-200'],
            ['Terlambat', cM.terlambat, 'bg-amber-50 border-amber-200'],
            ['Alpa', cM.alpa, 'bg-red-50 border-red-200'],
            ['Izin/Disp', cM.izin, 'bg-violet-50 border-violet-200'],
            ['Sakit', cM.sakit, 'bg-sky-50 border-sky-200'],
          ])
        : kartuRingkas([
            ['Hadir', cP.hadir, 'bg-emerald-50 border-emerald-200'],
            ['Alpa', cP.alpa, 'bg-red-50 border-red-200'],
            ['Bolos', cP.bolos, 'bg-orange-50 border-orange-200'],
            ['Izin/Disp', cP.izin, 'bg-violet-50 border-violet-200'],
            ['Sakit', cP.sakit, 'bg-sky-50 border-sky-200'],
          ])}

      {/* DAFTAR SISWA */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="px-3 py-2.5 sm:px-4 sm:py-3 border-b border-slate-100 text-xs text-slate-600 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
          {sesiAktif === 'masuk' ? (
            <span>
              <b>Sesi 1 (Presensi Masuk &bull; Batas {jamMasukLbl}):</b> Hadir otomatis memakai jam sistem/aturan. Pilih <b>Terlambat</b> untuk menentukan jam kedatangan siswa.
            </span>
          ) : (
            <span>
              <b>Sesi 2 (Presensi Pulang &bull; {bukaLbl}–{batasLbl}):</b> Hadir otomatis memakai jam pulang sistem/aturan. Pilih <b>Bolos</b> untuk menentukan jam siswa keluar.
            </span>
          )}
          <span className="ml-auto shrink-0 font-bold text-slate-700 bg-white px-2.5 py-1 rounded-lg border border-slate-200">
            {baris.length} Belum/Alpa &bull; {sudahSelesai} Selesai Absen
          </span>
        </div>

        {studentsTampil.length === 0 ? (
          <div className="p-10 text-center text-slate-400 text-sm">Belum ada data siswa.</div>
        ) : baris.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto font-black text-lg">&#10003;</div>
            <p className="text-sm font-bold text-slate-700">
              Seluruh Siswa ({sudahSelesai} Murid) Sudah Tuntas Diabsen pada {sesiAktif === 'pulang' ? 'Sesi Pulang' : 'Sesi Masuk'}
            </p>
            <p className="text-xs text-slate-400">Tidak ada siswa yang berstatus Belum Absen atau Alpa pada sesi ini.</p>
          </div>
        ) : (
          baris.map((r, idx) => {
            const { s, sid, info, isDraft } = r;
            const pal = PALET_BARIS[idx % PALET_BARIS.length];
            const kelas = s.class || s.kelas || '-';
            const nisn = s.nisn || '-';
            const nama = s.name || s.nama || 'Tanpa Nama';
            const badgeCls = STATUS_BADGE[info.status] || STATUS_BADGE.belum;
            const isBolos = info.status === 'bolos';
            const isTerlambat = info.status === 'terlambat';
            const labelJam = isTerlambat
              ? 'Jam Masuk (Terlambat):'
              : isBolos ? 'Jam Keluar / Bolos:' : sesiAktif === 'pulang' ? 'Jam Pulang:' : 'Jam Masuk:';
            const boxJamCls = isBolos
              ? 'bg-orange-50 border-orange-300 text-orange-900'
              : isTerlambat ? 'bg-amber-50 border-amber-300 text-amber-900' : 'bg-white/90 border-slate-200 text-slate-600';
            const inputJamCls = isBolos
              ? 'border-orange-400 bg-white font-bold text-orange-900'
              : isTerlambat ? 'border-amber-400 bg-white font-bold text-amber-900' : 'border-slate-300 bg-white font-semibold text-slate-700';
            const nilaiJam = sesiAktif === 'masuk'
              ? (drafts.masuk[sid] && drafts.masuk[sid].waktu) || ''
              : (isBolos || (info.status === 'alpa' && r.punyaMasuk))
                ? (drafts.pulang[sid] && drafts.pulang[sid].waktu_bolos) || ''
                : (drafts.pulang[sid] && drafts.pulang[sid].waktu_pulang) || '';

            return (
              <div
                key={sid}
                className={`relative pl-4 pr-3 py-3 sm:pl-5 sm:pr-4 sm:py-3.5 border-b border-slate-100 transition-colors ${
                  isDraft ? 'bg-amber-100/70' : `${pal.bg} hover:brightness-95`
                } flex flex-col lg:flex-row lg:items-center justify-between gap-2.5`}
              >
                <span className={`absolute left-0 top-0 bottom-0 w-1 ${isDraft ? 'bg-amber-500' : pal.accent}`} />

                <div className="min-w-0 flex-1">
                  <div className="flex items-center flex-wrap gap-2">
                    <span className="font-bold text-slate-800 text-sm break-words">{nama}</span>
                    <span className="text-[10px] font-black bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded border border-slate-200 shrink-0">{kelas}</span>
                    <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${badgeCls}`}>{info.badgeLabel}</span>
                    {sesiAktif === 'pulang' && r.alpaSesi1 && (
                      <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-red-100 text-teal-700 border border-red-200">
                        Alpa Sesi 1 (Hadir Sesi 2 = 50%)
                      </span>
                    )}
                    {isDraft && (
                      <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300">Belum disimpan</span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">NISN {nisn}</div>
                </div>

                <div className={`flex flex-col items-stretch lg:items-end gap-1.5 shrink-0 ${!efektif || saving ? 'opacity-50 pointer-events-none' : ''}`}>
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                    {pilStatus.map((opt) => {
                      const dipilih = info.selectedKey === opt.key;
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() => pilihStatus(sid, opt.key, r.punyaMasuk)}
                          className={`px-3 py-1.5 rounded-lg border text-[11px] font-extrabold transition-all active:scale-95 flex items-center justify-center gap-1 ${dipilih ? opt.activeCls : opt.idleCls}`}
                        >
                          {dipilih && <span className="text-[10px] leading-none">&#10003;</span>}
                          <span>{opt.short}</span>
                        </button>
                      );
                    })}
                  </div>

                  {info.bisaEditJam && (
                    <div className={`flex items-center justify-between sm:justify-end gap-2 px-2.5 py-1.5 rounded-lg border text-[11px] ${boxJamCls}`}>
                      <label htmlFor={`jam-${sid}`} className="font-bold whitespace-nowrap">{labelJam}</label>
                      <input
                        id={`jam-${sid}`}
                        type="time"
                        value={nilaiJam}
                        onChange={(e) => ubahJam(sid, e.target.value, r.punyaMasuk)}
                        className={`px-2 py-0.5 rounded-md border text-xs outline-none focus:border-teal-700 ${inputJamCls}`}
                      />
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* BAR SIMPAN MENGAMBANG */}
      {jumlahDraft > 0 && (
        <div className="fixed bottom-4 left-4 right-4 md:left-auto md:right-8 md:w-[460px] z-40 bg-slate-900 text-white rounded-2xl shadow-2xl border border-slate-700 p-3.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-black uppercase tracking-wider text-amber-400">{jumlahDraft} Siswa Diubah</p>
            <p className="text-[11px] text-slate-300 truncate">Klik Simpan untuk mengirim massal sesi aktif</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button type="button" onClick={batalDraft} className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold">
              Batal
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={simpanMassal}
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs sm:text-sm font-extrabold shadow-md active:scale-95 transition-all"
            >
              {saving ? 'Menyimpan...' : 'Simpan Massal'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
