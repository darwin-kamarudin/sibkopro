import React, { useState, useEffect } from 'react';
import { Settings, Save, Image as ImageIcon, MapPin, CalendarClock, Building2, FileSignature, UploadCloud, ChevronRight, Link as LinkIcon, Trash2, Eye, Plus, Bold } from 'lucide-react';

const KOP_FONTS = ['Default Sistem', 'Times New Roman', 'Arial', 'Tahoma', 'Bookman Old Style'];
const FONT_CSS = {
    'Default Sistem': 'system-ui, sans-serif',
    'Times New Roman': "'Times New Roman', serif",
    'Arial': 'Arial, sans-serif',
    'Tahoma': 'Tahoma, sans-serif',
    'Bookman Old Style': "'Bookman Old Style', serif",
};
const KOP_PLACEHOLDER = ['PEMERINTAH KABUPATEN ...', 'DINAS PENDIDIKAN ...', 'SMK NEGERI 1 ...'];

// Data lama (government, department, name, address) menjadi nilai awal kop
const defaultKopBaris = (f) => [
    { text: f.government || '', size: '10', bold: true },
    { text: f.department || '', size: '11', bold: true },
    { text: f.name || '', size: '13', bold: true },
];
const defaultKopAlamat = (f) => {
    const rows = String(f.address || '').split('\n').filter(Boolean).map(t => ({ text: t, size: '9', bold: false }));
    if (f.address2) rows.push({ text: f.address2, size: '9', bold: false });
    return rows.length ? rows : [{ text: '', size: '9', bold: false }];
};

// Menyimpan data kop juga ke field lama agar dokumen lain (surat, dashboard) tetap konsisten
const siapkanPayload = (f) => {
    const kopBaris = f.kopBaris || defaultKopBaris(f);
    const kopAlamat = f.kopAlamat || defaultKopAlamat(f);
    return {
        ...f,
        kopBaris,
        kopAlamat,
        government: kopBaris[0].text,
        department: kopBaris[1].text,
        name: kopBaris[2].text,
        address: kopAlamat.map(r => r.text).filter(Boolean).join('\n'),
        address2: '',
    };
};

const SchoolSettings = ({ settings, onSave, tabAktif, onTabAktifChange }) => {
    // Default State
    const [form, setForm] = useState({ 
        academicYear: '2025/2026',
        semester: 'Ganjil',
        logo: '',
        logo2: '',
        government: '',
        department: '',
        name: '',
        address: '',
        address2: '',
        city: '', // Kota penandatanganan
        // Data Pejabat
        principal: '', nipPrincipal: '',
        counselor: '', nipCounselor: '',
        studentAffairs: '', nipStudentAffairs: '', // Data Kesiswaan Baru
        ...settings 
    });
    
    // Default tab set to 'academic' sesuai urutan baru
    const [tabLokal, setTabLokal] = useState('academic');
    const activeTab = tabAktif || tabLokal;
    const setActiveTab = (id) => { if (onTabAktifChange) onTabAktifChange(id); else setTabLokal(id); };

    const kopBaris = form.kopBaris || defaultKopBaris(form);
    const kopAlamat = form.kopAlamat || defaultKopAlamat(form);
    const kopFont = form.kopFont || 'Arial';

    const ubahKop = (i, patch) => setForm(f => {
        const base = f.kopBaris || defaultKopBaris(f);
        return { ...f, kopBaris: base.map((r, j) => (j === i ? { ...r, ...patch } : r)) };
    });
    const ubahAlamat = (i, patch) => setForm(f => {
        const base = f.kopAlamat || defaultKopAlamat(f);
        return { ...f, kopAlamat: base.map((r, j) => (j === i ? { ...r, ...patch } : r)) };
    });
    const tambahAlamat = () => setForm(f => {
        const base = f.kopAlamat || defaultKopAlamat(f);
        return { ...f, kopAlamat: [...base, { text: '', size: '9', bold: false }] };
    });
    const hapusAlamat = (i) => setForm(f => {
        const base = f.kopAlamat || defaultKopAlamat(f);
        return { ...f, kopAlamat: base.length > 1 ? base.filter((_, j) => j !== i) : base };
    });
    const pilihLogo = (e, key) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        if (file.size > 2 * 1024 * 1024) {
            window.alert('Mohon pilih gambar logo dengan ukuran di bawah 2MB.');
            return;
        }
        const reader = new FileReader();
        reader.onload = () => setForm(f => ({ ...f, [key]: reader.result }));
        reader.readAsDataURL(file);
    };
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        if(settings) setForm(prev => ({...prev, ...settings}));
    }, [settings]);

    const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });
    
    // Handler Upload File (Convert to Base64)
    const handleFile = (e, key) => {
        const file = e.target.files[0];
        if (file) {
            if (file.size > 2048 * 1024) return alert("Ukuran file maksimal 2MB");
            const reader = new FileReader();
            reader.onloadend = () => {
                setForm(prev => ({ ...prev, [key]: reader.result }));
            };
            reader.readAsDataURL(file);
        }
    };

    // Handler Input URL
    const handleUrlChange = (e, key) => {
        setForm(prev => ({ ...prev, [key]: e.target.value }));
    };

    const handleSave = () => {
        setIsSaving(true);
        // Simulasi loading save agar UX lebih terasa
        setTimeout(() => {
            onSave(siapkanPayload(form));
            setIsSaving(false);
            alert("Pengaturan berhasil disimpan!");
        }, 600);
    };

    // Tabs Configuration
    const TABS = [
        { id: 'academic', label: 'Periode Akademik', icon: CalendarClock, desc: 'Tahun ajaran dan semester aktif' },
        { id: 'kop', label: 'Profil & Kop Surat', icon: Building2, desc: 'Identitas sekolah, logo, font, dan alamat kop' },
        { id: 'officials', label: 'Pejabat Penandatangan', icon: FileSignature, desc: 'Kepala sekolah, BK, dan Kesiswaan' },
    ];

    return (
        <div className="p-4 md:p-6 bg-slate-50 min-h-screen pb-20">
            
            {/* HEADER STICKY */}
            <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 flex justify-between items-center sticky top-0 z-20 mb-6">
                <div>
                    <h1 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                        <Settings className="text-blue-600"/> Pengaturan Sekolah
                    </h1>
                    <p className="text-xs text-slate-500 hidden md:block">Kelola identitas sekolah dan konfigurasi sistem.</p>
                </div>
                <button 
                    onClick={handleSave} 
                    disabled={isSaving}
                    className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2.5 rounded-lg font-bold flex items-center gap-2 shadow-lg shadow-blue-200 transition-all active:scale-95 disabled:opacity-70"
                >
                    {isSaving ? (
                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    ) : (
                        <Save size={18}/>
                    )}
                    {isSaving ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
            </div>

            {/* MAIN CONTENT */}
            <div className="flex flex-col md:flex-row gap-6 items-start">
                
                {/* NAVIGATION SIDEBAR */}
                <div className="w-full md:w-72 flex-shrink-0 bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden sticky md:top-24 z-10">
                    <div className="p-4 bg-slate-50 border-b border-slate-100">
                        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Navigasi Menu</h3>
                    </div>
                    <div className="p-2 flex md:flex-col gap-1 overflow-x-auto md:overflow-visible no-scrollbar">
                        {TABS.map((tab) => (
                            <button
                                key={tab.id}
                                onClick={() => setActiveTab(tab.id)}
                                className={`flex items-center gap-3 p-3 rounded-lg text-left transition-all min-w-[200px] md:min-w-0 ${
                                    activeTab === tab.id 
                                    ? 'bg-blue-50 text-blue-700 shadow-sm ring-1 ring-blue-200' 
                                    : 'text-slate-600 hover:bg-slate-50'
                                }`}
                            >
                                <div className={`p-2 rounded-md ${activeTab === tab.id ? 'bg-white text-blue-600' : 'bg-slate-100 text-slate-500'}`}>
                                    <tab.icon size={18}/>
                                </div>
                                <div>
                                    <div className="font-bold text-sm">{tab.label}</div>
                                    <div className="text-[10px] opacity-70 hidden md:block">{tab.desc}</div>
                                </div>
                                {activeTab === tab.id && <ChevronRight size={16} className="ml-auto hidden md:block"/>}
                            </button>
                        ))}
                    </div>
                </div>

                {/* FORM CONTENT */}
                <div className="flex-1 w-full bg-white rounded-xl shadow-sm border border-slate-200 p-6 md:p-8 animate-in fade-in slide-in-from-bottom-4">
                    
                    {/* --- PERIODE AKADEMIK --- */}
                    {activeTab === 'academic' && (
                        <div className="space-y-6">
                            <SectionHeader title="Periode Akademik" icon={CalendarClock} desc="Tentukan tahun ajaran dan semester aktif saat ini." />
                            
                            <div className="bg-yellow-50 p-4 rounded-xl border border-yellow-200 mb-6 text-sm text-yellow-800 flex items-start gap-3">
                                <AlertTriangle className="flex-shrink-0 mt-0.5" size={18}/>
                                <p>Perubahan periode akademik akan mempengaruhi filter default pada semua menu laporan dan input data.</p>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Tahun Pelajaran</label>
                                    <input 
                                        type="text" 
                                        name="academicYear" 
                                        value={form.academicYear} 
                                        onChange={handleChange} 
                                        placeholder="Contoh: 2025/2026"
                                        className="w-full p-3 border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500 outline-none font-bold text-slate-700"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Semester Aktif</label>
                                    <div className="flex bg-slate-100 p-1 rounded-lg">
                                        {['Ganjil', 'Genap'].map(smt => (
                                            <button
                                                key={smt} onClick={() => setForm({...form, semester: smt})}
                                                className={`flex-1 py-2.5 text-sm font-bold rounded-md transition-all ${
                                                    form.semester === smt 
                                                    ? 'bg-white text-blue-600 shadow-sm' 
                                                    : 'text-slate-500 hover:text-slate-700'
                                                }`}
                                            >
                                                {smt}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* --- PROFIL SEKOLAH --- */}
                    {activeTab === 'kop' && (
                        <div className="flex flex-col gap-6">
                            <SectionHeader title="Profil & Kop Surat" icon={Building2} desc="Atur identitas, logo, font, dan alamat kop surat yang tampil pada dokumen PDF." />

                            {/* 1. LOGO KOP */}
                            <div className="w-full bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                                <h4 className="text-sm font-bold text-slate-800">Logo Kop</h4>
                                <div className="grid grid-cols-2 gap-3">
                                    {[['logo', 'Logo Kiri (Instansi Induk)'], ['logo2', 'Logo Kanan (Sekolah)']].map(([key, label]) => (
                                        <div key={key}>
                                            <p className="text-[10px] font-bold text-slate-500 uppercase mb-1 text-center">{label}</p>
                                            <label className="relative block h-28 border-2 border-dashed border-slate-300 rounded-lg bg-slate-50 hover:border-teal-500 cursor-pointer overflow-hidden">
                                                {form[key] ? (
                                                    <img src={form[key]} alt={label} className="absolute inset-0 w-full h-full object-contain p-2" />
                                                ) : (
                                                    <span className="absolute inset-0 flex items-center justify-center text-xs text-slate-400">Klik untuk unggah</span>
                                                )}
                                                <input type="file" accept="image/png,image/jpeg" className="hidden" onChange={(e) => pilihLogo(e, key)} />
                                            </label>
                                            {form[key] && (
                                                <button type="button" onClick={() => setForm({ ...form, [key]: '' })} className="mt-1 text-[11px] font-bold text-rose-600">Hapus logo</button>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* 2. JENIS FONT KOP */}
                            <div className="w-full bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                                <h4 className="text-sm font-bold text-slate-800">Jenis Font Kop</h4>
                                <select
                                    value={kopFont}
                                    onChange={(e) => setForm({ ...form, kopFont: e.target.value })}
                                    className="w-full p-2.5 border border-slate-300 rounded-lg text-sm outline-none focus:border-teal-700"
                                >
                                    {KOP_FONTS.map(f => <option key={f} value={f}>{f}</option>)}
                                </select>
                            </div>

                            {/* 3. TITIMANGSA */}
                            <div className="w-full bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                                <h4 className="text-sm font-bold text-slate-800">Titimangsa</h4>
                                <InputGroup label="Kota / Tempat Penandatanganan Surat" name="city" value={form.city} onChange={handleChange} placeholder="Contoh: Jakarta" icon={<MapPin size={14}/>} />
                                <p className="text-[11px] text-slate-400">Dipakai sebagai tempat pada titimangsa dokumen.</p>
                            </div>

                            {/* 4. BARIS KOP SURAT */}
                            <div className="w-full bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                                <h4 className="text-sm font-bold text-slate-800">Baris Kop Surat</h4>
                                {kopBaris.map((row, i) => (
                                    <div key={i} className="flex items-center gap-2">
                                        <input
                                            type="text"
                                            value={row.text}
                                            placeholder={KOP_PLACEHOLDER[i]}
                                            onChange={(e) => ubahKop(i, { text: e.target.value })}
                                            className="flex-1 min-w-0 p-2 border border-slate-300 rounded-lg text-sm outline-none focus:border-teal-700"
                                        />
                                        <input
                                            type="number"
                                            min="6"
                                            max="30"
                                            value={row.size}
                                            onChange={(e) => ubahKop(i, { size: e.target.value })}
                                            className="w-16 p-2 border border-slate-300 rounded-lg text-xs text-center outline-none focus:border-teal-700"
                                        />
                                        <button
                                            type="button"
                                            title="Tebal"
                                            onClick={() => ubahKop(i, { bold: !row.bold })}
                                            className={`w-9 h-9 flex items-center justify-center shrink-0 rounded-lg border ${row.bold ? 'bg-teal-700 text-white border-teal-700' : 'bg-white text-slate-400 border-slate-200'}`}
                                        >
                                            <Bold size={14} />
                                        </button>
                                    </div>
                                ))}
                                <p className="text-[11px] text-slate-400">Ukuran dalam pt. Baris kosong tidak ditampilkan.</p>
                            </div>

                            {/* 5. ALAMAT & INFO SEKOLAH */}
                            <div className="w-full bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                                <h4 className="text-sm font-bold text-slate-800">Alamat &amp; Info Sekolah</h4>
                                {kopAlamat.map((row, i) => (
                                    <div key={i} className="flex items-center gap-2">
                                        <input
                                            type="text"
                                            value={row.text}
                                            placeholder={i === 0 ? 'Jl. Raya No. 1, Kelurahan...' : 'Telp / Email / Website'}
                                            onChange={(e) => ubahAlamat(i, { text: e.target.value })}
                                            className="flex-1 min-w-0 p-2 border border-slate-300 rounded-lg text-sm outline-none focus:border-teal-700"
                                        />
                                        <input
                                            type="number"
                                            min="6"
                                            max="30"
                                            value={row.size}
                                            onChange={(e) => ubahAlamat(i, { size: e.target.value })}
                                            className="w-16 p-2 border border-slate-300 rounded-lg text-xs text-center outline-none focus:border-teal-700"
                                        />
                                        <button
                                            type="button"
                                            title="Tebal"
                                            onClick={() => ubahAlamat(i, { bold: !row.bold })}
                                            className={`w-9 h-9 flex items-center justify-center shrink-0 rounded-lg border ${row.bold ? 'bg-teal-700 text-white border-teal-700' : 'bg-white text-slate-400 border-slate-200'}`}
                                        >
                                            <Bold size={14} />
                                        </button>
                                        <button
                                            type="button"
                                            title="Hapus baris"
                                            disabled={kopAlamat.length <= 1}
                                            onClick={() => hapusAlamat(i)}
                                            className="w-9 h-9 flex items-center justify-center shrink-0 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 disabled:opacity-30"
                                        >
                                            <Trash2 size={14} />
                                        </button>
                                    </div>
                                ))}
                                <button
                                    type="button"
                                    onClick={tambahAlamat}
                                    className="text-xs font-bold px-3 py-2 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 hover:bg-slate-200 flex items-center gap-1.5"
                                >
                                    <Plus size={14} /> Tambah Baris Alamat
                                </button>
                            </div>

                            {/* 6. PRATINJAU KOP */}
                            <div className="w-full bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                                <h4 className="text-sm font-bold text-slate-800">Pratinjau Kop</h4>
                                <div className="border border-dashed border-slate-300 rounded-lg p-5 bg-white" style={{ fontFamily: FONT_CSS[kopFont] || FONT_CSS['Arial'] }}>
                                    <div className="flex items-center justify-between gap-4">
                                        <div className="w-16 h-16 shrink-0 flex items-center justify-center">
                                            {form.logo && <img src={form.logo} alt="Logo kiri" className="w-full h-full object-contain" />}
                                        </div>
                                        <div className="flex-1 text-center min-w-0">
                                            {kopBaris.filter(r => r.text).map((r, i) => (
                                                <div key={'b' + i} style={{ fontSize: `${r.size}pt`, fontWeight: r.bold ? 'bold' : 'normal', lineHeight: 1.25 }}>{r.text}</div>
                                            ))}
                                            {kopAlamat.filter(r => r.text).map((r, i) => (
                                                <div key={'a' + i} style={{ fontSize: `${r.size}pt`, fontWeight: r.bold ? 'bold' : 'normal', lineHeight: 1.4 }}>{r.text}</div>
                                            ))}
                                        </div>
                                        <div className="w-16 h-16 shrink-0 flex items-center justify-center">
                                            {form.logo2 && <img src={form.logo2} alt="Logo kanan" className="w-full h-full object-contain" />}
                                        </div>
                                    </div>
                                    <div className="border-b-2 border-slate-800 mt-3" />
                                </div>
                            </div>
                        </div>
                    )}

                    {activeTab === 'officials' && (
                        <div className="space-y-8">
                            <SectionHeader title="Pejabat Penandatangan" icon={FileSignature} desc="Nama dan NIP pejabat yang bertanda tangan di dokumen." />

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                <OfficialCard 
                                    title="Kepala Sekolah" role="Penanggung Jawab Utama"
                                    nameValue={form.principal} nipValue={form.nipPrincipal} 
                                    onChangeName={(e) => setForm({...form, principal: e.target.value})}
                                    onChangeNip={(e) => setForm({...form, nipPrincipal: e.target.value})}
                                />
                                <OfficialCard 
                                    title="Waka Kesiswaan" role="Bidang Kesiswaan & Kedisiplinan"
                                    nameValue={form.studentAffairs} nipValue={form.nipStudentAffairs} 
                                    onChangeName={(e) => setForm({...form, studentAffairs: e.target.value})}
                                    onChangeNip={(e) => setForm({...form, nipStudentAffairs: e.target.value})}
                                />
                                <OfficialCard 
                                    title="Guru BK / Konselor" role="Bimbingan Konseling"
                                    nameValue={form.counselor} nipValue={form.nipCounselor} 
                                    onChangeName={(e) => setForm({...form, counselor: e.target.value})}
                                    onChangeNip={(e) => setForm({...form, nipCounselor: e.target.value})}
                                />
                            </div>
                        </div>
                    )}

                </div>
            </div>
        </div>
    );
};

// --- HELPER COMPONENTS ---

const SectionHeader = ({ title, icon: Icon, desc }) => (
    <div className="border-b border-slate-100 pb-4 mb-4">
        <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <div className="p-2 bg-blue-50 text-blue-600 rounded-lg"><Icon size={20}/></div>
            {title}
        </h2>
        <p className="text-sm text-slate-500 mt-1 ml-11">{desc}</p>
    </div>
);

const InputGroup = ({ label, name, value, onChange, placeholder, className, icon }) => (
    <div>
        <label className="block text-xs font-bold text-slate-500 uppercase mb-1 flex items-center gap-1">
            {icon} {label}
        </label>
        <input 
            type="text" 
            name={name} 
            value={value || ''} 
            onChange={onChange} 
            placeholder={placeholder}
            className={`w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm transition-all ${className}`}
        />
    </div>
);

const ImageUploader = ({ label, imageValue, onFileChange, onUrlChange, onRemove }) => {
    const isBase64 = imageValue?.startsWith('data:');

    return (
        <div className="space-y-3">
            <div className="flex justify-between items-center">
                <label className="block text-xs font-bold text-slate-500 uppercase">{label}</label>
                {imageValue && (
                    <button onClick={onRemove} className="text-[10px] text-red-500 hover:underline flex items-center gap-1">
                        <Trash2 size={10}/> Hapus
                    </button>
                )}
            </div>
            
            <div 
                className="relative w-full h-48 border-2 border-dashed border-slate-300 rounded-xl flex flex-col items-center justify-center bg-slate-50 hover:bg-slate-100 transition-colors group overflow-hidden cursor-pointer"
                onClick={() => !imageValue && document.getElementById(label).click()}
            >
                {imageValue ? (
                    <img 
                        src={imageValue} 
                        alt="Preview" 
                        className="h-full w-full object-contain p-4" 
                        onError={(e) => {e.target.src = 'https://via.placeholder.com/150?text=Error+Loading';}} 
                    />
                ) : (
                    <div className="text-center p-6">
                        <div className="w-12 h-12 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-3">
                            <UploadCloud size={24}/>
                        </div>
                        <span className="text-sm font-bold text-slate-600 block">Klik untuk Upload File</span>
                        <span className="text-xs text-slate-400">atau tempel URL di bawah</span>
                    </div>
                )}
                <input 
                    id={label}
                    type="file" 
                    accept="image/*" 
                    onChange={onFileChange} 
                    className="hidden"
                />
            </div>

            <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <LinkIcon size={14} className="text-slate-400" />
                </div>
                <input 
                    type="text" 
                    value={isBase64 ? '' : imageValue} 
                    onChange={onUrlChange}
                    placeholder="Atau tempel URL gambar (https://...)"
                    className="w-full pl-9 p-2.5 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 outline-none transition-all disabled:bg-slate-100 disabled:text-slate-400"
                    disabled={isBase64} 
                />
                {isBase64 && (
                    <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                        <span className="text-[10px] text-green-600 font-bold bg-green-50 px-2 py-0.5 rounded border border-green-100">File Uploaded</span>
                    </div>
                )}
            </div>
        </div>
    );
};

const OfficialCard = ({ title, role, nameValue, nipValue, onChangeName, onChangeNip }) => (
    <div className="p-5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-white hover:shadow-md transition-all group">
        <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold group-hover:bg-blue-600 group-hover:text-white transition-colors">
                {title.charAt(0)}
            </div>
            <div>
                <h4 className="font-bold text-slate-800">{title}</h4>
                <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">{role}</p>
            </div>
        </div>
        <div className="space-y-3">
            <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase">Nama Lengkap & Gelar</label>
                <input 
                    value={nameValue} 
                    onChange={onChangeName} 
                    className="w-full p-2 border-b border-slate-300 bg-transparent focus:border-blue-500 outline-none font-medium text-slate-700 text-sm"
                    placeholder="Nama Pejabat..."
                />
            </div>
            <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase">NIP / NIY</label>
                <input 
                    value={nipValue} 
                    onChange={onChangeNip} 
                    className="w-full p-2 border-b border-slate-300 bg-transparent focus:border-blue-500 outline-none font-mono text-slate-600 text-sm"
                    placeholder="19xxxxxxxxxx"
                />
            </div>
        </div>
    </div>
);

const AlertTriangle = ({size, className}) => (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>
);

export default SchoolSettings;