// src/lib/namaFormat.js
// Title Case untuk nama guru pada kartu QR dan Identitas Peserta Didik.
// Kata biasa: huruf depan besar, sisanya kecil (SRIYANTY -> Sriyanty).
// Kata yang memuat titik (gelar S.Pd., M.Si., atau inisial D.) dibiarkan sesuai penulisan.
export function namaTitleCase(teks) {
  return String(teks ?? '')
    .split(/(\s+)/)
    .map(bagian => {
      if (!bagian || /^\s+$/.test(bagian)) return bagian;
      if (bagian.includes('.')) return bagian;
      return bagian.toLowerCase().replace(/(^|[\s'\u2019\-])(\p{L})/gu, (m, pemisah, huruf) => pemisah + huruf.toUpperCase());
    })
    .join('');
}
