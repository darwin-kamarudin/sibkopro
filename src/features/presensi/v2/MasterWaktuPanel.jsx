import React, { useEffect, useState } from 'react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../../../common/config/firebase';
import { Clock, Save, Loader2 } from 'lucide-react';

const COL_PENGATURAN = 'presensi_pengaturan';

// Nilai default, sama dengan default SAGULI
export const DEFAULT_PENGATURAN_WAKTU = {
  zona: 'WITA',
  jamMasuk: '07:30',
  bukaPulang: '13:00',
  jamPulang: '14:00',
  batasAkhir: '16:00',
  sabtuEfektif: false,
};

const ZONA = [
  ['WIT', 'WIT (Indonesia Timur)'],
  ['WITA', 'WITA (Indonesia Tengah)'],
  ['WIB', 'WIB (Indonesia Barat)'],
];

const FIELD = 'w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-lg text-base sm:text-sm outline-none focus:border-teal-700';
const LBL = 'block text-[10px] font-black tracking-widest text-slate-500 uppercase mb-1.5';

// Langganan pengaturan waktu untuk satu guru BK
export function subscribePengaturanWaktu(guruBkId, onChange, onError) {
  if (!guruBkId) return () => {};
  return onSnapshot(
    doc(db, COL_PENGATURAN, String(guruBkId).trim()),
    (snap) => {
      onChange({ ...DEFAULT_PENGATURAN_WAKTU, ...(snap.exists() ? snap.data() : {}) });
    },
    (err) => onError?.(err)
  );
}

export async function simpanPengaturanWaktu(guruBkId, data) {
  if (!guruBkId) throw new Error('ID Guru BK tidak valid.');
  const bersih = {
    zona: data.zona,
    jamMasuk: data.jamMasuk,
    bukaPulang: data.bukaPulang,
    jamPulang: data.jamPulang,
    batasAkhir: data.batasAkhir,
    sabtuEfektif: !!data.sabtuEfektif,
    updatedAt: new Date().toISOString(),
  };
  if (!bersih.jamMasuk || !bersih.jamPulang) throw new Error('Jam masuk dan jam pulang wajib diisi.');
  if (bersih.jamPulang <= bersih.jamMasuk) throw new Error('Jam pulang harus setelah jam masuk.');
  if (!bersih.batasAkhir) throw new Error('Batas akhir absensi wajib diisi.');
  await setDoc(doc(db, COL_PENGATURAN, String(guruBkId).trim()), bersih, { merge: true });
  return bersih;
}

export default function MasterWaktuPanel({ guruBkId, pengaturan }) {
  const [form, setForm] = useState(pengaturan);
  const [saving, setSaving] = useState(false);
  const [pesan, setPesan] = useState(null);

  // Sinkron form saat data Firestore berubah
  useEffect(() => { setForm(pengaturan); }, [pengaturan]);

  const ubah = (key, val) => setForm((f) => ({ ...f, [key]: val }));

  const simpan = async () => {
    setSaving(true);
    setPesan(null);
    try {
      await simpanPengaturanWaktu(guruBkId, form);
      setPesan({ tipe: 'info', teks: 'Aturan waktu presensi tersimpan.' });
    } catch (err) {
      setPesan({ tipe: 'error', teks: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 sm:p-6 space-y-4">
        <div>
          <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <Clock size={20} className="text-teal-700" /> Aturan Waktu Presensi
          </h3>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl leading-relaxed">
            Scan sebelum sesi pulang dibuka dicatat sebagai masuk (terlambat bila lewat jam masuk). Mulai sesi pulang, scan dicatat sebagai pulang sampai batas akhir presensi pulang.
          </p>
        </div>

        {pesan && (
          <div className={`text-xs font-bold rounded-xl p-3 border ${pesan.tipe === 'error' ? 'bg-red-50 text-teal-700 border-red-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'}`}>
            {pesan.teks}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 pt-2 border-t border-slate-100">
          <div>
            <label className={LBL}>Jam masuk</label>
            <input type="time" value={form.jamMasuk || ''} onChange={(e) => ubah('jamMasuk', e.target.value)} className={FIELD} />
          </div>
          <div>
            <label className={LBL}>Jam pulang</label>
            <input type="time" value={form.jamPulang || ''} onChange={(e) => ubah('jamPulang', e.target.value)} className={FIELD} />
          </div>
          <div>
            <label className={LBL}>Batas akhir presensi pulang</label>
            <input type="time" value={form.batasAkhir || ''} onChange={(e) => ubah('batasAkhir', e.target.value)} className={FIELD} />
          </div>
          <div>
            <label className={LBL}>Sesi pulang dibuka pukul</label>
            <input type="time" value={form.bukaPulang || ''} onChange={(e) => ubah('bukaPulang', e.target.value)} className={FIELD} />
          </div>
          <div>
            <label className={LBL}>Zona waktu</label>
            <select value={form.zona || 'WITA'} onChange={(e) => ubah('zona', e.target.value)} className={FIELD}>
              {ZONA.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
          <div>
            <label className={LBL}>Presensi Hari Sabtu</label>
            <div className="flex gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => ubah('sabtuEfektif', false)}
                className={`flex-1 h-8 rounded-md text-xs font-bold ${!form.sabtuEfektif ? 'bg-teal-700 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-200'}`}
              >
                Diliburkan
              </button>
              <button
                type="button"
                onClick={() => ubah('sabtuEfektif', true)}
                className={`flex-1 h-8 rounded-md text-xs font-bold ${form.sabtuEfektif ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-200'}`}
              >
                Masuk Efektif
              </button>
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-4 border-t border-slate-100">
          <button
            type="button"
            disabled={saving}
            onClick={simpan}
            className="w-full sm:w-auto h-11 px-8 rounded-xl bg-gradient-to-r from-teal-700 to-cyan-600 text-white text-sm font-bold active:scale-95 shadow-md transition-transform flex items-center justify-center gap-2 hover:shadow-lg disabled:opacity-60"
          >
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            {saving ? 'Menyimpan...' : 'Simpan Aturan Waktu'}
          </button>
        </div>
      </div>
    </div>
  );
}
