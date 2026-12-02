import type { Pegawai } from './simpeg.types';

export interface MasterJenisTransportasi {
  id: number;
  nama: string;
  kode: string;
  is_kendaraan_kampus: boolean;
  urutan: number;
  is_active: boolean;
}

export interface MasterKategoriKegiatanTugas {
  id: number;
  nama: string;
  kode: string;
  deskripsi?: string | null;
  urutan: number;
  is_active: boolean;
}

export interface SuratTugasMasters {
  kategori_kegiatan: MasterKategoriKegiatanTugas[];
  jenis_transportasi: MasterJenisTransportasi[];
}

export interface SuratTugasAnggota {
  id?: number;
  surat_tugas_id?: number;
  pegawai_id: number;
  peran: string;
  keterangan?: string | null;
  pegawai?: Pegawai;
  created_at?: string;
  updated_at?: string;
}

export type SuratTugasStatus = 'draft' | 'diajukan' | 'disetujui' | 'menunggu_verifikasi' | 'ditolak' | 'selesai';

export interface SuratTugas {
  id: number;
  mode?: 'pengajuan' | 'pelaporan';
  nomor_surat?: string | null;
  pegawai_id: number;
  kategori_kegiatan_id: number;
  jenis_transportasi_id?: number | null;
  nama_kegiatan: string;
  jam_pelaksanaan?: string | null;
  penyelenggara?: string | null;
  tempat_berangkat?: string | null;
  lokasi_tujuan: string;
  tanggal_berangkat?: string | null;
  tanggal_kembali?: string | null;
  tanggal_mulai: string;
  tanggal_selesai: string;
  maksud_tujuan?: string | null;
  beban_anggaran?: string | null;
  estimasi_biaya?: number | string | null;
  nominal_disetujui?: number | string | null;
  biaya_realisasi?: number | string | null;
  nama_bank?: string | null;
  nomor_rekening?: string | null;
  nama_rekening?: string | null;
  sisa_nominal?: number | string | null;
  sikeu_pencairan_id?: number | null;
  status_pencairan?: string | null;
  laporan_kegiatan?: string | null;
  kendaraan_dinas?: string | null;
  nama_driver?: string | null;
  kontak_driver?: string | null;
  keterangan?: string | null;
  file_surat_tugas?: string | null;
  file_surat_tugas_url?: string | null;
  file_lpj?: string | null;
  file_lpj_url?: string | null;
  tanggal_upload_lpj?: string | null;
  tipe_pelunasan?: string | null;
  nominal_pelunasan?: number | string | null;
  bukti_pelunasan_path?: string | null;
  bukti_pelunasan_url?: string | null;
  status: SuratTugasStatus;
  catatan_approval?: string | null;
  approved_by?: number | null;
  approved_at?: string | null;
  created_at: string;
  updated_at: string;
  pegawai?: Pegawai;
  kategori_kegiatan?: MasterKategoriKegiatanTugas;
  jenis_transportasi?: MasterJenisTransportasi;
  anggota?: SuratTugasAnggota[];
  approver?: {
    id: number;
    name?: string;
    username?: string;
    email?: string;
    pegawai?: Pegawai;
    active_tanda_tangan?: {
      id: number;
      file_path: string;
      file_url?: string;
      tipe: string;
      judul: string;
      is_active: boolean;
    };
  };
  direktur?: {
    id: number;
    name?: string;
    username?: string;
    email?: string;
    pegawai?: Pegawai;
    active_tanda_tangan?: {
      id: number;
      file_path: string;
      file_url?: string;
      tipe: string;
      judul: string;
      is_active: boolean;
    };
  };
  pencairan_kas?: {
    id: number;
    nomor_pengajuan: string;
    nominal_diajukan: number;
    nominal_disetujui: number;
    total_realisasi?: number;
    sisa_nominal?: number;
    status: string;
    unit_kas_id?: number;
    unit_kas?: { id: number; nama_kas: string };
    bukti_pencairan_path?: string;
    bukti_pencairan_url?: string;
    bukti_pelunasan_path?: string;
    bukti_pelunasan_url?: string;
    tipe_pelunasan?: string;
    nominal_pelunasan?: number;
    tanggal_pencairan?: string;
  };
}

export interface PelaporanSelectOption {
  value: string;
  label: string;
}

const PELAPORAN_EDITABLE_STATUSES = new Set<SuratTugasStatus>([
  'menunggu_verifikasi',
  'ditolak',
]);

export function isPelaporanEditableStatus(status: SuratTugasStatus): boolean {
  return PELAPORAN_EDITABLE_STATUSES.has(status);
}

export const PELAPORAN_STATUS_FILTER_OPTIONS: PelaporanSelectOption[] = [
  { value: '', label: 'Semua Status' },
  { value: 'menunggu_verifikasi', label: 'Menunggu Verifikasi' },
  { value: 'selesai', label: 'Terverifikasi' },
  { value: 'ditolak', label: 'Ditolak / Revisi' },
];

export const PELAPORAN_VERIFY_DECISION_OPTIONS: PelaporanSelectOption[] = [
  { value: 'selesai', label: 'Setujui & Tandai Terverifikasi (Selesai)' },
  { value: 'ditolak', label: 'Tolak / Kembalikan untuk Revisi' },
];

export const PELAPORAN_SORT_BY_OPTIONS: PelaporanSelectOption[] = [
  { value: 'created_at', label: 'Tanggal Lapor' },
  { value: 'tanggal_mulai', label: 'Tanggal Mulai' },
  { value: 'tanggal_selesai', label: 'Tanggal Selesai' },
  { value: 'nama_kegiatan', label: 'Nama Kegiatan' },
  { value: 'nomor_surat', label: 'Nomor Surat' },
  { value: 'status', label: 'Status' },
];

export const PELAPORAN_SORT_ORDER_OPTIONS: PelaporanSelectOption[] = [
  { value: 'desc', label: 'Terbaru / Z - A' },
  { value: 'asc', label: 'Terlama / A - Z' },
];
