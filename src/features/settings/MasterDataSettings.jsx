import React, { useState, useRef, useEffect } from 'react';
import {
    Plus, Trash2, AlertTriangle, Trophy, Gavel,
    Download, FileUp, Edit, X, Info, CheckCircle2
} from 'lucide-react';
import * as XLSX from 'xlsx';
import TataTertibSettings from './TataTertibSettings';

// Placeholder teks penjelasan pop-up saat memilih mode (mudah disesuaikan)
const MODE_INFO = {
    poin: {
        title: 'Aktifkan Mode Berbasis Poin?',
        badge: 'Metode Akumulasi Poin',
        subtitle: 'Metode ini cocok bagi sekolah yang menilai kedisiplinan siswa menggunakan bobot angka poin.',
        points: [
            {
                label: 'Pencatatan Pelanggaran',
                desc: 'Setiap pelanggaran dicatat menggunakan bobot angka poin (misal: +5, +10, +20) yang terus terakumulasi.',
            },
            {
                label: 'Pencatatan Prestasi',
                desc: 'Prestasi dicatat sebagai poin prestasi yang dapat menjadi penyeimbang/pengurang skor pelanggaran siswa.',
            },
            {
                label: 'Sanksi & Tindak Lanjut',
                desc: 'Status sanksi dan tindak lanjut guru ditentukan otomatis berdasarkan rentang (range) total poin pada tab Aturan Sanksi.',
            },
        ],
        note: 'Selama mode ini aktif, halaman Catat Rekam Jejak, Buku Siswa, Buku Sanksi, dan cetak laporan akan menampilkan data berbasis poin.',
    },
    pasal: {
        title: 'Aktifkan Mode Berbasis Pasal?',
        badge: 'Metode Tata Tertib & SP',
        subtitle: 'Metode ini cocok bagi sekolah yang mengacu pada butir pasal tata tertib dan tahapan Surat Peringatan (SP).',
        points: [
            {
                label: 'Pencatatan Pelanggaran',
                desc: 'Pelanggaran dicatat berdasarkan butir pasal tata tertib dengan kategori tingkat pelanggaran (Ringan, Sedang, Berat) tanpa bobot angka poin.',
            },
            {
                label: 'Pencatatan Prestasi',
                desc: 'Prestasi tetap dicatat sebagai rekam jejak penghargaan siswa dan tidak mengurangi jumlah pelanggaran pasal.',
            },
            {
                label: 'Sanksi & Ambang SP',
                desc: 'Tahapan SP (SP1, SP2, SP3, dst.) dan rekomendasi tindakan dihitung otomatis dari jumlah pelanggaran sesuai aturan pada tab Ambang SP.',
            },
        ],
        note: 'Selama mode ini aktif, halaman Catat Rekam Jejak, Buku Siswa, Buku Sanksi, dan cetak laporan akan menampilkan data berbasis pasal.',
    },
};

const MasterDataSettings = ({
    masterPoints,
    onSavePoints,
    sanctionRules,
    onSaveSanctions,
    tataTertib,
    sanctionMode,
    onSaveMode,
    onSaveTataTertib,
    activeSection = null,
    onSectionChange = null,
}) => {
    const pasalMode = sanctionMode === 'pasal';

    // Tab Utama: 'points' | 'sanctions' | 'tatatertib'
    const [activeTab, setActiveTab] = useState(pasalMode ? 'tatatertib' : 'points');
    // Sub Tab untuk Poin: 'violation' | 'achievement'
    const [pointSubTab, setPointSubTab] = useState('violation');
    // Sub-bagian Tata Tertib saat mode pasal: 'pasal' (pelanggaran) | 'sp' (ambang SP)
    const [tataSub, setTataSub] = useState('pasal');

    // State pop-up konfirmasi ganti mode: 'poin' | 'pasal' | null
    const [pendingMode, setPendingMode] = useState(null);

    const fileInputRef = useRef(null);

    // State untuk Seleksi & Edit
    const [selectedIds, setSelectedIds] = useState([]);
    const [editingItem, setEditingItem] = useState(null);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);

    // --- STATE DATA UTAMA ---
    const [pointItems, setPointItems] = useState(masterPoints || []);
    const [sanctionItems, setSanctionItems] = useState(sanctionRules || []);

    useEffect(() => {
        setPointItems(masterPoints || []);
    }, [masterPoints]);

    useEffect(() => {
        setSanctionItems(sanctionRules || []);
    }, [sanctionRules]);

    // Sinkronkan tab internal dengan activeSection & mode dari URL
    useEffect(() => {
        if (pasalMode) {
            if (activeSection === 'ambang-sp') {
                setActiveTab('tatatertib');
                setTataSub('sp');
            } else if (activeSection === 'poin-prestasi') {
                setActiveTab('points');
                setPointSubTab('achievement');
            } else if (activeSection === 'pelanggaran' || activeSection === 'overview' || !activeSection) {
                setActiveTab('tatatertib');
                setTataSub('pasal');
            }
            return;
        }

        // Mode berbasis poin
        if (activeSection === 'pelanggaran' || activeSection === 'overview' || !activeSection) {
            setActiveTab('points');
            setPointSubTab('violation');
        } else if (activeSection === 'prestasi') {
            setActiveTab('points');
            setPointSubTab('achievement');
        } else if (activeSection === 'aturan-sanksi') {
            setActiveTab('sanctions');
        }
    }, [pasalMode, activeSection]);

    // State Form Tambah Baru
    const [newPoint, setNewPoint] = useState({ code: '', label: '', point: 5 });
    const [newSanction, setNewSanction] = useState({ min: 0, max: 0, action: '', penalty: '' });

    // Reset seleksi saat ganti tab
    useEffect(() => {
        setSelectedIds([]);
        setEditingItem(null);
        setIsEditModalOpen(false);
    }, [activeTab, pointSubTab, tataSub]);

    // FILTER DATA POIN BERDASARKAN SUB-TAB
    const filteredPoints = pointItems.filter(item => item.type === pointSubTab);

    // HELPER: Label Konteks Saat Ini
    const getCurrentContextLabel = () => {
        if (activeTab === 'sanctions') return 'Aturan Sanksi';
        return pointSubTab === 'violation' ? 'Poin Pelanggaran' : 'Poin Prestasi';
    };

    // Buka pop-up penjelasan sebelum mengaktifkan mode baru
    const handleModeSelect = (nextMode) => {
        if (nextMode === sanctionMode) return;
        setPendingMode(nextMode);
    };

    const handleConfirmModeChange = () => {
        if (!pendingMode) return;
        const targetMode = pendingMode;
        setPendingMode(null);
        if (typeof onSaveMode === 'function') {
            onSaveMode(targetMode);
        }
    };

    const handleTabSelect = (id) => {
        if (id === 'achievement') {
            setActiveTab('points');
            setPointSubTab('achievement');
            if (typeof onSectionChange === 'function') {
                onSectionChange(pasalMode ? 'poin-prestasi' : 'prestasi');
            }
            return;
        }
        if (id === 'violation') {
            if (pasalMode) {
                setActiveTab('tatatertib');
                setTataSub('pasal');
                if (typeof onSectionChange === 'function') onSectionChange('pelanggaran');
            } else {
                setActiveTab('points');
                setPointSubTab('violation');
                if (typeof onSectionChange === 'function') onSectionChange('pelanggaran');
            }
            return;
        }
        if (pasalMode) {
            setActiveTab('tatatertib');
            setTataSub('sp');
            if (typeof onSectionChange === 'function') onSectionChange('ambang-sp');
        } else {
            setActiveTab('sanctions');
            if (typeof onSectionChange === 'function') onSectionChange('aturan-sanksi');
        }
    };

    // ==========================================
    // 1. LOGIC SELEKSI & MASAL (BULK ACTIONS)
    // ==========================================
    const handleSelectAll = (e) => {
        if (e.target.checked) {
            const visibleIds = activeTab === 'points'
                ? filteredPoints.map(i => i.id)
                : sanctionItems.map(i => i.id);
            setSelectedIds(visibleIds);
        } else {
            setSelectedIds([]);
        }
    };

    const handleSelectOne = (id) => {
        if (selectedIds.includes(id)) {
            setSelectedIds(selectedIds.filter(itemId => itemId !== id));
        } else {
            setSelectedIds([...selectedIds, id]);
        }
    };

    const handleBulkDelete = () => {
        if (!confirm(`Yakin ingin menghapus ${selectedIds.length} data terpilih dari ${getCurrentContextLabel()}?`)) return;

        if (activeTab === 'points') {
            const updated = pointItems.filter(i => !selectedIds.includes(i.id));
            setPointItems(updated);
            onSavePoints(updated);
        } else {
            const updated = sanctionItems.filter(i => !selectedIds.includes(i.id));
            setSanctionItems(updated);
            onSaveSanctions(updated);
        }
        setSelectedIds([]);
    };

    // ==========================================
    // 2. LOGIC CRUD (ADD / EDIT / DELETE)
    // ==========================================
    const handleAddPoint = () => {
        if (!newPoint.code || !newPoint.label) return alert("Kode dan Nama wajib diisi");

        const payload = {
            ...newPoint,
            id: Date.now().toString(),
            type: pointSubTab
        };

        const updated = [...pointItems, payload];
        setPointItems(updated);
        setNewPoint({ code: '', label: '', point: 5 });
        onSavePoints(updated);
    };

    const handleDeletePoint = (id) => {
        if (confirm("Hapus item ini?")) {
            const updated = pointItems.filter(i => i.id !== id);
            setPointItems(updated);
            onSavePoints(updated);
        }
    };

    const handleAddSanction = () => {
        if (!newSanction.action) return alert("Tindak lanjut wajib diisi");
        const updated = [...sanctionItems, { ...newSanction, id: Date.now().toString() }];
        updated.sort((a, b) => a.min - b.min);
        setSanctionItems(updated);
        setNewSanction({ min: 0, max: 0, action: '', penalty: '' });
        onSaveSanctions(updated);
    };

    const handleDeleteSanction = (id) => {
        if (confirm("Hapus aturan sanksi ini?")) {
            const updated = sanctionItems.filter(i => i.id !== id);
            setSanctionItems(updated);
            onSaveSanctions(updated);
        }
    };

    const handleEditClick = (item) => {
        setEditingItem(item);
        setIsEditModalOpen(true);
    };

    const handleSaveEdit = () => {
        if (activeTab === 'points') {
            const updated = pointItems.map(i => i.id === editingItem.id ? editingItem : i);
            setPointItems(updated);
            onSavePoints(updated);
        } else {
            const updated = sanctionItems.map(i => i.id === editingItem.id ? editingItem : i);
            updated.sort((a, b) => a.min - b.min);
            setSanctionItems(updated);
            onSaveSanctions(updated);
        }
        setIsEditModalOpen(false);
        setEditingItem(null);
    };

    // ==========================================
    // 3. FITUR EXCEL (IMPORT / EXPORT KONTEKSTUAL)
    // ==========================================
    const handleDownloadTemplate = () => {
        let data = [];
        let fileName = "";

        if (activeTab === 'points') {
            if (pointSubTab === 'violation') {
                fileName = "Template_Poin_Pelanggaran.xlsx";
                data = [
                    { code: "A01", label: "Terlambat Masuk Sekolah", point: 5 },
                    { code: "A02", label: "Tidak Memakai Dasi", point: 10 },
                    { code: "B01", label: "Membolos Jam Pelajaran", point: 20 },
                ];
            } else {
                fileName = "Template_Poin_Prestasi.xlsx";
                data = [
                    { code: "PR01", label: "Juara 1 Tingkat Kelas", point: 10 },
                    { code: "PR02", label: "Juara Lomba Tingkat Kota", point: 25 },
                    { code: "PR03", label: "Menjadi Petugas Upacara", point: 5 },
                ];
            }
        } else {
            fileName = "Template_Aturan_Sanksi.xlsx";
            data = [
                { min: 10, max: 25, action: "Panggilan Wali Kelas", penalty: "Teguran Lisan" },
                { min: 26, max: 50, action: "Panggilan Orang Tua 1", penalty: "Skorsing 3 Hari" },
            ];
        }

        const ws = XLSX.utils.json_to_sheet(data);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Template");
        XLSX.writeFile(wb, fileName);
    };

    const handleFileUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (evt) => {
            const bstr = evt.target.result;
            const wb = XLSX.read(bstr, { type: 'binary' });
            const wsname = wb.SheetNames[0];
            const ws = wb.Sheets[wsname];
            const jsonData = XLSX.utils.sheet_to_json(ws);

            if (activeTab === 'points') {
                const formattedData = jsonData.map((item, index) => ({
                    id: `import-${Date.now()}-${index}`,
                    code: item.code ? String(item.code) : `UKN-${index}`,
                    label: item.label || 'Tanpa Keterangan',
                    point: parseInt(item.point, 10) || 0,
                    type: pointSubTab
                }));

                const merged = [...pointItems, ...formattedData];
                setPointItems(merged);
                onSavePoints(merged);
                alert(`Berhasil mengimpor ${formattedData.length} data ke dalam daftar ${pointSubTab === 'violation' ? 'PELANGGARAN' : 'PRESTASI'}!`);
            } else {
                const formattedData = jsonData.map((item, index) => ({
                    id: `import-${Date.now()}-${index}`,
                    min: parseInt(item.min, 10) || 0,
                    max: parseInt(item.max, 10) || 0,
                    action: item.action || 'Tindak Lanjut Standar',
                    penalty: item.penalty || ''
                }));

                const merged = [...sanctionItems, ...formattedData].sort((a, b) => a.min - b.min);
                setSanctionItems(merged);
                onSaveSanctions(merged);
                alert(`Berhasil mengimpor ${formattedData.length} aturan sanksi!`);
            }
        };
        reader.readAsBinaryString(file);
        e.target.value = null;
    };

    const tabAktif = activeTab === 'points'
        ? pointSubTab
        : activeTab === 'tatatertib'
          ? (tataSub === 'sp' ? 'sanksi' : 'violation')
          : 'sanksi';

    const tabs = [
        { id: 'violation', label: pasalMode ? 'Pasal Pelanggaran' : 'Poin Pelanggaran', Icon: AlertTriangle, warna: 'text-red-600 border-red-500' },
        { id: 'achievement', label: 'Poin Prestasi', Icon: Trophy, warna: 'text-green-600 border-green-500' },
        { id: 'sanksi', label: pasalMode ? 'Ambang SP' : 'Aturan Sanksi', Icon: Gavel, warna: 'text-teal-700 border-teal-600' },
    ];

    const pendingInfo = pendingMode ? MODE_INFO[pendingMode] : null;

    return (
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 mb-8">
            {/* --- HEADER --- */}
            <div className="mb-5">
                <h2 className="text-lg font-bold text-slate-800">Master Data & Aturan</h2>
                <p className="text-xs text-slate-500">Atur poin, sanksi, dan tata tertib. Mode sanksi menentukan cara sanksi dihitung.</p>
            </div>

            {/* --- MODE SANKSI --- */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 mb-5">
                <p className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-2">Mode Sanksi Sekolah</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {[
                        { id: 'poin', label: 'Berbasis Poin', desc: 'Sanksi dihitung dari total poin pelanggaran.' },
                        { id: 'pasal', label: 'Berbasis Pasal', desc: 'Pelanggaran dicatat per butir pasal; SP mengikuti tata tertib.' },
                    ].map(m => {
                        const aktif = sanctionMode === m.id;
                        return (
                            <button
                                key={m.id}
                                type="button"
                                onClick={() => handleModeSelect(m.id)}
                                className={`text-left p-3 rounded-lg border-2 transition-all ${aktif ? 'bg-white border-teal-600 shadow-sm' : 'bg-white/60 border-transparent hover:border-slate-300'}`}
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                        <span className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${aktif ? 'border-teal-600' : 'border-slate-300'}`}>
                                            {aktif && <span className="w-2 h-2 rounded-full bg-teal-600" />}
                                        </span>
                                        <span className="font-bold text-sm text-slate-800">{m.label}</span>
                                    </div>
                                    {aktif && (
                                        <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200">
                                            Aktif
                                        </span>
                                    )}
                                </div>
                                <p className="text-xs text-slate-500 mt-1 ml-6">{m.desc}</p>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* --- TAB UTAMA --- */}
            <div className="flex border-b border-slate-200 mb-5">
                {tabs.map(t => {
                    const aktif = tabAktif === t.id;
                    return (
                        <button
                            key={t.id}
                            type="button"
                            onClick={() => handleTabSelect(t.id)}
                            className={`flex-1 md:flex-none px-3 md:px-5 pb-3 pt-1 text-xs md:text-sm font-bold flex items-center justify-center gap-1.5 border-b-2 -mb-px transition-colors ${aktif ? t.warna : 'border-transparent text-slate-500 hover:text-slate-700'}`}
                        >
                            <t.Icon size={15} className="shrink-0" />
                            <span className="truncate">{t.label}</span>
                        </button>
                    );
                })}
            </div>

            {/* --- KONTEN TAB 1: MASTER POIN --- */}
            {activeTab === 'points' && (
                <div className="animate-in fade-in">
                    <div className="flex flex-wrap gap-3 mb-6 bg-slate-50 p-3 rounded-lg items-center border border-slate-100">
                        {selectedIds.length > 0 ? (
                            <div className="flex items-center gap-2 mr-auto animate-in fade-in">
                                <span className="text-xs font-bold text-slate-700 bg-white px-2 py-1 rounded border border-slate-300">
                                    {selectedIds.length} Dipilih
                                </span>
                                <button onClick={handleBulkDelete} className="bg-red-600 text-white px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 hover:bg-red-700">
                                    <Trash2 size={14} /> Hapus
                                </button>
                            </div>
                        ) : (
                            <p className="text-xs font-bold text-slate-500 mr-auto uppercase tracking-wide">
                                Menu {pointSubTab === 'violation' ? 'Pelanggaran' : 'Prestasi'}:
                            </p>
                        )}

                        <button onClick={handleDownloadTemplate} className="bg-white border border-slate-300 text-slate-600 px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 hover:bg-slate-50">
                            <Download size={14} /> Template {pointSubTab === 'violation' ? 'Pelanggaran' : 'Prestasi'}
                        </button>

                        <div className="relative">
                            <input type="file" accept=".xlsx, .xls" onChange={handleFileUpload} className="hidden" ref={fileInputRef} />
                            <button onClick={() => fileInputRef.current.click()} className="bg-green-600 text-white px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 hover:bg-green-700">
                                <FileUp size={14} /> Import {pointSubTab === 'violation' ? 'Pelanggaran' : 'Prestasi'}
                            </button>
                        </div>
                    </div>

                    <div className={`grid grid-cols-1 md:grid-cols-4 gap-3 mb-6 p-4 rounded-lg border ${pointSubTab === 'violation' ? 'bg-red-50 border-red-100' : 'bg-green-50 border-green-100'}`}>
                        <div className="md:col-span-4 mb-1">
                            <h4 className={`text-xs font-bold uppercase ${pointSubTab === 'violation' ? 'text-red-600' : 'text-green-600'}`}>
                                + Tambah {pointSubTab === 'violation' ? 'Pelanggaran' : 'Prestasi'} Manual
                            </h4>
                        </div>
                        <input
                            placeholder="Kode (Cth: A01)"
                            className="p-2 border rounded text-sm uppercase bg-white"
                            value={newPoint.code}
                            onChange={e => setNewPoint({ ...newPoint, code: e.target.value.toUpperCase() })}
                        />
                        <input
                            placeholder="Keterangan / Nama"
                            className="p-2 border rounded text-sm md:col-span-2 bg-white"
                            value={newPoint.label}
                            onChange={e => setNewPoint({ ...newPoint, label: e.target.value })}
                        />
                        <div className="flex gap-2">
                            <input
                                type="number"
                                placeholder="Poin"
                                className="p-2 border rounded text-sm w-20 bg-white"
                                value={newPoint.point}
                                onChange={e => setNewPoint({ ...newPoint, point: parseInt(e.target.value, 10) || 0 })}
                            />
                            <button
                                type="button"
                                onClick={handleAddPoint}
                                className={`flex-1 text-white rounded hover:opacity-90 flex items-center justify-center ${pointSubTab === 'violation' ? 'bg-red-600' : 'bg-green-600'}`}
                            >
                                <Plus size={18} /> Tambah
                            </button>
                        </div>
                    </div>

                    <div className="overflow-x-auto max-h-[500px] overflow-y-auto border rounded-lg">
                        <table className="w-full text-sm text-left">
                            <thead className="bg-slate-100 text-slate-600 font-bold uppercase text-xs sticky top-0 shadow-sm z-10">
                                <tr>
                                    <th className="p-3 w-10 text-center">
                                        <input
                                            type="checkbox"
                                            onChange={handleSelectAll}
                                            checked={filteredPoints.length > 0 && selectedIds.length === filteredPoints.length}
                                        />
                                    </th>
                                    <th className="p-3">Kode</th>
                                    <th className="p-3">Keterangan</th>
                                    <th className="p-3 text-center">Poin</th>
                                    <th className="p-3 text-center w-24">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 bg-white">
                                {filteredPoints.map((item) => (
                                    <tr key={item.id} className={`hover:bg-slate-50 transition-colors ${selectedIds.includes(item.id) ? 'bg-blue-50' : ''}`}>
                                        <td className="p-3 text-center">
                                            <input
                                                type="checkbox"
                                                checked={selectedIds.includes(item.id)}
                                                onChange={() => handleSelectOne(item.id)}
                                            />
                                        </td>
                                        <td className="p-3 font-mono font-bold text-slate-700">{item.code}</td>
                                        <td className="p-3">{item.label}</td>
                                        <td className={`p-3 text-center font-bold ${pointSubTab === 'violation' ? 'text-red-600' : 'text-green-600'}`}>
                                            {item.point}
                                        </td>
                                        <td className="p-3 flex justify-center gap-2">
                                            <button type="button" onClick={() => handleEditClick(item)} className="text-blue-400 hover:text-blue-600 p-1 rounded hover:bg-blue-100">
                                                <Edit size={16} />
                                            </button>
                                            <button type="button" onClick={() => handleDeletePoint(item.id)} className="text-red-400 hover:text-red-600 p-1 rounded hover:bg-red-100">
                                                <Trash2 size={16} />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                                {filteredPoints.length === 0 && (
                                    <tr>
                                        <td colSpan="5" className="p-8 text-center text-slate-400 italic">
                                            Tidak ada data {pointSubTab === 'violation' ? 'pelanggaran' : 'prestasi'}.<br />
                                            Gunakan form di atas atau import excel.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* --- KONTEN TAB 2: TATA TERTIB (PASAL) --- */}
            {activeTab === 'tatatertib' && (
                <TataTertibSettings
                    key={tataSub}
                    subAwal={tataSub}
                    tataTertib={tataTertib}
                    sanctionMode={sanctionMode}
                    onSaveMode={handleModeSelect}
                    onSaveTataTertib={onSaveTataTertib}
                />
            )}

            {/* --- KONTEN TAB 3: SANKSI --- */}
            {activeTab === 'sanctions' && (
                <div className="animate-in fade-in">
                    <div className="flex flex-wrap gap-3 mb-6 bg-slate-50 p-3 rounded-lg items-center border border-slate-100">
                        {selectedIds.length > 0 ? (
                            <div className="flex items-center gap-2 mr-auto animate-in fade-in">
                                <span className="text-xs font-bold text-slate-700 bg-white px-2 py-1 rounded border border-slate-300">
                                    {selectedIds.length} Dipilih
                                </span>
                                <button onClick={handleBulkDelete} className="bg-red-600 text-white px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 hover:bg-red-700">
                                    <Trash2 size={14} /> Hapus
                                </button>
                            </div>
                        ) : (
                            <p className="text-xs font-bold text-slate-500 mr-auto uppercase tracking-wide">
                                Menu Aturan Sanksi:
                            </p>
                        )}

                        <button onClick={handleDownloadTemplate} className="bg-white border border-slate-300 text-slate-600 px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 hover:bg-slate-50">
                            <Download size={14} /> Template Sanksi
                        </button>

                        <div className="relative">
                            <input type="file" accept=".xlsx, .xls" onChange={handleFileUpload} className="hidden" ref={fileInputRef} />
                            <button onClick={() => fileInputRef.current.click()} className="bg-green-600 text-white px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 hover:bg-green-700">
                                <FileUp size={14} /> Import Sanksi
                            </button>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-6 gap-3 mb-6 bg-slate-50 p-4 rounded-lg border border-slate-200">
                        <div className="md:col-span-1">
                            <label className="text-[10px] font-bold uppercase text-slate-500">Min</label>
                            <input
                                type="number"
                                className="p-2 border rounded text-sm w-full"
                                value={newSanction.min}
                                onChange={e => setNewSanction({ ...newSanction, min: parseInt(e.target.value, 10) || 0 })}
                            />
                        </div>
                        <div className="md:col-span-1">
                            <label className="text-[10px] font-bold uppercase text-slate-500">Max</label>
                            <input
                                type="number"
                                className="p-2 border rounded text-sm w-full"
                                value={newSanction.max}
                                onChange={e => setNewSanction({ ...newSanction, max: parseInt(e.target.value, 10) || 0 })}
                            />
                        </div>
                        <div className="md:col-span-2">
                            <label className="text-[10px] font-bold uppercase text-slate-500">Tindak Lanjut</label>
                            <input
                                placeholder="Aksi Guru..."
                                className="p-2 border rounded text-sm w-full"
                                value={newSanction.action}
                                onChange={e => setNewSanction({ ...newSanction, action: e.target.value })}
                            />
                        </div>
                        <div className="md:col-span-2 flex gap-2 items-end">
                            <div className="flex-1">
                                <label className="text-[10px] font-bold uppercase text-slate-500">Sanksi</label>
                                <input
                                    placeholder="Hukuman Siswa..."
                                    className="p-2 border rounded text-sm w-full"
                                    value={newSanction.penalty}
                                    onChange={e => setNewSanction({ ...newSanction, penalty: e.target.value })}
                                />
                            </div>
                            <button type="button" onClick={handleAddSanction} className="bg-green-500 text-white rounded hover:bg-green-600 px-3 py-2 h-[38px]">
                                <Plus size={18} />
                            </button>
                        </div>
                    </div>

                    <div className="overflow-x-auto border rounded-lg">
                        <table className="w-full text-sm text-left">
                            <thead className="bg-slate-100 text-slate-600 font-bold uppercase text-xs">
                                <tr>
                                    <th className="p-3 w-10 text-center">
                                        <input
                                            type="checkbox"
                                            onChange={handleSelectAll}
                                            checked={sanctionItems.length > 0 && selectedIds.length === sanctionItems.length}
                                        />
                                    </th>
                                    <th className="p-3 w-32">Range Poin</th>
                                    <th className="p-3">Tindak Lanjut (Untuk Guru)</th>
                                    <th className="p-3">Sanksi (Untuk Siswa)</th>
                                    <th className="p-3 text-center w-24">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 bg-white">
                                {sanctionItems.map((item) => (
                                    <tr key={item.id} className={`hover:bg-blue-50 transition-colors ${selectedIds.includes(item.id) ? 'bg-blue-50' : ''}`}>
                                        <td className="p-3 text-center">
                                            <input
                                                type="checkbox"
                                                checked={selectedIds.includes(item.id)}
                                                onChange={() => handleSelectOne(item.id)}
                                            />
                                        </td>
                                        <td className="p-3 font-bold text-red-600">
                                            {item.min} - {item.max} Poin
                                        </td>
                                        <td className="p-3">{item.action}</td>
                                        <td className="p-3 italic text-slate-500">{item.penalty || '-'}</td>
                                        <td className="p-3 flex justify-center gap-2">
                                            <button type="button" onClick={() => handleEditClick(item)} className="text-blue-400 hover:text-blue-600 p-1 rounded hover:bg-blue-100">
                                                <Edit size={16} />
                                            </button>
                                            <button type="button" onClick={() => handleDeleteSanction(item.id)} className="text-red-400 hover:text-red-600 p-1 rounded hover:bg-red-100">
                                                <Trash2 size={16} />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                                {sanctionItems.length === 0 && (
                                    <tr>
                                        <td colSpan="5" className="p-8 text-center text-slate-400 italic">Belum ada aturan sanksi.</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* --- MODAL KONFIRMASI & PENJELASAN MODE SANKSI --- */}
            {pendingMode && pendingInfo && (
                <div
                    className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
                    onClick={() => setPendingMode(null)}
                >
                    <div
                        className="bg-white rounded-2xl w-full max-w-lg shadow-2xl border border-slate-200 overflow-hidden animate-in zoom-in-95 duration-200"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Header Modal */}
                        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-start justify-between gap-3">
                            <div>
                                <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-teal-100 text-teal-800 mb-1.5">
                                    <Info size={12} /> {pendingInfo.badge}
                                </span>
                                <h3 className="text-lg font-bold text-slate-800">{pendingInfo.title}</h3>
                                <p className="text-xs text-slate-500 mt-0.5">{pendingInfo.subtitle}</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setPendingMode(null)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200/70 transition-colors"
                                aria-label="Tutup"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        {/* Body Penjelasan */}
                        <div className="p-6 space-y-3">
                            {pendingInfo.points.map((item) => (
                                <div key={item.label} className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                                    <CheckCircle2 size={18} className="text-teal-600 shrink-0 mt-0.5" />
                                    <div>
                                        <p className="text-xs font-bold text-slate-800 uppercase tracking-wide">{item.label}</p>
                                        <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{item.desc}</p>
                                    </div>
                                </div>
                            ))}

                            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 leading-relaxed">
                                <span className="font-bold">Catatan: </span>
                                {pendingInfo.note}
                            </div>
                        </div>

                        {/* Footer Aksi */}
                        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setPendingMode(null)}
                                className="px-4 py-2 text-xs md:text-sm font-bold text-slate-600 hover:bg-slate-200/70 rounded-lg transition-colors"
                            >
                                Batal
                            </button>
                            <button
                                type="button"
                                onClick={handleConfirmModeChange}
                                className="px-4 py-2 text-xs md:text-sm font-bold bg-teal-600 text-white rounded-lg hover:bg-teal-700 shadow-sm transition-colors"
                            >
                                Ya, Aktifkan {pendingMode === 'pasal' ? 'Berbasis Pasal' : 'Berbasis Poin'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* --- MODAL EDIT --- */}
            {isEditModalOpen && editingItem && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-xl p-6 w-full max-w-md shadow-2xl animate-in zoom-in-95">
                        <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                            <Edit size={20} className="text-blue-600" />
                            Edit {activeTab === 'points' ? (editingItem.type === 'violation' ? 'Pelanggaran' : 'Prestasi') : 'Aturan Sanksi'}
                        </h3>

                        <div className="space-y-3">
                            {activeTab === 'points' ? (
                                <>
                                    <div>
                                        <label className="text-xs font-bold text-slate-500">Kode</label>
                                        <input className="w-full p-2 border rounded" value={editingItem.code} onChange={e => setEditingItem({ ...editingItem, code: e.target.value })} />
                                    </div>
                                    <div>
                                        <label className="text-xs font-bold text-slate-500">Keterangan</label>
                                        <input className="w-full p-2 border rounded" value={editingItem.label} onChange={e => setEditingItem({ ...editingItem, label: e.target.value })} />
                                    </div>
                                    <div>
                                        <label className="text-xs font-bold text-slate-500">Poin</label>
                                        <input type="number" className="w-full p-2 border rounded" value={editingItem.point} onChange={e => setEditingItem({ ...editingItem, point: parseInt(e.target.value, 10) || 0 })} />
                                    </div>
                                </>
                            ) : (
                                <>
                                    <div className="flex gap-2">
                                        <div className="flex-1">
                                            <label className="text-xs font-bold text-slate-500">Min</label>
                                            <input type="number" className="w-full p-2 border rounded" value={editingItem.min} onChange={e => setEditingItem({ ...editingItem, min: parseInt(e.target.value, 10) || 0 })} />
                                        </div>
                                        <div className="flex-1">
                                            <label className="text-xs font-bold text-slate-500">Max</label>
                                            <input type="number" className="w-full p-2 border rounded" value={editingItem.max} onChange={e => setEditingItem({ ...editingItem, max: parseInt(e.target.value, 10) || 0 })} />
                                        </div>
                                    </div>
                                    <div>
                                        <label className="text-xs font-bold text-slate-500">Tindak Lanjut</label>
                                        <input className="w-full p-2 border rounded" value={editingItem.action} onChange={e => setEditingItem({ ...editingItem, action: e.target.value })} />
                                    </div>
                                    <div>
                                        <label className="text-xs font-bold text-slate-500">Sanksi</label>
                                        <input className="w-full p-2 border rounded" value={editingItem.penalty} onChange={e => setEditingItem({ ...editingItem, penalty: e.target.value })} />
                                    </div>
                                </>
                            )}
                        </div>

                        <div className="flex justify-end gap-2 mt-6">
                            <button type="button" onClick={() => setIsEditModalOpen(false)} className="px-4 py-2 text-slate-500 hover:bg-slate-100 rounded-lg">Batal</button>
                            <button type="button" onClick={handleSaveEdit} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">Simpan Perubahan</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default MasterDataSettings;