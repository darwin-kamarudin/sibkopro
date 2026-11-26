// Sinkronisasi sekali jalan: menghitung ulang periode jurnal dan catatan poin dari tanggalnya.
// Dipakai untuk memperbaiki data lama yang periodenya tercatat salah (mis. fallback 2024/2025).
import { updateJournal } from '../counseling/journalService';
import { updatePointLog } from '../points/pointsService';
import { periodeDari } from '../../common/utils/periode';

export async function sinkronkanPeriodeCatatan({ journals = [], pointLogs = [] }) {
    let diperbaiki = 0;
    const cek = (rec) => {
        const p = periodeDari(String(rec.date || '').slice(0, 10));
        return !p.academicYear || rec.academicYear !== p.academicYear || rec.semester !== p.semester;
    };
    for (const j of journals) {
        if (!j.id || !j.date || !cek(j)) continue;
        await updateJournal(j.id, { date: j.date });
        diperbaiki += 1;
    }
    for (const l of pointLogs) {
        if (!l.id || !l.date || !cek(l)) continue;
        await updatePointLog(l.id, { date: l.date });
        diperbaiki += 1;
    }
    return diperbaiki;
}
