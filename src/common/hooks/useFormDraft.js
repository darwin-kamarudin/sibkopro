// src/common/hooks/useFormDraft.js
import { useCallback, useEffect, useRef, useState } from 'react';

const STORAGE_PREFIX = 'sibko_draft_v1:';

function isStorageAvailable() {
  return typeof window !== 'undefined' && Boolean(window.localStorage);
}

function buildStorageKey(draftKey) {
  return `${STORAGE_PREFIX}${String(draftKey || 'default').trim()}`;
}

function readStoredDraft(storageKey) {
  if (!isStorageAvailable() || !storageKey) return null;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !('data' in parsed)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function safeSerialize(val) {
  try {
    return JSON.stringify(val);
  } catch {
    return '';
  }
}

export function useFormDraft(draftKey, value, options = {}) {
  const {
    debounceMs = 1200,
    enabled = true,
    shouldSave = null,
  } = options;

  const storageKey = buildStorageKey(draftKey);
  const valueRef = useRef(value);
  valueRef.current = value;

  const shouldSaveRef = useRef(shouldSave);
  shouldSaveRef.current = shouldSave;

  const serializedValue = safeSerialize(value);
  const lastSerializedRef = useRef(serializedValue);
  const isFirstRenderRef = useRef(true);

  const [savedAt, setSavedAt] = useState(() => {
    const existing = readStoredDraft(storageKey);
    return existing?.savedAt || null;
  });

  const [hasDraft, setHasDraft] = useState(() => {
    const existing = readStoredDraft(storageKey);
    return Boolean(existing && existing.data !== undefined);
  });

  const [status, setStatus] = useState(() => {
    const existing = readStoredDraft(storageKey);
    return existing ? 'restorable' : 'idle';
  });

  // Reset pelacak saat draftKey berganti
  useEffect(() => {
    isFirstRenderRef.current = true;
    lastSerializedRef.current = safeSerialize(valueRef.current);

    const existing = readStoredDraft(storageKey);
    if (existing && existing.data !== undefined) {
      setHasDraft(true);
      setSavedAt(existing.savedAt || null);
      setStatus('restorable');
    } else {
      setHasDraft(false);
      setSavedAt(null);
      setStatus('idle');
    }
  }, [storageKey]);

  const writeDraftNow = useCallback(
    (nextValue) => {
      if (!enabled || !isStorageAvailable() || !storageKey) return false;
      if (typeof shouldSaveRef.current === 'function' && !shouldSaveRef.current(nextValue)) {
        return false;
      }

      try {
        const timestamp = new Date().toISOString();
        const payload = {
          savedAt: timestamp,
          data: nextValue,
        };
        window.localStorage.setItem(storageKey, JSON.stringify(payload));
        setSavedAt(timestamp);
        setHasDraft(true);
        setStatus('saved');
        return true;
      } catch {
        return false;
      }
    },
    [enabled, storageKey]
  );

  // Hanya simpan otomatis jika isi data benar-benar berubah
  useEffect(() => {
    if (!enabled) return undefined;

    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      lastSerializedRef.current = serializedValue;
      return undefined;
    }

    if (serializedValue === lastSerializedRef.current) {
      return undefined;
    }
    lastSerializedRef.current = serializedValue;

    if (typeof shouldSaveRef.current === 'function' && !shouldSaveRef.current(valueRef.current)) {
      return undefined;
    }

    setStatus('saving');
    const timerId = window.setTimeout(() => {
      writeDraftNow(valueRef.current);
    }, Math.max(200, Number(debounceMs) || 1200));

    return () => {
      window.clearTimeout(timerId);
    };
  }, [serializedValue, debounceMs, enabled, writeDraftNow]);

  const restoreDraft = useCallback(() => {
    const existing = readStoredDraft(storageKey);
    if (!existing || existing.data === undefined) return null;
    lastSerializedRef.current = safeSerialize(existing.data);
    setSavedAt(existing.savedAt || null);
    setHasDraft(true);
    setStatus('saved');
    return existing.data;
  }, [storageKey]);

  const clearDraft = useCallback(() => {
    if (isStorageAvailable() && storageKey) {
      try {
        window.localStorage.removeItem(storageKey);
      } catch {
        // Abaikan error penghapusan
      }
    }
    setSavedAt(null);
    setHasDraft(false);
    setStatus('idle');
  }, [storageKey]);

  return {
    hasDraft,
    savedAt,
    status,
    restoreDraft,
    clearDraft,
    saveNow: () => writeDraftNow(valueRef.current),
  };
}