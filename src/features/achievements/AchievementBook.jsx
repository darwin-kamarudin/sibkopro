import React, { useEffect, useMemo, useState } from 'react';
import { Search, Trophy, Filter, BookOpen, ChevronLeft, ChevronRight, CheckCircle2 } from 'lucide-react';
import { formatIndoDate } from '../../common/utils/helpers';
import { useModalCetakRoute } from '../../common/hooks/useModalCetakRoute';
import PointHistoryModal from '../points/components/PointHistoryModal';
import PeriodeSelect from '../../common/components/PeriodeSelect';
import { periodeDariKunci, cocokPeriode, kunciPeriode } from '../../common/utils/periode';

// ============================================================================
// BUKU PRESTASI SISWA
// Tampilan seragam dengan Buku Sanksi: identitas satu kolom, pagination 10 baris,
// dan tombol aksi "Buku Prestasi". Data mengikuti mode sanksi aktif.
// ============================================================================
const ITEMS_PER_PAGE = 10;

const AchievementBook = ({ onSimpanPengaturanCetak, students = [], pointLogs = [], settings, sanctionMode = 'poin', sanctionRules = [], tataTertib }) => {
    const [search, setSearch] = useState('');
    const [classFilter, setClassFilter] = useState('');
    const [periodeKey, setPeriodeKey] = useState('');
    const periodeFilter = periodeDariKunci(periodeKey);
    const pointLogsP = useMemo(() => (pointLogs || []).filter(l => cocokPeriode(l, periodeFilter)), [pointLogs, periodeFilter]);
    const [selected, setSelected] = useState(null);
    const [autoPreview, setAutoPreview] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);

    useModalCetakRoute(!!selected, () => setSelected(null));

    const classes = useMemo(
        () => [...new Set((students || []).map(s => s.class).filter(Boolean))].sort(),
        [students]
    );

    // Rekap prestasi per siswa
    const rekap = useMemo(() => {
        const map = {};
        (pointLogsP || []).forEach(l => {
            if (l.type !== 'achievement') return;
            if (!map[l.studentId]) map[l.studentId] = { count: 0, last: null };
            map[l.studentId].count += 1;
            const d = new Date(l.date);
            if (!map[l.studentId].last || d > map[l.studentId].last) map[l.studentId].last = d;
        });
        return map;
    }, [pointLogsP]);

    const rows = useMemo(() => {
        const q = search.trim().toLowerCase();
        return (students || [])
            .filter(s => !classFilter || s.class === classFilter)
            .filter(s => !q || (s.name || '').toLowerCase().includes(q) || (s.nisn || '').includes(q))
            .map(s => ({ ...s, achievementCount: rekap[s.id]?.count || 0, lastDate: rekap[s.id]?.last || null }))
            .sort((a, b) => b.achievementCount - a.achievementCount || (a.name || '').localeCompare(b.name || ''));
    }, [students, search, classFilter, rekap]);

    // Kembali ke halaman 1 saat filter berubah
    useEffect(() => { setCurrentPage(1); }, [search, classFilter]);

    const totalSiswaBerprestasi = rows.filter(r => r.achievementCount > 0).length;
    const totalPages = Math.max(1, Math.ceil(rows.length / ITEMS_PER_PAGE));
    const halaman = Math.min(currentPage, totalPages);
    const indexAwal = (halaman - 1) * ITEMS_PER_PAGE;
    const tampil = rows.slice(indexAwal, indexAwal + ITEMS_PER_PAGE);

    const Identitas = ({ r }) => (
        <>
            <div className="font-bold text-slate-800 break-words">{r.name}</div>
            <div className="text-xs text-slate-500 flex items-center flex-wrap gap-2 mt-1">
                <span className="bg-slate-100 px-1.5 py-0.5 rounded text-slate-600 whitespace-nowrap">{r.class || '-'}</span>
                <span className="whitespace-nowrap">• NISN: {r.nisn || '-'}</span>
            </div>
        </>
    );

    return (
        <div className="p-4 md:p-6 space-y-6 animate-in fade-in pb-10">
            {/* HEADER */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-xl font-bold text-slate-800 flex items-center gap-2"><Trophy size={22} className="text-green-600" /> Buku Prestasi Siswa</h1>
                    <p className="text-sm text-slate-500">
                        {sanctionMode === 'pasal' ? 'Mode berbasis pasal: prestasi dicatat per bidang.' : 'Mode berbasis poin: prestasi dicatat dengan nilai poin.'}
                    </p>
                </div>
                <div className="flex gap-3 text-sm">
                    <div className="px-4 py-2 rounded-lg bg-white border border-slate-200"><span className="text-slate-400 text-xs uppercase font-bold block">Siswa</span><span className="font-bold text-slate-800">{rows.length}</span></div>
                    <div className="px-4 py-2 rounded-lg bg-white border border-slate-200"><span className="text-slate-400 text-xs uppercase font-bold block">Berprestasi</span><span className="font-bold text-green-700">{totalSiswaBerprestasi}</span></div>
                </div>
            </div>

            {/* FILTER */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row gap-3">
                <div className="relative flex-1">
                    <Search size={16} className="absolute left-3 top-3 text-slate-400" />
                    <input className="w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-green-500" placeholder="Cari nama atau NISN..." value={search} onChange={e => setSearch(e.target.value)} />
                </div>
                <PeriodeSelect value={periodeKey} onChange={(p) => setPeriodeKey(kunciPeriode(p))} kumpulan={pointLogs} className="md:w-56" />
                <div className="relative md:w-56">
                    <Filter size={16} className="absolute left-3 top-3 text-slate-400" />
                    <select className="w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-lg text-sm bg-white outline-none focus:ring-2 focus:ring-green-500" value={classFilter} onChange={e => setClassFilter(e.target.value)}>
                        <option value="">Semua Kelas</option>
                        {classes.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                </div>
            </div>

            {/* DAFTAR SISWA */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                {/* Tampilan mobile */}
                <div className="md:hidden divide-y divide-slate-100">
                    {tampil.length === 0 ? (
                        <div className="p-8 text-center text-slate-400 flex flex-col items-center gap-2"><CheckCircle2 size={32} /><p className="text-sm">Tidak ada siswa yang cocok.</p></div>
                    ) : tampil.map((r, i) => (
                        <div key={r.id} className="p-4 space-y-3">
                            <div className="flex items-start gap-3">
                                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${indexAwal + i + 1 <= 3 ? 'bg-yellow-100 text-yellow-700' : 'bg-slate-100 text-slate-500'}`}>{indexAwal + i + 1}</div>
                                <div className="min-w-0 flex-1"><Identitas r={r} /></div>
                                <span className={`px-2.5 py-1 rounded-full text-xs font-bold shrink-0 ${r.achievementCount > 0 ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-400'}`}>{r.achievementCount}</span>
                            </div>
                            <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                                <span>Terakhir: {r.lastDate ? formatIndoDate(r.lastDate) : '-'}</span>
                                <button onClick={() => { setAutoPreview(true); setSelected(r); }} className="px-3 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 active:scale-95">
                                    <BookOpen size={14} /> Buku Prestasi
                                </button>
                            </div>
                        </div>
                    ))}
                </div>

                {/* Tampilan desktop */}
                <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead className="bg-slate-50 text-xs font-bold text-slate-500 uppercase">
                            <tr>
                                <th className="p-4 text-center w-16">Rank</th>
                                <th className="p-4 min-w-[220px]">Identitas Siswa</th>
                                <th className="p-4 text-center w-36">Jumlah Prestasi</th>
                                <th className="p-4 w-40">Terakhir</th>
                                <th className="p-4 text-right w-40">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {tampil.length === 0 ? (
                                <tr><td colSpan="5" className="p-8 text-center text-slate-400 italic">Tidak ada siswa yang cocok.</td></tr>
                            ) : tampil.map((r, i) => {
                                const rank = indexAwal + i + 1;
                                return (
                                    <tr key={r.id} className="hover:bg-green-50/50 transition-colors">
                                        <td className="p-4 text-center align-top">
                                            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold mx-auto ${rank <= 3 ? 'bg-yellow-100 text-yellow-700' : 'bg-slate-100 text-slate-500'}`}>{rank}</div>
                                        </td>
                                        <td className="p-4 align-top"><Identitas r={r} /></td>
                                        <td className="p-4 text-center align-top">
                                            <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-bold ${r.achievementCount > 0 ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-400'}`}>{r.achievementCount}</span>
                                        </td>
                                        <td className="p-4 align-top text-slate-500 text-sm">{r.lastDate ? formatIndoDate(r.lastDate) : '-'}</td>
                                        <td className="p-4 text-right align-top">
                                            <button onClick={() => { setAutoPreview(true); setSelected(r); }} className="inline-flex items-center gap-2 px-3 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-xs font-bold shadow-sm active:scale-95">
                                                <BookOpen size={14} /> Buku Prestasi
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>

                {/* FOOTER PAGINATION */}
                <div className="bg-slate-50 border-t border-slate-200 p-3 flex flex-col sm:flex-row justify-between items-center gap-3 text-xs text-slate-500">
                    <span>Menampilkan <b>{tampil.length}</b> dari <b>{rows.length}</b> siswa</span>
                    <div className="flex items-center gap-2">
                        <button onClick={() => setCurrentPage(p => Math.max(p - 1, 1))} disabled={halaman === 1} className="p-2 rounded-lg hover:bg-slate-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"><ChevronLeft size={16} /></button>
                        <span className="font-medium px-2">Hal {halaman} / {totalPages}</span>
                        <button onClick={() => setCurrentPage(p => Math.min(p + 1, totalPages))} disabled={halaman === totalPages} className="p-2 rounded-lg hover:bg-slate-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"><ChevronRight size={16} /></button>
                    </div>
                </div>
            </div>

            <PointHistoryModal
                autoPreview={autoPreview}
                onSimpanPengaturanCetak={onSimpanPengaturanCetak}
                reportKind="prestasi"
                isOpen={!!selected}
                onClose={() => { setAutoPreview(false); setSelected(null); }}
                student={selected}
                pointLogs={pointLogsP}
                periode={periodeFilter}
                settings={settings}
                sanctionMode={sanctionMode}
                sanctionRules={sanctionRules}
                tataTertib={tataTertib}
            />
        </div>
    );
};

export default AchievementBook;
