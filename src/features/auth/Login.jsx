// src/features/auth/Login.jsx
// Gaya layout mengikuti SAGULI (form kiri, hero kanan), warna tema SIBKO (teal & cyan).
import React, { useState } from 'react';
import { BookOpen, User, Lock, Eye, EyeOff, ArrowRight, AlertTriangle, Loader2 } from 'lucide-react';
import { APP_VERSION, APP_DEVELOPER } from '../../common/config/appInfo';

const Login = ({ onLogin, loading, error }) => {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const tahun = new Date().getFullYear();

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!username.trim() || !password) return;
        onLogin(username.trim(), password);
    };

    return (
        <div className="min-h-screen w-full flex bg-slate-50 relative">
            {/* Keyframes lokal untuk animasi bar login */}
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

            {/* OVERLAY ANIMASI LOGIN PROFESIONAL */}
            {loading && (
                <div
                    className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-950/90 backdrop-blur-md px-6 animate-in fade-in duration-300"
                    role="status"
                    aria-live="polite"
                >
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

                        {/* Animasi Bar Login di bawah Logo SIBKO */}
                        <div className="w-60 sm:w-64 h-1.5 bg-slate-800/90 rounded-full overflow-hidden mt-6 shadow-inner border border-slate-700/60">
                            <div
                                className="h-full rounded-full bg-gradient-to-r from-teal-500 via-cyan-300 to-teal-400 shadow-[0_0_12px_rgba(34,211,238,0.65)]"
                                style={{ animation: 'sibkoLoginBar 1.45s cubic-bezier(0.4, 0, 0.2, 1) infinite' }}
                            />
                        </div>

                        <p className="text-xs font-medium text-slate-300 mt-4 tracking-wide">
                            Memverifikasi akun &amp; menyiapkan ruang kerja...
                        </p>
                    </div>

                    {/* Info versi & developer di bagian bawah overlay */}
                    <div className="absolute bottom-6 text-center text-[11px] text-slate-500">
                        SIBKO <span className="font-bold text-teal-400">{APP_VERSION}</span> &bull;{' '}
                        <span className="text-slate-400">{APP_DEVELOPER}</span>
                    </div>
                </div>
            )}

            {/* SISI KIRI: FORM LOGIN */}
            <div className="w-full lg:w-[40%] flex flex-col justify-center px-6 py-12 sm:px-12 bg-white relative z-10 shadow-xl">
                <div className="mx-auto w-full max-w-sm space-y-8">
                    {/* HEADER LOGO */}
                    <div className="flex flex-col items-center text-center space-y-2">
                        <div className="w-20 h-20 bg-gradient-to-br from-teal-700 to-cyan-600 rounded-2xl flex items-center justify-center text-white mb-2 shadow-lg shadow-teal-700/30">
                            <BookOpen size={40} />
                        </div>
                        <h1 className="text-3xl font-black tracking-tight uppercase">
                            <span className="text-teal-700">SI</span><span className="text-cyan-500">BKO</span>
                        </h1>
                        <p className="text-[11px] font-bold tracking-widest text-slate-500 uppercase">
                            Sistem Informasi Bimbingan Konseling
                        </p>
                    </div>

                    {/* FORM */}
                    <form onSubmit={handleSubmit} className="space-y-5">
                        {error && (
                            <div className="p-3 bg-red-50 text-red-600 text-xs font-bold rounded-lg text-center border border-red-200 flex items-center justify-center gap-2">
                                <AlertTriangle size={14} /> {error}
                            </div>
                        )}

                        <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 block">
                                Username
                            </label>
                            <div className="relative group">
                                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400 group-focus-within:text-teal-700 transition-colors">
                                    <User size={16} />
                                </div>
                                <input
                                    type="text"
                                    value={username}
                                    onChange={(e) => setUsername(e.target.value)}
                                    placeholder="Masukkan username..."
                                    required
                                    disabled={loading}
                                    autoComplete="username"
                                    className="block w-full pl-11 pr-4 py-3.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:bg-white focus:border-teal-700 focus:ring-4 focus:ring-teal-700/10 transition-all font-medium disabled:opacity-60"
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 block">
                                Password
                            </label>
                            <div className="relative group">
                                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400 group-focus-within:text-teal-700 transition-colors">
                                    <Lock size={16} />
                                </div>
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="••••••••"
                                    required
                                    disabled={loading}
                                    autoComplete="current-password"
                                    className="block w-full pl-11 pr-12 py-3.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:bg-white focus:border-teal-700 focus:ring-4 focus:ring-teal-700/10 transition-all font-medium disabled:opacity-60"
                                />
                                <button
                                    type="button"
                                    disabled={loading}
                                    onClick={() => setShowPassword(!showPassword)}
                                    title={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                                    className="absolute inset-y-0 right-0 pr-4 flex items-center text-slate-400 hover:text-slate-600"
                                >
                                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                </button>
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full flex items-center justify-center gap-2 py-3.5 px-4 bg-gradient-to-r from-teal-700 to-cyan-600 hover:from-teal-600 hover:to-cyan-500 text-white font-bold text-xs uppercase tracking-widest rounded-xl shadow-md active:scale-[0.98] transition-all mt-2 disabled:opacity-70 disabled:cursor-not-allowed"
                        >
                            {loading ? (
                                <>
                                    <Loader2 size={16} className="animate-spin" /> Memproses...
                                </>
                            ) : (
                                <>
                                    Masuk Aplikasi <ArrowRight size={16} />
                                </>
                            )}
                        </button>
                    </form>

                    {/* FOOTER */}
                    <div className="mt-8 pt-4 border-t border-slate-100 text-center text-xs text-slate-400 leading-relaxed space-y-1">
                        <p>&copy; {tahun} Layanan Bimbingan Konseling Digital</p>
                        <p className="text-[11px] text-slate-400">
                            SIBKO <span className="font-bold text-teal-700">{APP_VERSION}</span> &bull;{' '}
                            <span className="font-semibold text-slate-600">{APP_DEVELOPER}</span>
                        </p>
                    </div>
                </div>
            </div>

            {/* SISI KANAN: HERO (layar lebar) */}
            <div className="hidden lg:flex lg:w-[60%] relative overflow-hidden items-center p-20 bg-gradient-to-br from-slate-950 via-teal-950 to-teal-900">
                <div className="absolute inset-0 bg-gradient-to-tr from-slate-950/85 via-slate-950/40 to-transparent z-0" />
                <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-cyan-500/10 blur-3xl z-0" />
                <div className="absolute -bottom-32 -left-16 w-96 h-96 rounded-full bg-teal-500/10 blur-3xl z-0" />
                <div className="relative z-10 w-full max-w-lg text-white mt-auto">
                    <div className="w-12 h-1 bg-gradient-to-r from-teal-400 to-cyan-300 mb-6 rounded-full" />
                    <h2 className="text-4xl sm:text-5xl font-black tracking-tight leading-[1.15] mb-6 text-white">
                        Kelola Layanan Bimbingan Konseling Secara Terpadu
                    </h2>
                    <p className="text-sm font-medium text-slate-200 leading-relaxed max-w-md">
                        Catat layanan dan jurnal siswa, pantau poin pelanggaran, kelola presensi dan kartu siswa, serta cetak laporan bimbingan dengan kop surat sekolah.
                    </p>
                </div>
            </div>
        </div>
    );
};

export default Login;