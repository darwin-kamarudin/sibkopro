import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { X, Camera, RotateCcw } from 'lucide-react';

// ==========================================
// Modal Scan QR Presensi (UI/UX mengikuti SAGULI modals/scan.js)
// Pencatatan dan pengecekan duplikat dilakukan oleh halaman (onScanNisn).
// ==========================================

const STATUS_LABEL = {
  hadir: 'Hadir', terlambat: 'Terlambat', sakit: 'Sakit', izin: 'Izin',
  dispensasi: 'Dispensasi', alpa: 'Alpa', bolos: 'Bolos',
};
const STATUS_BADGE = {
  hadir: 'bg-emerald-100 text-emerald-800',
  terlambat: 'bg-amber-100 text-amber-800',
  sakit: 'bg-sky-100 text-sky-800',
  izin: 'bg-violet-100 text-violet-800',
  dispensasi: 'bg-indigo-100 text-indigo-800',
  alpa: 'bg-red-100 text-teal-700',
  bolos: 'bg-orange-100 text-orange-800',
};
const TONE = {
  hijau: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  kuning: 'text-amber-800 bg-amber-50 border-amber-200',
  merah: 'text-teal-700 bg-red-50 border-red-200',
};

const tunggu = (ms) => new Promise((r) => setTimeout(r, ms));

// SFX (Web Audio API), tanpa file audio
let audioCtx = null;
function playSound(type) {
  try {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audioCtx = new AC();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    const now = audioCtx.currentTime;

    if (type === 'berhasil') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.setValueAtTime(1108.73, now + 0.1);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.5, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
      osc.start(now);
      osc.stop(now + 0.3);
    } else if (type === 'sudah') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.setValueAtTime(349.23, now + 0.15);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.3, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.35);
      osc.start(now);
      osc.stop(now + 0.35);
    } else if (type === 'gagal') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(150, now);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.4, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
      osc.start(now);
      osc.stop(now + 0.4);
    }
  } catch {
    // Abaikan jika audio diblokir browser
  }
}

function teksError(err) {
  if (err === null || err === undefined) return '';
  if (typeof err === 'string') return err;
  if (err.message) return String(err.message);
  if (err.name) return String(err.name);
  try { return JSON.stringify(err); } catch { return String(err); }
}

function jelaskanError(err, penyebabIzin) {
  const teks = teksError(err || penyebabIzin);
  const detail = teks ? ` Detail: ${teks.slice(0, 160)}` : ' Detail: browser tidak memberi keterangan.';
  if (/NotAllowedError|Permission|denied|izin/i.test(teks)) {
    return 'Izin kamera ditolak. Klik ikon gembok di alamat browser, izinkan kamera untuk situs ini, lalu tekan "Coba Lagi Kamera".' + detail;
  }
  if (/NotFoundError|Requested device not found|no camera|tidak ada kamera/i.test(teks)) {
    return 'Kamera yang dipilih tidak bisa dipakai. Coba pilih kamera lain di daftar, atau ketik NISN manual.' + detail;
  }
  if (/NotReadableError|in use|sedang dipakai|Could not start video source/i.test(teks)) {
    return 'Kamera sedang dipakai aplikasi lain. Tutup aplikasi lain yang memakai kamera, lalu tekan "Coba Lagi Kamera".' + detail;
  }
  if (/AbortError/i.test(teks)) {
    return 'Kamera terhenti sebelum siap. Tekan "Coba Lagi Kamera". Di iPhone, buka lewat Safari dengan alamat https://.' + detail;
  }
  if (/OverconstrainedError/i.test(teks)) {
    return 'Kamera yang dipilih tidak mendukung pengaturan yang diminta. Coba pilih kamera lain di daftar.' + detail;
  }
  return 'Kamera tidak bisa dibuka.' + detail + ' Tekan "Coba Lagi Kamera", pilih kamera lain, atau ketik NISN manual.';
}

function namaKameraRapi(labelAsli, urutan) {
  const teks = String(labelAsli || '');
  if (/back|rear|environment|belakang/i.test(teks)) return 'Kamera Belakang';
  if (/front|user|depan/i.test(teks)) return 'Kamera Depan';
  return `Kamera ${urutan + 1}`;
}

function jamSekarang() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

// Mengubah hasil prosesScanNisn menjadi tampilan hasil SAGULI
function petakanHasil(res) {
  if (!res?.ok) {
    return { tone: 'merah', pesan: res?.message || 'Gagal mencatat presensi.' };
  }
  const label = STATUS_LABEL[res.status] || res.status || '';
  if (res.alreadyRecorded) {
    return { tone: 'kuning', sudah_absen: true, pesan: `${res.studentName} sudah tercatat hari ini.` };
  }
  const bagian = res.aksi === 'pulang' ? 'pulang' : 'masuk';
  return { tone: 'hijau', pesan: `${res.studentName} tercatat ${bagian}: ${label}` };
}

export default function ScanQrModal({ isOpen, onClose, tanggal, onScanNisn, disabled = false }) {
  const readerRef = useRef(null);
  const scannerRef = useRef(null);
  const lastRef = useRef({ code: '', at: 0 });
  const busyRef = useRef(false);
  const onScanRef = useRef(onScanNisn);
  const disabledRef = useRef(disabled);
  const kameraDipilihRef = useRef('');
  const penyebabIzinRef = useRef(null);
  const mulaiTokenRef = useRef(0);

  const [hasil, setHasil] = useState(null);
  const [pesanKamera, setPesanKamera] = useState({ teks: '', cls: 'text-slate-600' });
  const [daftarKamera, setDaftarKamera] = useState([]);
  const [kameraDipilih, setKameraDipilih] = useState('');
  const [kameraAktif, setKameraAktif] = useState(false);
  const [riwayat, setRiwayat] = useState([]);
  const [manual, setManual] = useState('');
  const [menyimpan, setMenyimpan] = useState(false);

  onScanRef.current = onScanNisn;
  disabledRef.current = disabled;

  const setMsg = (teks, cls = 'text-slate-600') => setPesanKamera({ teks, cls });

  const hentikanKamera = async () => {
    const sc = scannerRef.current;
    if (sc) {
      try { if (sc.isScanning) await sc.stop(); } catch { /* abaikan */ }
      try { sc.clear(); } catch { /* abaikan */ }
      scannerRef.current = null;
    }
    setKameraAktif(false);
  };

  const cobaMulai = async (id) => {
    await hentikanKamera();
    const el = readerRef.current;
    if (!el) return { ok: false, err: 'Elemen kamera tidak ditemukan.' };
    el.innerHTML = '';

    const konfig = {
      fps: 10,
      qrbox: { width: 240, height: 240 },
      formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
    };

    for (let percobaan = 1; percobaan <= 2; percobaan++) {
      try {
        const sc = new Html5Qrcode(el.id);
        scannerRef.current = sc;
        await sc.start(id, konfig, onDecoded, () => {});
        setKameraAktif(true);
        return { ok: true };
      } catch (err) {
        await hentikanKamera();
        if (/AbortError/i.test(teksError(err)) && percobaan === 1) {
          await tunggu(700);
          continue;
        }
        return { ok: false, err };
      }
    }
    return { ok: false, err: 'Kamera tidak bisa dibuka.' };
  };

  const jalankanKamera = async () => {
    const token = ++mulaiTokenRef.current;
    setMsg('Menyalakan kamera...');

    if (!window.isSecureContext) {
      setMsg('Kamera hanya bisa dipakai lewat halaman aman (HTTPS atau localhost). Buka aplikasi melalui alamat https://.', 'text-red-600 font-bold');
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setMsg('Browser ini tidak mendukung akses kamera. Coba Chrome atau Edge terbaru.', 'text-red-600 font-bold');
      return;
    }

    await hentikanKamera();
    await tunggu(400);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      stream.getTracks().forEach((t) => t.stop());
    } catch (err) {
      penyebabIzinRef.current = err;
    }
    if (token !== mulaiTokenRef.current) return;

    let perangkat = [];
    try {
      perangkat = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput');
    } catch { /* abaikan */ }

    const daftar = perangkat
      .map((d, i) => ({ id: d.deviceId, label: namaKameraRapi(d.label, i) }))
      .filter((k) => k.id !== '' || perangkat.length === 1);

    if (!daftar.length) {
      setMsg('Browser tidak menemukan kamera pada perangkat ini. Pastikan kamera tidak dinonaktifkan, tidak tertutup, dan tidak dipakai aplikasi lain. Anda juga bisa mengetik NISN manual.', 'text-red-600 font-bold');
      return;
    }
    setDaftarKamera(daftar);

    const belakang = daftar.find((k) => /Belakang/.test(k.label));
    const utama = (belakang || daftar[0]).id;
    const urutan = [utama, ...daftar.map((k) => k.id).filter((id) => id !== utama)];

    let penyebab = null;
    for (const id of urutan) {
      kameraDipilihRef.current = id;
      setKameraDipilih(id);
      const hasilCoba = await cobaMulai(id);
      if (token !== mulaiTokenRef.current) return;
      if (hasilCoba.ok) {
        const nama = daftar.find((k) => k.id === id)?.label || 'kamera';
        setMsg(`Kamera aktif: ${nama}. Arahkan ke QR code pada kartu siswa.`, 'text-emerald-700');
        return;
      }
      penyebab = hasilCoba.err;
    }
    setMsg(jelaskanError(penyebab, penyebabIzinRef.current), 'text-red-600 font-bold');
  };

  const tampilHasil = (h) => {
    setHasil(h);
    if (h.tone === 'hijau') playSound('berhasil');
    else if (h.tone === 'kuning' && h.sudah_absen) playSound('sudah');
    else if (h.tone === 'merah') playSound('gagal');
  };

  const catat = async (nisn) => {
    const bersih = String(nisn || '').replace(/\D/g, '');
    if (!bersih) {
      tampilHasil({ tone: 'merah', pesan: 'NISN tidak valid.' });
      return;
    }
    if (disabledRef.current || busyRef.current) return;

    busyRef.current = true;
    setMenyimpan(true);
    tampilHasil({ tone: 'kuning', pesan: 'Menyimpan absensi...' });
    try {
      const res = await onScanRef.current(bersih);
      tampilHasil(petakanHasil(res));
      if (res?.ok && !res?.alreadyRecorded) {
        setRiwayat((prev) => [
          {
            id: `${bersih}_${Date.now()}`,
            nama: res.studentName || bersih,
            kelas: res.kelas || '-',
            waktu: jamSekarang(),
            status: res.status || 'hadir',
          },
          ...prev,
        ].slice(0, 8));
      }
    } finally {
      busyRef.current = false;
      setMenyimpan(false);
    }
  };

  // Scan QR yang sama tidak diproses ulang dalam 4 detik
  function onDecoded(text) {
    const now = Date.now();
    if (text === lastRef.current.code && now - lastRef.current.at < 4000) return;
    lastRef.current = { code: text, at: now };
    setHasil(null);
    catat(text);
  }

  const simpanManual = async () => {
    const nisn = manual.trim();
    if (!nisn) return;
    setManual('');
    await catat(nisn);
  };

  const gantiKamera = async (id) => {
    setKameraDipilih(id);
    kameraDipilihRef.current = id;
    setMsg('Memulai kamera yang dipilih...');
    const r = await cobaMulai(id);
    if (r.ok) {
      const nama = daftarKamera.find((k) => k.id === id)?.label || 'kamera';
      setMsg(`Kamera aktif: ${nama}.`, 'text-emerald-700');
    } else {
      setMsg(jelaskanError(r.err, penyebabIzinRef.current), 'text-red-600 font-bold');
    }
  };

  const tutup = async () => {
    mulaiTokenRef.current++;
    await hentikanKamera();
    onClose?.();
  };

  useEffect(() => {
    if (isOpen) {
      setHasil(null);
      setRiwayat([]);
      setManual('');
      setDaftarKamera([]);
      const t = setTimeout(() => jalankanKamera(), 150);
      return () => clearTimeout(t);
    }
    mulaiTokenRef.current++;
    hentikanKamera();
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  useEffect(() => () => { mulaiTokenRef.current++; hentikanKamera(); }, []);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[92vh] flex flex-col overflow-hidden">
        {/* HEADER */}
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-bold text-slate-800 text-base">Scan QR Presensi</h3>
            <p className="text-xs text-slate-500">Tanggal {tanggal}</p>
          </div>
          <button type="button" onClick={tutup} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100">
            <X size={18} />
          </button>
        </div>

        {/* BODY */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
          <div className="relative w-full rounded-xl overflow-hidden bg-slate-900 min-h-[240px] flex items-center justify-center">
            <div id="sc-reader-presensi" ref={readerRef} className="w-full" />
            {!kameraAktif && (
              <div className="absolute inset-0 flex items-center justify-center text-slate-300 text-xs text-center p-4 pointer-events-none">
                {pesanKamera.teks || 'Menyalakan kamera...'}
              </div>
            )}
          </div>

          {hasil && (
            <div className={`rounded-xl border p-3 text-sm font-bold ${TONE[hasil.tone] || TONE.kuning}`}>
              {hasil.pesan}
            </div>
          )}

          <div className={`text-xs sm:text-sm text-center ${pesanKamera.cls}`}>
            {kameraAktif ? pesanKamera.teks : ''}
          </div>

          {daftarKamera.length > 1 && (
            <div>
              <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Pilih Kamera</label>
              <select
                value={kameraDipilih}
                onChange={(e) => gantiKamera(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm outline-none"
              >
                {daftarKamera.map((k) => (
                  <option key={k.id} value={k.id}>{k.label}</option>
                ))}
              </select>
            </div>
          )}

          <div className="flex gap-2">
            <input
              type="text"
              inputMode="numeric"
              value={manual}
              onChange={(e) => setManual(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); simpanManual(); } }}
              placeholder="Atau ketik NISN siswa"
              disabled={disabled}
              className="flex-1 min-w-0 p-3 bg-slate-50 border border-slate-200 rounded-lg text-base sm:text-sm outline-none focus:border-teal-700"
            />
            <button
              type="button"
              onClick={simpanManual}
              disabled={disabled || menyimpan || !manual.trim()}
              className="px-4 rounded-lg bg-slate-800 text-white text-sm font-bold active:scale-95 disabled:opacity-50"
            >
              Catat
            </button>
          </div>

          {riwayat.length > 0 && (
            <div className="space-y-1.5">
              {riwayat.map((d) => (
                <div key={d.id} className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-50 border border-slate-100">
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-800 truncate">{d.nama}</div>
                    <div className="text-[11px] text-slate-500">{d.kelas} &bull; {d.waktu}</div>
                  </div>
                  <span className={`shrink-0 text-[10px] font-bold uppercase px-2 py-1 rounded ${STATUS_BADGE[d.status] || ''}`}>
                    {STATUS_LABEL[d.status] || d.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* FOOTER */}
        <div className="px-5 py-3 border-t border-slate-100 flex flex-col-reverse sm:flex-row gap-2 sm:justify-between">
          <button
            type="button"
            onClick={() => jalankanKamera()}
            className="w-full sm:w-auto px-4 py-3 sm:py-2.5 rounded-xl bg-white border border-slate-300 text-slate-700 font-bold text-sm active:scale-95 flex items-center justify-center gap-2"
          >
            <RotateCcw size={15} /> Coba Lagi Kamera
          </button>
          <button
            type="button"
            onClick={tutup}
            className="w-full sm:w-auto px-5 py-3 sm:py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold text-sm active:scale-95"
          >
            Selesai
          </button>
        </div>
      </div>
    </div>
  );
}
