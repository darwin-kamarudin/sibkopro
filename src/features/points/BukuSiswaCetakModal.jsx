import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, ShieldAlert, ListOrdered, FileText, Eye, EyeOff, Trash2, Printer } from 'lucide-react';
import PdfPreviewModal from '../../common/components/PdfPreviewModal';
import { buildBukuSiswaPdf } from './bukuSiswaPdf';
import { ensureSignerNips } from '../../common/utils/signers';
import { useModalCetakRoute } from '../../common/hooks/useModalCetakRoute';

// Buku Rekam Jejak Siswa: ditandatangani orang tua/wali dan guru BK
const SIGNER_OPTIONS_DEFAULT = { homeroom: false, vicePrincipal: false, principal: false, counselor: true, parent: true };

const TTD_OPTIONS = [
    { key: 'homeroom', label: 'Wali Kelas' },
    { key: 'vicePrincipal', label: 'Waka Kesiswaan' },
    { key: 'principal', label: 'Kepala Sekolah' },
    { key: 'counselor', label: 'Guru BK' },
    { key: 'parent', label: 'Orang Tua / Wali' },
];

const SegmenKertas = ({ nilai, pilihan, onChange }) => (
    <div className="flex gap-1 p-1 bg-slate-100 rounded-xl">
        {pilihan.map(([v, l]) => (
            <button key={v} type="button" onClick={() => onChange(v)}
                className={`flex-1 h-9 rounded-lg text-xs font-bold transition-colors ${nilai === v ? 'bg-teal-700 text-white shadow' : 'text-slate-600 hover:bg-white'}`}>
                {l}
            </button>
        ))}
    </div>
);

const Centang = ({ aktif, label, onToggle }) => (
    <button type="button" onClick={onToggle}
        className={`flex items-center gap-2 px-2.5 h-9 rounded-lg border text-xs font-semibold transition-colors ${aktif ? 'border-teal-700 bg-teal-50 text-teal-700' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}>
        <span className={`w-4 h-4 rounded border flex items-center justify-center text-[10px] ${aktif ? 'bg-teal-700 border-teal-700 text-white' : 'border-slate-300 bg-white'}`}>{aktif ? '✓' : ''}</span>
        {label}
    </button>
);

// Modal cetak khusus Buku Rekam Jejak Siswa (URL: .../buku-siswa/modal-cetak)
export default function BukuSiswaCetakModal({
    isOpen, onClose, student, pointLogs = [], journals = [], sanctionRules = [], settings, tataTertib, sanctionMode = 'poin',
}) {
    useModalCetakRoute(isOpen, onClose);

    const isPasal = sanctionMode === 'pasal';
    const [showSanctionHistory, setShowSanctionHistory] = useState(false);
    const [showCounselingHistory, setShowCounselingHistory] = useState(true);
    const [counselingPrivacy, setCounselingPrivacy] = useState('mask');
    const [signOptions, setSignOptions] = useState(SIGNER_OPTIONS_DEFAULT);
    const [showPreview, setShowPreview] = useState(false);
    const [paperSize, setPaperSize] = useState('a4');
    const [orientation, setOrientation] = useState('portrait');
    const [showLetterhead, setShowLetterhead] = useState(true);
    const toggleSignOpt = (key) => setSignOptions((p) => ({ ...p, [key]: !p[key] }));

    // Data poin siswa
    const pointData = useMemo(() => {
        if (!student) return null;
        const logs = pointLogs
            .filter((p) => p.studentId === student.id)
            .sort((a, b) => new Date(b.date) - new Date(a.date));
        const violationTotal = logs.filter((p) => p.type === 'violation').reduce((acc, c) => acc + parseInt(c.value || 0, 10), 0);
        const achievementTotal = logs.filter((p) => p.type === 'achievement').reduce((acc, c) => acc + parseInt(c.value || 0, 10), 0);
        const netScoreRaw = violationTotal - achievementTotal;
        const activeSanction = [...(sanctionRules || [])]
            .sort((a, b) => b.max - a.max)
            .find((rule) => netScoreRaw >= rule.min && netScoreRaw <= rule.max);
        return { logs, violationTotal, achievementTotal, netScoreRaw, activeSanction };
    }, [student, pointLogs, sanctionRules]);

    // Riwayat layanan BK (mode "sembunyikan" membuang layanan pribadi)
    const counselingHistory = useMemo(() => {
        if (!student) return [];
        let data = journals
            .filter((j) => j.studentId === student.id || (j.studentIds && j.studentIds.includes(student.id)))
            .sort((a, b) => String(b.date).localeCompare(String(a.date)));
        if (counselingPrivacy === 'hide') {
            data = data.filter((j) => {
                const isPrivate = j.isPrivate || (j.serviceType && j.serviceType.toLowerCase().includes('pribadi'));
                return !isPrivate;
            });
        }
        return data;
    }, [student, journals, counselingPrivacy]);

    const buildDoc = () => buildBukuSiswaPdf({
        student, pointData, counselingHistory, counselingPrivacy, settings, isPasal, tataTertib,
        signOptions, showSanctionHistory, showCounselingHistory,
        paperSize, orientation, showLetterhead,
    });

    if (!isOpen || !student) return null;

    // Dirender ke <body> agar overlay fixed tidak terpengaruh animasi/padding halaman
    return createPortal(
        <>
            {!showPreview && (
                <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
                        {/* HEADER */}
                        <div className="px-5 py-3.5 border-b border-slate-200 flex items-start justify-between gap-3">
                            <div className="min-w-0">
                                <h3 className="font-bold text-slate-800 text-base flex items-center gap-2"><Printer size={18} className="text-teal-700" /> Cetak Buku Rekam Jejak Siswa</h3>
                                <p className="text-xs text-slate-500 truncate">{student.name} • Kelas {student.class || '-'} • NISN {student.nisn || '-'}</p>
                            </div>
                            <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"><X size={18} /></button>
                        </div>

                        {/* BODY: OPSI DOKUMEN & PRIVASI */}
                        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
                            <div className="bg-yellow-50 border border-yellow-200 p-4 rounded-xl space-y-4">
                                <div className="flex items-center gap-3">
                                    <div className="bg-yellow-100 p-2 rounded-full text-yellow-700"><ShieldAlert size={20} /></div>
                                    <div>
                                        <h4 className="font-bold text-slate-800 text-sm">Opsi Dokumen & Privasi</h4>
                                        <p className="text-xs text-slate-500">Sesuaikan kelengkapan data sebelum mencetak.</p>
                                    </div>
                                </div>

                                <div className="flex flex-wrap gap-3">
                                    <label className="flex items-center gap-2 cursor-pointer select-none bg-white px-3 py-1.5 rounded-lg border border-yellow-100 shadow-sm">
                                        <input type="checkbox" className="w-4 h-4 accent-orange-600 rounded" checked={showSanctionHistory} onChange={(e) => setShowSanctionHistory(e.target.checked)} />
                                        <span className="text-xs font-bold text-slate-700 flex items-center gap-1"><ListOrdered size={14} /> Sertakan Riwayat Sanksi</span>
                                    </label>
                                    <label className="flex items-center gap-2 cursor-pointer select-none bg-white px-3 py-1.5 rounded-lg border border-yellow-100 shadow-sm">
                                        <input type="checkbox" className="w-4 h-4 accent-blue-600 rounded" checked={showCounselingHistory} onChange={(e) => setShowCounselingHistory(e.target.checked)} />
                                        <span className="text-xs font-bold text-slate-700 flex items-center gap-1"><FileText size={14} /> Sertakan Riwayat BK</span>
                                    </label>
                                </div>

                                {showCounselingHistory && (
                                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 pl-2 border-l-2 border-slate-300">
                                        <span className="text-[10px] font-bold text-slate-500 uppercase mr-2">Mode Privasi BK:</span>
                                        {[
                                            { v: 'show', label: 'Tampilkan', Icon: Eye, cls: 'accent-blue-600' },
                                            { v: 'mask', label: 'Samarkan', Icon: EyeOff, cls: 'accent-blue-600' },
                                            { v: 'hide', label: 'Sembunyikan Baris', Icon: Trash2, cls: 'accent-blue-600' },
                                        ].map((m) => (
                                            <label key={m.v} className={`flex items-center gap-1.5 cursor-pointer select-none px-2 py-1 rounded border transition-all ${counselingPrivacy === m.v ? 'bg-blue-100 border-blue-300' : 'bg-white border-slate-200'}`}>
                                                <input type="radio" name="cp_mode_cetak" className={`w-3 h-3 ${m.cls}`} checked={counselingPrivacy === m.v} onChange={() => setCounselingPrivacy(m.v)} />
                                                <div className="text-[11px] font-bold flex gap-1 items-center"><m.Icon size={12} /> {m.label}</div>
                                            </label>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div className="mt-4 bg-white border border-slate-200 p-4 rounded-xl space-y-3">
                                <h4 className="font-bold text-slate-800 text-sm">Pengaturan Kertas & Kop</h4>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Ukuran Kertas</p>
                                        <SegmenKertas nilai={paperSize} pilihan={[['a4', 'A4'], ['f4', 'F4']]} onChange={setPaperSize} />
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Orientasi</p>
                                        <SegmenKertas nilai={orientation} pilihan={[['portrait', 'Potret'], ['landscape', 'Lanskap']]} onChange={setOrientation} />
                                    </div>
                                </div>
                                <Centang aktif={showLetterhead} label="Tampilkan kop surat" onToggle={() => setShowLetterhead(v => !v)} />
                            </div>

                            <div className="mt-4 bg-white border border-slate-200 p-4 rounded-xl space-y-3">
                                <h4 className="font-bold text-slate-800 text-sm">Tanda Tangan</h4>
                                <p className="text-xs text-slate-500">Pilih satu atau beberapa pejabat yang menandatangani dokumen.</p>
                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                    {TTD_OPTIONS.map(o => (
                                        <Centang key={o.key} aktif={!!signOptions[o.key]} label={o.label} onToggle={() => toggleSignOpt(o.key)} />
                                    ))}
                                </div>
                            </div>

                            <div className="mt-4 text-xs text-slate-500 space-y-1">
                                <p>Ringkasan: {pointData?.logs.length || 0} catatan poin • {counselingHistory.length} layanan BK{counselingPrivacy === 'hide' ? ' (layanan pribadi disembunyikan)' : ''}.</p>
                            </div>
                        </div>

                        {/* FOOTER */}
                        <div className="px-5 py-3 border-t border-slate-100 flex flex-col-reverse sm:flex-row gap-2 sm:justify-end">
                            <button type="button" onClick={onClose} className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold text-sm">Batal</button>
                            <button
                                type="button"
                                onClick={() => setShowPreview(true)}
                                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-gradient-to-r from-teal-700 to-cyan-600 text-white font-bold text-sm shadow-md active:scale-95 flex items-center justify-center gap-2"
                            >
                                <Printer size={15} /> Pratinjau & Cetak
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <PdfPreviewModal
                isOpen={showPreview}
                onClose={() => setShowPreview(false)}
                title={`Buku Rekam Jejak - ${student.name || 'Siswa'}`}
                buildDoc={buildDoc}
                fileName={`Buku_Rekam_Jejak_${(student.name || 'Siswa').replace(/\s+/g, '_')}.pdf`}
                guard={() => ensureSignerNips(settings, signOptions)}
            />
        </>,
        document.body
    );
}
