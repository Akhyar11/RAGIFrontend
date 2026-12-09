import type { SelectOption } from '@/components/ui/Select';

/**
 * Nilai tetap domain closed-set luaran SIPPM (selaras dengan enum backend).
 */
export const JENIS_PUBLIKASI_OPTIONS: SelectOption[] = [
  { value: 'jurnal_internasional_bereputasi', label: 'Jurnal Internasional Bereputasi' },
  { value: 'jurnal_nasional_terakreditasi', label: 'Jurnal Nasional Terakreditasi (SINTA)' },
  { value: 'prosiding_internasional', label: 'Prosiding Internasional' },
  { value: 'prosiding_nasional', label: 'Prosiding Nasional' },
  { value: 'jurnal_non_akreditasi', label: 'Jurnal Ilmiah Non-Akreditasi' },
];

export const INDEXING_PUBLIKASI_OPTIONS: SelectOption[] = [
  { value: 'scopus_q1', label: 'Scopus Q1' },
  { value: 'scopus_q2', label: 'Scopus Q2' },
  { value: 'scopus_q3', label: 'Scopus Q3' },
  { value: 'scopus_q4', label: 'Scopus Q4' },
  { value: 'sinta_1', label: 'SINTA 1' },
  { value: 'sinta_2', label: 'SINTA 2' },
  { value: 'sinta_3', label: 'SINTA 3' },
  { value: 'sinta_4', label: 'SINTA 4' },
  { value: 'sinta_5', label: 'SINTA 5' },
  { value: 'sinta_6', label: 'SINTA 6' },
  { value: 'wos', label: 'Web of Science (WoS)' },
  { value: 'lainnya', label: 'Lainnya / Google Scholar' },
];

export const JENIS_LUARAN_HKI_OPTIONS: SelectOption[] = [
  { value: 'hak_cipta', label: 'Hak Cipta / Karya Tulis / Program' },
  { value: 'paten', label: 'Paten / Paten Sederhana' },
  { value: 'desain_industri', label: 'Desain Industri' },
  { value: 'rahasia_dagang', label: 'Rahasia Dagang' },
  { value: 'buku_ajar', label: 'Buku Ajar (ISBN)' },
  { value: 'buku_monograf', label: 'Buku Monograf' },
  { value: 'book_chapter', label: 'Book Chapter' },
];

export const JENIS_PUBLIKASI_LABEL_MAP: Record<string, string> = Object.fromEntries(
  JENIS_PUBLIKASI_OPTIONS.map((o) => [String(o.value), o.label])
);

export const INDEXING_PUBLIKASI_LABEL_MAP: Record<string, string> = Object.fromEntries(
  INDEXING_PUBLIKASI_OPTIONS.map((o) => [String(o.value), o.label])
);

export const JENIS_LUARAN_HKI_LABEL_MAP: Record<string, string> = Object.fromEntries(
  JENIS_LUARAN_HKI_OPTIONS.map((o) => [String(o.value), o.label])
);
