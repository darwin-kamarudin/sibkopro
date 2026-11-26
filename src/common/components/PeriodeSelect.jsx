import React from 'react';
import { CalendarClock } from 'lucide-react';
import { daftarPeriode, kunciPeriode, periodeDariKunci, labelPeriode } from '../utils/periode';

// Pemilih periode akademik (tahun ajaran + semester). value: kunci "2025/2026|Genap" atau ''
export default function PeriodeSelect({ value, onChange, kumpulan = [], allLabel = 'Semua Periode', className = '' }) {
    const daftar = daftarPeriode(kumpulan);
    return (
        <div className={`relative ${className}`}>
            <CalendarClock size={16} className="absolute left-3 top-3 text-slate-400 pointer-events-none" />
            <select
                value={value}
                onChange={(e) => onChange(periodeDariKunci(e.target.value))}
                className="w-full h-10 pl-9 pr-3 border border-slate-300 rounded-lg text-sm bg-white outline-none focus:ring-2 focus:ring-teal-500"
            >
                <option value="">{allLabel}</option>
                {daftar.map((p) => <option key={kunciPeriode(p)} value={kunciPeriode(p)}>{labelPeriode(p)}</option>)}
            </select>
        </div>
    );
}
