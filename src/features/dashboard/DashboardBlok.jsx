import React from 'react';
import { CalendarCheck, ShieldAlert, ChevronRight, Loader2, BarChart3, ClipboardCheck } from 'lucide-react';

const BADGE_STATUS = {
    lengkap: 'bg-emerald-100 text-emerald-800',
    sebagian: 'bg-amber-100 text-amber-800',
    belum: 'bg-slate-100 text-slate-500',
};
const LABEL_STATUS = { lengkap: 'Lengkap', sebagian: 'Sebagian', belum: 'Belum' };
const BADGE_TIPE = {
    sanksi: 'bg-red-50 text-red-700 border-red-200',
    poin: 'bg-orange-50 text-orange-700 border-orange-200',
    alpa: 'bg-violet-50 text-violet-700 border-violet-200',
};

const Kartu = ({ judul, Icon, aksi, children }) => (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5 md:p-6 flex flex-col">
        <div className="flex items-center justify-between gap-3 mb-4">
            <h3 className="font-bold text-slate-800 flex items-center gap-2">
                <Icon size={18} className="text-teal-700" /> {judul}
            </h3>
            {aksi}
        </div>
        {children}
    </div>
);

export function BlokHariIni({ ringkas, jurnalHariIni, loading, error, onKelas, onJurnal }) {
    const total = ringkas.reduce((a, r) => a + r.total, 0);
    const sudah = ringkas.reduce((a, r) => a + r.sudah, 0);
    return (
        <Kartu
            judul="Presensi & Layanan Hari Ini"
            Icon={CalendarCheck}
            aksi={<span className="text-xs font-bold text-slate-500">{sudah}/{total} siswa diabsen</span>}
        >
            {loading ? (
                <div className="py-8 flex items-center justify-center gap-2 text-sm text-slate-400"><Loader2 size={16} className="animate-spin" /> Memuat presensi...</div>
            ) : error ? (
                <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg p-3">Gagal memuat presensi: {error}</p>
            ) : ringkas.length === 0 ? (
                <p className="text-sm text-slate-400 py-6 text-center">Belum ada data siswa bimbingan.</p>
            ) : (
                <div className="space-y-2">
                    {ringkas.map((r) => (
                        <button key={r.kelas} type="button" onClick={() => onKelas(r.kelas)}
                            className="w-full flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-100 hover:border-teal-200 hover:bg-teal-50/40 transition-colors text-left">
                            <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                    <span className="font-bold text-slate-800">Kelas {r.kelas}</span>
                                    <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${BADGE_STATUS[r.status]}`}>{LABEL_STATUS[r.status]}</span>
                                </div>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    {r.sudah}/{r.total} diabsen • H {r.hadir} • T {r.terlambat} • A {r.alpa}
                                </p>
                            </div>
                            <ChevronRight size={16} className="text-slate-300 shrink-0" />
                        </button>
                    ))}
                </div>
            )}
            <button type="button" onClick={onJurnal}
                className="mt-4 w-full flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-slate-100 text-sm">
                <span className="text-slate-600">Jurnal layanan hari ini</span>
                <span className="font-black text-slate-800">{jurnalHariIni}</span>
            </button>
        </Kartu>
    );
}

export function BlokPerluTindakLanjut({ daftar, loading, onSiswa }) {
    return (
        <Kartu
            judul="Perlu Tindak Lanjut"
            Icon={ShieldAlert}
            aksi={<span className="text-xs font-bold text-slate-500">{daftar.length} siswa</span>}
        >
            {loading ? (
                <div className="py-8 flex items-center justify-center gap-2 text-sm text-slate-400"><Loader2 size={16} className="animate-spin" /> Memeriksa data...</div>
            ) : daftar.length === 0 ? (
                <p className="text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg p-4 text-center">Tidak ada siswa yang perlu pantauan saat ini.</p>
            ) : (
                <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                    {daftar.map((x) => (
                        <button key={x.student.id} type="button" onClick={() => onSiswa(x.student)}
                            className="w-full text-left p-3 rounded-xl border border-slate-100 hover:border-red-200 hover:bg-red-50/30 transition-colors">
                            <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-slate-800 text-sm truncate">{x.student.name}</span>
                                <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded shrink-0">{x.student.class || '-'}</span>
                            </div>
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                                {x.alasan.map((a, i) => (
                                    <span key={i} className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${BADGE_TIPE[a.tipe]}`}>{a.teks}</span>
                                ))}
                            </div>
                        </button>
                    ))}
                </div>
            )}
        </Kartu>
    );
}

const warnaBar = (persen) => (persen >= 90 ? 'bg-emerald-500' : persen >= 75 ? 'bg-amber-500' : 'bg-red-500');

export function BlokRekapBulan({ rekap, loading, error, labelBulan, onKelas, onLaporan }) {
    return (
        <Kartu
            judul={`Rekap ${labelBulan}`}
            Icon={BarChart3}
            aksi={rekap?.kehadiranRata !== null && rekap ? <span className="text-xs font-black text-teal-700">{rekap.kehadiranRata}% hadir</span> : null}
        >
            {loading ? (
                <div className="py-8 flex items-center justify-center gap-2 text-sm text-slate-400"><Loader2 size={16} className="animate-spin" /> Menghitung rekap...</div>
            ) : error ? (
                <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg p-3">Gagal memuat rekap: {error}</p>
            ) : !rekap ? null : (
                <div className="space-y-5">
                    <div className="grid grid-cols-3 gap-2">
                        <div className="p-3 rounded-xl bg-teal-50 border border-teal-100 text-center">
                            <div className="text-[10px] font-bold uppercase text-teal-700">Layanan</div>
                            <div className="text-xl font-black text-slate-800">{rekap.totalLayanan}</div>
                        </div>
                        <div className="p-3 rounded-xl bg-red-50 border border-red-100 text-center">
                            <div className="text-[10px] font-bold uppercase text-red-700">Pelanggaran</div>
                            <div className="text-xl font-black text-slate-800">{rekap.pelanggaran}</div>
                        </div>
                        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-100 text-center">
                            <div className="text-[10px] font-bold uppercase text-emerald-700">Prestasi</div>
                            <div className="text-xl font-black text-slate-800">{rekap.prestasi}</div>
                        </div>
                    </div>

                    {rekap.layanan.length > 0 && (
                        <div>
                            <p className="text-xs font-bold uppercase text-slate-500 mb-2">Layanan per jenis</p>
                            <div className="space-y-2">
                                {rekap.layanan.slice(0, 5).map((r) => (
                                    <div key={r.jenis}>
                                        <div className="flex justify-between text-xs text-slate-600 mb-0.5"><span className="truncate pr-2">{r.jenis}</span><span className="font-bold">{r.jumlah}</span></div>
                                        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                                            <div className="h-full bg-teal-600 rounded-full" style={{ width: `${(r.jumlah / rekap.totalLayanan) * 100}%` }} />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    <div>
                        <p className="text-xs font-bold uppercase text-slate-500 mb-2">Kehadiran per kelas</p>
                        {rekap.kehadiranKelas.length === 0 ? (
                            <p className="text-xs text-slate-400">Belum ada presensi bulan ini.</p>
                        ) : (
                            <div className="space-y-2">
                                {rekap.kehadiranKelas.map((r) => (
                                    <button key={r.kelas} type="button" onClick={() => onKelas(r.kelas)} className="w-full text-left group">
                                        <div className="flex justify-between text-xs text-slate-600 mb-0.5"><span>Kelas {r.kelas}</span><span className="font-bold">{r.persen}%</span></div>
                                        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                                            <div className={`h-full rounded-full ${warnaBar(r.persen)}`} style={{ width: `${r.persen}%` }} />
                                        </div>
                                    </button>
                                ))}
                            </div>
                        )}
                        {rekap.kelasBelum.length > 0 && (
                            <p className="mt-3 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2">
                                Belum ada presensi bulan ini untuk kelas: <b>{rekap.kelasBelum.join(', ')}</b>
                            </p>
                        )}
                    </div>

                    <button type="button" onClick={onLaporan} className="w-full text-sm font-bold text-teal-700 hover:bg-teal-50 rounded-xl p-2.5">
                        Buka Cetak Laporan →
                    </button>
                </div>
            )}
        </Kartu>
    );
}

export function BlokKelengkapan({ daftar, onSiswa }) {
    const totalMasalah = daftar.reduce((a, r) => a + r.jumlah, 0);
    return (
        <Kartu
            judul="Kelengkapan Administrasi"
            Icon={ClipboardCheck}
            aksi={<span className={`text-xs font-bold ${totalMasalah ? 'text-amber-700' : 'text-emerald-700'}`}>{totalMasalah ? `${totalMasalah} data kurang` : 'Lengkap'}</span>}
        >
            <div className="space-y-2">
                {daftar.map((r) => (
                    <button key={r.id} type="button" onClick={() => r.jumlah && onSiswa(r)} disabled={!r.jumlah}
                        className="w-full flex items-center justify-between p-3 rounded-xl border border-slate-100 enabled:hover:border-amber-200 enabled:hover:bg-amber-50/40 disabled:opacity-80 text-left">
                        <span className="text-sm text-slate-700">{r.label}</span>
                        {r.jumlah > 0 ? (
                            <span className="text-xs font-black text-amber-800 bg-amber-100 px-2 py-0.5 rounded">{r.jumlah} siswa</span>
                        ) : (
                            <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">Lengkap</span>
                        )}
                    </button>
                ))}
            </div>
            <p className="mt-3 text-[11px] text-slate-400">Klik baris yang masih kurang untuk membuka Data Siswa.</p>
        </Kartu>
    );
}

export function BlokTrenKehadiran({ tren, loading }) {
    const maks = 100;
    const rata = tren.length ? Math.round(tren.reduce((a, r) => a + r.persen, 0) / tren.length) : null;
    return (
        <Kartu
            judul="Tren Kehadiran 14 Hari"
            Icon={BarChart3}
            aksi={rata !== null ? <span className="text-xs font-black text-teal-700">Rata-rata {rata}%</span> : null}
        >
            {loading ? (
                <div className="py-8 flex items-center justify-center gap-2 text-sm text-slate-400"><Loader2 size={16} className="animate-spin" /> Memuat tren...</div>
            ) : tren.length === 0 ? (
                <p className="text-sm text-slate-400 py-6 text-center">Belum ada data presensi pada 14 hari terakhir.</p>
            ) : (
                <div className="flex items-end gap-2 h-48">
                    {tren.map((r) => {
                        const [, , d] = r.tanggal.split('-');
                        return (
                            <div key={r.tanggal} className="flex-1 min-w-0 flex flex-col items-center justify-end h-full" title={`${r.tanggal}: ${r.persen}% hadir • alpa ${r.alpa}`}>
                                <span className="text-[10px] font-bold text-slate-600 mb-1">{r.persen}%</span>
                                <div className={`w-full max-w-[28px] rounded-t-md ${warnaBar(r.persen)}`} style={{ height: `${Math.max(4, (r.persen / maks) * 100)}%` }} />
                                <span className="text-[10px] text-slate-400 mt-1">{d}</span>
                            </div>
                        );
                    })}
                </div>
            )}
            <p className="mt-3 text-[11px] text-slate-400">Hanya hari yang sudah diabsen yang ditampilkan. Hari libur dan non-efektif tidak ikut dihitung.</p>
        </Kartu>
    );
}
