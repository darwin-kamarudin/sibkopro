// Mesin tata letak blok TTD global (aturan final SIBKO, mengikuti logika SAGULI).
// Fungsi layoutTtd() murni: tidak menggambar apa pun, hanya menentukan posisi.
//
// Aturan:
//  - Titimangsa selalu di baris pertama, di kanan, sebelum semua blok TTD.
//  - Baris 1 (guru dan penerima): Orang Tua, Siswa, Guru BK. Guru BK selalu di kanan.
//  - Baris 2: Guru Wali dan Wali Kelas, dimulai dari kiri.
//  - Pejabat (Kepsek, Waka) di bawah baris guru, di tengah, atau di kanan jika sendirian.
//  - Pejabat hanya bersama Guru BK: Waka/Kepsek di kiri, Guru BK di kanan (baris 1).
//  - Label "Mengetahui," hanya untuk Kepsek. Waka mendapat label bila Kepsek tidak dicetak.
//    Kepsek dan Waka berdampingan: satu label di tengah di atas keduanya.

export const KEY_TTD = ['kepsek', 'waka', 'bk', 'wali', 'pendamping', 'ortu', 'siswa'];

const posisi = (n) => {
    if (n === 1) return [0.75];
    if (n === 2) return [0.25, 0.75];
    return [1 / 6, 0.5, 5 / 6];
};

export function layoutTtd(dipilih = []) {
    const has = (k) => dipilih.includes(k);
    const pejabat = ['waka', 'kepsek'].filter(has);
    const penerima = ['ortu', 'siswa'].filter(has);
    const guru = ['pendamping', 'wali'].filter(has);
    const adaBk = has('bk');
    const adaGuruPenerima = penerima.length > 0 || guru.length > 0;
    const rows = [];

    // Pejabat hanya bersama Guru BK (tanpa guru atau penerima lain): kiri = pejabat, kanan = Guru BK
    if (!adaGuruPenerima && adaBk && pejabat.length) {
        if (pejabat.length === 2) {
            rows.push({ items: [{ key: 'waka', x: 0.25 }, { key: 'bk', x: 0.75 }], label: null });
            rows.push({ items: [{ key: 'kepsek', x: 0.5 }], label: { x: 0.5 } });
        } else {
            const k = pejabat[0];
            rows.push({ items: [{ key: k, x: 0.25 }, { key: 'bk', x: 0.75 }], label: { x: 0.25 } });
        }
        return rows;
    }

    // Pejabat sendirian: kanan di bawah titimangsa
    if (!adaGuruPenerima && !adaBk && pejabat.length) {
        if (pejabat.length === 2) rows.push({ items: [{ key: 'waka', x: 0.25 }, { key: 'kepsek', x: 0.75 }], label: { x: 0.5 } });
        else rows.push({ items: [{ key: pejabat[0], x: 0.75 }], label: { x: 0.75 } });
        return rows;
    }

    // Baris guru dan penerima
    if (penerima.length) {
        // Orang Tua/Siswa ada: baris 1 = Orang Tua, Siswa, Guru BK (BK selalu kanan)
        const r1 = ['ortu', 'siswa', 'bk'].filter(has);
        const xs = posisi(r1.length);
        rows.push({ items: r1.map((key, i) => ({ key, x: xs[i] })), label: null });
        // Baris 2 = Guru Wali (kiri) dan Wali Kelas (kanan)
        if (guru.length) {
            const x2 = guru.length === 1 ? [0.25] : [0.25, 0.75];
            rows.push({ items: guru.map((key, i) => ({ key, x: x2[i] })), label: null });
        }
    } else {
        // Hanya guru: Guru Wali, Wali Kelas, dan Guru BK sejajar (BK selalu kanan)
        const r1 = [...guru, ...(adaBk ? ['bk'] : [])];
        if (r1.length) {
            const xs = posisi(r1.length);
            rows.push({ items: r1.map((key, i) => ({ key, x: xs[i] })), label: null });
        }
    }

    // Baris pejabat di bawah, di tengah
    if (pejabat.length === 2) {
        rows.push({ items: [{ key: 'waka', x: 0.25 }, { key: 'kepsek', x: 0.75 }], label: { x: 0.5 } });
    } else if (pejabat.length === 1) {
        rows.push({ items: [{ key: pejabat[0], x: 0.5 }], label: { x: 0.5 } });
    }
    return rows;
}

// Menggambar blok TTD ke dokumen. people: { key: { jabatan, nama, nip, adaNip } }
// Tinggi (mm) blok TTD + titimangsa, agar halaman baru hanya dibuat bila benar-benar tidak muat
export function tinggiTtd(dipilih = [], adaTitimangsa = false) {
    const rows = layoutTtd(dipilih);
    const blok = rows.reduce((a, r) => a + 40 + (r.label ? 5 : 0), 0);
    return blok + (adaTitimangsa ? 6 : 0);
}

export function gambarTtd(doc, font, { y, ML, MR, titimangsa, dipilih, people }) {
    const pageW = doc.internal.pageSize.getWidth();
    const usable = pageW - ML - MR;
    const xAt = (f) => ML + usable * f;
    const rows = layoutTtd(dipilih);

    // Titimangsa hanya ditampilkan bila ada blok TTD yang dipilih
    if (!rows.length) return y;
    if (titimangsa) {
        doc.setFont(font, 'normal'); doc.setFontSize(10); doc.setTextColor(0);
        doc.text(titimangsa, xAt(0.75), y, { align: 'center' });
        y += 6;
    }

    const TINGGI_BLOK = 40;
    const JARAK_LABEL = 5;
    rows.forEach((row) => {
        const adaLabel = !!row.label;
        const yJab = y + (adaLabel ? JARAK_LABEL : 0);
        if (row.label) {
            doc.setFont(font, 'normal'); doc.setFontSize(10); doc.setTextColor(0);
            doc.text('Mengetahui,', xAt(row.label.x), y, { align: 'center' });
        }
        row.items.forEach((it) => {
            const p = people[it.key] || {};
            const cx = xAt(it.x);
            doc.setFont(font, 'normal'); doc.setFontSize(10); doc.setTextColor(0);
            doc.text(p.jabatan || '-', cx, yJab, { align: 'center' });
            const yNama = yJab + 20;
            doc.setFont(font, 'bold');
            if (p.nama) {
                doc.text(p.nama, cx, yNama, { align: 'center' });
                const w = doc.getTextWidth(p.nama);
                doc.setLineWidth(0.2); doc.line(cx - w / 2, yNama + 1, cx + w / 2, yNama + 1);
            } else {
                doc.setLineWidth(0.2); doc.line(cx - 22, yNama + 1, cx + 22, yNama + 1);
            }
            doc.setFont(font, 'normal');
            if (p.adaNip) doc.text(p.nip ? `NIP. ${p.nip}` : 'NIP. -', cx, yNama + 5, { align: 'center' });
        });
        y += TINGGI_BLOK + (adaLabel ? JARAK_LABEL : 0);
    });
    return y;
}
