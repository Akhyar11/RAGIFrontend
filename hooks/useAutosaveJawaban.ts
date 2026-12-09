import { useCallback, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { spmbCbtService } from '@/services/spmbCbt.service';

export interface JawabanDraf {
  opsi_dipilih_id: number | null;
  jawaban_teks: string;
  is_ragu: boolean;
}

export type StatusSimpan = 'tersimpan' | 'menyimpan' | 'gagal' | 'ditutup';

type Antrean = Record<number, JawabanDraf>;

const JEDA_KIRIM_MS = 600;
const JEDA_ULANG_MS = 3000;

const kunci = (attemptId: number) => `cbt-jawaban:${attemptId}`;

/**
 * Mengirim setiap perubahan jawaban ke server. Jawaban yang belum diterima server
 * dicadangkan di localStorage dan dikirim ulang sampai berhasil.
 */
export function useAutosaveJawaban(attemptId: number | null, onSisaDetik: (detik: number) => void) {
  const [status, setStatus] = useState<StatusSimpan>('tersimpan');
  const antrean = useRef<Antrean>({});
  const pewaktu = useRef<ReturnType<typeof setTimeout> | null>(null);
  const berjalan = useRef<Promise<boolean> | null>(null);
  const ditutup = useRef(false);

  const cadangkan = useCallback(() => {
    if (!attemptId) return;
    try {
      if (Object.keys(antrean.current).length === 0) localStorage.removeItem(kunci(attemptId));
      else localStorage.setItem(kunci(attemptId), JSON.stringify(antrean.current));
    } catch {
      // Penyimpanan browser penuh atau diblokir: pengiriman ke server tetap berjalan.
    }
  }, [attemptId]);

  const kirim = useCallback(async (): Promise<boolean> => {
    if (!attemptId || ditutup.current) return false;
    // Satu permintaan pada satu waktu agar jawaban lama tidak menimpa yang baru.
    while (Object.keys(antrean.current).length > 0) {
      const batch = { ...antrean.current };
      setStatus('menyimpan');
      try {
        const res = await spmbCbtService.autosaveAttempt(
          attemptId,
          Object.entries(batch).map(([soalId, j]) => ({
            cbt_soal_id: Number(soalId),
            opsi_dipilih_id: j.opsi_dipilih_id,
            jawaban_teks: j.jawaban_teks || null,
            is_ragu: j.is_ragu,
          }))
        );
        for (const [soalId, j] of Object.entries(batch)) {
          // Hanya hapus bila tidak diubah lagi selama permintaan berjalan.
          if (antrean.current[Number(soalId)] === j) delete antrean.current[Number(soalId)];
        }
        cadangkan();
        if (typeof res?.data?.sisa_detik === 'number') onSisaDetik(res.data.sisa_detik);
      } catch (err) {
        if (axios.isAxiosError(err) && err.response?.data?.errors?.attempt) {
          ditutup.current = true;
          setStatus('ditutup');
        } else {
          setStatus('gagal');
        }
        return false;
      }
    }
    setStatus('tersimpan');
    return true;
  }, [attemptId, cadangkan, onSisaDetik]);

  /** Mengirim seluruh antrean sekarang. Bernilai true bila server sudah menerima semuanya. */
  const kirimSekarang = useCallback(async (): Promise<boolean> => {
    if (pewaktu.current) clearTimeout(pewaktu.current);
    while (berjalan.current) await berjalan.current;
    berjalan.current = kirim().finally(() => {
      berjalan.current = null;
    });
    return berjalan.current;
  }, [kirim]);

  const jadwalkan = useCallback(
    (jeda: number) => {
      if (pewaktu.current) clearTimeout(pewaktu.current);
      const coba = () => {
        void kirimSekarang().then((berhasil) => {
          if (!berhasil && !ditutup.current) pewaktu.current = setTimeout(coba, JEDA_ULANG_MS);
        });
      };
      pewaktu.current = setTimeout(coba, jeda);
    },
    [kirimSekarang]
  );

  const catat = useCallback(
    (soalId: number, jawaban: JawabanDraf) => {
      antrean.current[soalId] = jawaban;
      cadangkan();
      jadwalkan(JEDA_KIRIM_MS);
    },
    [cadangkan, jadwalkan]
  );

  /** Mengambil cadangan yang belum terkirim, misalnya setelah halaman dimuat ulang. */
  const pulihkan = useCallback((id: number): Antrean => {
    try {
      antrean.current = JSON.parse(localStorage.getItem(kunci(id)) || '{}') as Antrean;
    } catch {
      antrean.current = {};
    }
    return { ...antrean.current };
  }, []);

  useEffect(() => {
    if (!attemptId) return;
    const sambungLagi = () => jadwalkan(0);
    if (Object.keys(antrean.current).length > 0) sambungLagi();
    window.addEventListener('online', sambungLagi);
    return () => {
      window.removeEventListener('online', sambungLagi);
      if (pewaktu.current) clearTimeout(pewaktu.current);
    };
  }, [attemptId, jadwalkan]);

  const sudahDitutup = useCallback(() => ditutup.current, []);

  return { status, catat, pulihkan, kirimSekarang, sudahDitutup };
}
