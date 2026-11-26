import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Printer, Loader2, Save } from 'lucide-react';
import { getPrintConfig, ttdTersedia, LABEL_TTD, JENIS_DOKUMEN } from '../pdf/printConfig';
import { ensureKopFont, fontSiap } from '../pdf/pdfKop';
import { useModalCetakRoute } from '../hooks/useModalCetakRoute';

// Modal cetak GLOBAL SIBKO. Dipakai semua dokumen PDF.
// children: card khusus dokumen (mis. Opsi Dokumen & Privasi).
export default function PrintSettingsModal({ isOpen, onClose, judul, sub, jenisDokumen, settings = {}, onCetak, onSimpanDefault, guard, children }) {
    useModalCetakRoute(isOpen, onClose);
    const awal = getPrintConfig(settings, jenisDokumen);
    const [paper, setPaper] = useState(awal.paper);
    const [orientation, setOrientation] = useState(awal.orientation);
    const [kop, setKop] = useState(awal.kop);
    const [titimangsaAktif, setTitimangsaAktif] = useState(awal.titimangsaAktif);
    const [ttd, setTtd] = useState(awal.ttdDefault);
    const [simpanDefault, setSimpanDefault] = useState(false);
    const [fontReady, setFontReady] = useState(fontSiap(awal.kopFont));
    const [busy, setBusy] = useState(false);
    const [siswaTtdAktif, setSiswaTtdAktif] = useState(awal.siswaTtdAktif);

    // Muat font global sebelum pratinjau dibuat
    useEffect(() => {
        if (!isOpen) return;
        const cfgBaru = getPrintConfig(settings, jenisDokumen);
        setTtd(cfgBaru.ttdDefault);
        setSiswaTtdAktif(cfgBaru.siswaTtdAktif);
        let aktif = true;
        ensureKopFont(awal.kopFont).then(() => { if (aktif) setFontReady(true); }).catch(() => { if (aktif) setFontReady(false); });
        return () => { aktif = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen, jenisDokumen]);

    if (!isOpen) return null;

    const pilihanTtd = ttdTersedia({ siswaTtdAktif });
    const ttdFinal = ttd.filter(k => k !== 'siswa' || siswaTtdAktif);
    const opts = { paper, orientation, kop, ttd: ttdFinal, titimangsaAktif, siswaTtdAktif, kopFont: awal.kopFont };
    const toggleSiswaTtd = () => { setSiswaTtdAktif(v => !v); if (siswaTtdAktif) setTtd(p => p.filter(k => k !== 'siswa')); };
    const toggleTtd = (k) => setTtd(p => (p.includes(k) ? p.filter(x => x !== k) : [...p, k]));

    const cetak = async () => {
        if (guard && !guard(opts)) return;
        setBusy(true);
        try {
            if (simpanDefault && onSimpanDefault) await onSimpanDefault(opts);
            await onCetak(opts);
        } finally { setBusy(false); }
    };

    const Segmen = ({ nilai, pilihan, set }) => (
        <div className="flex gap-1 p-1 bg-slate-100 rounded-xl">
            {pilihan.map(([v, l]) => (
                <button key={v} type="button" onClick={() => set(v)} className={`flex-1 h-9 rounded-lg text-xs font-bold ${nilai === v ? 'bg-teal-700 text-white shadow' : 'text-slate-600 hover:bg-white'}`}>{l}</button>
            ))}
        </div>
    );
    const Centang = ({ aktif, label, onToggle }) => (
        <button type="button" onClick={onToggle} className={`flex items-center gap-2 px-2.5 h-9 rounded-lg border text-xs font-semibold ${aktif ? 'border-teal-700 bg-teal-50 text-teal-700' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}>
            <span className={`w-4 h-4 rounded border flex items-center justify-center text-[10px] ${aktif ? 'bg-teal-700 border-teal-700 text-white' : 'border-slate-300 bg-white'}`}>{aktif ? '✓' : ''}</span>
            {label}
        </button>
    );

    return createPortal(
        <div className="fixed inset-0 z-[10000] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                        <h3 className="font-bold text-slate-800 text-base flex items-center gap-2"><Printer size={18} className="text-teal-700" /> {judul}</h3>
                        {sub && <p className="text-xs text-slate-500 truncate">{sub}</p>}
                    </div>
                    <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"><X size={18} /></button>
                </div>

                <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
                    {children}

                    <div className="bg-white border border-slate-200 p-4 rounded-xl space-y-3">
                        <h4 className="font-bold text-slate-800 text-sm">Kertas, Orientasi & Kop</h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Ukuran Kertas</p>
                                <Segmen nilai={paper} pilihan={[['a4', 'A4'], ['f4', 'F4']]} set={setPaper} />
                            </div>
                            <div>
                                <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Orientasi</p>
                                <Segmen nilai={orientation} pilihan={[['portrait', 'Potret'], ['landscape', 'Lanskap']]} set={setOrientation} />
                            </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <Centang aktif={kop} label="Tampilkan kop surat" onToggle={() => setKop(v => !v)} />
                            <Centang aktif={titimangsaAktif} label="Tampilkan titimangsa" onToggle={() => setTitimangsaAktif(v => !v)} />
                        </div>
                        <p className="text-[11px] text-slate-400">Kop dan font diambil dari Pengaturan Sekolah. Titimangsa memakai kota penandatanganan.</p>
                    </div>

                    <div className="bg-white border border-slate-200 p-4 rounded-xl space-y-3">
                        <h4 className="font-bold text-slate-800 text-sm">Tanda Tangan</h4>
                        <p className="text-xs text-slate-500">Pilih blok yang akan ditandatangani. Maksimal dua baris dengan tiga kolom.</p>
                        <div className="flex flex-wrap gap-2">
                            <Centang aktif={siswaTtdAktif} label="Aktifkan blok TTD siswa" onToggle={toggleSiswaTtd} />
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                            {pilihanTtd.map(k => (
                                <Centang key={k} aktif={ttd.includes(k)} label={LABEL_TTD[k]} onToggle={() => toggleTtd(k)} />
                            ))}
                        </div>
                        {onSimpanDefault && (
                            <label className="flex items-center gap-2 text-xs text-slate-600 pt-1">
                                <input type="checkbox" className="accent-teal-700" checked={simpanDefault} onChange={(e) => setSimpanDefault(e.target.checked)} />
                                <Save size={12} /> Jadikan pengaturan ini default untuk {JENIS_DOKUMEN[jenisDokumen]?.label || 'dokumen ini'}
                            </label>
                        )}
                    </div>
                </div>

                <div className="px-5 py-3 border-t border-slate-100 flex flex-col-reverse sm:flex-row gap-2 sm:justify-end">
                    <button type="button" onClick={onClose} className="px-5 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold text-sm">Batal</button>
                    <button type="button" onClick={cetak} disabled={!fontReady || busy}
                        className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-teal-700 to-cyan-600 text-white font-bold text-sm shadow-md active:scale-95 flex items-center justify-center gap-2 disabled:opacity-60">
                        {busy || !fontReady ? <Loader2 size={15} className="animate-spin" /> : <Printer size={15} />}
                        {fontReady ? 'Pratinjau & Cetak' : 'Memuat font...'}
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
}
