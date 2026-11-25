import React, { useState } from 'react';
import { X, Printer, Loader2 } from 'lucide-react';
import { ROLE_TTD } from './cetakPresensi';

// Pop-up pengaturan cetak (gaya SAGULI shared/cetakPengaturan.js)
const STORAGE_KEY = 'sibko.pengaturanCetakPresensi';

const hariIni = () => new Date().toISOString().slice(0, 10);

function muatOpsi(defaultTempat) {
  const dasar = {
    paper: 'A4',
    orientation: 'portrait',
    kop: false,
    ttd: ['guru'],
    titimangsa: { aktif: false, tempat: defaultTempat || '', tanggal: hariIni() },
  };
  try {
    const s = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (s) {
      if (['A4', 'F4'].includes(s.paper)) dasar.paper = s.paper;
      if (['portrait', 'landscape'].includes(s.orientation)) dasar.orientation = s.orientation;
      if (typeof s.kop === 'boolean') dasar.kop = s.kop;
      if (Array.isArray(s.ttd)) dasar.ttd = s.ttd;
      if (s.titimangsa) {
        dasar.titimangsa.aktif = !!s.titimangsa.aktif;
        dasar.titimangsa.tempat = s.titimangsa.tempat || defaultTempat || '';
      }
    }
  } catch { /* abaikan */ }
  dasar.titimangsa.tempat = dasar.titimangsa.tempat || defaultTempat || '';
  dasar.titimangsa.tanggal = hariIni();
  return dasar;
}

const LABEL = 'block text-[10px] font-black tracking-widest text-slate-500 uppercase mb-1.5';

function Segmen({ pilihan, nilai, onChange }) {
  return (
    <div className="flex gap-1 p-1 bg-slate-100 rounded-xl">
      {pilihan.map(([v, l]) => (
        <button
          key={v}
          type="button"
          onClick={() => onChange(v)}
          className={`flex-1 h-9 rounded-lg text-xs font-bold transition-colors ${
            nilai === v ? 'bg-teal-700 text-white shadow' : 'text-slate-600 hover:bg-white'
          }`}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

export default function PengaturanCetakModal({ isOpen, onClose, judul, sub, defaultTempat = '', onCetak }) {
  const [opsi, setOpsi] = useState(() => muatOpsi(defaultTempat));
  const [proses, setProses] = useState(false);

  // Muat ulang pilihan setiap kali modal dibuka
  const [pernahBuka, setPernahBuka] = useState(false);
  if (isOpen && !pernahBuka) {
    setPernahBuka(true);
    setOpsi(muatOpsi(defaultTempat));
  }
  if (!isOpen && pernahBuka) setPernahBuka(false);
  if (!isOpen) return null;

  const set = (patch) => setOpsi((o) => ({ ...o, ...patch }));
  const toggleTtd = (id) =>
    set({ ttd: opsi.ttd.includes(id) ? opsi.ttd.filter((x) => x !== id) : [...opsi.ttd, id] });
  const setTitimangsa = (patch) => set({ titimangsa: { ...opsi.titimangsa, ...patch } });

  const cetak = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        paper: opsi.paper,
        orientation: opsi.orientation,
        kop: opsi.kop,
        ttd: opsi.ttd,
        titimangsa: { aktif: opsi.titimangsa.aktif, tempat: opsi.titimangsa.tempat },
      }));
    } catch { /* abaikan */ }
    setProses(true);
    try {
      onCetak(opsi);
    } finally {
      setProses(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-bold text-slate-800 text-base">{judul}</h3>
            {sub && <p className="text-xs text-slate-500 truncate">{sub}</p>}
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100">
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <div>
            <p className={LABEL}>Ukuran Kertas</p>
            <Segmen pilihan={[['A4', 'A4'], ['F4', 'F4']]} nilai={opsi.paper} onChange={(v) => set({ paper: v })} />
          </div>

          <div>
            <p className={LABEL}>Orientasi</p>
            <Segmen pilihan={[['portrait', 'Potret'], ['landscape', 'Lanskap']]} nilai={opsi.orientation} onChange={(v) => set({ orientation: v })} />
          </div>

          <div>
            <p className={LABEL}>Kop Surat</p>
            <button
              type="button"
              onClick={() => set({ kop: !opsi.kop })}
              className={`w-full flex items-center gap-2.5 px-3 h-9 rounded-lg border text-sm font-semibold transition-colors ${
                opsi.kop ? 'border-teal-700 bg-teal-50 text-teal-700' : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <span className={`w-4 h-4 rounded border flex items-center justify-center text-[10px] ${opsi.kop ? 'bg-teal-700 border-teal-700 text-white' : 'border-slate-300 bg-white'}`}>
                {opsi.kop ? '✓' : ''}
              </span>
              Tampilkan kop sekolah
            </button>
          </div>

          <div>
            <p className={LABEL}>Tanda Tangan</p>
            <div className="grid grid-cols-2 gap-1.5">
              {ROLE_TTD.map((r) => {
                const aktif = opsi.ttd.includes(r.id);
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => toggleTtd(r.id)}
                    className={`flex items-center gap-2 px-2.5 h-9 rounded-lg border text-xs font-semibold transition-colors ${
                      aktif ? 'border-teal-700 bg-teal-50 text-teal-700' : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span className={`w-4 h-4 rounded border flex items-center justify-center text-[10px] ${aktif ? 'bg-teal-700 border-teal-700 text-white' : 'border-slate-300 bg-white'}`}>
                      {aktif ? '✓' : ''}
                    </span>
                    {r.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className={LABEL}>Titimangsa</p>
            <button
              type="button"
              onClick={() => setTitimangsa({ aktif: !opsi.titimangsa.aktif })}
              className={`w-full flex items-center gap-2.5 px-3 h-9 rounded-lg border text-sm font-semibold transition-colors ${
                opsi.titimangsa.aktif ? 'border-teal-700 bg-teal-50 text-teal-700' : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <span className={`w-4 h-4 rounded border flex items-center justify-center text-[10px] ${opsi.titimangsa.aktif ? 'bg-teal-700 border-teal-700 text-white' : 'border-slate-300 bg-white'}`}>
                {opsi.titimangsa.aktif ? '✓' : ''}
              </span>
              Tampilkan titimangsa
            </button>
            {opsi.titimangsa.aktif && (
              <div className="grid grid-cols-2 gap-2 mt-2">
                <div>
                  <p className="text-[10px] font-bold text-slate-500 uppercase mb-1">Tempat</p>
                  <input
                    type="text"
                    value={opsi.titimangsa.tempat}
                    onChange={(e) => setTitimangsa({ tempat: e.target.value })}
                    placeholder="Kota"
                    className="w-full h-9 px-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm outline-none focus:border-teal-700"
                  />
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-500 uppercase mb-1">Tanggal</p>
                  <input
                    type="date"
                    value={opsi.titimangsa.tanggal}
                    onChange={(e) => setTitimangsa({ tanggal: e.target.value })}
                    className="w-full h-9 px-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm outline-none focus:border-teal-700"
                  />
                </div>
              </div>
            )}
            <p className="text-[11px] text-slate-400 mt-1.5">Tempat diambil dari Kota/Tempat Penandatanganan di Pengaturan Sekolah.</p>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-100 flex gap-2 justify-end">
          <button type="button" onClick={onClose} className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold text-sm">
            Batal
          </button>
          <button
            type="button"
            onClick={cetak}
            disabled={proses}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-teal-700 to-cyan-600 text-white font-bold text-sm shadow-md active:scale-95 flex items-center gap-2 disabled:opacity-60"
          >
            {proses ? <Loader2 size={15} className="animate-spin" /> : <Printer size={15} />}
            Cetak PDF
          </button>
        </div>
      </div>
    </div>
  );
}
