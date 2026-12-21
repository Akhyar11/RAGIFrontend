import type { SelectOption } from '@/components/ui/Select';

/**
 * Nilai tetap domain untuk jenis tim pelaksana (selaras dengan backend sippm_anggota_kegiatan).
 */
export const JENIS_TIM_OPTIONS: SelectOption[] = [
  { value: 'dosen', label: 'Dosen (SIMPEG)' },
  { value: 'tendik', label: 'Laboran / Tendik (SIMPEG)' },
  { value: 'mahasiswa', label: 'Mahasiswa (SIAKAD)' },
  { value: 'alumni', label: 'Alumni' },
  { value: 'dosen_eksternal', label: 'Dosen Eksternal' },
  { value: 'eksternal', label: 'Mitra / Eksternal Lainnya' },
];

export const PERAN_TIM_OPTIONS: SelectOption[] = [
  { value: 'Ketua Pengusul', label: 'Ketua' },
  { value: 'Anggota', label: 'Anggota' },
];

export const TKT_OPTIONS: SelectOption[] = Array.from({ length: 9 }, (_, i) => ({
  value: i + 1,
  label: `TKT ${i + 1}`,
}));

export const JENIS_KEGIATAN_OPTIONS: SelectOption[] = [
  { value: 'penelitian', label: 'Penelitian' },
  { value: 'pengabdian', label: 'Pengabdian Masyarakat' },
];

export const TIPE_DOKUMEN_OPTIONS: SelectOption[] = [
  { value: 'proposal', label: 'Template Proposal' },
  { value: 'laporan', label: 'Template Laporan' },
];

export const KELOMPOK_ILMU_OPTIONS: SelectOption[] = [
  { value: 'sains', label: 'Sains' },
  { value: 'soshum', label: 'Soshum' },
];
