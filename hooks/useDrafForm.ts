import { useCallback, useEffect, useRef, useState } from 'react';
import type { FieldValues, UseFormReturn } from 'react-hook-form';

interface Draf<T> {
  disimpanPada: number;
  dasar: string;
  nilai: T;
}

/**
 * Menyimpan isian form ke localStorage (tanpa request ke server) dan memulihkannya.
 * `kunci` bernilai null selama data awal form belum siap.
 */
export function useDrafForm<T extends FieldValues>(
  form: UseFormReturn<T>,
  kunci: string | null,
  valid: (nilai: unknown) => boolean
) {
  const [tersimpanPada, setTersimpanPada] = useState<number | null>(null);
  const [dipulihkan, setDipulihkan] = useState(false);
  const [usang, setUsang] = useState<Draf<T> | null>(null);
  const dasar = useRef('');
  const tertunda = useRef<ReturnType<typeof setTimeout> | null>(null);
  const jeda = useRef(false);
  const mati = useRef(false);
  const { getValues, reset, watch } = form;

  const tulis = useCallback(() => {
    if (tertunda.current) clearTimeout(tertunda.current);
    tertunda.current = null;
    if (!kunci || mati.current || jeda.current) return;
    try {
      const nilai = getValues();
      if (JSON.stringify(nilai) === dasar.current) {
        localStorage.removeItem(kunci);
        setTersimpanPada(null);
        return;
      }
      const draf: Draf<T> = { disimpanPada: Date.now(), dasar: dasar.current, nilai };
      localStorage.setItem(kunci, JSON.stringify(draf));
      setTersimpanPada(draf.disimpanPada);
    } catch {
      setTersimpanPada(null);
    }
  }, [kunci, getValues]);

  const pakai = useCallback(
    (draf: Draf<T>) => {
      jeda.current = false;
      setUsang(null);
      setDipulihkan(true);
      setTersimpanPada(draf.disimpanPada);
      reset(draf.nilai, { keepDefaultValues: true });
    },
    [reset]
  );

  useEffect(() => {
    if (!kunci) return;
    mati.current = false;
    dasar.current = JSON.stringify(getValues());

    // Ditunda satu tick agar pemulihan berjalan setelah field terdaftar.
    const pulihkan = setTimeout(() => {
      try {
        const draf = JSON.parse(localStorage.getItem(kunci) || 'null') as Draf<T> | null;
        if (!draf || !valid(draf.nilai)) return;
        if (draf.dasar === dasar.current) pakai(draf);
        else {
          // Data di server sudah berubah: jangan menimpa tanpa persetujuan.
          jeda.current = true;
          setUsang(draf);
        }
      } catch {
        localStorage.removeItem(kunci);
      }
    }, 0);

    const langganan = watch(() => {
      if (tertunda.current) clearTimeout(tertunda.current);
      tertunda.current = setTimeout(tulis, 800);
    });
    window.addEventListener('pagehide', tulis);

    return () => {
      clearTimeout(pulihkan);
      if (tertunda.current) tulis();
      langganan.unsubscribe();
      window.removeEventListener('pagehide', tulis);
    };
  }, [kunci, getValues, watch, tulis, pakai, valid]);

  const hapus = useCallback(() => {
    if (tertunda.current) clearTimeout(tertunda.current);
    tertunda.current = null;
    if (kunci) localStorage.removeItem(kunci);
    jeda.current = false;
    setUsang(null);
    setDipulihkan(false);
    setTersimpanPada(null);
  }, [kunci]);

  return {
    tersimpanPada,
    dipulihkan,
    usang,
    pakaiUsang: () => usang && pakai(usang),
    buang: () => {
      hapus();
      reset();
    },
    /** Dipanggil setelah data berhasil tersimpan di server. */
    selesai: () => {
      mati.current = true;
      hapus();
    },
  };
}
