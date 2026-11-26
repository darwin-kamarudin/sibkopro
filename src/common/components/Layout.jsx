import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom'; 
import { 
    Home, Users, BookOpen, Printer, Settings, UserCog, LogOut, 
    X, List, Trophy, Database, ChevronDown, ChevronRight, School,
    BookUser, Gavel, ClipboardList, Briefcase, Mail, Clock, Power } from 'lucide-react';
import { APP_VERSION } from '../config/appInfo';

const Layout = ({ children, userRole, userName, onLogout }) => {
    const [sidebarOpen, setSidebarOpen] = useState(true); 
    const [expandedMenu, setExpandedMenu] = useState(null);
    const location = useLocation();
    const navigate = useNavigate();

    // Reset Sidebar saat resize layar
    useEffect(() => {
        const handleResize = () => {
            if (window.innerWidth < 768) {
                setSidebarOpen(false); 
            } else {
                setSidebarOpen(true);  
            }
        };
        handleResize();
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    const toggleSubMenu = (menuId) => {
        if (!sidebarOpen && window.innerWidth >= 768) {
            setSidebarOpen(true);
            setExpandedMenu(menuId);
        } else {
            // Logika Accordion: Ganti menu yang aktif, atau tutup jika diklik lagi
            setExpandedMenu(expandedMenu === menuId ? null : menuId);
        }
    };

    // --- DEFINISI MENU (DIPERBARUI) ---
    const menuItems = userRole === 'admin' 
        ? [
            { id: 'dashboard', label: 'Dashboard', icon: Home, path: '/' },
            { id: 'users', label: 'Manajemen User', icon: Users, path: '/users' },
            // [UPDATE] Menambahkan Menu Surat untuk Admin agar bisa buat Template Global
            { id: 'letters', label: 'Manajemen Surat', icon: Mail, path: '/letters' },
            { id: 'account', label: 'Profil Admin', icon: UserCog, path: '/account' } 
          ]
        : [
            { id: 'dashboard', label: 'Dashboard', icon: Home, path: '/dashboard/ringkasan' },
            { id: 'journal', label: 'Catat Layanan', icon: BookOpen, path: '/layanan/catat' },
            
            // CATAT REKAM JEJAK (menu tersendiri)
            { id: 'catat', label: 'Catat Rekam Jejak', icon: Trophy, path: '/catat/pelanggaran' },

            // GRUP REKAM JEJAK SISWA
            { 
                id: 'rekam_jejak', label: 'Buku Siswa', icon: BookUser, 
                children: [
                    { id: 'point_book', label: 'Buku Rekam Jejak', icon: BookUser, path: '/rekam-jejak/buku-siswa' },
                    { id: 'achievement_book', label: 'Buku Prestasi Siswa', icon: Trophy, path: '/rekam-jejak/buku-prestasi' },
                    { id: 'sanction_book', label: 'Buku Sanksi Siswa', icon: Gavel, path: '/rekam-jejak/buku-sanksi' },
                ]
            }, 

            // GROUP LAYANAN BK
            { 
                id: 'bk_services', label: 'SIBKo Tools', icon: Briefcase, 
                children: [
                    { id: 'presensi', label: 'Presensi Siswa', icon: Clock, path: '/presensi/hari-ini' },
                    { id: 'letters', label: 'Pembuatan Surat', icon: Mail, path: '/surat' },
                ]
            },
            
            { id: 'reports', label: 'Cetak Laporan', icon: Printer, path: '/laporan' },

            // GROUP MASTER DATA
            { 
                id: 'master_data', label: 'Master Data', icon: Database, 
                children: [
                    { id: 'students', label: 'Data Siswa', icon: Users, path: '/master/siswa' },
                    { id: 'master_points', label: 'Poin & Sanksi', icon: List, path: '/master/poin-sanksi' }, 
                ]
            }, 

            { id: 'settings', label: 'Pengaturan Sekolah', icon: School, path: '/pengaturan/periode' },
            { id: 'account', label: 'Profil Saya', icon: UserCog, path: '/akun' },
          ];

    const handleMenuClick = (item) => {
        if (item.children) {
            toggleSubMenu(item.id);
        } else {
            navigate(item.path);
            
            // Jika kita mengklik menu biasa (bukan grup), tutup semua dropdown grup yang sedang terbuka
            setExpandedMenu(null); 
            
            if (window.innerWidth < 768) setSidebarOpen(false); 
        }
    };

    // Menu induk tetap aktif untuk semua sub-URL bila section-nya punya sub-tab
    const SECTION_AKTIF = ['/dashboard', '/presensi', '/pengaturan', '/catat'];
    const isActive = (path) => {
        if (!path) return false;
        const p = location.pathname;
        if (p === path) return true;
        if (path === '/master/poin-sanksi') {
            return (
                p === '/master/pasal' ||
                p.startsWith('/master/pasal/') ||
                p === '/master/poin' ||
                p.startsWith('/master/poin/')
            );
        }
        const seksi = '/' + path.split('/')[1];
        return SECTION_AKTIF.includes(seksi) && p.startsWith(seksi + '/');
    };

    const getCurrentTitle = () => {
        const activeItem = menuItems.find(i => isActive(i.path)) ||
                           menuItems.flatMap(i => i.children || []).find(c => isActive(c.path));
        return activeItem ? activeItem.label : 'Dashboard';
    };

    return (
        <div className="flex h-screen bg-slate-50 font-sans text-slate-800">
            {/* SIDEBAR */}
            <aside 
                className={`
                    fixed inset-y-0 left-0 z-40 bg-slate-900 text-white shadow-xl flex flex-col 
                    transition-all duration-300 ease-in-out
                    ${sidebarOpen ? 'w-64' : 'w-64 md:w-20'} 
                    ${sidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
                `}
            >
                {/* HEADER */}
                <div className="h-16 flex items-center justify-between px-0 md:px-0 bg-slate-950 shadow-md relative overflow-hidden">
                    <div className={`flex items-center gap-3 transition-all duration-300 w-full ${sidebarOpen ? 'px-6' : 'px-0 justify-center'}`}>
                        <div className="w-8 h-8 bg-teal-600 rounded-lg flex-shrink-0 flex items-center justify-center font-bold text-lg shadow-lg shadow-teal-500/30">S</div>
                        <span className={`font-bold text-lg tracking-tight whitespace-nowrap transition-opacity duration-200 ${sidebarOpen ? 'opacity-100' : 'opacity-0 hidden'}`}>
                            SIBKO <span className="text-teal-300">App</span>
                        </span>
                    </div>
                    <button onClick={() => setSidebarOpen(false)} className="md:hidden absolute right-4 text-slate-400 hover:text-white"><X size={24} /></button>
                </div>

                {/* MENU LIST */}
                <div className="flex-1 overflow-y-auto py-6 space-y-1 custom-scrollbar overflow-x-hidden">
                    {sidebarOpen && <div className="px-6 mb-2 text-xs font-bold text-slate-500 uppercase tracking-wider animate-in fade-in">Menu Utama</div>}
                    
                    {menuItems.map((item) => (
                        <div key={item.id} className="px-3">
                            <button
                                onClick={() => handleMenuClick(item)}
                                className={`
                                    w-full flex items-center relative py-2.5 rounded-lg mb-1 transition-all duration-200 group
                                    ${!sidebarOpen ? 'justify-center' : 'justify-between px-3'}
                                    ${isActive(item.path) || (item.children && expandedMenu === item.id)
                                    ? 'bg-gradient-to-r from-teal-700 to-cyan-600 text-white shadow-lg shadow-teal-900/40' 
                                    : 'text-slate-400 hover:bg-slate-800 hover:text-white'}
                                `}
                                title={!sidebarOpen ? item.label : ''}
                            >
                                <div className="flex items-center gap-3">
                                    <item.icon size={20} className={`flex-shrink-0 ${isActive(item.path) ? 'text-white' : 'text-slate-500 group-hover:text-teal-300'} ${!sidebarOpen && expandedMenu === item.id ? 'text-teal-300' : ''}`} />
                                    <span className={`font-medium text-sm whitespace-nowrap transition-all duration-200 ${sidebarOpen ? 'opacity-100' : 'opacity-0 w-0 hidden'}`}>
                                        {item.label}
                                    </span>
                                </div>
                                {item.children && sidebarOpen && (
                                    (expandedMenu === item.id) ? <ChevronDown size={16}/> : <ChevronRight size={16}/>
                                )}
                            </button>

                            {/* SUBMENU RENDER */}
                            {item.children && expandedMenu === item.id && sidebarOpen && (
                                <div className="ml-9 space-y-1 mb-2 border-l border-slate-700 pl-2 animate-in slide-in-from-top-2">
                                    {item.children.map((sub) => (
                                        <button
                                            key={sub.id}
                                            onClick={() => { navigate(sub.path); if(window.innerWidth < 768) setSidebarOpen(false); }}
                                            className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                                                isActive(sub.path) ? 'text-teal-300 font-bold bg-slate-800/50' : 'text-slate-500 hover:text-slate-300'
                                            }`}
                                        >
                                            <div className={`w-1.5 h-1.5 rounded-full ${isActive(sub.path) ? 'bg-teal-300' : 'bg-slate-600'}`}></div>
                                            {sub.label}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    ))}
                </div>

                {/* FOOTER */}
                <div className="p-4 border-t border-slate-800 bg-slate-900">
                    <button onClick={onLogout} className={`w-full flex items-center gap-2 bg-red-600/10 hover:bg-red-600 text-red-500 hover:text-white py-2.5 rounded-lg transition-all duration-200 font-bold text-sm border border-red-900/30 hover:border-red-600 ${!sidebarOpen ? 'justify-center px-0' : 'justify-center px-4'}`} title="Keluar Aplikasi">
                        <LogOut size={18} />
                        <span className={`transition-all duration-200 ${sidebarOpen ? 'opacity-100' : 'opacity-0 w-0 hidden'}`}>Keluar</span>
                    </button>
                </div>
            </aside>

            {/* CONTENT */}
            <main className={`flex-1 flex flex-col h-screen overflow-hidden relative w-full transition-all duration-300 ${sidebarOpen ? 'md:ml-64' : 'md:ml-20'}`}>
                <header className="bg-white shadow-sm h-[72px] flex items-center justify-between px-3 sm:px-4 md:px-6 flex-shrink-0 print:hidden z-30 sticky top-0 gap-2">
                    <div className="flex items-center gap-2 md:gap-3 min-w-0">
                        <button
                            onClick={() => setSidebarOpen(!sidebarOpen)}
                            title="Tampilkan / sembunyikan menu"
                            className="p-2 hover:bg-slate-100 rounded-lg text-slate-500 transition-colors shrink-0"
                        >
                            <List size={24} />
                        </button>

                        <div className="flex flex-col justify-center ml-0.5 md:ml-2 pl-2.5 md:pl-4 border-l-2 border-slate-200 shrink-0">
                            <h1 className="font-black text-base sm:text-lg text-slate-800 leading-none tracking-tight">
                                <span className="text-teal-700">SI</span><span className="text-cyan-500">BKO</span>
                            </h1>
                            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest leading-none mt-1">
                                {APP_VERSION}
                            </span>
                        </div>

                        <h2 className="font-bold text-sm md:text-base text-slate-600 ml-2 md:ml-4 pl-2 md:pl-4 border-l-2 border-slate-200 hidden sm:block truncate">
                            {getCurrentTitle()}
                        </h2>
                    </div>

                    <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                        <div className="text-right hidden sm:block">
                            <p className="text-sm font-bold text-slate-700 leading-tight">{userName}</p>
                            <p className="text-[10px] text-slate-500 uppercase">{userRole === 'admin' ? 'Administrator' : 'Guru BK'}</p>
                        </div>
                        <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-teal-50 border border-teal-200 shadow-sm flex items-center justify-center font-bold text-teal-700 text-base sm:text-lg shrink-0">
                            {(userName || '?').charAt(0)}
                        </div>
                        <button
                            onClick={onLogout}
                            title="Keluar Aplikasi"
                            className="hidden md:flex items-center justify-center w-10 h-10 rounded-xl bg-teal-700 text-white hover:bg-teal-800 shadow-md hover:shadow-lg active:scale-95 transition-all ml-1"
                        >
                            <Power size={18} />
                        </button>
                    </div>
                </header>
                <div className="flex-1 overflow-auto p-0 md:p-0 print:overflow-visible w-full relative bg-slate-50/50">
                    {children}
                </div>
            </main>
        </div>
    );
};

export default Layout;