import { withSigners } from '../common/utils/signers';
import React from 'react';
import { Routes, Route, Navigate, useParams, useNavigate, useLocation } from 'react-router-dom';
import { LEGACY_REDIRECTS } from '../common/config/routeMap';

import GuruDashboard from '../features/dashboard/GuruDashboard';
import PresensiSiswa from '../features/presensi/PresensiSiswa';
import StudentManager from '../features/students/StudentManager';
import Journal from '../features/counseling/Journal';
import PointManager from '../features/points/PointManager';
import BukuSiswaListPage from '../features/points/BukuSiswaListPage';
import AchievementBook from '../features/achievements/AchievementBook';
import SanctionBook from '../features/sanctions/SanctionBook';
import Reports from '../features/reports/Reports';
import LetterManager from '../features/letters/LetterManager';
import MasterDataSettings from '../features/settings/MasterDataSettings';
import SchoolSettings from '../features/settings/SchoolSettings';
import AccountSettings from '../features/settings/AccountSettings';

import { addStudent, updateStudent, deleteStudent, importStudents, moveStudentsClass } from '../features/students/studentsService';
import { addJournal, updateJournal, deleteJournal } from '../features/counseling/journalService';
import { addPointLog, updatePointLog, deletePointLog } from '../features/points/pointsService';
import { saveSchoolSettings, saveMasterPoints, saveSanctionRules, saveTataTertib } from '../common/services/schoolSettingsService';
import { sinkronkanPeriodeCatatan } from '../features/settings/periodeSync';
import { pasalToMasterItems, prestasiToMasterItems, filterLogsByMode } from '../common/utils/tataTertib';

export default function GuruRoutes({
    appUser,
    students,
    journals,
    pointLogs,
    mySettings,
    masterPoints,
    sanctionRules,
    tataTertib,
    onUpdatePassword,
}) {
    const teacherId = appUser.id;

    // Mode sanksi: 'poin' (perilaku lama) atau 'pasal' (tata tertib)
    const sanctionMode = mySettings?.sanctionMode || 'poin';
    // Pejabat penandatangan dari Pengaturan Sekolah (alias untuk modul cetak)
    const signedSettings = withSigners(mySettings);
    const tata = tataTertib || { pasal: [], prestasi: [], spRules: [] };
    // Daftar pilihan input pelanggaran/prestasi mengikuti mode sekolah
    // Hanya catatan sesuai basis aktif yang diteruskan ke seluruh tampilan & cetak
    const pointLogsMode = filterLogsByMode(pointLogs, sanctionMode);
    const inputMasterPoints = sanctionMode === 'pasal'
        ? [...pasalToMasterItems(tata.pasal), ...prestasiToMasterItems(tata.prestasi)]
        : masterPoints;

    // Elemen halaman dengan modal cetak (dibagi antara rute utama dan rute /modal-cetak)
    const presensiEl = (
        <PresensiRoute user={appUser} students={students} settings={signedSettings} />
    );
    const studentPointBookEl = (
        <BukuSiswaListPage
            students={students}
            pointLogs={pointLogsMode}
            journals={journals}
            settings={signedSettings}
            sanctionRules={sanctionRules}
            sanctionMode={sanctionMode}
            tataTertib={tata}
            guruNama={appUser.fullName || appUser.name || 'Guru BK'}
            onSimpanPengaturanCetak={(jenis, opts) => saveSchoolSettings(mySettings, teacherId, { printDefaults: { ...(mySettings?.printDefaults || {}), dokumen: { ...(mySettings?.printDefaults?.dokumen || {}), [jenis]: { ttd: opts.ttd, paper: opts.paper, orientation: opts.orientation, kop: opts.kop, titimangsaAktif: opts.titimangsaAktif } } } })}
        />
    );
    const achievementBookEl = (
        <AchievementBook
            onSimpanPengaturanCetak={(jenis, opts) => saveSchoolSettings(mySettings, teacherId, { printDefaults: { ...(mySettings?.printDefaults || {}), dokumen: { ...(mySettings?.printDefaults?.dokumen || {}), [jenis]: { ttd: opts.ttd, paper: opts.paper, orientation: opts.orientation, kop: opts.kop, titimangsaAktif: opts.titimangsaAktif } } } })}
            students={students}
            pointLogs={pointLogsMode}
            settings={signedSettings}
            sanctionMode={sanctionMode}
            sanctionRules={sanctionRules}
            tataTertib={tata}
        />
    );
    const sanctionBookEl = (
        <SanctionBook
            onSimpanPengaturanCetak={(jenis, opts) => saveSchoolSettings(mySettings, teacherId, { printDefaults: { ...(mySettings?.printDefaults || {}), dokumen: { ...(mySettings?.printDefaults?.dokumen || {}), [jenis]: { ttd: opts.ttd, paper: opts.paper, orientation: opts.orientation, kop: opts.kop, titimangsaAktif: opts.titimangsaAktif } } } })}
            students={students}
            pointLogs={pointLogsMode}
            sanctionRules={sanctionRules}
            settings={signedSettings}
            tataTertib={tata}
            sanctionMode={sanctionMode}
        />
    );

    const letterManagerEl = (
        <LetterManager
            students={students}
            user={appUser}
            settings={mySettings}
            pointLogs={pointLogsMode}
            masterPoints={masterPoints}
            sanctionRules={sanctionRules}
        />
    );

    const masterPasalEl = (
        <MasterDataRoute
            forcedMode="pasal"
            masterPoints={masterPoints}
            onSavePoints={(items) => saveMasterPoints(teacherId, items)}
            sanctionRules={sanctionRules}
            onSaveSanctions={(items) => saveSanctionRules(teacherId, items)}
            tataTertib={tata}
            sanctionMode={sanctionMode}
            onSaveMode={(m) => saveSchoolSettings(mySettings, teacherId, { sanctionMode: m })}
            onSaveTataTertib={(d) => saveTataTertib(teacherId, d)}
        />
    );

    const masterPoinEl = (
        <MasterDataRoute
            forcedMode="poin"
            masterPoints={masterPoints}
            onSavePoints={(items) => saveMasterPoints(teacherId, items)}
            sanctionRules={sanctionRules}
            onSaveSanctions={(items) => saveSanctionRules(teacherId, items)}
            tataTertib={tata}
            sanctionMode={sanctionMode}
            onSaveMode={(m) => saveSchoolSettings(mySettings, teacherId, { sanctionMode: m })}
            onSaveTataTertib={(d) => saveTataTertib(teacherId, d)}
        />
    );

    return (
        <Routes>
            <Route path="/" element={<Navigate to="/dashboard/ringkasan" replace />} />
            <Route path="/dashboard" element={<Navigate to="/dashboard/ringkasan" replace />} />
            <Route path="/dashboard/:tab" element={
                <DashboardRoute students={students} journals={journals} user={appUser} pointLogs={pointLogsMode} settings={signedSettings} sanctionRules={sanctionRules} />
            } />
            <Route path="/presensi/:tab" element={presensiEl} />
            <Route path="/presensi/:tab/modal-cetak" element={presensiEl} />
            <Route path="/presensi" element={<Navigate to="/presensi/hari-ini" replace />} />
            <Route path="/master/siswa" element={
                <StudentManager
                    students={students} journals={journals} pointLogs={pointLogsMode} sanctionRules={sanctionRules} user={appUser}
                    onAdd={(d) => addStudent(teacherId, d)}
                    onEdit={(d) => updateStudent(d.id, d)}
                    onDelete={(id) => deleteStudent(id)}
                    onImport={(list) => importStudents(teacherId, list)}
                    onMoveClass={(ids, cls) => moveStudentsClass(ids, cls)}
                />
            } />
            <Route path="/layanan/catat" element={
                <Journal
                    students={students} journals={journals} settings={signedSettings}
                    onAdd={(d) => addJournal(teacherId, d)}
                    onUpdate={(d) => updateJournal(d.id, d)}
                    onDelete={(id) => deleteJournal(id)}
                />
            } />
            <Route path="/catat" element={<Navigate to="/catat/pelanggaran" replace />} />
            <Route path="/catat/:tab" element={
                <CatatRoute
                    students={students} pointLogs={pointLogsMode} masterPoints={inputMasterPoints} sanctionRules={sanctionRules} settings={signedSettings} tataTertib={tata}
                    onAddPoint={(d) => addPointLog(teacherId, d)}
                    onUpdatePoint={(d) => updatePointLog(d.id, d)}
                    onDeletePoint={(id) => deletePointLog(id)}
                />
            } />
            <Route path="/rekam-jejak/buku-siswa" element={studentPointBookEl} />
            <Route path="/rekam-jejak/buku-siswa/modal-cetak" element={studentPointBookEl} />
            <Route path="/rekam-jejak/buku-prestasi" element={achievementBookEl} />
            <Route path="/rekam-jejak/buku-prestasi/modal-cetak" element={achievementBookEl} />
            <Route path="/rekam-jejak/buku-sanksi" element={sanctionBookEl} />
            <Route path="/rekam-jejak/buku-sanksi/modal-cetak" element={sanctionBookEl} />
            <Route path="/laporan" element={<Navigate to="/laporan/jurnal-bulanan" replace />} />
            <Route path="/laporan/:tab" element={<ReportsRoute journals={journals} students={students} pointLogs={pointLogsMode} settings={signedSettings} />} />
            <Route path="/laporan/:tab/modal-cetak" element={<ReportsRoute journals={journals} students={students} pointLogs={pointLogsMode} settings={signedSettings} />} />
            <Route path="/surat" element={letterManagerEl} />
            <Route path="/surat/modal-cetak" element={letterManagerEl} />

            {/* Sub-URL Master Data: Berbasis Pasal */}
            <Route path="/master/pasal" element={masterPasalEl} />
            <Route path="/master/pasal/pelanggaran" element={masterPasalEl} />
            <Route path="/master/pasal/poin-prestasi" element={masterPasalEl} />
            <Route path="/master/pasal/ambang-sp" element={masterPasalEl} />

            {/* Sub-URL Master Data: Berbasis Poin */}
            <Route path="/master/poin" element={masterPoinEl} />
            <Route path="/master/poin/pelanggaran" element={masterPoinEl} />
            <Route path="/master/poin/prestasi" element={masterPoinEl} />
            <Route path="/master/poin/aturan-sanksi" element={masterPoinEl} />

            {/* Rute lama diarahkan ke rute sesuai mode aktif */}
            <Route
                path="/master/poin-sanksi"
                element={
                    <Navigate
                        to={sanctionMode === 'pasal' ? '/master/pasal' : '/master/poin'}
                        replace
                    />
                }
            />

            <Route path="/pengaturan/:tab" element={
                <SettingsRoute settings={mySettings} onSave={(d) => saveSchoolSettings(mySettings, teacherId, d)} onSinkronPeriode={async () => { const n = await sinkronkanPeriodeCatatan({ journals, pointLogs }); window.alert(`Periode ${n} catatan berhasil disinkronkan dari tanggalnya.`); }} />
            } />
            <Route path="/pengaturan" element={<Navigate to="/pengaturan/periode" replace />} />
            <Route path="/akun" element={<AccountSettings user={appUser} onUpdatePassword={onUpdatePassword} />} />
            {Object.entries(LEGACY_REDIRECTS).map(([dari, ke]) => (
                <Route key={dari} path={dari} element={<Navigate to={ke} replace />} />
            ))}
            <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
    );
}

// ---------- Sub-URL Master Data: /master/pasal/* & /master/poin/* ----------
const PASAL_SECTION_BY_PATH = {
    '/master/pasal': 'overview',
    '/master/pasal/pelanggaran': 'pelanggaran',
    '/master/pasal/poin-prestasi': 'poin-prestasi',
    '/master/pasal/ambang-sp': 'ambang-sp',
};

const POIN_SECTION_BY_PATH = {
    '/master/poin': 'overview',
    '/master/poin/pelanggaran': 'pelanggaran',
    '/master/poin/prestasi': 'prestasi',
    '/master/poin/aturan-sanksi': 'aturan-sanksi',
};

function MasterDataRoute({ forcedMode, sanctionMode, onSaveMode, ...restProps }) {
    const { pathname } = useLocation();
    const navigate = useNavigate();

    const activeSection = forcedMode === 'pasal'
        ? (PASAL_SECTION_BY_PATH[pathname] || 'overview')
        : (POIN_SECTION_BY_PATH[pathname] || 'overview');

    const handleModeChange = (nextMode) => {
        if (typeof onSaveMode === 'function') {
            onSaveMode(nextMode);
        }
        navigate(nextMode === 'pasal' ? '/master/pasal' : '/master/poin');
    };

    const handleSectionChange = (nextSection) => {
        if (forcedMode === 'pasal') {
            const target = nextSection === 'pelanggaran'
                ? '/master/pasal/pelanggaran'
                : nextSection === 'poin-prestasi'
                  ? '/master/pasal/poin-prestasi'
                  : nextSection === 'ambang-sp'
                    ? '/master/pasal/ambang-sp'
                    : '/master/pasal';
            navigate(target);
            return;
        }

        const target = nextSection === 'pelanggaran'
            ? '/master/poin/pelanggaran'
            : nextSection === 'prestasi'
              ? '/master/poin/prestasi'
              : nextSection === 'aturan-sanksi'
                ? '/master/poin/aturan-sanksi'
                : '/master/poin';
        navigate(target);
    };

    return (
        <div className="space-y-8 animate-in fade-in pb-10 p-4 md:p-6">
            <MasterDataSettings
                {...restProps}
                sanctionMode={forcedMode || sanctionMode}
                onSaveMode={handleModeChange}
                activeSection={activeSection}
                onSectionChange={handleSectionChange}
            />
        </div>
    );
}

// ---------- Sub-URL Presensi: /presensi/:tab ----------
const PRESENSI_TAB = { 'hari-ini': 'harian', rekapan: 'rekap', kartu: 'kartu', waktu: 'waktu', libur: 'libur' };
const PRESENSI_SLUG = Object.fromEntries(Object.entries(PRESENSI_TAB).map(([slug, id]) => [id, slug]));

function PresensiRoute(props) {
    const { tab } = useParams();
    const navigate = useNavigate();
    const tabAktif = PRESENSI_TAB[tab];
    if (!tabAktif) return <Navigate to="/presensi/hari-ini" replace />;
    return (
        <PresensiSiswa
            {...props}
            tabAktif={tabAktif}
            onTabAktifChange={(id) => navigate(`/presensi/${PRESENSI_SLUG[id]}`)}
        />
    );
}

// ---------- Sub-URL Pengaturan Sekolah: /pengaturan/:tab ----------
const SETTINGS_TAB = { periode: 'academic', 'kop-surat': 'kop', pejabat: 'officials', 'cetak-dokumen': 'cetak' };
const SETTINGS_SLUG = Object.fromEntries(Object.entries(SETTINGS_TAB).map(([slug, id]) => [id, slug]));

function SettingsRoute({ settings, onSave, onSinkronPeriode }) {
    const { tab } = useParams();
    const navigate = useNavigate();
    const tabAktif = SETTINGS_TAB[tab];
    if (!tabAktif) return <Navigate to="/pengaturan/periode" replace />;
    return (
        <SchoolSettings
            settings={settings}
            onSave={onSave}
            tabAktif={tabAktif}
            onTabAktifChange={(id) => navigate(`/pengaturan/${SETTINGS_SLUG[id]}`)}
            onSinkronPeriode={onSinkronPeriode}
        />
    );
}

// ---------- Sub-URL Dashboard: /dashboard/:tab ----------
const DASHBOARD_TAB = {
    ringkasan: 'ringkasan',
    'tren-kehadiran': 'presensi',
    'tindak-lanjut': 'tindak-lanjut',
    rekap: 'rekap',
    aktivitas: 'aktivitas',
};
const DASHBOARD_SLUG = Object.fromEntries(Object.entries(DASHBOARD_TAB).map(([slug, id]) => [id, slug]));

function DashboardRoute(props) {
    const { tab } = useParams();
    const navigate = useNavigate();
    const tabAktif = DASHBOARD_TAB[tab];
    if (!tabAktif) return <Navigate to="/dashboard/ringkasan" replace />;
    return (
        <GuruDashboard
            {...props}
            tabAktif={tabAktif}
            onTabAktifChange={(id) => navigate(`/dashboard/${DASHBOARD_SLUG[id]}`)}
        />
    );
}

// ---- Sub-URL Catat Rekam Jejak: /catat/pelanggaran dan /catat/prestasi ----
const CATAT_TAB = { pelanggaran: 'violation', prestasi: 'achievement' };
const CATAT_SLUG = { violation: 'pelanggaran', achievement: 'prestasi' };

function CatatRoute(props) {
    const { tab } = useParams();
    const navigate = useNavigate();
    const tabAktif = CATAT_TAB[tab];
    if (!tabAktif) return <Navigate to="/catat/pelanggaran" replace />;
    return (
        <PointManager
            {...props}
            tabAktif={tabAktif}
            onTabAktifChange={(id) => navigate(`/catat/${CATAT_SLUG[id]}`)}
        />
    );
}

// ---------- Sub-URL Cetak Laporan: /laporan/:tab ----------
const LAPORAN_TAB = {
    'jurnal-bulanan': 'journal',
    'riwayat-konseling': 'individual',
    'peta-kerawanan': 'riskMap',
    'laporan-layanan': 'serviceType',
    'bukti-layanan': 'serviceProof',
};
const LAPORAN_SLUG = Object.fromEntries(Object.entries(LAPORAN_TAB).map(([slug, id]) => [id, slug]));

function ReportsRoute(props) {
    const { tab } = useParams();
    const navigate = useNavigate();
    const tabAktif = LAPORAN_TAB[tab];
    if (!tabAktif) return <Navigate to="/laporan/jurnal-bulanan" replace />;
    return (
        <Reports
            {...props}
            tabAktif={tabAktif}
            onTabAktifChange={(id) => navigate(`/laporan/${LAPORAN_SLUG[id]}`)}
        />
    );
}
