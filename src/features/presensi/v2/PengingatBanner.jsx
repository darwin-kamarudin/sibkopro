import React, { useMemo, useState } from 'react';
import { Bell, AlertCircle } from 'lucide-react';
import { isHariEfektif } from './presensiRules';

const ZONA_IANA = {
  WIB: 'Asia/Jakarta',
  WITA: 'Asia/Makassar',
  WIT: 'Asia/Jayapura',
};

function getWaktuZona(zona = 'WITA') {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: ZONA_IANA[zona] || ZONA_IANA.WITA,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date());
    const map = {};
    parts.forEach((p) => {
      map[p.type] = p.value;
    });
    return {
      tgl: `${map.year}-${map.month}-${map.day}`,
      jam: `${map.hour}:${map.minute}`,
    };
  } catch {
    const now = new Date();
    return {
      tgl: now.toISOString().slice(0, 10),
      jam: now.toTimeString().slice(0, 5),
    };
  }
}

export default function PengingatBanner({
  tanggal,
  zona = 'WITA',
  batasAkhir = '16:00',
  liburSet = {},
  sabtuEfektif = false,
  totalTercatatHariIni = 0,
}) {
  const [notifPerm, setNotifPerm] = useState(
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'denied'
  );

  const info = useMemo(() => {
    const now = getWaktuZona(zona);
    if (tanggal !== now.tgl) return null;
    if (!isHariEfektif(now.tgl, liburSet, sabtuEfektif)) return null;
    if (totalTercatatHariIni > 0) return null;

    if (now.jam < batasAkhir) {
      return {
        tipe: 'amber',
        judul: 'Pengingat Presensi:',
        teks: `Belum ada catatan presensi hari ini (${now.tgl}) di zona ${zona}. Batas akhir pukul ${batasAkhir}.`,
      };
    }

    return {
      tipe: 'rose',
      judul: 'Perhatian Presensi:',
      teks: `Batas akhir pukul ${batasAkhir} telah lewat dan belum ada catatan presensi hari ini (${now.tgl}).`,
    };
  }, [tanggal, zona, batasAkhir, liburSet, sabtuEfektif, totalTercatatHariIni]);

  if (!info) return null;

  const handleAktifkanNotif = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    const perm = await Notification.requestPermission();
    setNotifPerm(perm);
    if (perm === 'granted') {
      new Notification(info.judul, { body: info.teks });
    }
  };

  const styleClass =
    info.tipe === 'rose'
      ? 'bg-rose-50 border-rose-200 text-rose-900'
      : 'bg-amber-50 border-amber-200 text-amber-900';

  return (
    <div
      className={`rounded-xl border p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm ${styleClass}`}
    >
      <div className="flex items-start sm:items-center gap-2.5 text-xs sm:text-sm">
        <AlertCircle size={18} className="shrink-0 mt-0.5 sm:mt-0" />
        <div>
          <span className="font-bold mr-1">{info.judul}</span>
          <span>{info.teks}</span>
        </div>
      </div>

      {notifPerm === 'default' && (
        <button
          type="button"
          onClick={handleAktifkanNotif}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-bold shrink-0"
        >
          <Bell size={14} className="text-teal-600" /> Aktifkan Notifikasi
        </button>
      )}
    </div>
  );
}