// src/common/hooks/useModalCetakRoute.js
import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

const MODAL_SEGMENT = '/modal-cetak';

/**
 * Menyinkronkan status buka/tutup modal cetak dengan URL turunan `/modal-cetak`.
 *
 * @param {boolean} isOpen - Status modal cetak saat ini (true jika terbuka).
 * @param {() => void} onClose - Fungsi untuk menutup modal (dipanggil otomatis saat Back browser ditekan).
 */
export function useModalCetakRoute(isOpen, onClose) {
    const location = useLocation();
    const navigate = useNavigate();

    const onCloseRef = useRef(onClose);
    onCloseRef.current = onClose;

    const prevIsOpenRef = useRef(false);
    const prevOnModalRouteRef = useRef(false);
    const pushedByHookRef = useRef(false);

    const normalizedPath = location.pathname.replace(/\/+$/, '') || '/';
    const isOnModalRoute = normalizedPath.endsWith(MODAL_SEGMENT);
    const basePath = isOnModalRoute
        ? normalizedPath.slice(0, -MODAL_SEGMENT.length) || '/'
        : normalizedPath;

    useEffect(() => {
        const wasOpen = prevIsOpenRef.current;
        const wasOnModalRoute = prevOnModalRouteRef.current;

        // 1. Modal baru saja dibuka -> dorong URL ke .../modal-cetak
        if (isOpen && !wasOpen) {
            if (!isOnModalRoute) {
                pushedByHookRef.current = true;
                navigate(
                    { pathname: `${basePath}${MODAL_SEGMENT}`, search: location.search },
                    { state: location.state }
                );
            }
        }
        // 2. Pengguna menekan tombol Back browser saat modal masih terbuka -> tutup modal
        else if (wasOnModalRoute && !isOnModalRoute && isOpen) {
            pushedByHookRef.current = false;
            onCloseRef.current?.();
        }
        // 3. Modal ditutup lewat tombol Tutup/X (atau halaman di-refresh di URL /modal-cetak) -> kembalikan URL
        else if (!isOpen && isOnModalRoute) {
            if (pushedByHookRef.current) {
                pushedByHookRef.current = false;
                navigate(-1);
            } else {
                navigate(
                    { pathname: basePath, search: location.search },
                    { replace: true, state: location.state }
                );
            }
        }

        prevIsOpenRef.current = isOpen;
        prevOnModalRouteRef.current = isOnModalRoute;
    }, [isOpen, isOnModalRoute, basePath, location.search, location.state, navigate]);
}