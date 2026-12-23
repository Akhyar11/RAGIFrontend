export type VersiKopSurat = 'lama' | 'baru';
export type StatusNomorSurat = 'terpakai' | 'direservasi' | 'dibatalkan';
export type StatusRequestNomor = 'menunggu_verifikasi' | 'disetujui' | 'ditolak';
export type KategoriKlasifikasi = 'unit' | 'jenjang' | 'klasifikasi' | 'perihal';

export const KATEGORI_KLASIFIKASI_OPTIONS = [
  { value: 'klasifikasi', label: 'Kode Klasifikasi Surat (Contoh: DI, DII, DIII, DIV)' },
  { value: 'unit', label: 'Kode Unit Kerja / Pengaju (Contoh: REK, BAAK, BAU, LPPM)' },
];

export const FILTER_KATEGORI_KLASIFIKASI_OPTIONS = [
  { value: '', label: 'Semua Kategori' },
  { value: 'unit', label: 'Kode Unit' },
  { value: 'klasifikasi', label: 'Kode Klasifikasi' },
];

export const STATUS_ACTIVE_OPTIONS = [
  { value: '', label: 'Semua Status' },
  { value: '1', label: 'Aktif' },
  { value: '0', label: 'Nonaktif' },
];

export const VERSI_KOP_SURAT_OPTIONS = [
  { value: 'baru', label: 'Versi Baru (Untuk Surat Tahun ≥ 2021)' },
  { value: 'lama', label: 'Versi Lama (Untuk Surat Tahun < 2021)' },
];

export const FILTER_VERSI_KOP_OPTIONS = [
  { value: '', label: 'Semua Versi' },
  { value: 'baru', label: 'Versi Baru (≥ 2021)' },
  { value: 'lama', label: 'Versi Lama (< 2021)' },
];

export const STATUS_NOMOR_SURAT_OPTIONS = [
  { value: '', label: 'Semua Status' },
  { value: 'terpakai', label: 'Terpakai' },
  { value: 'direservasi', label: 'Direservasi' },
  { value: 'dibatalkan', label: 'Dibatalkan' },
];

export const STATUS_AWAL_NOMOR_OPTIONS = [
  { value: 'terpakai', label: 'Terpakai (Langsung Resmi Digunakan)' },
  { value: 'direservasi', label: 'Direservasi (Dipesan Sementara)' },
];

export const STATUS_REQUEST_NOMOR_OPTIONS = [
  { value: '', label: 'Semua Status' },
  { value: 'menunggu_verifikasi', label: 'Menunggu Verifikasi' },
  { value: 'disetujui', label: 'Disetujui' },
  { value: 'ditolak', label: 'Ditolak' },
];

export const SORT_DIR_OPTIONS = [
  { value: 'desc', label: 'Z-A / Terbaru' },
  { value: 'asc', label: 'A-Z / Terlama' },
];

export const FILTER_IS_BACKDATE_OPTIONS = [
  { value: '', label: 'Semua Penerbitan' },
  { value: '1', label: 'Hanya Backdate' },
  { value: '0', label: 'Bukan Backdate (Reguler)' },
];

export interface KlasifikasiSurat {
  id: number;
  kode: string;
  nama: string;
  kategori: KategoriKlasifikasi | string;
  keterangan?: string | null;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface KopSurat {
  id: number;
  nama: string;
  versi: VersiKopSurat;
  tahun_mulai: number;
  tahun_selesai?: number | null;
  file_path: string;
  file_url?: string | null;
  nama_institusi?: string | null;
  alamat_institusi?: string | null;
  kontak_institusi?: string | null;
  website_institusi?: string | null;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export const STATUS_FILE_SURAT_OPTIONS = [
  { value: '', label: 'Semua Status Berkas' },
  { value: '1', label: 'Sudah Ada Surat (Fisik Ada)' },
  { value: '0', label: 'Belum Ada Surat (Menunggu Scan)' },
];

export interface NomorSurat {
  id: number;
  nomor_surat: string;
  nomor_urut: number;
  kode_unit: string;
  kode_klasifikasi: string;
  bulan_romawi: string;
  tahun: number;
  tanggal_surat: string;
  perihal: string;
  tujuan?: string | null;
  status: StatusNomorSurat;
  module_origin: string;
  request_id?: number | null;
  reference_type?: string | null;
  reference_id?: number | null;
  kop_surat_id?: number | null;
  pegawai_id?: number | null;
  file_surat_path?: string | null;
  file_surat_uploaded_at?: string | null;
  file_surat_uploaded_by?: number | null;
  file_surat_url?: string | null;
  has_file?: boolean;
  status_pengajuan?: StatusRequestNomor | string;
  is_request_only?: boolean;
  is_backdate?: boolean;
  alasan_backdate?: string | null;
  catatan?: string | null;
  created_by: number;
  created_at: string;
  updated_at?: string;
  pembuat?: {
    id: number;
    name: string;
    email: string;
    username?: string;
  };
  pegawai?: {
    id: number;
    nama_lengkap: string;
    nip?: string | null;
    nidn?: string | null;
    email?: string | null;
    unit_kerja?: {
      id: number;
      nama: string;
    };
    jabatan?: {
      id: number;
      nama: string;
    };
  };
  file_uploader?: {
    id: number;
    name: string;
    email: string;
  };
  kop_surat?: KopSurat;
  request?: RequestNomorSurat;
}

export interface RequestNomorSurat {
  id: number;
  kode_request: string;
  module_origin: string;
  user_id: number;
  perihal: string;
  tujuan?: string | null;
  tanggal_surat: string;
  kode_unit: string;
  kode_klasifikasi: string;
  jumlah_nomor: number;
  catatan_pemohon?: string | null;
  dokumen_lampiran_path?: string | null;
  dokumen_lampiran_url?: string | null;
  reference_type?: string | null;
  reference_id?: number | null;
  status: StatusRequestNomor;
  verified_by?: number | null;
  verified_at?: string | null;
  catatan_verifikasi?: string | null;
  created_at: string;
  updated_at?: string;
  user?: {
    id: number;
    name: string;
    email: string;
    username?: string;
  };
  verifikator?: {
    id: number;
    name: string;
    email: string;
  };
  nomor_surat?: NomorSurat[];
}

export interface ArsipDashboardData {
  current_year: number;
  total_nomor_surat: number;
  nomor_surat_tahun_ini: number;
  nomor_surat_terpakai: number;
  nomor_surat_direservasi: number;
  request_pending: number;
  request_disetujui: number;
  surat_masuk_total?: number;
  surat_masuk_belum_disposisi?: number;
  total_kop_surat: number;
  kop_status: {
    baru_aktif: boolean;
    lama_aktif: boolean;
  };
  recent_nomor: NomorSurat[];
  recent_requests: RequestNomorSurat[];
  recent_surat_masuk?: SuratMasuk[];
}

export interface GenerateNomorSuratPayload {
  mode?: 'satuan' | 'bulk';
  tanggal_surat: string;
  kode_unit: string;
  kode_klasifikasi: string;
  perihal: string;
  tujuan?: string;
  status?: StatusNomorSurat;
  module_origin?: string;
  catatan?: string;
  jumlah_nomor?: number;
  keterangan_item?: string[];
  tujuan_item?: string[];
  pegawai_id?: number | null;
  alasan_backdate?: string;
  file_surat?: File | null;
}

export interface ApplyRequestNomorSuratPayload {
  module_origin: string;
  perihal: string;
  tujuan?: string;
  tanggal_surat: string;
  kode_unit: string;
  kode_klasifikasi: string;
  jumlah_nomor?: number;
  catatan_pemohon?: string;
  lampiran?: File | null;
}

export interface VerifyRequestNomorSuratPayload {
  action: 'setujui' | 'tolak' | 'approve' | 'reject';
  catatan?: string;
  kode_klasifikasi?: string;
  kode_unit?: string;
  perihal?: string;
  tujuan?: string;
}

export interface CheckSkResult {
  id?: number;
  nomor_surat: string;
  is_found: boolean;
  is_valid: boolean;
  has_document: boolean;
  status?: StatusNomorSurat | null;
  perihal?: string;
  tujuan?: string | null;
  kode_unit?: string;
  kode_klasifikasi?: string;
  tanggal_surat?: string;
  dokumen_url?: string | null;
  catatan?: string | null;
}

export type SifatSuratMasuk = 'biasa' | 'rutin' | 'penting' | 'segera' | 'rahasia';
export type StatusDisposisiSuratMasuk =
  | 'belum_disposisi'
  | 'didisposisikan'
  | 'diproses'
  | 'selesai';

export const SIFAT_SURAT_MASUK_OPTIONS = [
  { value: 'biasa', label: 'Biasa' },
  { value: 'rutin', label: 'Rutin' },
  { value: 'penting', label: 'Penting' },
  { value: 'segera', label: 'Segera' },
  { value: 'rahasia', label: 'Rahasia' },
];

export const FILTER_SIFAT_SURAT_MASUK_OPTIONS = [
  { value: '', label: 'Semua Sifat Surat' },
  ...SIFAT_SURAT_MASUK_OPTIONS,
];

export const STATUS_DISPOSISI_OPTIONS = [
  { value: 'belum_disposisi', label: 'Belum Disposisi' },
  { value: 'didisposisikan', label: 'Didisposisikan' },
  { value: 'diproses', label: 'Sedang Diproses' },
  { value: 'selesai', label: 'Selesai' },
];

export const FILTER_STATUS_DISPOSISI_OPTIONS = [
  { value: '', label: 'Semua Status Disposisi' },
  ...STATUS_DISPOSISI_OPTIONS,
];

export const TINDAK_LANJUT_STATUS_OPTIONS = [
  { value: 'diproses', label: 'Sedang Diproses / Ditindaklanjuti' },
  { value: 'selesai', label: 'Selesai Ditindaklanjuti' },
];

export interface SuratMasukPegawaiOption {
  id: number;
  nama_lengkap: string;
  nip?: string | null;
  nidn?: string | null;
  nuptk?: string | null;
  unit_kerja?: string;
  jabatan?: string;
}

export interface SuratMasukPegawai {
  id: number;
  nama_lengkap: string;
  nip?: string | null;
  nidn?: string | null;
  email?: string | null;
  unit_kerja?: {
    id: number;
    nama: string;
  } | null;
  jabatan?: {
    id: number;
    nama: string;
  } | null;
}

export interface SuratMasuk {
  id: number;
  nomor_agenda: string;
  nomor_surat_asal: string;
  asal_surat: string;
  tanggal_surat: string;
  tanggal_terima: string;
  perihal: string;
  nama_acara?: string | null;
  tanggal_acara?: string | null;
  jam_mulai_acara?: string | null;
  jam_selesai_acara?: string | null;
  lokasi_acara?: string | null;
  sifat_surat: SifatSuratMasuk | string;
  isi_ringkas?: string | null;
  file_surat_path?: string | null;
  file_surat_url?: string | null;
  has_file?: boolean;
  lembar_disposisi_path?: string | null;
  lembar_disposisi_url?: string | null;
  has_lembar_disposisi?: boolean;
  lembar_disposisi_generated_at?: string | null;
  disposisi_pegawai_id?: number | null;
  disposisi_pegawai_ids?: number[];
  disposisi_by?: number | null;
  disposisi_at?: string | null;
  disposisi_ttd_path?: string | null;
  disposisi_ttd_url?: string | null;
  has_disposisi_ttd?: boolean;
  disposisi_catatan?: string | null;
  disposisi_catatan_lain?: string | null;
  status_disposisi: StatusDisposisiSuratMasuk | string;
  pegawai_dibaca_at?: string | null;
  catatan_tindak_lanjut?: string | null;
  tindak_lanjut_at?: string | null;
  created_by: number;
  created_at: string;
  updated_at?: string;
  disposisi_pegawai?: SuratMasukPegawai | null;
  disposisi_pegawais?: SuratMasukPegawai[];
  disposisi_by_user?: {
    id: number;
    name: string;
    email?: string;
  } | null;
  disposisiBy?: {
    id: number;
    name: string;
    email?: string;
  } | null;
  pembuat?: {
    id: number;
    name: string;
    email?: string;
  } | null;
}

export interface SuratMasukPayload {
  nomor_surat_asal: string;
  asal_surat: string;
  tanggal_surat: string;
  tanggal_terima: string;
  perihal: string;
  nama_acara?: string | null;
  tanggal_acara?: string | null;
  jam_mulai_acara?: string | null;
  jam_selesai_acara?: string | null;
  lokasi_acara?: string | null;
  sifat_surat?: SifatSuratMasuk;
  isi_ringkas?: string | null;
  disposisi_pegawai_id?: number | null;
  disposisi_catatan?: string | null;
  file_surat?: File | null;
}

export interface DisposisiSuratMasukPayload {
  disposisi_pegawai_ids: number[];
  disposisi_pegawai_id?: number;
  disposisi_catatan?: string | null;
  disposisi_catatan_lain?: string | null;
  tanggal_acara?: string | null;
  disposisi_ttd_signature?: string | null;
  clear_disposisi_ttd?: boolean;
}

export interface TindakLanjutSuratMasukPayload {
  status_disposisi: 'diproses' | 'selesai';
  catatan_tindak_lanjut?: string | null;
}
