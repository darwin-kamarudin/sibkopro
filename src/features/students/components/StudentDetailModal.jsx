import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
    X, GraduationCap, User, Heart, MapPin, Phone, Calendar, Briefcase, ShieldAlert,
    ChevronDown, ChevronUp, Trophy, AlertOctagon, BookOpen, ExternalLink, Image as ImageIcon,
} from 'lucide-react';

// Detail siswa (drawer). Desktop: panel kanan dengan lebar yang bisa diatur.
// Mobile (< 640px): tampil penuh layar, satu kolom, header menempel di atas.

const formatTanggal = (v) => {
    if (!v) return '-';
    const d = new Date(v);
    return isNaN(d) ? String(v) : d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
};

const Kartu = ({ judul, Icon, warna = 'text-slate-500', children }) => (
    <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <header className="px-4 py-3 border-b border-slate-100 flex items-center gap-2">
            <Icon size={16} className={warna} />
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-700">{judul}</h3>
        </header>
        <div className="p-4">{children}</div>
    </section>
);

const Baris = ({ label, value, Icon }) => (
    <div className="flex items-start gap-3 min-w-0">
        {Icon && <div className="mt-0.5 w-8 h-8 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-center shrink-0"><Icon size={14} className="text-slate-400" /></div>}
        <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{label}</p>
            <p className="text-sm font-semibold text-slate-800 break-words">{value || '-'}</p>
        </div>
    </div>
);

const Metrik = ({ label, nilai, warna, Icon }) => (
    <div className="flex-1 min-w-0 text-center px-2">
        <div className={`flex items-center justify-center gap-1 text-[10px] font-black uppercase tracking-wide ${warna}`}>
            <Icon size={12} /> <span className="truncate">{label}</span>
        </div>
        <div className="mt-1 text-2xl font-black text-slate-800">{nilai}</div>
    </div>
);

const Akordion = ({ judul, jumlah, buka, onToggle, Icon, warna, children }) => (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <button type="button" onClick={onToggle} className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50">
            <span className="flex items-center gap-2 min-w-0">
                <Icon size={16} className={warna} />
                <span className="text-xs font-black uppercase tracking-wider text-slate-700 truncate">{judul}</span>
                <span className="text-[11px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">{jumlah}</span>
            </span>
            {buka ? <ChevronUp size={16} className="text-slate-400" /> : <ChevronDown size={16} className="text-slate-400" />}
        </button>
        {buka && <div className="border-t border-slate-100 divide-y divide-slate-100">{children}</div>}
    </div>
);

const StudentDetailModal = ({ student, journals = [], pointLogs = [], sanctionRules = [], onClose }) => {
    const [lebar, setLebar] = useState(520);
    const [resizing, setResizing] = useState(false);
    const [bukaPelanggaran, setBukaPelanggaran] = useState(false);
    const [bukaPrestasi, setBukaPrestasi] = useState(false);
    const [bukaBimbingan, setBukaBimbingan] = useState(false);

    // Data poin (logika sama dengan versi sebelumnya)
    const { pelanggaran, prestasi, totalPelanggaran, totalPrestasi, netScore, sanksiAktif } = useMemo(() => {
        const poin = pointLogs.filter(p => p.studentId === student.id);
        const pel = poin.filter(p => p.type === 'violation' || p.type === 'PELANGGARAN').sort((a, b) => new Date(b.date) - new Date(a.date));
        const pres = poin.filter(p => p.type === 'achievement' || p.type === 'PRESTASI').sort((a, b) => new Date(b.date) - new Date(a.date));
        const tp = pel.reduce((a, c) => a + Number(c.value || c.point || 0), 0);
        const tr = pres.reduce((a, c) => a + Number(c.value || c.point || 0), 0);
        const sanksi = (sanctionRules || [])
            .filter(r => tp >= r.minPoint && tp <= r.maxPoint)
            .sort((a, b) => b.minPoint - a.minPoint)[0];
        return { pelanggaran: pel, prestasi: pres, totalPelanggaran: tp, totalPrestasi: tr, netScore: tr - tp, sanksiAktif: sanksi };
    }, [student, pointLogs, sanctionRules]);

    const bimbingan = useMemo(
        () => journals.filter(j => j.studentId === student.id || j.studentName === student.name)
            .sort((a, b) => new Date(b.date) - new Date(a.date)),
        [journals, student]
    );

    // Lebar drawer (desktop) bisa diubah dengan menyeret tepi kiri
    useEffect(() => {
        if (!resizing) return undefined;
        const gerak = (e) => setLebar(Math.min(Math.max(document.body.clientWidth - e.clientX, 380), document.body.clientWidth * 0.9));
        const lepas = () => setResizing(false);
        window.addEventListener('mousemove', gerak);
        window.addEventListener('mouseup', lepas);
        return () => { window.removeEventListener('mousemove', gerak); window.removeEventListener('mouseup', lepas); };
    }, [resizing]);

    useEffect(() => {
        const esc = (e) => { if (e.key === 'Escape') onClose?.(); };
        window.addEventListener('keydown', esc);
        return () => window.removeEventListener('keydown', esc);
    }, [onClose]);

    if (!student) return null;

    const inisial = (student.name || '?').trim().charAt(0).toUpperCase();
    const warnaNet = netScore > 0 ? 'text-emerald-600' : netScore < 0 ? 'text-red-600' : 'text-blue-600';
    const parent = student.parent || student.fatherName || student.motherName || '-';

    return createPortal(
        <div className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-sm flex justify-end" onClick={onClose}>
            <div
                className="relative h-full w-full sm:w-[var(--lebar)] bg-slate-50 flex flex-col shadow-2xl"
                style={{ '--lebar': `${lebar}px` }}
                onClick={(e) => e.stopPropagation()}
            >
                {/* Pegangan ukur (desktop saja) */}
                <div
                    onMouseDown={() => setResizing(true)}
                    className="hidden sm:block absolute left-0 top-0 bottom-0 w-1.5 cursor-col-resize hover:bg-teal-400/40 z-10"
                    title="Geser untuk mengatur lebar"
                />

                {/* HEADER (menempel) */}
                <header className="sticky top-0 z-10 bg-gradient-to-r from-teal-700 to-cyan-600 text-white px-4 sm:px-6 pt-[max(env(safe-area-inset-top),12px)] pb-4">
                    <div className="flex items-start gap-3">
                        <div className="w-14 h-14 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center text-2xl font-black shrink-0 overflow-hidden">
                            {student.photoUrl ? <img src={student.photoUrl} alt={student.name} className="w-full h-full object-cover" /> : inisial}
                        </div>
                        <div className="min-w-0 flex-1">
                            <h2 className="font-black text-lg leading-tight break-words">{student.name || '-'}</h2>
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                                <span className="text-[11px] font-bold bg-white/15 px-2 py-0.5 rounded-md">NISN {student.nisn || '-'}</span>
                                <span className="text-[11px] font-bold bg-white text-teal-800 px-2 py-0.5 rounded-md">Kelas {student.class || '-'}</span>
                            </div>
                        </div>
                        <button type="button" onClick={onClose} title="Tutup" className="shrink-0 w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center">
                            <X size={18} />
                        </button>
                    </div>
                </header>

                {/* KONTEN */}
                <div className="flex-1 overflow-y-auto px-3 sm:px-5 py-4 space-y-4 pb-[max(env(safe-area-inset-bottom),24px)]">
                    {/* RINGKASAN POIN */}
                    <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
                        <div className="flex divide-x divide-slate-100">
                            <Metrik label="Pelanggaran" nilai={totalPelanggaran} warna="text-red-600" Icon={AlertOctagon} />
                            <Metrik label="Prestasi" nilai={totalPrestasi} warna="text-emerald-600" Icon={Trophy} />
                            <Metrik label="Net Score" nilai={<span className={warnaNet}>{netScore}</span>} warna="text-blue-600" Icon={ShieldAlert} />
                        </div>
                        {sanksiAktif && (
                            <div className="mt-4 text-xs font-bold text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                                Sanksi aktif: {sanksiAktif.name || sanksiAktif.label || `${sanksiAktif.minPoint}-${sanksiAktif.maxPoint} poin`}
                            </div>
                        )}
                    </section>

                    {/* DATA AKADEMIK & INFO PRIBADI (satu kolom di mobile, dua kolom di layar sedang ke atas) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Kartu judul="Data Akademik" Icon={GraduationCap} warna="text-teal-700">
                            <div className="space-y-4">
                                <Baris label="Wali Kelas" value={student.homeroomTeacher} Icon={User} />
                                <Baris label="Guru Pendamping" value={student.guardianTeacher} Icon={User} />
                            </div>
                        </Kartu>
                        <Kartu judul="Info Pribadi" Icon={User} warna="text-violet-600">
                            <div className="space-y-4">
                                <Baris label="Tempat, Tgl Lahir" value={[student.pob, student.dob ? formatTanggal(student.dob) : ''].filter(Boolean).join(', ')} Icon={Calendar} />
                                <div className="grid grid-cols-2 gap-3">
                                    <Baris label="Jenis Kelamin" value={student.gender === 'L' ? 'Laki-laki' : student.gender === 'P' ? 'Perempuan' : '-'} />
                                    <Baris label="Agama" value={student.religion} />
                                </div>
                                <Baris label="Kontak Siswa" value={student.phone} Icon={Phone} />
                            </div>
                        </Kartu>
                    </div>

                    {/* WALI UTAMA */}
                    <Kartu judul="Data Wali Utama" Icon={Heart} warna="text-orange-600">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <Baris label="Nama Wali" value={parent} Icon={User} />
                            <Baris label="Pekerjaan" value={student.jobParent} Icon={Briefcase} />
                            <Baris label="Kontak Wali" value={student.parentPhone} Icon={Phone} />
                            <Baris label="Tingkat Kerawanan" value={student.riskLevel === 'HIGH' ? 'Risiko Tinggi' : student.riskLevel === 'MEDIUM' ? 'Risiko Sedang' : 'Risiko Rendah'} Icon={ShieldAlert} />
                        </div>
                    </Kartu>

                    {/* DOMISILI & LOKASI */}
                    <Kartu judul="Domisili & Lokasi (Home Visit)" Icon={MapPin} warna="text-emerald-600">
                        <div className="space-y-4">
                            <Baris label="Alamat" value={student.address} Icon={MapPin} />
                            {student.googleMapsLink && (
                                <a href={student.googleMapsLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-xs font-bold text-teal-700 bg-teal-50 border border-teal-200 px-3 py-2 rounded-lg hover:bg-teal-100">
                                    <ExternalLink size={14} /> Buka di Google Maps
                                </a>
                            )}
                            {student.locationPhotoUrl ? (
                                <img src={student.locationPhotoUrl} alt="Foto lokasi rumah" className="w-full max-h-72 object-cover rounded-xl border border-slate-200"
                                    onError={(e) => { e.currentTarget.replaceWith(Object.assign(document.createElement('p'), { className: 'text-xs text-slate-400 italic', textContent: 'Foto lokasi tidak dapat dimuat.' })); }} />
                            ) : (
                                <p className="flex items-center gap-2 text-xs text-slate-400 italic"><ImageIcon size={14} /> Belum ada foto lokasi rumah.</p>
                            )}
                        </div>
                    </Kartu>

                    {/* RIWAYAT (AKORDION) */}
                    <div className="space-y-3">
                        <Akordion judul="Pelanggaran" jumlah={pelanggaran.length} buka={bukaPelanggaran} onToggle={() => setBukaPelanggaran(v => !v)} Icon={AlertOctagon} warna="text-red-600">
                            {pelanggaran.length === 0 ? <p className="p-4 text-xs text-slate-400 italic">Belum ada catatan pelanggaran.</p>
                                : pelanggaran.map((p, i) => (
                                    <div key={i} className="px-4 py-3 flex items-start justify-between gap-3">
                                        <div className="min-w-0"><p className="text-sm font-semibold text-slate-800 break-words">{p.description || p.item || p.category || 'Pelanggaran'}</p><p className="text-[11px] text-slate-500 mt-0.5">{formatTanggal(p.date)}</p></div>
                                        <span className="shrink-0 text-xs font-black text-red-600 bg-red-50 px-2 py-0.5 rounded">-{p.value || p.point || 0}</span>
                                    </div>
                                ))}
                        </Akordion>
                        <Akordion judul="Prestasi" jumlah={prestasi.length} buka={bukaPrestasi} onToggle={() => setBukaPrestasi(v => !v)} Icon={Trophy} warna="text-emerald-600">
                            {prestasi.length === 0 ? <p className="p-4 text-xs text-slate-400 italic">Belum ada catatan prestasi.</p>
                                : prestasi.map((p, i) => (
                                    <div key={i} className="px-4 py-3 flex items-start justify-between gap-3">
                                        <div className="min-w-0"><p className="text-sm font-semibold text-slate-800 break-words">{p.description || p.item || p.category || 'Prestasi'}</p><p className="text-[11px] text-slate-500 mt-0.5">{formatTanggal(p.date)}</p></div>
                                        <span className="shrink-0 text-xs font-black text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded">+{p.value || p.point || 0}</span>
                                    </div>
                                ))}
                        </Akordion>
                        <Akordion judul="Bimbingan" jumlah={bimbingan.length} buka={bukaBimbingan} onToggle={() => setBukaBimbingan(v => !v)} Icon={BookOpen} warna="text-blue-600">
                            {bimbingan.length === 0 ? <p className="p-4 text-xs text-slate-400 italic">Belum ada catatan layanan.</p>
                                : bimbingan.map((j, i) => (
                                    <div key={i} className="px-4 py-3">
                                        <p className="text-sm font-semibold text-slate-800 break-words">{j.serviceType || 'Layanan'}</p>
                                        <p className="text-[11px] text-slate-500 mt-0.5">{formatTanggal(j.date)}{j.resultEval ? ` • ${j.resultEval}` : ''}</p>
                                    </div>
                                ))}
                        </Akordion>
                    </div>
                </div>
            </div>
        </div>,
        document.body
    );
};

export default StudentDetailModal;
