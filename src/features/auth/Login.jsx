// src/features/auth/Login.jsx
// Gaya layout mengikuti SAGULI (form kiri, hero kanan), warna tema SIBKO (teal & cyan).
import React, { useState } from 'react';
import { BookOpen, User, Lock, Eye, EyeOff, ArrowRight, AlertTriangle, Loader2 } from 'lucide-react';

const APP_VERSION = '0.2';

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
        <div className="min-h-screen w-full flex bg-slate-50">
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
                            <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 block">Username</label>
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
                                    autoComplete="username"
                                    className="block w-full pl-11 pr-4 py-3.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:bg-white focus:border-teal-700 focus:ring-4 focus:ring-teal-700/10 transition-all font-medium"
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 block">Password</label>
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
                                    autoComplete="current-password"
                                    className="block w-full pl-11 pr-12 py-3.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:bg-white focus:border-teal-700 focus:ring-4 focus:ring-teal-700/10 transition-all font-medium"
                                />
                                <button
                                    type="button"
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
                                <><Loader2 size={16} className="animate-spin" /> Memproses...</>
                            ) : (
                                <>Masuk Aplikasi <ArrowRight size={16} /></>
                            )}
                        </button>
                    </form>

                    {/* FOOTER */}
                    <div className="mt-8 text-center text-xs text-slate-400 leading-relaxed">
                        <p>&copy; {tahun} Layanan Bimbingan Konseling Digital &bull; v0.0.7</p>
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