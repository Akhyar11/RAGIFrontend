'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { RpsMahasiswaList } from './_components/RpsMahasiswaList';

// Alamat ini khusus mahasiswa (RPS mata kuliah KRS-nya). Dosen/pengelola/superadmin dialihkan ke /siakad/dosen/rps.
export default function SiakadRpsPage() {
  const router = useRouter();
  const { hasRole, isSuperAdmin, hasPermission } = useAuth();
  const isMahasiswa = hasRole('mahasiswa') && !isSuperAdmin && !hasPermission('siakad.kurikulum.read');

  useEffect(() => {
    if (!isMahasiswa) router.replace('/siakad/dosen/rps' + (typeof window !== 'undefined' ? window.location.search : ''));
  }, [isMahasiswa, router]);

  return isMahasiswa ? <RpsMahasiswaList /> : null;
}
