'use client';

import { useAuth } from '@/hooks/useAuth';
import { RpsDosenList } from './_components/RpsDosenList';
import { RpsMahasiswaList } from './_components/RpsMahasiswaList';

// Satu alamat, dua tampilan: mahasiswa membaca RPS mata kuliah KRS-nya; dosen/pengelola memakai portal RPS.
export default function SiakadRpsPage() {
  const { hasRole, isSuperAdmin, hasPermission } = useAuth();
  const isMahasiswa = hasRole('mahasiswa') && !isSuperAdmin && !hasPermission('siakad.kurikulum.read');
  return isMahasiswa ? <RpsMahasiswaList /> : <RpsDosenList />;
}
