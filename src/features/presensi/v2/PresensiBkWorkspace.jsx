import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  Edit2,
  Trash2,
  CalendarDays,
  Layers,
  Clock,
  QrCode,
  BarChart3,
  CalendarOff,
  IdCard,
  RefreshCw,
  Inbox,
  CheckCheck,
  Search,
} from 'lucide-react';
import {
  formatTanggalLokal,
  jamSekarangHHMM,
  isHariEfektif,
} from './presensiRules';
import {
  subscribePresensiHarianByGuru,
  subscribeHariLiburByGuru,
  simpanPresensiSiswa,
  prosesScanNisn,
  hapusPresensiSiswa,
  simpanHariLibur,
  hapusHariLibur,
} from './presensiFirestoreService';
import {
  muatAntreanFirestore,
  tambahAntreanScan,
  tambahAntreanManual,
  kirimAntreanFirestore,
} from './presensiQueue';
import RekapBulananPanel from './RekapBulananPanel';
import PengingatBanner from './PengingatBanner';
import KartuQrPanel from './KartuQrPanel';
import MasterWaktuPanel, { DEFAULT_PENGATURAN_WAKTU, subscribePengaturanWaktu, simpanPengaturanWaktu } from './MasterWaktuPanel';
import HariIniPanel from './HariIniPanel';
import ScanQrModal from './ScanQrModal';
import UbahStatusModal from './UbahStatusModal';

const PILIHAN_SESI_MASUK = [
  { key: 'hadir', label: 'Hadir', activeCls: 'bg-emerald-600 text-white border-emerald-600' },
  { key: 'terlambat', label: 'Terlambat', activeCls: 'bg-amber-500 text-white border-amber-500' },
  { key: 'izin', label: 'Izin', activeCls: 'bg-teal-600 text-white border-teal-600' },
  { key: 'sakit', label: 'Sakit', activeCls: 'bg-sky-600 text-white border-sky-600' },
  { key: 'alpa', label: 'Alpa', activeCls: 'bg-rose-600 text-white border-rose-600' },
];

const PILIHAN_SESI_PULANG = [
  { key: 'hadir', label: 'Hadir', activeCls: 'bg-emerald-600 text-white border-emerald-600' },
  { key: 'bolos', label: 'Bolos', activeCls: 'bg-orange-600 text-white border-orange-600' },
  { key: 'izin', label: 'Izin', activeCls: 'bg-teal-600 text-white border-teal-600' },
  { key: 'sakit', label: 'Sakit', activeCls: 'bg-sky-600 text-white border-sky-600' },
  { key: 'alpa', label: 'Alpa', activeCls: 'bg-rose-600 text-white border-rose-600' },
];

const STATUS_BADGE_STYLE = {
  hadir: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  terlambat: 'bg-amber-100 text-amber-800 border-amber-200',
  sakit: 'bg-sky-100 text-sky-700 border-sky-200',
  izin: 'bg-teal-100 text-teal-700 border-teal-200',
  dispensasi: 'bg-indigo-100 text-indigo-700 border-indigo-200',
  alpa: 'bg-rose-100 text-rose-700 border-rose-200',
  bolos: 'bg-orange-100 text-orange-800 border-orange-200',
};

import {
  QrCode as IconHari,
  FileSpreadsheet as IconRekap,
  Printer as IconKartu,
  Clock as IconWaktu,
  CalendarOff as IconLibur,
  CalendarDays as IconKalender,
  Save as IconSimpan,
  Trash2 as IconHapus,
} from 'lucide-react';

const TABS_PRESENSI = [
  { id: 'harian', label: 'Hari Ini', Icon: IconHari },
  { id: 'rekap', label: 'Rekapan Presensi', Icon: IconRekap },
  { id: 'kartu', label: 'Kartu Presensi', Icon: IconKartu },
  { id: 'waktu', label: 'Waktu Presensi', Icon: IconWaktu },
  { id: 'libur', label: 'Kelola Hari Libur', Icon: IconLibur },
];

const BULAN_NAMA = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

export default function PresensiBkWorkspace({ user, students = [], settings = {}, tabAktif, onTabAktifChange }) {
  const guruBkId = user?.id || '';

  const [tanggal, setTanggal] = useState(formatTanggalLokal());
  const [sesiAktif, setSesiAktif] = useState('masuk'); // 'masuk' | 'pulang'
  const [pengaturanWaktu, setPengaturanWaktu] = useState(DEFAULT_PENGATURAN_WAKTU);
  const jamMasukAcuan = pengaturanWaktu.jamMasuk;
  const jamPulangAcuan = pengaturanWaktu.jamPulang;
  const sabtuEfektif = pengaturanWaktu.sabtuEfektif;
  useEffect(() => {
    if (!guruBkId) return undefined;
    return subscribePengaturanWaktu(guruBkId, setPengaturanWaktu, (err) => console.error('Pengaturan waktu:', err));
  }, [guruBkId]);
  const simpanField = async (key, val) => {
    try {
      await simpanPengaturanWaktu(guruBkId, { ...pengaturanWaktu, [key]: val });
    } catch (err) {
      window.alert(err.message);
    }
  };
  const [batasAkhir, setBatasAkhir] = useState('16:00');
  const [zonaWaktu, setZonaWaktu] = useState('WITA');
  const [filterKelas, setFilterKelas] = useState('ALL');
  const [kataCari, setKataCari] = useState('');
  // Tab bisa dikendalikan dari URL (tabAktif/onTabAktifChange), atau dikelola sendiri
  const [tabLokal, setTabLokal] = useState('harian'); // 'harian' | 'rekap' | 'kartu' | 'waktu' | 'libur'
  const activeTab = tabAktif || tabLokal;
  const setActiveTab = (id) => { if (onTabAktifChange) onTabAktifChange(id); else setTabLokal(id); };

  const [harianDocs, setHarianDocs] = useState([]);
  const [liburList, setLiburList] = useState([]);
  const [scanFeedback, setScanFeedback] = useState(null);
  const [rekapRefreshToken, setRekapRefreshToken] = useState(0);
  const [antreanCount, setAntreanCount] = useState(0);
  const [syncingQueue, setSyncingQueue] = useState(false);
  const [savingDrafts, setSavingDrafts] = useState(false);
  const [scanModalOpen, setScanModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState(null);

  const [draftBySesi, setDraftBySesi] = useState({ masuk: {}, pulang: {} });
  const [liburTanggal, setLiburTanggal] = useState('');
  const [liburNama, setLiburNama] = useState('');
  const [filterLiburBulan, setFilterLiburBulan] = useState(String(new Date().getMonth() + 1).padStart(2, '0'));
  const [filterLiburTahun, setFilterLiburTahun] = useState(String(new Date().getFullYear()));

  const refreshAntreanCount = () => {
    if (!guruBkId) return;
    setAntreanCount(muatAntreanFirestore(guruBkId).length);
  };

  // Isolasi ketat berdasarkan ID Guru BK (tidak mengakses data guru BK lain)
  const bimbinganStudents = useMemo(() => {
    if (!guruBkId) return [];
    return (students || []).filter(
      (s) => String(s.teacherId || s.guruBkId || '') === String(guruBkId)
    );
  }, [students, guruBkId]);

  const kelasList = useMemo(() => {
    const set = new Set();
    bimbinganStudents.forEach((s) => {
      const cls = String(s.class || s.kelas || '').trim();
      if (cls) set.add(cls);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [bimbinganStudents]);

  const liburSet = useMemo(() => {
    const map = {};
    liburList.forEach((l) => {
      if (l.tanggal) map[l.tanggal] = l.nama || 'Libur';
    });
    return map;
  }, [liburList]);

  const hariEfektif = useMemo(
    () => isHariEfektif(tanggal, liburSet, sabtuEfektif),
    [tanggal, liburSet, sabtuEfektif]
  );

  useEffect(() => {
    if (!guruBkId || !tanggal) return;
    return subscribePresensiHarianByGuru(guruBkId, tanggal, setHarianDocs);
  }, [guruBkId, tanggal]);

  useEffect(() => {
    if (!guruBkId) return;
    return subscribeHariLiburByGuru(guruBkId, setLiburList);
  }, [guruBkId]);

  useEffect(() => {
    refreshAntreanCount();
    const handleOnline = async () => {
      if (!guruBkId) return;
      setSyncingQueue(true);
      try {
        const sent = await kirimAntreanFirestore({
          guruBkId,
          students: bimbinganStudents,
          liburSet,
          sabtuEfektif,
        });
        refreshAntreanCount();
        if (sent > 0) setRekapRefreshToken((n) => n + 1);
      } finally {
        setSyncingQueue(false);
      }
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guruBkId, bimbinganStudents, liburSet, sabtuEfektif]);

  const entryByStudentId = useMemo(() => {
    const map = {};
    harianDocs.forEach((docItem) => {
      const kelasDoc = docItem.kelas || '';
      const entries = docItem.entries || {};
      Object.values(entries).forEach((entry) => {
        const kelasItem = entry.kelas || kelasDoc;
        if (filterKelas !== 'ALL' && kelasItem !== filterKelas) return;
        map[entry.studentId] = {
          ...entry,
          kelas: kelasItem,
          tanggal: docItem.tanggal || tanggal,
        };
      });
    });
    return map;
  }, [harianDocs, filterKelas, tanggal]);

  const flatEntries = useMemo(() => {
    const q = kataCari.trim().toLowerCase();
    return Object.values(entryByStudentId)
      .filter((item) => {
        if (!q) return true;
        return (
          String(item.namaSiswa || '').toLowerCase().includes(q) ||
          String(item.nisn || '').toLowerCase().includes(q) ||
          String(item.kelas || '').toLowerCase().includes(q)
        );
      })
      .sort(
        (a, b) =>
          String(a.kelas || '').localeCompare(String(b.kelas || '')) ||
          String(a.namaSiswa || '').localeCompare(String(b.namaSiswa || ''))
      );
  }, [entryByStudentId, kataCari]);

  const totalTercatatSemuaKelas = useMemo(() => {
    let total = 0;
    harianDocs.forEach((docItem) => {
      total += Object.keys(docItem.entries || {}).length;
    });
    return total;
  }, [harianDocs]);

  const filteredBimbinganStudents = useMemo(() => {
    const q = kataCari.trim().toLowerCase();
    const list = bimbinganStudents.filter((s) => {
      const cls = String(s.class || s.kelas || '').trim();
      const matchKelas = filterKelas === 'ALL' || cls === filterKelas;
      if (!matchKelas) return false;
      if (!q) return true;
      return (
        String(s.name || s.nama || '').toLowerCase().includes(q) ||
        String(s.nisn || '').toLowerCase().includes(q) ||
        cls.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) =>
      String(a.name || a.nama || '').localeCompare(String(b.name || b.nama || ''))
    );
  }, [bimbinganStudents, filterKelas, kataCari]);

  const belumAbsenStudents = useMemo(() => {
    return filteredBimbinganStudents.filter((s) => {
      const rec = entryByStudentId[s.id];
      if (!rec) return true;
      if (sesiAktif === 'masuk') {
        return !rec.status && !rec.waktuMasuk;
      }
      return !rec.waktuPulang && rec.status !== 'bolos';
    });
  }, [filteredBimbinganStudents, entryByStudentId, sesiAktif]);

  const currentDraftMap = draftBySesi[sesiAktif] || {};
  const draftCount = Object.keys(currentDraftMap).length;

  const ringkasanHarian = useMemo(() => {
    const counts = {
      tercatat: flatEntries.length,
      hadir: 0,
      terlambat: 0,
      izinSakit: 0,
      alpaBolos: 0,
    };
    flatEntries.forEach((item) => {
      const st = String(item.status || '').toLowerCase();
      if (st === 'hadir') counts.hadir += 1;
      else if (st === 'terlambat') counts.terlambat += 1;
      else if (['sakit', 'izin', 'dispensasi'].includes(st)) counts.izinSakit += 1;
      else if (['alpa', 'bolos'].includes(st)) counts.alpaBolos += 1;
    });
    return counts;
  }, [flatEntries]);

  const pilihStatusBaris = (studentId, statusKey) => {
    const jamDefault =
      sesiAktif === 'masuk'
        ? statusKey === 'terlambat'
          ? jamSekarangHHMM()
          : jamMasukAcuan
        : statusKey === 'bolos'
          ? jamSekarangHHMM()
          : jamPulangAcuan;

    setDraftBySesi((prev) => {
      const sesiMap = { ...(prev[sesiAktif] || {}) };
      if (sesiMap[studentId]?.status === statusKey) {
        delete sesiMap[studentId];
      } else {
        sesiMap[studentId] = {
          status: statusKey,
          waktu: ['hadir', 'terlambat', 'bolos'].includes(statusKey) ? jamDefault : '',
          keterangan: sesiMap[studentId]?.keterangan || '',
        };
      }
      return { ...prev, [sesiAktif]: sesiMap };
    });
  };

  const ubahJamBaris = (studentId, jamVal) => {
    setDraftBySesi((prev) => {
      const sesiMap = { ...(prev[sesiAktif] || {}) };
      if (!sesiMap[studentId]) return prev;
      sesiMap[studentId] = { ...sesiMap[studentId], waktu: jamVal };
      return { ...prev, [sesiAktif]: sesiMap };
    });
  };

  const setSemuaBelumAbsenHadir = () => {
    const jamDefault = sesiAktif === 'masuk' ? jamMasukAcuan : jamPulangAcuan;
    setDraftBySesi((prev) => {
      const sesiMap = { ...(prev[sesiAktif] || {}) };
      belumAbsenStudents.forEach((s) => {
        if (!sesiMap[s.id]) {
          sesiMap[s.id] = {
            status: 'hadir',
            waktu: jamDefault,
            keterangan: '',
          };
        }
      });
      return { ...prev, [sesiAktif]: sesiMap };
    });
  };

  const simpanDrafSesi = async () => {
    const entriesToSave = Object.entries(currentDraftMap);
    if (!entriesToSave.length || savingDrafts) return;

    setSavingDrafts(true);
    let sukses = 0;

    try {
      for (const [studentId, draf] of entriesToSave) {
        const student = bimbinganStudents.find((s) => s.id === studentId);
        if (!student) continue;

        const existing = entryByStudentId[studentId] || {};
        const isMasuk = sesiAktif === 'masuk';
        const payload = {
          student,
          tanggal,
          status: draf.status,
          waktuMasuk: isMasuk ? draf.waktu || jamMasukAcuan : existing.waktuMasuk || '',
          waktuPulang:
            !isMasuk && draf.status === 'hadir'
              ? draf.waktu || jamPulangAcuan
              : existing.waktuPulang || '',
          menitTerlambat: 0,
          sumber: 'manual',
          keterangan:
            !isMasuk && draf.status === 'bolos'
              ? `Bolos / keluar pukul ${draf.waktu || jamSekarangHHMM()}`
              : draf.keterangan || '',
        };

        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          tambahAntreanManual(guruBkId, payload);
          refreshAntreanCount();
          sukses += 1;
        } else {
          await simpanPresensiSiswa({
            guruBkId,
            ...payload,
            liburSet,
            sabtuEfektif,
          });
          sukses += 1;
        }
      }

      setDraftBySesi((prev) => ({ ...prev, [sesiAktif]: {} }));
      setRekapRefreshToken((n) => n + 1);
      setScanFeedback({
        ok: true,
        message: `${sukses} catatan presensi Sesi ${
          sesiAktif === 'masuk' ? 'Masuk' : 'Pulang'
        } berhasil diproses.`,
      });
    } catch (err) {
      setScanFeedback({
        ok: false,
        message: err?.message || 'Gagal menyimpan draf presensi.',
      });
    } finally {
      setSavingDrafts(false);
    }
  };

  const handleSyncAntreanManual = async () => {
    if (!guruBkId || syncingQueue) return;
    setSyncingQueue(true);
    try {
      const sent = await kirimAntreanFirestore({
        guruBkId,
        students: bimbinganStudents,
        liburSet,
        sabtuEfektif,
      });
      refreshAntreanCount();
      if (sent > 0) {
        setRekapRefreshToken((n) => n + 1);
        setScanFeedback({
          ok: true,
          message: `${sent} item antrean presensi berhasil disinkronkan ke Firestore.`,
        });
      }
    } finally {
      setSyncingQueue(false);
    }
  };

  const handleScanNisn = async (rawNisn) => {
    if (!guruBkId) return { ok: false, message: 'ID Guru BK tidak valid.' };
    const waktuScan = jamSekarangHHMM();

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      tambahAntreanScan(guruBkId, {
        tanggal,
        nisn: rawNisn,
        waktu: waktuScan,
        jamMasuk: jamMasukAcuan,
      });
      refreshAntreanCount();
      const offlineMsg = {
        ok: true,
        alreadyRecorded: false,
        nisn: rawNisn,
        waktuMasuk: waktuScan,
        message: `Mode offline: scan NISN ${rawNisn} disimpan ke antrean lokal.`,
      };
      setScanFeedback(offlineMsg);
      return offlineMsg;
    }

    const hasil = await prosesScanNisn({
      guruBkId,
      students: bimbinganStudents,
      rawNisn,
      tanggal,
      waktu: waktuScan,
      pengaturan: pengaturanWaktu,
      liburSet,
    });

    setScanFeedback(hasil);
    if (hasil.ok && !hasil.alreadyRecorded) {
      setRekapRefreshToken((n) => n + 1);
    }
    return hasil;
  };

  const handleSaveEditedEntry = async ({
    entry,
    status,
    waktuMasuk,
    waktuPulang,
    keterangan,
  }) => {
    const student = bimbinganStudents.find((s) => s.id === entry.studentId) || {
      id: entry.studentId,
      nisn: entry.nisn,
      name: entry.namaSiswa,
      class: entry.kelas,
      teacherId: guruBkId,
    };

    await simpanPresensiSiswa({
      guruBkId,
      student,
      tanggal: entry.tanggal || tanggal,
      status,
      waktuMasuk,
      waktuPulang,
      menitTerlambat: entry.menitTerlambat || 0,
      sumber: entry.sumber || 'manual',
      keterangan,
      liburSet,
      sabtuEfektif,
    });
    setRekapRefreshToken((n) => n + 1);
  };

  const handleDeleteEntry = async (entry) => {
    if (!window.confirm(`Hapus catatan presensi ${entry.namaSiswa} (${entry.kelas})?`)) return;
    await hapusPresensiSiswa({
      guruBkId,
      studentId: entry.studentId,
      kelas: entry.kelas,
      tanggal: entry.tanggal,
    });
    setRekapRefreshToken((n) => n + 1);
  };

  const handleAddLibur = async (e) => {
    e.preventDefault();
    if (!liburTanggal || !liburNama.trim()) return;
    await simpanHariLibur(guruBkId, { tanggal: liburTanggal, nama: liburNama });
    setLiburTanggal('');
    setLiburNama('');
  };

  if (!guruBkId) {
    return (
      <div className="p-6">
        <div className="p-4 text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-xl font-medium">
          Sesi Guru BK tidak ditemukan. Silakan login kembali.
        </div>
      </div>
    );
  }

  const pilihanStatusAktif =
    sesiAktif === 'masuk' ? PILIHAN_SESI_MASUK : PILIHAN_SESI_PULANG;

  return (
    <div className="p-4 md:p-6 space-y-5">
      <PengingatBanner
        tanggal={tanggal}
        zona={zonaWaktu}
        batasAkhir={batasAkhir}
        liburSet={liburSet}
        sabtuEfektif={sabtuEfektif}
        totalTercatatHariIni={totalTercatatSemuaKelas}
      />

      {antreanCount > 0 && (
        <div className="bg-teal-50 border border-teal-200 text-teal-900 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 font-semibold">
            <Inbox size={16} className="text-teal-600" />
            <span>
              Terdapat {antreanCount} item presensi dalam antrean lokal menunggu sinkronisasi ke Firestore.
            </span>
          </div>
          <button
            type="button"
            onClick={handleSyncAntreanManual}
            disabled={syncingQueue}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 text-white hover:bg-teal-700 font-bold disabled:opacity-50"
          >
            <RefreshCw size={13} className={syncingQueue ? 'animate-spin' : ''} />
            {syncingQueue ? 'Menyinkronkan...' : 'Sinkronkan Sekarang'}
          </button>
        </div>
      )}

      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-slate-800">Presensi</h2>
        <p className="text-sm text-slate-500">Presensi harian dengan scan QR. Rekap bulanan dihitung otomatis.</p>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-1.5 grid grid-cols-5 gap-1">
        {TABS_PRESENSI.map((t) => {
          const aktif = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              title={t.label}
              aria-label={t.label}
              onClick={() => setActiveTab(t.id)}
              className={`flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-2 h-12 sm:h-auto py-1 sm:py-2.5 rounded-xl text-[10px] sm:text-sm font-bold transition-colors ${
                aktif
                  ? 'bg-gradient-to-r from-teal-700 to-cyan-600 text-white shadow-md'
                  : 'text-slate-500 hover:bg-slate-50'
              }`}
            >
              <t.Icon size={18} className="pointer-events-none" />
              <span className="hidden sm:inline">{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: HARI INI (sesi masuk/pulang, port SAGULI, Firestore) */}
      {activeTab === 'harian' && (
        <HariIniPanel
          students={bimbinganStudents}
          guruBkId={guruBkId}
          hariLibur={liburList}
          pengaturan={pengaturanWaktu}
          onScan={() => setScanModalOpen(true)}
          onSaved={() => setRekapRefreshToken((n) => n + 1)}
        />
      )}

      {/* TAB WAKTU PRESENSI (port SAGULI, Firestore) */}
      {activeTab === 'waktu' && (
        <MasterWaktuPanel guruBkId={guruBkId} pengaturan={pengaturanWaktu} />
      )}

      {/* TAB 2: REKAPAN BULANAN */}
      {activeTab === 'rekap' && (
        <RekapBulananPanel
          guruBkId={guruBkId}
          guruNama={user?.fullName || user?.name || 'Guru BK'}
          settings={settings}
          kelasList={kelasList}
          students={bimbinganStudents}
          hariLibur={liburList}
          sabtuEfektif={sabtuEfektif}
          defaultPeriode={tanggal.slice(0, 7)}
          refreshToken={rekapRefreshToken}
        />
      )}

      {/* TAB 3: KARTU QR SISWA BIMBINGAN (TANPA FOTO) */}
      {activeTab === 'kartu' && (
        <KartuQrPanel
          students={bimbinganStudents}
          settings={settings}
          guruNama={user?.fullName || user?.name || 'Guru BK'}
          sekolahNama={settings?.name || 'Sekolah'}
          guruId={guruBkId}
        />
      )}

      {/* TAB 5: KELOLA HARI LIBUR (gaya SAGULI) */}
      {activeTab === 'libur' && (() => {
        const tahunSet = new Set([String(new Date().getFullYear())]);
        liburList.forEach((l) => { if (l.tanggal) tahunSet.add(l.tanggal.split('-')[0]); });
        const tahunList = [...tahunSet].sort((x, y) => y.localeCompare(x));
        const tampil = liburList
          .filter((l) => {
            if (!l.tanggal) return false;
            const [y, m] = l.tanggal.split('-');
            return (!filterLiburBulan || m === filterLiburBulan) && (!filterLiburTahun || y === filterLiburTahun);
          })
          .sort((x, y) => String(x.tanggal).localeCompare(String(y.tanggal)));
        return (
          <div className="space-y-4">
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 sm:p-6">
              <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                <IconKalender size={20} className="text-teal-700" /> Kelola Hari Libur Nasional &amp; Cuti Bersama
              </h3>
              <p className="text-sm text-slate-500 mt-1 max-w-3xl leading-relaxed">
                Atur daftar hari libur nasional &amp; cuti bersama agar sistem presensi mengabaikan tanggal tersebut saat kalkulasi alpa otomatis. (Catatan: Hari Minggu selalu otomatis libur.)
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <form
                onSubmit={handleAddLibur}
                className="md:col-span-1 bg-white p-5 rounded-2xl shadow-sm border border-slate-200 space-y-4 h-fit md:sticky md:top-0"
              >
                <h4 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-2 flex items-center gap-2">
                  <IconKalender size={16} className="text-red-600" /> Tambah Libur
                </h4>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                    Tanggal <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={liburTanggal}
                    onChange={(e) => setLiburTanggal(e.target.value)}
                    required
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm outline-none focus:border-teal-700"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                    Keterangan <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    rows={3}
                    value={liburNama}
                    onChange={(e) => setLiburNama(e.target.value)}
                    placeholder="Cth: Hari Raya Idul Fitri"
                    required
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm outline-none focus:border-teal-700"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full bg-gradient-to-r from-teal-700 to-cyan-600 text-white py-2.5 rounded-xl text-sm font-bold shadow-md active:scale-95 transition-transform flex items-center justify-center gap-2 hover:shadow-lg"
                >
                  <IconSimpan size={16} /> Simpan Data
                </button>
              </form>

              <div className="md:col-span-2 space-y-3">
                <div className="flex flex-col sm:flex-row gap-3 items-center justify-between bg-white p-3 rounded-2xl shadow-sm border border-slate-200">
                  <div className="flex items-center gap-2 w-full sm:w-auto">
                    <select
                      value={filterLiburBulan}
                      onChange={(e) => setFilterLiburBulan(e.target.value)}
                      className="p-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-bold text-slate-700 outline-none focus:border-teal-700"
                    >
                      <option value="">Semua Bulan</option>
                      {BULAN_NAMA.map((nama, i) => (
                        <option key={nama} value={String(i + 1).padStart(2, '0')}>{nama}</option>
                      ))}
                    </select>
                    <select
                      value={filterLiburTahun}
                      onChange={(e) => setFilterLiburTahun(e.target.value)}
                      className="p-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-bold text-slate-700 outline-none focus:border-teal-700"
                    >
                      <option value="">Semua Tahun</option>
                      {tahunList.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                  <span className="text-xs text-slate-500 font-semibold">{tampil.length} tanggal libur</span>
                </div>

                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                  {tampil.length === 0 ? (
                    <div className="p-8 text-center space-y-1">
                      <p className="text-sm font-bold text-slate-700">Belum ada hari libur</p>
                      <p className="text-xs text-slate-400">Tambahkan tanggal libur lewat formulir di samping.</p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 text-[10px] sm:text-xs font-bold text-slate-500 uppercase">
                          <tr>
                            <th className="px-3 py-2.5 text-center w-12">No</th>
                            <th className="px-3 py-2.5">Tanggal</th>
                            <th className="px-3 py-2.5">Keterangan</th>
                            <th className="px-3 py-2.5 text-center w-20">Aksi</th>
                          </tr>
                        </thead>
                        <tbody>
                          {tampil.map((l, i) => (
                            <tr key={l.id || l.tanggal} className="border-t border-slate-100 hover:bg-slate-50">
                              <td className="px-3 py-2.5 text-center font-bold text-slate-400">{i + 1}</td>
                              <td className="px-3 py-2.5 font-bold text-slate-800">{l.tanggal}</td>
                              <td className="px-3 py-2.5 text-slate-600">{l.nama}</td>
                              <td className="px-3 py-2.5 text-center">
                                <button
                                  type="button"
                                  title="Hapus"
                                  onClick={() => {
                                    if (window.confirm(`Hapus hari libur ${l.tanggal}?`)) hapusHariLibur(guruBkId, l.tanggal);
                                  }}
                                  className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                                >
                                  <IconHapus size={15} />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
                <p className="text-[11px] text-slate-400">Hari Minggu selalu otomatis libur dan tidak perlu didaftarkan.</p>
              </div>
            </div>
          </div>
        );
      })()}

      {/* MODAL SCAN QR & MODAL UBAH STATUS */}
      <ScanQrModal
        isOpen={scanModalOpen}
        onClose={() => setScanModalOpen(false)}
        tanggal={tanggal}
        onScanNisn={handleScanNisn}
        disabled={!hariEfektif}
      />

      <UbahStatusModal
        isOpen={!!editingEntry}
        onClose={() => setEditingEntry(null)}
        entry={editingEntry}
        onSave={handleSaveEditedEntry}
        onDelete={handleDeleteEntry}
      />
    </div>
  );
}