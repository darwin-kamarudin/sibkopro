// src/common/components/LoadingScreen.jsx
import React from 'react';
import { BookOpen } from 'lucide-react';
import { APP_VERSION, APP_DEVELOPER } from '../config/appInfo';

const LoadingScreen = ({
    message = 'Memuat sistem & menyiapkan data...',
    overlay = false,
}) => {
    return (
        <div
            className={
                overlay
                    ? 'fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-950/90 backdrop-blur-md px-6 animate-in fade-in duration-300'
                    : 'h-screen w-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-950 via-teal-950 to-slate-950 px-6 relative overflow-hidden'
            }
            role="status"
            aria-live="polite"
        >
            {/* Keyframes lokal untuk animasi bar & logo */}
            <style>{`
                @keyframes sibkoLoginBar {
                    0% {
                        transform: translateX(-100%);
                        width: 40%;
                    }
                    50% {
                        transform: translateX(65%);
                        width: 55%;
                    }
                    100% {
                        transform: translateX(260%);
                        width: 40%;
                    }
                }
                @keyframes sibkoLogoFloat {
                    0%, 100% {
                        transform: translateY(0px);
                    }
                    50% {
                        transform: translateY(-4px);
                    }
                }
            `}</style>

            {/* Efek pendar latar belakang */}
            <div className="pointer-events-none absolute w-80 h-80 rounded-full bg-teal-500/15 blur-3xl" />
            <div className="pointer-events-none absolute w-56 h-56 rounded-full bg-cyan-400/10 blur-2xl translate-y-6" />

            <div className="relative z-10 flex flex-col items-center text-center max-w-xs w-full">
                {/* Ikon & Logo SIBKO */}
                <div
                    className="relative mb-5"
                    style={{ animation: 'sibkoLogoFloat 2.4s ease-in-out infinite' }}
                >
                    <div className="absolute -inset-2 rounded-3xl bg-gradient-to-br from-teal-500/30 to-cyan-400/30 blur-md animate-pulse" />
                    <div className="relative w-20 h-20 bg-gradient-to-br from-teal-600 to-cyan-500 rounded-2xl flex items-center justify-center text-white shadow-2xl shadow-teal-900/60 border border-white/15">
                        <BookOpen size={40} />
                    </div>
                </div>

                <h2 className="text-3xl font-black tracking-wider uppercase leading-none">
                    <span className="text-teal-400">SI</span>
                    <span className="text-cyan-300">BKO</span>
                </h2>
                <p className="text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase mt-2">
                    Sistem Informasi Bimbingan Konseling
                </p>

                {/* Animasi Bar Loading di bawah Logo SIBKO */}
                <div className="w-60 sm:w-64 h-1.5 bg-slate-800/90 rounded-full overflow-hidden mt-6 shadow-inner border border-slate-700/60">
                    <div
                        className="h-full rounded-full bg-gradient-to-r from-teal-500 via-cyan-300 to-teal-400 shadow-[0_0_12px_rgba(34,211,238,0.65)]"
                        style={{ animation: 'sibkoLoginBar 1.45s cubic-bezier(0.4, 0, 0.2, 1) infinite' }}
                    />
                </div>

                <p className="text-xs font-medium text-slate-300 mt-4 tracking-wide">
                    {message}
                </p>
            </div>

            {/* Info versi & developer di bagian bawah */}
            <div className="absolute bottom-6 text-center text-[11px] text-slate-500">
                SIBKO <span className="font-bold text-teal-400">{APP_VERSION}</span> &bull;{' '}
                <span className="text-slate-400">{APP_DEVELOPER}</span>
            </div>
        </div>
    );
};

export default LoadingScreen;