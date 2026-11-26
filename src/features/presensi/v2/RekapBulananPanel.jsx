import React, { useEffect, useMemo, useState } from 'react';
import { Search, Printer, ChevronDown, ChevronUp, ChevronLeft, ChevronRight, Loader2, Users, User } from 'lucide-react';
import { ambilRekapRentang } from './presensiFirestoreService';
import { buatPdfRekapKelas, buatPdfRekapIndividu } from './cetakPresensi';

const persenHadir = (r) => (r.totalSesi ? Math.round((r.hitungHadir / r.totalSesi) * 100) : null);
import PengaturanCetakModal from './PengaturanCetakModal';
import PeriodeSelect from '../../../common/components/PeriodeSelect';
import { kunciPeriode, periodeDariKunci, rentangPeriode } from '../../../common/utils/periode';

const FILTER_LABEL = 'block text-[11px] font-bold text-slate-500 uppercase tracking-wide mb-1.5';
const FILTER_FIELD = 'w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-800 outline-none focus:border-teal-700 focus:bg-white';
const ROWS_OPTIONS = [10, 25, 50];
const LABEL_MASUK = { hadir: 'Hadir', terlambat: 'Terlambat', sakit: 'Sakit', izin: 'Izin', dispensasi: 'Dispensasi', alpa: 'Alpa' };
const LABEL_PULANG = { hadir: 'Hadir', bolos: 'Bolos', sakit: 'Sakit', izin: 'Izin', alpa: 'Alpa' };

const pad = (n) => String(n).padStart(2, '0');
const bulanDari = (ym) => {
  const [y, m] = ym.split('-').map(Number);
  const akhir = new Date(y, m, 0).getDate();
  return { dari: `${y}-${pad(m)}-01`, sampai: `${y}-${pad(m)}-${pad(akhir)}` };
};
const todayYM = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
};

function Kolom({ value, cls }) {
  return <td className={`px-1.5 sm:px-3 py-2.5 text-center font-bold ${cls}`}>{value}</td>;
}

export default function RekapBulananPanel({
  guruBkId,
  guruNama = 'Guru BK',
  settings = {},
  kelasList = [],
  students = [],
  hariLibur = [],
  sabtuEfektif = false,
  defaultPeriode,
  refreshToken = 0,
}) {
  const ymAwal = defaultPeriode || todayYM();
  const awal = bulanDari(ymAwal);

  const [tampilan, setTampilan] = useState('kelas'); // 'kelas' | 'individu'
  const [dari, setDari] = useState(awal.dari);
  const [sampai, setSampai] = useState(awal.sampai);
  const [kelasFilter, setKelasFilter] = useState('ALL');
  const [cari, setCari] = useState('');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [terbuka, setTerbuka] = useState(null);
  const [periodeKey, setPeriodeKey] = useState('');
  const kumpulanPeriode = useMemo(() => rows.flatMap(r => (r.harian || []).map(h => ({ date: h.tanggal }))), [rows]);
  const [modal, setModal] = useState(null); // { mode: 'kelas' } | { mode: 'individu', siswa }

  const rentangSalah = dari > sampai;

  useEffect(() => {
    if (!guruBkId || !dari || !sampai || rentangSalah) return undefined;
    let aktif = true;
    setLoading(true);
    setError(null);
    ambilRekapRentang({ guruBkId, dari, sampai })
      .then((data) => { if (aktif) setRows(data); })
      .catch((err) => { if (aktif) setError(err.message); })
      .finally(() => { if (aktif) setLoading(false); });
    return () => { aktif = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guruBkId, dari, sampai, refreshToken]);

  useEffect(() => { setPage(1); setTerbuka(null); }, [cari, kelasFilter, dari, sampai, perPage, tampilan]);

  // Rekap kelas: seluruh siswa per kelas (atau semua kelas)
  const rowsKelas = useMemo(
    () => rows.filter((r) => kelasFilter === 'ALL' || String(r.kelas || '') === kelasFilter),
    [rows, kelasFilter]
  );

  const totalPages = Math.max(1, Math.ceil(rowsKelas.length / perPage));
  const curPage = Math.min(page, totalPages);
  const pageItems = rowsKelas.slice((curPage - 1) * perPage, curPage * perPage);

  // Rekap individu: hasil pencarian nama, NISN, atau kelas
  const hasilCari = useMemo(() => {
    const q = cari.trim().toLowerCase();
    if (q.length < 2) return [];
    return rows
      .filter((r) =>
        `${r.namaSiswa || ''} ${r.kelas || ''} ${r.nisn || ''}`.toLowerCase().includes(q)
      )
      .slice(0, 10);
  }, [rows, cari]);

  // Pop-up pengaturan cetak: tab dibuka lebih dulu agar tidak diblokir browser, lalu PDF diisi.
  const jenisKelamin = useMemo(() => {
    const m = {};
    students.forEach((st) => { m[st.id] = st.jenisKelamin || st.jenis_kelamin || st.gender || ''; });
    return m;
  }, [students]);

  const konfirmasiCetak = async (opsi) => {
    const aktif = modal;
    setModal(null);
    if (!aktif) return;
    const tab = window.open('', '_blank');
    try {
      const { doc } = aktif.mode === 'kelas'
        ? await buatPdfRekapKelas({
            rows: rowsKelas, dari, sampai, kelas: kelasFilter, opsi, settings, guruNama,
            hariLibur, sabtuEfektif, jenisKelamin,
          })
        : await buatPdfRekapIndividu({
            siswa: aktif.siswa, dari, sampai, opsi, settings, guruNama, hariLibur, sabtuEfektif,
          });
      const url = doc.output('bloburl');
      if (tab) tab.location.href = url;
      else window.open(url, '_blank');
    } catch (err) {
      if (tab) tab.close();
      window.alert(`Gagal membuat PDF: ${err.message}`);
    }
  };

  const judulModal = modal?.mode === 'kelas' ? 'Cetak Rekap Kelas' : 'Cetak Rekap Individu';
  const subModal = modal?.mode === 'kelas'
    ? `${kelasFilter === 'ALL' ? 'Seluruh kelas' : 'Kelas ' + kelasFilter} • ${rowsKelas.length} siswa`
    : `${modal?.siswa?.namaSiswa || ''} • ${modal?.siswa?.kelas || ''}`;

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* PILIH TAMPILAN */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-1.5 grid grid-cols-2 gap-1">
        {[
          { id: 'kelas', label: 'Rekap Kelas', Icon: Users },
          { id: 'individu', label: 'Rekap Individu', Icon: User },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTampilan(t.id)}
            className={`flex items-center justify-center gap-2 h-10 rounded-xl text-xs sm:text-sm font-bold transition-colors ${
              tampilan === t.id ? 'bg-gradient-to-r from-teal-700 to-cyan-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'
            }`}
          >
            <t.Icon size={16} /> {t.label}
          </button>
        ))}
      </div>

      {/* FILTER (desktop: 12 kolom sejajar; mobile: 2 kolom rapi) */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-3 sm:p-4">
        <div className="grid grid-cols-2 md:grid-cols-12 gap-x-3 gap-y-3 md:gap-x-4 items-end">
          {tampilan === 'individu' && (
            <div className="col-span-2 md:col-span-12">
              <p className={FILTER_LABEL}>Cari siswa</p>
              <div className="relative">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  type="search"
                  value={cari}
                  onChange={(e) => setCari(e.target.value)}
                  placeholder="Ketik nama, kelas, atau NISN (min. 2 huruf)"
                  className={`${FILTER_FIELD} pl-9`}
                />
              </div>
            </div>
          )}

          <div className="col-span-2 md:col-span-3">
            <p className={FILTER_LABEL}>Periode</p>
            <PeriodeSelect
              value={periodeKey}
              className="w-full"
              kumpulan={kumpulanPeriode}
              onChange={(p) => {
                setPeriodeKey(kunciPeriode(p));
                const r = rentangPeriode(p);
                if (r) { setDari(r.dari); setSampai(r.sampai); }
              }}
            />
          </div>

          {tampilan === 'kelas' && (
            <div className="col-span-2 md:col-span-3">
              <p className={FILTER_LABEL}>Kelas</p>
              <select value={kelasFilter} onChange={(e) => setKelasFilter(e.target.value)} className={FILTER_FIELD}>
                <option value="ALL">Semua Kelas</option>
                {kelasList.map((k) => <option key={k} value={k}>Kelas {k}</option>)}
              </select>
            </div>
          )}

          <div className={tampilan === 'kelas' ? 'col-span-1 md:col-span-3' : 'col-span-1 md:col-span-4'}>
            <p className={FILTER_LABEL}>Dari</p>
            <input type="date" value={dari} onChange={(e) => setDari(e.target.value)} className={FILTER_FIELD} />
          </div>
          <div className={tampilan === 'kelas' ? 'col-span-1 md:col-span-3' : 'col-span-1 md:col-span-4'}>
            <p className={FILTER_LABEL}>Sampai</p>
            <input type="date" value={sampai} onChange={(e) => setSampai(e.target.value)} className={FILTER_FIELD} />
          </div>
        </div>
      </div>

      {rentangSalah && (
        <div className="p-4 text-center text-amber-700 text-sm bg-amber-50 border border-amber-200 rounded-xl">
          Tanggal &quot;Dari&quot; harus sebelum &quot;Sampai&quot;.
        </div>
      )}

      {/* REKAP KELAS */}
      {tampilan === 'kelas' && !rentangSalah && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="px-3 py-2.5 sm:px-4 sm:py-3 border-b border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-600">
              <b>Keterangan:</b> H = Hadir, T = Terlambat, S = Sakit, I = Izin, A = Alpa, B = Bolos. Dihitung per sesi.
            </p>
            <button
              type="button"
              onClick={() => setModal({ mode: 'kelas' })}
              disabled={!rowsKelas.length}
              className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-teal-700 to-cyan-600 text-white text-xs font-bold shadow-md active:scale-95 disabled:opacity-40 flex items-center gap-1.5"
            >
              <Printer size={14} /> Cetak Rekap Kelas
            </button>
          </div>

          <div className="overflow-x-auto">
            {loading ? (
              <div className="p-10 text-center text-slate-400 text-sm flex items-center justify-center gap-2">
                <Loader2 size={16} className="animate-spin" /> Memuat data...
              </div>
            ) : error ? (
              <div className="p-6 bg-red-50 text-red-600 font-bold text-sm">Gagal memuat: {error}</div>
            ) : !rowsKelas.length ? (
              <div className="p-10 text-center text-slate-400 text-sm">Belum ada absensi pada rentang ini.</div>
            ) : (
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-slate-50 text-[10px] sm:text-xs font-bold text-slate-500 uppercase">
                  <tr>
                    <th className="px-2 sm:px-4 py-2.5">No</th>
                    <th className="px-2 sm:px-4 py-2.5">Nama</th>
                    <th className="px-1.5 sm:px-3 py-2.5 text-center">H</th>
                    <th className="px-1.5 sm:px-3 py-2.5 text-center">T</th>
                    <th className="px-1.5 sm:px-3 py-2.5 text-center">S</th>
                    <th className="px-1.5 sm:px-3 py-2.5 text-center">I</th>
                    <th className="px-1.5 sm:px-3 py-2.5 text-center">A</th>
                    <th className="px-1.5 sm:px-3 py-2.5 text-center">B</th>
                    <th className="px-1.5 sm:px-3 py-2.5 text-center">Kehadiran</th>
                  </tr>
                </thead>
                <tbody>
                  {pageItems.map((r, i) => {
                    const no = (curPage - 1) * perPage + i + 1;
                    const buka = terbuka === r.studentId;
                    const pct = persenHadir(r);
                    return (
                      <React.Fragment key={r.studentId}>
                        <tr className="border-t border-slate-100 hover:bg-slate-50 cursor-pointer" onClick={() => setTerbuka(buka ? null : r.studentId)}>
                          <td className="px-2 sm:px-4 py-2.5 text-center font-bold text-slate-400">{no}</td>
                          <td className="px-2 sm:px-4 py-2.5">
                            <div className="font-bold text-slate-800 break-words">{r.namaSiswa || '-'}</div>
                            <div className="text-[10px] sm:text-xs text-slate-500">Kelas {r.kelas || '-'}</div>
                          </td>
                          <Kolom value={r.hadir} cls="text-emerald-700" />
                          <Kolom value={r.terlambat} cls="text-amber-700" />
                          <Kolom value={r.sakit} cls="text-sky-700" />
                          <Kolom value={r.izin} cls="text-violet-700" />
                          <Kolom value={r.alpa} cls="text-red-700" />
                          <Kolom value={r.bolos} cls="text-orange-700" />
                          <td className="px-1.5 sm:px-3 py-2.5 text-center font-bold text-teal-700">
                            {pct === null ? '-' : `${pct}%`}
                            <span className="ml-1 inline-block align-middle text-slate-400">{buka ? <ChevronUp size={14} /> : <ChevronDown size={14} />}</span>
                          </td>
                        </tr>
                        {buka && (
                          <tr className="bg-slate-50/60">
                            <td colSpan={9} className="px-3 sm:px-6 py-3">
                              <DetailHarian harian={r.harian} />
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {!loading && !rentangSalah && rowsKelas.length > 0 && (
            <Paginasi
              curPage={curPage}
              totalPages={totalPages}
              perPage={perPage}
              setPage={setPage}
              setPerPage={setPerPage}
            />
          )}
        </div>
      )}

      {/* REKAP INDIVIDU */}
      {tampilan === 'individu' && !rentangSalah && (
        <div className="space-y-2.5">
          {cari.trim().length < 2 ? (
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-10 text-center text-sm text-slate-400">
              Ketik minimal 2 huruf nama, kelas, atau NISN siswa untuk mulai mencari.
            </div>
          ) : loading ? (
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-10 text-center text-slate-400 text-sm flex items-center justify-center gap-2">
              <Loader2 size={16} className="animate-spin" /> Memuat data...
            </div>
          ) : !hasilCari.length ? (
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-10 text-center text-sm text-slate-400">
              Siswa dengan kata kunci <b>&quot;{cari}&quot;</b> tidak ditemukan pada rentang ini.
            </div>
          ) : (
            hasilCari.map((r) => {
              const pct = persenHadir(r);
              return (
                <div key={r.studentId} className="bg-white rounded-xl border border-slate-200 hover:border-teal-200 shadow-sm p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center flex-wrap gap-2">
                      <p className="font-bold text-sm text-slate-800 truncate">{r.namaSiswa || '-'}</p>
                      <span className="bg-teal-50 text-teal-700 px-2 py-0.5 rounded text-[10px] uppercase font-black border border-teal-100">{r.kelas || '-'}</span>
                      <span className="bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded text-[10px] font-bold border border-emerald-100">Kehadiran {pct === null ? '-' : pct + '%'}</span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">
                      NISN {r.nisn || '-'} • {r.totalSesi} sesi tercatat (H:{r.hadir}, T:{r.terlambat}, S:{r.sakit}, I:{r.izin}, A:{r.alpa}, B:{r.bolos})
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setModal({ mode: 'individu', siswa: r })}
                    className="shrink-0 h-10 px-4 rounded-lg bg-gradient-to-r from-teal-700 to-cyan-600 text-white text-xs font-bold flex items-center justify-center gap-2 active:scale-95"
                  >
                    <Printer size={14} /> Cetak Rekapan
                  </button>
                </div>
              );
            })
          )}
        </div>
      )}

      <PengaturanCetakModal
        isOpen={!!modal}
        onClose={() => setModal(null)}
        judul={judulModal}
        sub={subModal}
        defaultTempat={settings?.city || ''}
        onCetak={(opsi) => { konfirmasiCetak(opsi); }}
      />
    </div>
  );
}

function DetailHarian({ harian = [] }) {
  if (!harian.length) return <p className="text-xs text-slate-400">Tidak ada catatan harian.</p>;
  return (
    <table className="w-full text-[11px] sm:text-xs">
      <thead className="text-slate-500 uppercase font-bold">
        <tr>
          <th className="text-left py-1.5">Tanggal</th>
          <th className="text-left py-1.5">Sesi 1 (Masuk)</th>
          <th className="text-left py-1.5">Sesi 2 (Pulang)</th>
        </tr>
      </thead>
      <tbody>
        {harian.map((h) => (
          <tr key={h.tanggal} className="border-t border-slate-200/70">
            <td className="py-1.5 font-semibold text-slate-700">{h.tanggal}</td>
            <td className="py-1.5">{LABEL_MASUK[h.masuk] || '-'}{h.waktuMasuk ? ` (${h.waktuMasuk})` : ''}</td>
            <td className="py-1.5">{LABEL_PULANG[h.pulang] || '-'}{h.waktuPulang ? ` (${h.waktuPulang})` : ''}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Paginasi({ curPage, totalPages, perPage, setPage, setPerPage }) {
  return (
    <div className="bg-slate-50 px-3 py-2.5 sm:px-6 sm:py-3 border-t border-slate-200 flex items-center justify-between gap-2 text-xs">
      <div className="flex items-center gap-2">
        <span className="text-slate-500 font-semibold">Baris:</span>
        <select value={perPage} onChange={(e) => setPerPage(Number(e.target.value))} className="px-2 py-1 rounded-md border border-slate-300 bg-white font-bold">
          {ROWS_OPTIONS.map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
      </div>
      <div className="flex items-center gap-2">
        <button type="button" disabled={curPage <= 1} onClick={() => setPage(curPage - 1)} className="w-8 h-8 rounded-lg bg-white border border-slate-300 flex items-center justify-center disabled:opacity-40">
          <ChevronLeft size={14} />
        </button>
        <span className="font-bold text-slate-700">{curPage} / {totalPages}</span>
        <button type="button" disabled={curPage >= totalPages} onClick={() => setPage(curPage + 1)} className="w-8 h-8 rounded-lg bg-white border border-slate-300 flex items-center justify-center disabled:opacity-40">
          <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
}
