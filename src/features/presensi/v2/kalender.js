// src/components/absensiapp/lib/kalender.js
// Hari efektif / non-efektif. Fungsi murni.
//  - Minggu selalu non-efektif.
//  - Sabtu: non-efektif bila "Sabtu libur"; efektif bila "Sabtu masuk".
//  - Hari libur nasional (master) selalu non-efektif, termasuk bila jatuh di Sabtu yang masuk.

export function isHariEfektif(tgl, { sabtuEfektif = false, libur = new Set() } = {}) {
  const d = new Date(tgl + 'T00:00:00');
  const hari = d.getDay(); // 0 = Minggu, 6 = Sabtu
  if (hari === 0) return false;
  if (libur.has(tgl)) return false;
  if (hari === 6 && !sabtuEfektif) return false;
  return true;
}

// Rekap jumlah hari dalam rentang [dari, sampai] (inklusif)
export function rekapHari(dari, sampai, opts = {}) {
  const libur = new Set(opts.libur || []);
  const r = { total: 0, efektif: 0, nonEfektif: 0, minggu: 0, sabtu: 0, liburNasional: 0 };
  if (!dari || !sampai || dari > sampai) return r;
  const cur = new Date(dari + 'T00:00:00');
  const akhir = new Date(sampai + 'T00:00:00');
  for (; cur <= akhir; cur.setDate(cur.getDate() + 1)) {
    const tgl = cur.toISOString().slice(0, 10);
    const hari = cur.getDay();
    r.total++;
    if (hari === 0) r.minggu++;
    else if (hari === 6 && !opts.sabtuEfektif) r.sabtu++;
    if (libur.has(tgl) && hari !== 0) r.liburNasional++;
    if (isHariEfektif(tgl, { sabtuEfektif: !!opts.sabtuEfektif, libur })) r.efektif++;
    else r.nonEfektif++;
  }
  return r;
}
