import React, { useMemo, useState } from 'react';
import { ShieldAlert, ListOrdered, FileText, Eye, EyeOff, Trash2 } from 'lucide-react';
import PrintSettingsModal from '../../common/components/PrintSettingsModal';
import { buildBukuSiswaPdf } from './bukuSiswaPdf';
import { ensureSignerNips } from '../../common/utils/signers';

// Modal cetak Buku Rekam Jejak Siswa: modal cetak GLOBAL + card privasi khusus dokumen.
export default function BukuSiswaCetakModal({
    isOpen, onClose, student, pointLogs = [], journals = [], sanctionRules = [], settings = {}, tataTertib, sanctionMode = 'poin', guruNama = '', onSimpanPengaturanCetak, periode = null,
}) {
    const isPasal = sanctionMode === 'pasal';
    const [showSanctionHistory, setShowSanctionHistory] = useState(false);
    const [showCounselingHistory, setShowCounselingHistory] = useState(true);
    const [counselingPrivacy, setCounselingPrivacy] = useState('mask');

    const pointData = useMemo(() => {
        if (!student) return null;
        const logs = pointLogs.filter(p => p.studentId === student.id).sort((a, b) => new Date(b.date) - new Date(a.date));
        const violationTotal = logs.filter(p => p.type === 'violation').reduce((a, c) => a + parseInt(c.value || 0, 10), 0);
        const achievementTotal = logs.filter(p => p.type === 'achievement').reduce((a, c) => a + parseInt(c.value || 0, 10), 0);
        const netScoreRaw = violationTotal - achievementTotal;
        const activeSanction = [...(sanctionRules || [])].sort((a, b) => b.max - a.max).find(r => netScoreRaw >= r.min && netScoreRaw <= r.max);
        return { logs, violationTotal, achievementTotal, netScoreRaw, activeSanction };
    }, [student, pointLogs, sanctionRules]);

    const counselingHistory = useMemo(() => {
        if (!student) return [];
        let data = journals
            .filter(j => j.studentId === student.id || (j.studentIds && j.studentIds.includes(student.id)))
            .sort((a, b) => String(b.date).localeCompare(String(a.date)));
        if (counselingPrivacy === 'hide') {
            data = data.filter(j => !(j.isPrivate || (j.serviceType && j.serviceType.toLowerCase().includes('pribadi'))));
        }
        return data;
    }, [student, journals, counselingPrivacy]);

    if (!isOpen || !student) return null;

    const cards = (
        <div className="bg-yellow-50 border border-yellow-200 p-4 rounded-xl space-y-4">
            <div className="flex items-center gap-3">
                <div className="bg-yellow-100 p-2 rounded-full text-yellow-700"><ShieldAlert size={20} /></div>
                <div>
                    <h4 className="font-bold text-slate-800 text-sm">Opsi Dokumen & Privasi</h4>
                    <p className="text-xs text-slate-500">Khusus Buku Rekam Jejak. Privasi konseling hanya berlaku di dokumen ini.</p>
                </div>
            </div>
            <div className="flex flex-wrap gap-3">
                <label className="flex items-center gap-2 cursor-pointer select-none bg-white px-3 py-1.5 rounded-lg border border-yellow-100 shadow-sm">
                    <input type="checkbox" className="w-4 h-4 accent-orange-600" checked={showSanctionHistory} onChange={e => setShowSanctionHistory(e.target.checked)} />
                    <span className="text-xs font-bold text-slate-700 flex items-center gap-1"><ListOrdered size={14} /> Sertakan Riwayat Sanksi</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer select-none bg-white px-3 py-1.5 rounded-lg border border-yellow-100 shadow-sm">
                    <input type="checkbox" className="w-4 h-4 accent-blue-600" checked={showCounselingHistory} onChange={e => setShowCounselingHistory(e.target.checked)} />
                    <span className="text-xs font-bold text-slate-700 flex items-center gap-1"><FileText size={14} /> Sertakan Riwayat BK</span>
                </label>
            </div>
            {showCounselingHistory && (
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 pl-2 border-l-2 border-slate-300">
                    <span className="text-[10px] font-bold text-slate-500 uppercase mr-2">Mode Privasi BK:</span>
                    {[
                        { v: 'show', label: 'Tampilkan', Icon: Eye },
                        { v: 'mask', label: 'Samarkan', Icon: EyeOff },
                        { v: 'hide', label: 'Sembunyikan Baris', Icon: Trash2 },
                    ].map(m => (
                        <label key={m.v} className={`flex items-center gap-1.5 cursor-pointer select-none px-2 py-1 rounded border ${counselingPrivacy === m.v ? 'bg-blue-100 border-blue-300' : 'bg-white border-slate-200'}`}>
                            <input type="radio" name="cp_mode_rj" className="w-3 h-3 accent-blue-600" checked={counselingPrivacy === m.v} onChange={() => setCounselingPrivacy(m.v)} />
                            <span className="text-[11px] font-bold flex gap-1 items-center"><m.Icon size={12} /> {m.label}</span>
                        </label>
                    ))}
                </div>
            )}
        </div>
    );

    return (
        <PrintSettingsModal
            isOpen={isOpen}
            onClose={onClose}
            judul="Cetak Buku Rekam Jejak Siswa"
            sub={`${student.name} • Kelas ${student.class || '-'} • NISN ${student.nisn || '-'}`}
            jenisDokumen="rekamJejak"
            settings={settings}
            onSimpanDefault={onSimpanPengaturanCetak ? (opts) => onSimpanPengaturanCetak('rekamJejak', opts) : undefined}
            guard={(opts) => ensureSignerNips(settings, { principal: opts.ttd.includes('kepsek'), vicePrincipal: opts.ttd.includes('waka'), counselor: opts.ttd.includes('bk') })}
            onCetak={(opts) => {
                const doc = buildBukuSiswaPdf({
                    student, pointData, counselingHistory, counselingPrivacy, settings, isPasal, tataTertib,
                    guruNama, showSanctionHistory, showCounselingHistory,
                    cetak: { paper: opts.paper, orientation: opts.orientation, kop: opts.kop, ttd: opts.ttd, titimangsaAktif: opts.titimangsaAktif, siswaTtdAktif: opts.siswaTtdAktif, periode },
                });
                const url = doc.output('bloburl');
                window.open(url, '_blank');
                onClose();
            }}
        >
            {cards}
        </PrintSettingsModal>
    );
}
