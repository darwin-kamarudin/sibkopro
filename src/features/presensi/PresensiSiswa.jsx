import React from 'react';
import PresensiBkWorkspace from './v2/PresensiBkWorkspace';

// Halaman Presensi SIBKO (SAGULI-style). Seluruh data memakai Firestore.
// Tab aktif dikendalikan dari URL (/presensi/:tab).
export default function PresensiSiswa({ user, students = [], settings, tabAktif, onTabAktifChange }) {
  return (
    <PresensiBkWorkspace
      user={user}
      students={students}
      settings={settings}
      tabAktif={tabAktif}
      onTabAktifChange={onTabAktifChange}
    />
  );
}
