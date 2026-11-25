import React, { useEffect, useMemo, useRef, useState } from 'react';
import { IdCard, ArrowLeft, Users, Printer, AlertTriangle, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { TEMA, LATAR, DEFAULT_OPSI, buatDepan, buatBelakang, buatPdf } from './kartuCanvas';
import { pengaturanDariSettings } from './cetakPresensi';

// UI/UX dan skala mengikuti SAGULI (modals/cardPreview.js & barcode/index.js)
const ROWS_OPTIONS = [10, 25, 50];
const OPSI_KEY = (guruId) => `kartuAbsensi.opsi.${guruId}`;

function loadOpsi(guruId) {
  try {
    const s = JSON.parse(localStorage.getItem(OPSI_KEY(guruId)));
    if (s && TEMA[s.tema] && LATAR.some((l) => l.id === s.latar)) return s;
  } catch (e) { /* abaikan */ }
  return { ...DEFAULT_OPSI };
}

function saveOpsi(guruId, opsi) {
  try { localStorage.setItem(OPSI_KEY(guruId), JSON.stringify(opsi)); } catch (e) { /* abaikan */ }
}

export default function KartuQrPanel({
  students = [],
  guruNama = 'Guru BK',
  settings = {},
  guruId = 'default',
}) {
  const [view, setView] = useState('pilih');
  const [selectedIds, setSelectedIds] = useState([]);
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [opsi, setOpsi] = useState(() => loadOpsi(guruId));
  const [kartuCache, setKartuCache] = useState({});   // key siswa|tema|latar -> { depan }
  const [belakangCache, setBelakangCache] = useState({}); // key tema|latar -> belakang
  const [status, setStatus] = useState('');
  const [cetakBusy, setCetakBusy] = useState(false);
  const batalRef = useRef(0);

  const urut = useMemo(
    () => [...students].sort((a, b) => String(a.name || a.nama || '').localeCompare(String(b.name || b.nama || ''))),
    [students]
  );
  const totalPages = Math.max(1, Math.ceil(urut.length / rowsPerPage));
  const curPage = Math.min(Math.max(1, page), totalPages);
  const startIdx = (curPage - 1) * rowsPerPage;
  const pageItems = urut.slice(startIdx, startIdx + rowsPerPage);
  useEffect(() => { setPage(1); }, [rowsPerPage]);

  const kartuTerpilih = useMemo(() => urut.filter((s) => selectedIds.includes(s.id)), [urut, selectedIds]);
  const pengaturan = useMemo(() => pengaturanDariSettings(settings, guruNama), [settings, guruNama]);
  const belakangKey = `${opsi.tema}|${opsi.latar}`;

  const toggle = (id) =>
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const togglePageAll = () => {
    const bisa = pageItems.filter((s) => String(s.nisn || '').trim()).map((s) => s.id);
    const semua = bisa.length > 0 && bisa.every((id) => selectedIds.includes(id));
    setSelectedIds((prev) => (semua ? prev.filter((id) => !bisa.includes(id)) : Array.from(new Set([...prev, ...bisa]))));
  };

  const pilihOpsi = (patch) => {
    const next = { ...opsi, ...patch };
    setOpsi(next);
    saveOpsi(guruId, next);
  };

  // Menyiapkan gambar kartu untuk tema dan latar yang dipilih
  useEffect(() => {
    if (view !== 'cetak') return undefined;
    const token = ++batalRef.current;
    let aktif = true;

    (async () => {
      const kartuTodo = kartuTerpilih.filter((s) => !kartuCache[`${s.id}|${belakangKey}`]);
      const perluBelakang = !belakangCache[belakangKey];
      const total = kartuTodo.length + (perluBelakang ? 1 : 0);
      if (total === 0) { setStatus(''); return; }

      let n = 0;
      const ubahStatus = () => { n++; setStatus(`Menyiapkan kartu ${n} dari ${total}...`); };

      let belakang = belakangCache[belakangKey];
      if (perluBelakang) {
        belakang = await buatBelakang(pengaturan, opsi);
        if (!aktif || token !== batalRef.current) return;
        setBelakangCache((c) => ({ ...c, [belakangKey]: belakang }));
        ubahStatus();
      }

      for (const s of kartuTodo) {
        const depan = await buatDepan(s, pengaturan, guruNama, opsi);
        if (!aktif || token !== batalRef.current) return;
        setKartuCache((c) => ({ ...c, [`${s.id}|${belakangKey}`]: { depan } }));
        ubahStatus();
      }
      if (aktif && token === batalRef.current) setStatus('');
    })().catch((err) => { if (aktif) setStatus(`Gagal membuat kartu: ${err.message}`); });

    return () => { aktif = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, selectedIds, opsi.tema, opsi.latar, students, settings]);

  const cetakPdf = async () => {
    if (!kartuTerpilih.length || cetakBusy) return;
    const tab = window.open('', '_blank');
    setCetakBusy(true);
    try {
      const daftar = kartuTerpilih.map((s) => ({
        depan: kartuCache[`${s.id}|${belakangKey}`]?.depan,
        belakang: belakangCache[belakangKey],
      }));
      if (daftar.some((k) => !k.depan || !k.belakang)) {
        throw new Error('Kartu belum selesai disiapkan. Tunggu sebentar lalu coba lagi.');
      }
      const doc = buatPdf(daftar);
      const url = doc.output('bloburl');
      if (tab) tab.location.href = url; else window.open(url, '_blank');
    } catch (err) {
      if (tab) tab.close();
      window.alert(`Gagal mencetak PDF: ${err.message}`);
    } finally {
      setCetakBusy(false);
    }
  };

  // ---------- HALAMAN CETAK / PRATINJAU ----------
  if (view === 'cetak') {
    const tema = TEMA[opsi.tema] || TEMA.merah;
    const tanpaNisn = kartuTerpilih.filter((s) => !String(s.nisn || '').trim()).length;
    const belakang = belakangCache[belakangKey];

    return (
      <div className="max-w-5xl mx-auto space-y-4 pb-10">
        <div className="sticky -top-4 md:-top-8 z-30 -mt-4 md:-mt-8 pt-4 md:pt-6 pb-2 bg-slate-100 print:hidden">
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 px-4 py-3.5 sm:px-6 sm:py-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button type="button" onClick={() => setView('pilih')} title="Kembali ke Pilih Siswa"
                className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 active:scale-95">
                <ArrowLeft size={16} />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-base sm:text-xl font-black text-slate-800 truncate">Kartu Presensi Siswa</h2>
                  <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-teal-50 text-teal-700 border border-teal-200 shrink-0">
                    {kartuTerpilih.length} Kartu
                  </span>
                </div>
                <p className="text-xs text-slate-500 truncate">{settings?.name || 'Sekolah'}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 ml-auto">
              <button type="button" onClick={() => setView('pilih')}
                className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-bold flex items-center gap-1.5 active:scale-95">
                <Users size={16} /> <span className="hidden sm:inline">Pilih Siswa</span>
              </button>
              <button type="button" onClick={cetakPdf} disabled={cetakBusy || !!status}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-teal-700 to-cyan-600 text-white text-xs sm:text-sm font-bold shadow-md active:scale-95 disabled:opacity-60 flex items-center gap-1.5">
                {cetakBusy ? <Loader2 size={16} className="animate-spin" /> : <Printer size={16} />}
                <span>Cetak PDF Semua Kartu</span>
              </button>
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm space-y-4 print:hidden">
          <div>
            <p className="text-[11px] font-black text-slate-500 uppercase tracking-wider mb-2">Pilih Tema Warna Kartu</p>
            <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
              {Object.entries(TEMA).map(([id, t]) => (
                <button key={id} type="button" title={t.nama} onClick={() => pilihOpsi({ tema: id })}
                  className={`flex flex-col items-center gap-1 p-1.5 rounded-xl border-2 active:scale-95 transition-all ${opsi.tema === id ? 'border-slate-800 bg-slate-50' : 'border-transparent hover:bg-slate-50'}`}>
                  <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-full shadow-inner" style={{ background: t.utama, boxShadow: `inset 0 0 0 3px ${t.aksen}` }} />
                  <span className="text-[10px] font-bold text-slate-600 leading-tight text-center">{t.nama}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="pt-3 border-t border-slate-100">
            <p className="text-[11px] font-black text-slate-500 uppercase tracking-wider mb-2">Pilih Corak Latar Kartu</p>
            <div className="flex flex-wrap gap-1.5">
              {LATAR.map((l) => (
                <button key={l.id} type="button" onClick={() => pilihOpsi({ latar: l.id })}
                  className={`px-3 py-1.5 rounded-xl border-2 text-xs font-bold active:scale-95 transition-all ${opsi.latar === l.id ? 'border-slate-800 bg-slate-800 text-white' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}>
                  {l.nama}
                </button>
              ))}
            </div>
          </div>
        </div>

        {status && (
          <div className="text-xs font-bold text-teal-800 bg-teal-50 border border-teal-200 rounded-xl p-3 flex items-center gap-2 print:hidden">
            <Loader2 size={14} className="animate-spin" /> {status}
          </div>
        )}
        {tanpaNisn > 0 && (
          <div className="text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-center gap-2 print:hidden">
            <AlertTriangle size={16} className="text-amber-600 shrink-0" />
            <span>{tanpaNisn} siswa belum memiliki NISN sehingga kode QR tidak dapat dibuat.</span>
          </div>
        )}

        {/* PRATINJAU: sisi depan dan belakang per siswa, sama dengan SAGULI */}
        <div className="space-y-3">
          {kartuTerpilih.map((s) => {
            const depan = kartuCache[`${s.id}|${belakangKey}`]?.depan;
            return (
              <div key={s.id} className="bg-white border border-slate-200 rounded-2xl p-3 sm:p-4 shadow-sm">
                <div className="flex items-center justify-between gap-2 pb-2 mb-3 border-b border-slate-100">
                  <div className="min-w-0">
                    <p className="text-sm font-black text-slate-800 truncate">{s.name || s.nama || 'Tanpa Nama'}</p>
                    <p className="text-[11px] text-slate-500">Kelas {s.class || s.kelas || '-'} &bull; NISN {s.nisn || '-'}</p>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Sisi Depan</p>
                    {depan ? <img src={depan} alt="Sisi depan" className="w-full rounded-lg border border-slate-200" />
                      : <div className="aspect-[640/380] rounded-lg bg-slate-100 flex items-center justify-center text-xs text-slate-400">Menyiapkan...</div>}
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Sisi Belakang</p>
                    {belakang ? <img src={belakang} alt="Sisi belakang" className="w-full rounded-lg border border-slate-200" />
                      : <div className="aspect-[640/380] rounded-lg bg-slate-100 flex items-center justify-center text-xs text-slate-400">Menyiapkan...</div>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ---------- HALAMAN PILIH SISWA ----------
  return (
    <div className="space-y-3 sm:space-y-4">
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
        <div className="flex-1 text-xs sm:text-sm text-slate-600">
          Pilih siswa, lalu klik <b>Buat Kartu</b>. Setiap kartu memiliki sisi depan (identitas dan QR NISN) dan sisi belakang (sekolah dan pejabat).
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={togglePageAll}
            className="flex-1 sm:flex-none px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-bold active:scale-95">
            Pilih Semua Halaman Ini
          </button>
          <button type="button"
            onClick={() => {
              if (!kartuTerpilih.length) { window.alert('Pilih minimal satu siswa untuk dibuatkan Kartu Presensi Siswa.'); return; }
              setView('cetak');
            }}
            className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-gradient-to-r from-teal-700 to-cyan-600 text-white text-xs sm:text-sm font-bold shadow-md active:scale-95 flex items-center justify-center gap-1.5">
            <IdCard size={16} /> Buat Kartu
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        {pageItems.length === 0 ? (
          <div className="p-10 text-center text-slate-400 text-sm">Belum ada data siswa.</div>
        ) : pageItems.map((s, i) => {
          const adaNisn = !!String(s.nisn || '').trim();
          const cek = selectedIds.includes(s.id);
          return (
            <label key={s.id} className={`flex items-center gap-3 px-3 py-2.5 sm:p-3 border-b border-slate-100 ${adaNisn ? 'cursor-pointer hover:bg-slate-50' : 'opacity-60'}`}>
              <input type="checkbox" checked={cek} disabled={!adaNisn} onChange={() => toggle(s.id)} className="w-5 h-5 accent-teal-700 shrink-0" />
              <span className="text-xs font-bold text-slate-400 w-6 text-right shrink-0">{startIdx + i + 1}.</span>
              <div className="flex-1 min-w-0">
                <div className="font-bold text-slate-800 text-sm break-words">{s.name || s.nama || 'Tanpa Nama'}</div>
                <div className="text-[11px] sm:text-xs text-slate-500">
                  {s.class || s.kelas || '-'} &bull; NISN {s.nisn || '-'}
                  {!adaNisn && <span className="text-amber-700"> (belum ada NISN)</span>}
                </div>
              </div>
            </label>
          );
        })}

        <div className="bg-slate-50 px-3 py-2.5 sm:px-6 sm:py-3 border-t border-slate-200 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-slate-500 font-semibold">Baris:</span>
            <select value={rowsPerPage} onChange={(e) => setRowsPerPage(Number(e.target.value))} className="px-2 py-1 rounded-md border border-slate-300 bg-white font-bold">
              {ROWS_OPTIONS.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" disabled={curPage <= 1} onClick={() => setPage(curPage - 1)} className="w-8 h-8 rounded-lg bg-white border border-slate-300 flex items-center justify-center disabled:opacity-40"><ChevronLeft size={14} /></button>
            <span className="font-bold text-slate-700">{curPage} / {totalPages}</span>
            <button type="button" disabled={curPage >= totalPages} onClick={() => setPage(curPage + 1)} className="w-8 h-8 rounded-lg bg-white border border-slate-300 flex items-center justify-center disabled:opacity-40"><ChevronRight size={14} /></button>
          </div>
        </div>
      </div>
    </div>
  );
}
