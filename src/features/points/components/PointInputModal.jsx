import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { 
    X, Search, ChevronDown, Edit, Trash2, 
    RefreshCcw, PlusCircle, AlertTriangle, Trophy, Calendar, Clock, GripVertical,
    Users, Zap, Check
} from 'lucide-react';
import { KATEGORI_LABEL } from '../../../common/utils/tataTertib';

const PointInputModal = ({ 
    isOpen, onClose, student, activeTab, setActiveTab,
    masterPoints, pointLogs, onSubmit, onUpdate, onDelete, sanctionMode,
    students = []
}) => {
    // --- STATE FORM ---
    const [formData, setFormData] = useState({
        code: '', value: 5, description: '', date: new Date().toISOString().slice(0, 10)
    });
    const [editingLogId, setEditingLogId] = useState(null);

    // --- STATE BATCH MODE (TAHAP 3 - OPSIONAL) ---
    const [isBatchMode, setIsBatchMode] = useState(false);
    const [batchStudentIds, setBatchStudentIds] = useState([]);
    const [batchSearch, setBatchSearch] = useState('');

    // --- STATE UI ---
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const [dropdownSearch, setDropdownSearch] = useState('');
    const [drawerWidth, setDrawerWidth] = useState(500);
    
    // --- REFS ---
    const dropdownRef = useRef(null);
    const searchInputRef = useRef(null);
    const isResizingRef = useRef(false);

    const hasBatchSupport = Array.isArray(students) && students.length > 1;

    // --- EFFECTS ---
    useEffect(() => {
        if (isOpen) {
            resetForm();
            setIsBatchMode(false);
            setBatchStudentIds(student ? [student.id] : []);
            setBatchSearch('');
        }
    }, [isOpen, student]);

    // Auto-focus search dropdown
    useEffect(() => {
        if (isDropdownOpen && searchInputRef.current) {
            setTimeout(() => searchInputRef.current.focus(), 100);
        } else {
            setDropdownSearch('');
        }
    }, [isDropdownOpen]);

    // Close dropdown click outside
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setIsDropdownOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    // --- RESIZING LOGIC (PENGATUR LEBAR DINAMIS) ---
    const resize = useCallback((e) => {
        if (!isResizingRef.current) return;
        const newWidth = window.innerWidth - e.clientX;
        if (newWidth > 350 && newWidth < window.innerWidth * 0.9) {
             setDrawerWidth(newWidth);
        }
    }, []);

    const stopResizing = useCallback(() => {
        isResizingRef.current = false;
        document.removeEventListener('mousemove', resize);
        document.removeEventListener('mouseup', stopResizing);
        document.body.style.cursor = 'default';
    }, [resize]);

    const startResizing = useCallback((e) => {
        isResizingRef.current = true;
        document.addEventListener('mousemove', resize);
        document.addEventListener('mouseup', stopResizing);
        document.body.style.cursor = 'ew-resize';
        e.preventDefault();
    }, [resize, stopResizing]);

    // --- BUSINESS LOGIC ---
    const filteredOptions = useMemo(() => {
        const options = (masterPoints || []).filter(item => item.type === activeTab);
        if (!dropdownSearch) return options;
        const lower = dropdownSearch.toLowerCase();
        return options.filter(item => 
            String(item.code).toLowerCase().includes(lower) || 
            item.label.toLowerCase().includes(lower)
        );
    }, [masterPoints, activeTab, dropdownSearch]);

    // Preset 5 item paling sering digunakan (atau 5 item awal dari masterPoints)
    const quickPresets = useMemo(() => {
        const options = (masterPoints || []).filter(item => item.type === activeTab);
        if (options.length === 0) return [];

        const freqMap = {};
        (pointLogs || []).forEach(log => {
            if (log.type === activeTab && log.code) {
                const key = String(log.code);
                freqMap[key] = (freqMap[key] || 0) + 1;
            }
        });

        return [...options]
            .sort((a, b) => (freqMap[String(b.code)] || 0) - (freqMap[String(a.code)] || 0))
            .slice(0, 5);
    }, [masterPoints, pointLogs, activeTab]);

    const filteredBatchStudents = useMemo(() => {
        if (!hasBatchSupport) return [];
        const q = batchSearch.trim().toLowerCase();
        return students
            .filter(s =>
                !q ||
                (s.name || '').toLowerCase().includes(q) ||
                (s.class || '').toLowerCase().includes(q)
            )
            .slice(0, 30);
    }, [students, batchSearch, hasBatchSupport]);

    const studentHistory = useMemo(() => {
        if (!student) return [];
        return (pointLogs || [])
            .filter(log => log.studentId === student.id)
            .sort((a, b) => new Date(b.date) - new Date(a.date));
    }, [student, pointLogs]);

    const resetForm = () => {
        setFormData({ code: '', value: 5, description: '', date: new Date().toISOString().slice(0, 10) });
        setEditingLogId(null);
    };

    const handleSelectOption = (item) => {
        const autoDescription = `${item.code} - ${item.label}`;
        setFormData(prev => ({ 
            ...prev, 
            code: String(item.code), 
            description: autoDescription, 
            value: item.point 
        }));
        setIsDropdownOpen(false);
    };

    const handleEditLog = (log) => {
        if (log.type !== activeTab) setActiveTab(log.type);
        setIsBatchMode(false);
        setEditingLogId(log.id);
        setFormData({ code: log.code || '', value: log.value, description: log.description, date: log.date });
    };

    const toggleBatchStudent = (id) => {
        setBatchStudentIds(prev =>
            prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
        );
    };

    const isPasalMode = sanctionMode === 'pasal';
    const fieldLabel = isPasalMode ? (activeTab === 'violation' ? 'Kategori Pelanggaran' : 'Bidang') : 'Nilai Poin';
    const selectedOpt = (masterPoints || []).find(m => m.type === activeTab && String(m.code) === String(formData.code));

    const handleSubmit = async () => {
        if (!formData.code || !formData.description) {
            alert(`Harap pilih jenis ${activeTab === 'violation' ? 'pelanggaran' : 'prestasi'} terlebih dahulu.`);
            return;
        }

        const buildPayload = (targetStudent) => ({
            type: activeTab,
            value: formData.value,
            description: formData.description,
            studentId: targetStudent.id,
            studentName: targetStudent.name,
            class: targetStudent.class,
            date: formData.date,
            code: formData.code,
            basis: isPasalMode ? 'pasal' : 'poin',
            ...(isPasalMode && selectedOpt ? (
                activeTab === 'violation'
                    ? { kategori: selectedOpt.kategori || null }
                    : { bidang: selectedOpt.bidang || null }
            ) : {})
        });

        if (editingLogId) {
            onUpdate({ id: editingLogId, ...buildPayload(student) });
            alert("Data diperbarui!");
        } else if (isBatchMode && hasBatchSupport) {
            const targetList = students.filter(s => batchStudentIds.includes(s.id));
            if (targetList.length === 0) {
                alert("Pilih minimal satu siswa untuk input massal.");
                return;
            }
            for (const target of targetList) {
                await Promise.resolve(onSubmit(buildPayload(target)));
            }
            alert(`Data tersimpan untuk ${targetList.length} siswa!`);
            setIsBatchMode(false);
            setBatchStudentIds([student.id]);
            setBatchSearch('');
        } else {
            onSubmit(buildPayload(student));
            alert("Data tersimpan!");
        }
        resetForm();
    };

    if (!isOpen || !student) return null;

    return (
        <div className="fixed inset-0 z-[60] flex justify-end">
            {/* BACKDROP */}
            <div 
                className="absolute inset-0 bg-black/30 backdrop-blur-sm transition-opacity" 
                onClick={onClose}
            />

            {/* PANEL SAMPING RESIZABLE */}
            <div 
                className="relative h-full bg-white shadow-2xl flex animate-in slide-in-from-right duration-300"
                style={{ width: `${drawerWidth}px` }}
            >
                {/* --- RESIZE HANDLE --- */}
                <div 
                    onMouseDown={startResizing}
                    className="absolute left-0 top-0 bottom-0 w-1.5 bg-slate-200 hover:bg-blue-400 cursor-ew-resize z-10 transition-colors flex items-center justify-center group"
                    title="Geser untuk mengubah lebar"
                >
                    <GripVertical size={12} className="text-slate-400 group-hover:text-white opacity-0 group-hover:opacity-100 transition-opacity"/>
                </div>
                
                {/* KONTEN DRAWER */}
                <div className="flex-1 flex flex-col h-full border-l border-slate-200 bg-slate-50/50">
                    
                    {/* HEADER */}
                    <div className={`p-6 border-b flex justify-between items-start flex-shrink-0 bg-white ${activeTab === 'violation' ? 'border-red-100' : 'border-green-100'}`}>
                        <div>
                            <div className="flex items-center gap-3 mb-1">
                                <div className={`p-2 rounded-lg ${activeTab === 'violation' ? 'bg-red-100 text-red-600' : 'bg-green-100 text-green-600'}`}>
                                    {editingLogId ? <Edit size={24}/> : (activeTab === 'violation' ? <AlertTriangle size={24}/> : <Trophy size={24}/>)}
                                </div>
                                <div>
                                    <h2 className={`text-xl font-bold ${activeTab === 'violation' ? 'text-red-700' : 'text-green-700'}`}>
                                        {editingLogId ? 'Edit Catatan' : (activeTab === 'violation' ? 'Catat Pelanggaran' : 'Catat Prestasi')}
                                    </h2>
                                    <p className="text-sm text-slate-500 font-medium">Input data poin siswa ke sistem</p>
                                </div>
                            </div>
                        </div>
                        <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-full transition-colors text-slate-400 hover:text-slate-600">
                            <X size={24}/>
                        </button>
                    </div>

                    {/* INFO SISWA (Sticky) */}
                    <div className="px-6 py-4 bg-white border-b border-slate-100 flex items-center justify-between flex-shrink-0">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 font-bold text-lg">
                                {student.name.charAt(0)}
                            </div>
                            <div>
                                <h3 className="font-bold text-slate-800">{student.name}</h3>
                                <p className="text-xs text-slate-500">{student.class} • {student.nisn || 'No NISN'}</p>
                            </div>
                        </div>
                        <div className="text-right">
                             <span className="text-xs text-slate-400 uppercase font-bold">Total Poin Net</span>
                             <div className={`text-xl font-black ${student.netScore >= 50 ? 'text-red-600' : student.netScore >= 20 ? 'text-orange-500' : 'text-blue-600'}`}>
                                 {student.netScore}
                             </div>
                        </div>
                    </div>

                    {/* BODY (Scrollable) */}
                    <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
                        
                        {/* FORM SECTION */}
                        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
                            <div className="flex items-center justify-between border-b pb-2 mb-2">
                                <h4 className="text-sm font-bold text-slate-800 uppercase tracking-wide">Form Input</h4>
                                {!editingLogId && hasBatchSupport && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setIsBatchMode(prev => !prev);
                                            setBatchStudentIds(prev => prev.length ? prev : [student.id]);
                                        }}
                                        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors ${
                                            isBatchMode
                                                ? 'bg-blue-600 text-white border-blue-600'
                                                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-blue-50 hover:text-blue-600'
                                        }`}
                                    >
                                        <Users size={13} />
                                        {isBatchMode ? `Massal (${batchStudentIds.length})` : 'Pilih Banyak Siswa'}
                                    </button>
                                )}
                            </div>

                            {/* PANEL PILIH BANYAK SISWA (BATCH) */}
                            {isBatchMode && !editingLogId && hasBatchSupport && (
                                <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200 space-y-2">
                                    <div className="flex items-center justify-between text-xs font-bold text-blue-800">
                                        <span>Siswa Sasaran ({batchStudentIds.length} dipilih)</span>
                                        <button
                                            type="button"
                                            onClick={() => setBatchStudentIds([student.id])}
                                            className="text-[11px] underline text-blue-600 hover:text-blue-800"
                                        >
                                            Reset ke siswa ini
                                        </button>
                                    </div>
                                    <div className="relative">
                                        <Search size={14} className="absolute left-2.5 top-2.5 text-slate-400" />
                                        <input
                                            type="text"
                                            value={batchSearch}
                                            onChange={e => setBatchSearch(e.target.value)}
                                            placeholder="Cari nama / kelas siswa lain..."
                                            className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-blue-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                                        />
                                    </div>
                                    <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
                                        {filteredBatchStudents.map(s => {
                                            const checked = batchStudentIds.includes(s.id);
                                            return (
                                                <button
                                                    key={s.id}
                                                    type="button"
                                                    onClick={() => toggleBatchStudent(s.id)}
                                                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-left transition-colors ${
                                                        checked ? 'bg-blue-600 text-white font-semibold' : 'bg-white text-slate-700 hover:bg-blue-100/70'
                                                    }`}
                                                >
                                                    <span className="truncate">{s.name} <span className={checked ? 'text-blue-100' : 'text-slate-400'}>({s.class})</span></span>
                                                    {checked && <Check size={13} className="shrink-0" />}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}

                            {/* PRESET CEPAT (SERING DIPAKAI) */}
                            {quickPresets.length > 0 && (
                                <div>
                                    <label className="text-[11px] font-bold text-slate-500 uppercase mb-1.5 flex items-center gap-1">
                                        <Zap size={12} className="text-amber-500" /> Pilihan Cepat
                                    </label>
                                    <div className="flex flex-wrap gap-1.5">
                                        {quickPresets.map(opt => {
                                            const active = formData.code === String(opt.code);
                                            return (
                                                <button
                                                    key={opt.id || opt.code}
                                                    type="button"
                                                    onClick={() => handleSelectOption(opt)}
                                                    className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-all text-left max-w-full truncate ${
                                                        active
                                                            ? (activeTab === 'violation'
                                                                ? 'bg-red-600 text-white border-red-600'
                                                                : 'bg-green-600 text-white border-green-600')
                                                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-blue-300 hover:bg-blue-50'
                                                    }`}
                                                    title={`${opt.code} - ${opt.label}`}
                                                >
                                                    <span className="font-bold mr-1">{opt.code}</span>
                                                    {opt.label.length > 26 ? `${opt.label.slice(0, 26)}...` : opt.label}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                            
                            {/* DROPDOWN */}
                            <div className="relative" ref={dropdownRef}>
                                <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">
                                    Jenis {activeTab === 'violation' ? 'Pelanggaran' : 'Prestasi'} <span className="text-red-500">*</span>
                                </label>
                                <div 
                                    onClick={() => setIsDropdownOpen(!isDropdownOpen)} 
                                    className={`w-full p-3.5 border rounded-xl flex justify-between items-center cursor-pointer transition-all bg-slate-50 hover:bg-white hover:border-blue-400 ${isDropdownOpen ? 'ring-2 ring-blue-500 border-blue-500 bg-white' : 'border-slate-300'}`}
                                >
                                    <span className={`text-sm font-medium ${!formData.description ? 'text-slate-400' : 'text-slate-800'} line-clamp-1`}>
                                        {formData.description || "-- Pilih dari daftar --"}
                                    </span>
                                    <ChevronDown size={18} className={`text-slate-400 transition-transform ${isDropdownOpen ? 'rotate-180' : ''}`}/>
                                </div>

                                {isDropdownOpen && (
                                    <div className="absolute z-50 mt-2 w-full bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden animate-in fade-in zoom-in-95 flex flex-col max-h-60">
                                        <div className="p-2 border-b bg-slate-50 sticky top-0">
                                            <div className="relative">
                                                <Search size={14} className="absolute left-3 top-2.5 text-slate-400"/>
                                                <input ref={searchInputRef} type="text" placeholder="Cari kode atau nama..." className="w-full pl-9 pr-3 py-2 text-sm border rounded-lg focus:outline-none focus:border-blue-500 bg-white" value={dropdownSearch} onChange={(e) => setDropdownSearch(e.target.value)}/>
                                            </div>
                                        </div>
                                        <div className="overflow-y-auto flex-1">
                                            {filteredOptions.length > 0 ? filteredOptions.map(opt => (
                                                <div key={opt.id} onClick={() => handleSelectOption(opt)} className={`p-3 border-b border-slate-50 hover:bg-blue-50 cursor-pointer flex justify-between gap-3 ${formData.code === String(opt.code) ? 'bg-blue-50' : ''}`}>
                                                    <div className="flex-1">
                                                        <span className="text-[10px] font-bold text-slate-400 block mb-0.5">Kode: {opt.code}</span>
                                                        <p className="text-sm text-slate-700 font-medium">{opt.label}</p>
                                                    </div>
                                                    <div className={`font-bold text-xs px-2 py-1 h-fit rounded ${activeTab === 'violation' ? 'text-red-600 bg-red-100' : 'text-green-600 bg-green-100'}`}>{sanctionMode === 'pasal' ? (activeTab === 'violation' ? (KATEGORI_LABEL[opt.kategori] || '-') : (opt.bidang || '-')) : `${opt.point} Poin`}</div>
                                                </div>
                                            )) : <div className="p-4 text-center text-xs text-slate-400">Tidak ditemukan.</div>}
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="text-xs font-bold text-slate-500 uppercase mb-1.5 block">{fieldLabel}</label>
                                    {isPasalMode ? (
                                        <div className="w-full p-3 border border-slate-300 rounded-xl font-bold text-center bg-slate-100 text-slate-700">{selectedOpt ? (activeTab === 'violation' ? (KATEGORI_LABEL[selectedOpt.kategori] || '-') : (selectedOpt.bidang || '-')) : '-'}</div>
                                    ) : (
                                        <input type="number" className="w-full p-3 border border-slate-300 rounded-xl font-bold text-center focus:ring-2 focus:ring-blue-500 outline-none bg-slate-50" value={formData.value} onChange={e => setFormData({...formData, value: e.target.value})}/>
                                    )}
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-slate-500 uppercase mb-1.5 block">Tanggal Kejadian</label>
                                    <div className="relative">
                                        <Calendar className="absolute left-3 top-3 text-slate-400" size={18}/>
                                        <input type="date" className="w-full pl-10 pr-3 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none bg-slate-50" value={formData.date} onChange={e => setFormData({...formData, date: e.target.value})}/>
                                    </div>
                                </div>
                            </div>

                            {/* TOMBOL AKSI */}
                            <div className="flex gap-3 pt-4">
                                {editingLogId && <button onClick={resetForm} className="px-4 py-3 rounded-xl bg-slate-100 text-slate-600 font-bold text-sm hover:bg-slate-200 transition-colors">Batal Edit</button>}
                                <button onClick={handleSubmit} className={`flex-1 py-3 rounded-xl text-white font-bold shadow-md flex items-center justify-center gap-2 hover:brightness-110 active:scale-95 transition-all ${editingLogId ? 'bg-orange-500' : (activeTab === 'violation' ? 'bg-red-600' : 'bg-green-600')}`}>
                                    {editingLogId ? <RefreshCcw size={18}/> : <PlusCircle size={18}/>} 
                                    {editingLogId
                                        ? 'Simpan Perubahan'
                                        : (isBatchMode && hasBatchSupport
                                            ? `Simpan (${batchStudentIds.length} Siswa)`
                                            : 'Simpan Data')}
                                </button>
                            </div>
                        </div>

                        {/* HISTORY LIST */}
                        <div>
                             <h4 className="text-sm font-bold text-slate-800 uppercase tracking-wide mb-3 flex items-center gap-2">
                                 <Clock size={16}/> Track Record Siswa
                             </h4>
                             <div className="space-y-3">
                                {studentHistory.map(log => (
                                    <div key={log.id} className={`bg-white p-4 rounded-xl border shadow-sm transition-all flex gap-3 group ${editingLogId === log.id ? 'border-blue-500 ring-1 ring-blue-500 bg-blue-50/50' : 'border-slate-200 hover:border-slate-300'}`}>
                                        <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 mt-1 ${log.type === 'violation' ? 'bg-red-100 text-red-600' : 'bg-green-100 text-green-600'}`}>
                                            {log.type === 'violation' ? <AlertTriangle size={14}/> : <Trophy size={14}/>}
                                        </div>
                                        <div className="flex-1">
                                            <div className="flex justify-between items-start">
                                                <div>
                                                    <span className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${log.type === 'violation' ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'}`}>
                                                        {log.type === 'violation' ? 'Pelanggaran' : 'Prestasi'}
                                                    </span>
                                                    <span className="text-xs text-slate-400 ml-2">{log.date}</span>
                                                </div>
                                                <span className="font-bold text-slate-800 text-sm">{isPasalMode ? (log.type === 'violation' ? (KATEGORI_LABEL[log.kategori] || '-') : (log.bidang || '-')) : `${log.value} Poin`}</span>
                                            </div>
                                            <p className="text-sm text-slate-700 mt-1 leading-snug font-medium">{log.description}</p>
                                            
                                            <div className="flex gap-2 mt-2 opacity-100 md:opacity-0 group-hover:opacity-100 transition-opacity justify-end">
                                                <button onClick={() => handleEditLog(log)} className="flex items-center gap-1 px-2 py-1 text-xs font-medium text-blue-600 bg-blue-50 rounded hover:bg-blue-100 transition-colors">
                                                    <Edit size={12}/> Edit
                                                </button>
                                                <button onClick={() => onDelete(log.id)} className="flex items-center gap-1 px-2 py-1 text-xs font-medium text-red-600 bg-red-50 rounded hover:bg-red-100 transition-colors">
                                                    <Trash2 size={12}/> Hapus
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                                {studentHistory.length === 0 && (
                                    <div className="text-center py-8 text-slate-400 bg-white rounded-xl border border-dashed border-slate-200">
                                        <p className="text-sm">Belum ada riwayat poin.</p>
                                    </div>
                                )}
                             </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PointInputModal;