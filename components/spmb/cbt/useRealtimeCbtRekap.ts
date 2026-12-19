'use client';

import { useEffect, useRef, useState } from 'react';
import { getEcho } from '@/lib/echo';

const SALURAN = 'spmb.cbt.rekap';
const EVENT = '.rekap.berubah';
/** Menggabungkan sinyal beruntun (banyak peserta submit bersamaan) menjadi satu pemuatan. */
const REDAM_MS = 800;

export type StatusRealtime = 'tersambung' | 'menyambung' | 'terputus' | 'tidak_tersedia';

/**
 * Memanggil `segarkan` saat server menyiarkan perubahan rekap CBT lewat WebSocket,
 * dan saat koneksi tersambung kembali. Tanpa polling: bila WebSocket tidak tersedia,
 * status dikembalikan agar UI memberi tahu pengguna.
 */
export function useRealtimeCbtRekap(aktif: boolean, segarkan: () => void): StatusRealtime {
  const terbaru = useRef(segarkan);
  const [status, setStatus] = useState<StatusRealtime>('menyambung');

  useEffect(() => {
    terbaru.current = segarkan;
  }, [segarkan]);

  useEffect(() => {
    if (!aktif) return;
    const echo = getEcho();
    if (!echo) {
      void Promise.resolve().then(() => setStatus('tidak_tersedia'));
      return;
    }

    let timer: number | undefined;
    const jadwalkan = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => terbaru.current(), REDAM_MS);
    };

    const koneksi = echo.connector.pusher.connection;
    const sinkronStatus = () => {
      const state = koneksi.state;
      if (state === 'connected') setStatus('tersambung');
      else if (state === 'connecting' || state === 'initialized') setStatus('menyambung');
      // unavailable/failed/disconnected: server realtime tidak terjangkau, bukan sekadar menunggu.
      else setStatus('terputus');
    };
    const tersambung = () => {
      sinkronStatus();
      // Sinyal yang terlewat saat putus dikejar dengan satu pemuatan ulang.
      jadwalkan();
    };

    const saluran = echo.private(SALURAN);
    saluran.listen(EVENT, jadwalkan);
    // Otorisasi saluran ditolak (izin/token): koneksi tetap hidup tetapi sinyal tidak akan datang.
    saluran.error(() => setStatus('terputus'));
    koneksi.bind('connected', tersambung);
    koneksi.bind('state_change', sinkronStatus);
    void Promise.resolve().then(sinkronStatus);

    const tampil = () => !document.hidden && jadwalkan();
    document.addEventListener('visibilitychange', tampil);

    return () => {
      window.clearTimeout(timer);
      saluran.stopListening(EVENT, jadwalkan);
      koneksi.unbind('connected', tersambung);
      koneksi.unbind('state_change', sinkronStatus);
      document.removeEventListener('visibilitychange', tampil);
    };
  }, [aktif]);

  return aktif ? status : 'menyambung';
}
