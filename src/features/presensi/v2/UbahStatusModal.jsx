import React, { useEffect, useState } from 'react';
import { X, Trash2 } from 'lucide-react';

const STATUS_OPTIONS = [
  { key: 'hadir', label: 'Hadir', active: 'bg-emerald-600 text-white border-emerald-600' },
  { key: 'terlambat', label: 'Terlambat', active: 'bg-amber-500 text-white border-amber-500' },
  { key: 'sakit', label: 'Sakit', active: 'bg-sky-600 text-white border-sky-600' },
  { key: 'izin', label: 'Izin', active: 'bg-teal-600 text-white border-teal-600' },
  { key: 'dispensasi', label: 'Dispensasi', active: 'bg-indigo-600 text-white border-indigo-600' },
  { key: 'alpa', label: 'Alpa', active: 'bg-rose-600 text-white border-rose-600' },
  { key: 'bolos', label: 'Bolos', active: 'bg-orange-600 text-white border-orange-600' },
];

export default function UbahStatusModal({
  isOpen,
  onClose,
  entry,
  onSave,
  onDelete,
}) {
  const [status, setStatus] = useState('hadir');
  const [waktuMasuk, setWaktuMasuk] = useState('');
  const [waktuPulang, setWaktuPulang] = useState('');
  const [keterangan, setKeterangan] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen && entry) {
      setStatus(String(entry.status || 'hadir').toLowerCase());
      setWaktuMasuk(entry.waktuMasuk || '');
      setWaktuPulang(entry.waktuPulang || '');
      setKeterangan(entry.keterangan || '');
    }
  }, [isOpen, entry]);

  if (!isOpen || !entry) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        entry,
        status,
        waktuMasuk,
        waktuPulang,
        keterangan,
      });
      onClose?.();
    } finally {
      setSaving(false);
    }
  };

  const handleHapus = async () => {
    setSaving(true);
    try {
      await onDelete?.(entry);
      onClose?.();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-slate-800 text-sm sm:text-base">{entry.namaSiswa}</h3>
            <p className="text-[11px] text-slate-500">
              Kelas <b className="text-teal-700">{entry.kelas}</b> • Tanggal{' '}
              <span className="font-mono">{entry.tanggal}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-4">
          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase mb-2">
              Status Presensi
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {STATUS_OPTIONS.map((opt) => {
                const aktif = status === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setStatus(opt.key)}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all ${
                      aktif
                        ? opt.active
                        : 'bg-white border-slate-200 text-slate-600 hover:border-teal-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                Jam Masuk
              </label>
              <input
                type="time"
                value={waktuMasuk}
                onChange={(e) => setWaktuMasuk(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono font-semibold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                Jam Pulang
              </label>
              <input
                type="time"
                value={waktuPulang}
                onChange={(e) => setWaktuPulang(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono font-semibold"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
              Keterangan
            </label>
            <textarea
              rows={2}
              value={keterangan}
              onChange={(e) => setKeterangan(e.target.value)}
              placeholder="Catatan tambahan..."
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs outline-none focus:border-teal-600"
            />
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleHapus}
              disabled={saving}
              className="flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200"
            >
              <Trash2 size={14} /> Hapus
            </button>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-100 text-slate-600 hover:bg-slate-200"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl text-xs font-bold bg-teal-600 text-white hover:bg-teal-700 shadow-sm"
              >
                {saving ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}