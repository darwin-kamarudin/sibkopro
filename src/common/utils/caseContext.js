// common/utils/caseContext.js

export const CASE_SOURCE_MODULES = Object.freeze({
  PRESENSI: 'presensi',
  POINTS: 'points',
  SANCTIONS: 'sanctions',
  COUNSELING: 'counseling',
  STUDENTS: 'students',
});

export const CASE_SUGGESTED_ACTIONS = Object.freeze({
  SANCTION: 'sanction',
  LETTER: 'letter',
  COUNSELING: 'counseling',
});

function getTodayDateString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Membentuk objek rujukan kasus lintas modul secara seragam dan aman.
 * Semua field opsional memiliki nilai bawaan agar tidak memicu error undefined.
 */
export function createCaseContext({
  studentId = '',
  studentName = '',
  studentClass = '',
  sourceModule = '',
  sourceId = null,
  incidentDate = getTodayDateString(),
  summary = '',
  pointTotal = null,
  suggestedAction = null,
  metadata = {},
} = {}) {
  const normalizedStudentId = studentId ? String(studentId).trim() : '';
  const normalizedName = studentName ? String(studentName).trim() : '';
  const normalizedClass = studentClass ? String(studentClass).trim() : '';
  const normalizedSummary = summary ? String(summary).trim() : '';

  const parsedPoints =
    pointTotal === null || pointTotal === undefined || pointTotal === ''
      ? null
      : Number.isFinite(Number(pointTotal))
        ? Number(pointTotal)
        : null;

  return {
    studentId: normalizedStudentId,
    studentName: normalizedName,
    studentClass: normalizedClass,
    sourceModule: sourceModule ? String(sourceModule).trim() : '',
    sourceId: sourceId ?? null,
    incidentDate: incidentDate || getTodayDateString(),
    summary: normalizedSummary,
    pointTotal: parsedPoints,
    suggestedAction: suggestedAction || null,
    metadata: metadata && typeof metadata === 'object' ? metadata : {},
    createdAt: new Date().toISOString(),
  };
}

/**
 * Mengecek apakah objek memiliki konteks kasus yang valid untuk pre-fill form.
 */
export function isValidCaseContext(ctx) {
  if (!ctx || typeof ctx !== 'object') return false;
  return Boolean(ctx.studentId || ctx.studentName || ctx.summary);
}

/**
 * Membentuk objek referensi sumber opsional untuk disimpan bersama catatan tindak lanjut.
 */
export function buildRefSource(ctx) {
  if (!isValidCaseContext(ctx)) return null;
  return {
    module: ctx.sourceModule || null,
    id: ctx.sourceId ?? null,
    incidentDate: ctx.incidentDate || null,
    suggestedAction: ctx.suggestedAction || null,
  };
}