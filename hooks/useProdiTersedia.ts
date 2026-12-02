'use client';

import { useEffect, useState } from 'react';
import { spmbService } from '@/services/spmb.service';

/**
 * ID prodi yang punya gelombang aktif untuk jalur terpilih.
 * null = tidak perlu disaring (semua prodi, jalur belum dipilih, atau masih memuat).
 */
export function useProdiTersedia(jalurId: string, konteks: 'manual' | 'online'): Set<string> | null {
  const [result, setResult] = useState<{ jalurId: string; allowed: Set<string> | null } | null>(null);

  useEffect(() => {
    if (!jalurId) return;
    let active = true;
    spmbService.getProdiTersedia(jalurId, konteks)
      .then((data) => {
        if (active) setResult({ jalurId, allowed: data.semua ? null : new Set(data.program_studi_ids.map(String)) });
      })
      .catch(() => {
        // Gagal memuat: jangan menyaring; server tetap memvalidasi saat disimpan.
        if (active) setResult({ jalurId, allowed: null });
      });
    return () => {
      active = false;
    };
  }, [jalurId, konteks]);

  return result && result.jalurId === jalurId ? result.allowed : null;
}
