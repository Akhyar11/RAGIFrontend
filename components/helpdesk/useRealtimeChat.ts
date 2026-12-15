'use client';

import { useEffect, useRef } from 'react';
import { getEcho } from '@/lib/echo';

/** Cadangan bila koneksi WebSocket sedang putus. */
const JEDA_CADANGAN_MS = 30000;
const EVENT = '.percakapan.berubah';

/**
 * Jalankan `segarkan` saat saluran mengirim perubahan, saat tersambung ulang,
 * dan saat tab dibuka kembali. Polling hanya dipakai selama WebSocket tidak tersambung.
 */
export function useRealtimeChat(saluran: string | null, segarkan: (percakapanId?: number) => void) {
  const terbaru = useRef(segarkan);
  useEffect(() => {
    terbaru.current = segarkan;
  }, [segarkan]);

  useEffect(() => {
    if (!saluran) return;
    const echo = getEcho();
    const pendengar = (data: { percakapan_id: number }) => terbaru.current(data.percakapan_id);
    echo?.private(saluran).listen(EVENT, pendengar);

    const koneksi = echo?.connector.pusher.connection;
    const tersambung = () => terbaru.current();
    koneksi?.bind('connected', tersambung);
    const tampil = () => !document.hidden && terbaru.current();
    document.addEventListener('visibilitychange', tampil);
    const timer = window.setInterval(() => koneksi?.state !== 'connected' && terbaru.current(), JEDA_CADANGAN_MS);

    return () => {
      // Saluran tidak ditinggalkan karena bisa dipakai komponen lain; cukup lepas pendengar ini.
      echo?.private(saluran).stopListening(EVENT, pendengar);
      koneksi?.unbind('connected', tersambung);
      document.removeEventListener('visibilitychange', tampil);
      window.clearInterval(timer);
    };
  }, [saluran]);
}
