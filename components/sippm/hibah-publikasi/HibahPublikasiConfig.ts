import type { SelectOption } from '@/components/ui/Select';
import type { JenisHibahPublikasi, StatusHibahPublikasi } from '@/types/sippm.types';

export type HibahPublikasiSlug = 'syarat-lk-gb' | 'kewajiban-lk';

export interface HibahPublikasiSchemeMeta {
  slug: HibahPublikasiSlug;
  jenis: JenisHibahPublikasi;
  title: string;
  description: string;
  eligibleRankLabel: string;
  allowedIndexLabel: string;
  frequencyLabel: string;
  indexingOptions: SelectOption[];
}

export const HIBAH_PUBLIKASI_SCHEMES: Record<HibahPublikasiSlug, HibahPublikasiSchemeMeta> = {
  'syarat-lk-gb': {
    slug: 'syarat-lk-gb',
    jenis: 'syarat_lk_gb',
    title: 'Publikasi Syarat LK/GB',
    description:
      'Pengajuan hibah publikasi syarat kenaikan jabatan Lektor Kepala / Guru Besar bagi dosen Lektor (maksimal 1 kali seumur hidup)',
    eligibleRankLabel: 'Khusus Dosen Lektor',
    allowedIndexLabel: 'Sinta 1, Sinta 2, Scopus Q1–Q4 (Terverifikasi UPPM)',
    frequencyLabel: '1 kali seumur hidup (menu terkunci otomatis setelah lolos)',
    indexingOptions: [
      { value: '', label: 'Semua Indeks Syarat LK/GB' },
      { value: 'sinta_1', label: 'SINTA 1' },
      { value: 'sinta_2', label: 'SINTA 2' },
      { value: 'scopus_q1', label: 'Scopus Q1' },
      { value: 'scopus_q2', label: 'Scopus Q2' },
      { value: 'scopus_q3', label: 'Scopus Q3' },
      { value: 'scopus_q4', label: 'Scopus Q4' },
    ],
  },
  'kewajiban-lk': {
    slug: 'kewajiban-lk',
    jenis: 'kewajiban_lk',
    title: 'Publikasi Kewajiban LK',
    description:
      'Pengajuan hibah publikasi kewajiban khusus dosen Lektor Kepala ke atas (Lektor Kepala / Guru Besar) setiap 3 tahun sekali',
    eligibleRankLabel: 'Lektor Kepala ke atas (Lektor Kepala / Guru Besar)',
    allowedIndexLabel: 'Scopus Q1–Q4 (Terverifikasi UPPM)',
    frequencyLabel: '3 tahun sekali berbasis tahun kalender (mis. lolos 2027 → ajukan lagi 2030)',
    indexingOptions: [
      { value: '', label: 'Semua Indeks Kewajiban LK' },
      { value: 'scopus_q1', label: 'Scopus Q1' },
      { value: 'scopus_q2', label: 'Scopus Q2' },
      { value: 'scopus_q3', label: 'Scopus Q3' },
      { value: 'scopus_q4', label: 'Scopus Q4' },
    ],
  },
};

export const STATUS_HIBAH_PUBLIKASI_FILTER_OPTIONS: SelectOption[] = [
  { value: '', label: 'Semua Status' },
  { value: 'menunggu_verifikasi', label: 'Menunggu Verifikasi UPPM' },
  { value: 'disetujui', label: 'Disetujui (Masuk SIKEU)' },
  { value: 'ditolak', label: 'Ditolak' },
  { value: 'cair', label: 'Dana Dicairkan' },
];

export const HIBAH_PUBLIKASI_SORT_BY_OPTIONS: SelectOption[] = [
  { value: 'created_at', label: 'Tanggal Pengajuan' },
  { value: 'kode_pengajuan', label: 'Kode Pengajuan' },
  { value: 'judul_publikasi_snapshot', label: 'Judul Publikasi' },
  { value: 'indexing_snapshot', label: 'Indeks Publikasi' },
  { value: 'status', label: 'Status' },
  { value: 'nominal_disetujui', label: 'Nominal Disetujui' },
];

export const HIBAH_PUBLIKASI_SORT_DIR_OPTIONS: SelectOption[] = [
  { value: 'desc', label: 'Terbaru / Z-A' },
  { value: 'asc', label: 'Terlama / A-Z' },
];

export const HIBAH_PUBLIKASI_INDEXING_LABELS: Record<string, string> = {
  sinta_1: 'SINTA 1',
  sinta_2: 'SINTA 2',
  scopus_q1: 'Scopus Q1',
  scopus_q2: 'Scopus Q2',
  scopus_q3: 'Scopus Q3',
  scopus_q4: 'Scopus Q4',
};

export const STATUS_HIBAH_PUBLIKASI_BADGE: Record<
  StatusHibahPublikasi,
  { label: string; variant: 'warning' | 'info' | 'danger' | 'success' }
> = {
  menunggu_verifikasi: { label: 'Menunggu Verifikasi', variant: 'warning' },
  disetujui: { label: 'Disetujui (SIKEU)', variant: 'info' },
  ditolak: { label: 'Ditolak', variant: 'danger' },
  cair: { label: 'Sudah Cair', variant: 'success' },
};
