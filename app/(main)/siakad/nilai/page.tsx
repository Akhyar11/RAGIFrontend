'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { NilaiMahasiswaView } from './_components/NilaiMahasiswaView';

// Alamat ini khusus mahasiswa (Kartu Hasil Studi). Dosen/pengelola/superadmin dialihkan ke portal penilaian di /siakad/dosen/nilai.
export default function SiakadNilaiPage() {
  const router = useRouter();
  const { hasRole, isSuperAdmin, hasPermission } = useAuth();
  const isMahasiswa = hasRole('mahasiswa') && !isSuperAdmin && !hasPermission('siakad.nilai.koreksi.approve');

  useEffect(() => {
    if (!isMahasiswa) router.replace('/siakad/dosen/nilai');
  }, [isMahasiswa, router]);

  return isMahasiswa ? <NilaiMahasiswaView /> : null;
}
