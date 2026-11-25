// common/components/DraftStatusBar.jsx
import React from 'react';

function formatDraftTime(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

/**
 * Bar status & aksi pemulihan draf lokal.
 * Ditampilkan hanya jika ada draf tersimpan atau auto-save sedang aktif.
 */
export default function DraftStatusBar({
  hasDraft,
  savedAt,
  status,
  onRestore,
  onClear,
  label = 'Draf',
}) {
  if (!hasDraft && status === 'idle') return null;

  const formattedTime = formatDraftTime(savedAt);

  return (
    <div
      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
      role="status"
    >
      <div className="flex items-center gap-2">
        <span className="font-medium">
          {status === 'saving'
            ? `Menyimpan ${label.toLowerCase()}...`
            : status === 'restorable'
              ? `${label} tersimpan ditemukan${formattedTime ? ` (${formattedTime})` : ''}`
              : `${label} tersimpan otomatis${formattedTime ? ` pukul ${formattedTime}` : ''}`}
        </span>
      </div>

      <div className="flex items-center gap-2">
        {hasDraft && typeof onRestore === 'function' && (
          <button
            type="button"
            onClick={onRestore}
            className="rounded border border-amber-300 bg-white px-2.5 py-1 font-medium text-amber-900 hover:bg-amber-100"
          >
            Pulihkan Draf
          </button>
        )}
        {hasDraft && typeof onClear === 'function' && (
          <button
            type="button"
            onClick={onClear}
            className="rounded px-2 py-1 text-amber-700 hover:bg-amber-100 hover:text-amber-950"
          >
            Buang Draf
          </button>
        )}
      </div>
    </div>
  );
}