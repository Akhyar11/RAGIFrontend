import type { SelectOption } from '@/components/ui/Select';

export type CbtTipeSoal = 'pilihan_ganda' | 'isian_singkat' | 'uraian';
export type CbtTingkatKesulitan = 'mudah' | 'sedang' | 'sukar';
export type CbtStatusUjian = 'draft' | 'aktif' | 'ditutup';
export type CbtModePeserta = 'semua_pendaftar' | 'terpilih';
export type CbtStatusAttempt = 'berlangsung' | 'selesai' | 'kadaluarsa';
export type CbtCalonPesertaSortBy = 'no_pendaftaran' | 'nama_lengkap' | 'status' | 'created_at';
export type CbtRekomendasiHasil =
  | 'layak_beasiswa'
  | 'memenuhi_standar'
  | 'perlu_matrikulasi'
  | 'menunggu_evaluasi';

export const CBT_TIPE_SOAL_OPTIONS: SelectOption[] = [
  { value: 'pilihan_ganda', label: 'Pilihan Ganda' },
  { value: 'isian_singkat', label: 'Isian Singkat' },
  { value: 'uraian', label: 'Uraian / Esai' },
];

export const CBT_TIPE_SOAL_FILTER_OPTIONS: SelectOption[] = [
  { value: '', label: 'Semua Tipe' },
  ...CBT_TIPE_SOAL_OPTIONS,
];

export const CBT_TIPE_SOAL_VALUES = CBT_TIPE_SOAL_OPTIONS.map((o) => o.value) as [
  CbtTipeSoal,
  ...CbtTipeSoal[],
];

export const CBT_TIPE_SOAL_LABEL: Record<CbtTipeSoal, string> = {
  pilihan_ganda: 'Pilihan Ganda',
  isian_singkat: 'Isian Singkat',
  uraian: 'Uraian / Esai',
};

export const CBT_TINGKAT_OPTIONS: SelectOption[] = [
  { value: 'mudah', label: 'Mudah' },
  { value: 'sedang', label: 'Sedang' },
  { value: 'sukar', label: 'Sukar' },
];

export const CBT_TINGKAT_FILTER_OPTIONS: SelectOption[] = [
  { value: '', label: 'Semua Tingkat' },
  ...CBT_TINGKAT_OPTIONS,
];

export const CBT_AKTIF_FILTER_OPTIONS: SelectOption[] = [
  { value: '', label: 'Semua Status' },
  { value: 'true', label: 'Aktif' },
  { value: 'false', label: 'Nonaktif' },
];

export const CBT_SORT_BY_OPTIONS: SelectOption[] = [
  { value: 'id', label: 'Terbaru' },
  { value: 'bobot', label: 'Bobot' },
  { value: 'tipe_soal', label: 'Tipe Soal' },
  { value: 'tingkat_kesulitan', label: 'Kesulitan' },
  { value: 'is_active', label: 'Status Bank Soal' },
];

export const CBT_STATUS_PERIODE_FILTER_OPTIONS: SelectOption[] = [
  { value: '', label: 'Semua status periode' },
  { value: 'aktif', label: 'Aktif di periode' },
  { value: 'pause', label: 'Pause di periode' },
  { value: 'belum_dipilih', label: 'Belum ditambahkan' },
];

export const CBT_CALON_PESERTA_SORT_OPTIONS: SelectOption[] = [
  { value: 'nama_lengkap', label: 'Nama Lengkap' },
  { value: 'no_pendaftaran', label: 'No. Pendaftaran' },
  { value: 'status', label: 'Status Pendaftaran' },
  { value: 'created_at', label: 'Tanggal Daftar' },
];

export const CBT_HAS_ATTEMPT_FILTER_OPTIONS: SelectOption[] = [
  { value: '', label: 'Semua status CBT' },
  { value: '1', label: 'Pernah mengikuti CBT' },
  { value: '0', label: 'Belum pernah mengikuti CBT' },
];

export const CBT_IS_INVITED_FILTER_OPTIONS: SelectOption[] = [
  { value: '', label: 'Semua status undangan' },
  { value: '1', label: 'Sudah diundang' },
  { value: '0', label: 'Belum diundang' },
];

export const CBT_PENDAFTARAN_STATUS_FILTER_OPTIONS: SelectOption[] = [
  { value: '', label: 'Semua status pendaftaran' },
  { value: 'draft', label: 'Draft' },
  { value: 'submitted', label: 'Diajukan' },
  { value: 'verified', label: 'Terverifikasi' },
  { value: 'lulus_administrasi', label: 'Lulus Administrasi' },
  { value: 'gagal_administrasi', label: 'Gagal Administrasi' },
  { value: 'mahasiswa_baru', label: 'Mahasiswa Baru' },
];

export const CBT_TINGKAT_VALUES = CBT_TINGKAT_OPTIONS.map((o) => o.value) as [
  CbtTingkatKesulitan,
  ...CbtTingkatKesulitan[],
];

export const CBT_TINGKAT_LABEL: Record<CbtTingkatKesulitan, string> = {
  mudah: 'Mudah',
  sedang: 'Sedang',
  sukar: 'Sukar',
};

export const CBT_STATUS_UJIAN_OPTIONS: SelectOption[] = [
  { value: 'draft', label: 'Draft' },
  { value: 'aktif', label: 'Aktif' },
  { value: 'ditutup', label: 'Ditutup' },
];

export const CBT_STATUS_UJIAN_VALUES = CBT_STATUS_UJIAN_OPTIONS.map((o) => o.value) as [
  CbtStatusUjian,
  ...CbtStatusUjian[],
];

export const CBT_STATUS_UJIAN_LABEL: Record<CbtStatusUjian, string> = {
  draft: 'Draft',
  aktif: 'Aktif',
  ditutup: 'Ditutup',
};

export const CBT_MODE_PESERTA_OPTIONS: SelectOption[] = [
  { value: 'semua_pendaftar', label: 'Semua Pendaftar Sesuai Kriteria' },
  { value: 'terpilih', label: 'Peserta Terpilih / Undangan Panitia' },
];

export const CBT_MODE_PESERTA_VALUES = CBT_MODE_PESERTA_OPTIONS.map((o) => o.value) as [
  CbtModePeserta,
  ...CbtModePeserta[],
];

export const CBT_MODE_PESERTA_LABEL: Record<CbtModePeserta, string> = {
  semua_pendaftar: 'Semua Pendaftar Eligible',
  terpilih: 'Peserta Undangan',
};

export const CBT_REKOMENDASI_OPTIONS: SelectOption[] = [
  { value: 'layak_beasiswa', label: 'Layak Beasiswa / Prioritas' },
  { value: 'memenuhi_standar', label: 'Memenuhi Standar (Reguler)' },
  { value: 'perlu_matrikulasi', label: 'Perlu Matrikulasi / Pembinaan' },
  { value: 'menunggu_evaluasi', label: 'Menunggu Evaluasi Esai' },
];

export const CBT_REKOMENDASI_LABEL: Record<string, string> = {
  layak_beasiswa: 'Layak Beasiswa',
  memenuhi_standar: 'Memenuhi Standar',
  perlu_matrikulasi: 'Perlu Matrikulasi',
  menunggu_evaluasi: 'Menunggu Evaluasi',
};

export const CBT_KATEGORI_SORT_BY_OPTIONS = [
  { value: 'nama', label: 'Nama' },
  { value: 'kode', label: 'Kode' },
  { value: 'is_active', label: 'Status' },
  { value: 'created_at', label: 'Tanggal Dibuat' },
];

export const CBT_UJIAN_SORT_BY_OPTIONS = [
  { value: 'id', label: 'Terbaru' },
  { value: 'kode_ujian', label: 'Kode Ujian' },
  { value: 'judul', label: 'Judul Ujian' },
  { value: 'dibuka_at', label: 'Jadwal Buka' },
  { value: 'status', label: 'Status' },
];

export const CBT_REKAP_SORT_BY_OPTIONS = [
  { value: 'id', label: 'Terbaru' },
  { value: 'nilai_akhir', label: 'Nilai Akhir' },
  { value: 'submitted_at', label: 'Waktu Submit' },
  { value: 'rekomendasi_hasil', label: 'Rekomendasi' },
];

export const CBT_STATUS_ATTEMPT_OPTIONS = [
  { value: '', label: 'Semua Status Attempt' },
  { value: 'selesai', label: 'Selesai' },
  { value: 'kadaluarsa', label: 'Waktu Habis (Kadaluarsa)' },
  { value: 'berlangsung', label: 'Sedang Berlangsung' },
];

export const CBT_BATCH_SORT_BY_OPTIONS = [
  { value: 'id', label: 'Terbaru' },
  { value: 'judul', label: 'Judul' },
  { value: 'soal_count', label: 'Jumlah Soal' },
  { value: 'is_active', label: 'Status' },
];

export interface SpmbCbtBatch {
  id: number;
  judul: string;
  deskripsi?: string | null;
  is_active: boolean;
  soal_count?: number;
  ujian_count?: number;
  total_bobot?: number | string | null;
  terkunci?: boolean;
  soal?: SpmbCbtSoal[];
}

export interface SpmbCbtKategori {
  id: number;
  kode?: string | null;
  nama: string;
  deskripsi?: string | null;
  is_active: boolean;
  soal_count?: number;
  created_at?: string;
}

export interface SpmbCbtSoalOpsi {
  id: number;
  cbt_soal_id: number;
  teks: string;
  gambar_path?: string | null;
  gambar_url?: string | null;
  is_benar?: boolean;
  urutan: number;
}

export interface SpmbCbtSoal {
  id: number;
  kategori_id?: number | null;
  kategori?: SpmbCbtKategori | null;
  tipe_soal: CbtTipeSoal;
  tingkat_kesulitan: CbtTingkatKesulitan;
  bobot: number;
  pertanyaan: string;
  gambar_path?: string | null;
  gambar_url?: string | null;
  kunci_jawaban?: string | null;
  pembahasan?: string | null;
  is_active: boolean;
  opsi?: SpmbCbtSoalOpsi[];
  ujian_soal_count?: number;
  created_at?: string;
}

export interface SpmbCbtUjian {
  batches?: Array<{ id: number; judul: string }>;
  id: number;
  kode_ujian: string;
  judul: string;
  deskripsi?: string | null;
  gelombang_id?: number | null;
  jalur_masuk_id?: number | null;
  program_studi_id?: number | null;
  tahun_akademik_id?: number | null;
  gelombang?: { id: number; nama: string } | null;
  jalur_masuk?: { id: number; kode: string; nama: string } | null;
  program_studi?: { id: number; kode_prodi?: string; nama: string } | null;
  tahun_akademik?: { id: number; kode?: string; nama: string } | null;
  dibuka_at?: string | null;
  ditutup_at?: string | null;
  durasi_menit: number;
  maks_percobaan: number;
  acak_soal: boolean;
  acak_opsi: boolean;
  tampilkan_hasil_ke_peserta: boolean;
  mode_peserta: CbtModePeserta;
  syarat_status_pendaftaran?: string | null;
  wajib_lunas_pendaftaran: boolean;
  nilai_ambang_lulus?: number | null;
  nilai_ambang_beasiswa?: number | null;
  status: CbtStatusUjian;
  soal_count?: number;
  peserta_count?: number;
  attempts_count?: number;
  created_at?: string;
}

export interface SpmbCbtUjianSoal {
  id: number;
  cbt_ujian_id: number;
  cbt_soal_id: number;
  urutan: number;
  bobot_override?: number | null;
  is_active: boolean;
  soal?: SpmbCbtSoal | null;
}

export interface SpmbCbtPeserta {
  id: number;
  cbt_ujian_id: number;
  pendaftaran_id: number;
  status_undangan: string;
  catatan?: string | null;
  pendaftaran?: {
    id: number;
    no_pendaftaran: string;
    nama_lengkap: string;
    status: string;
    status_pembayaran: string;
    asal_sekolah?: string | null;
    program_studi?: { id: number; nama: string } | null;
    gelombang_penerimaan?: { id: number; nama: string } | null;
  } | null;
}

export interface SpmbCbtCalonPeserta {
  id: number;
  no_pendaftaran: string;
  nama_lengkap: string;
  status: string;
  status_pembayaran: string;
  asal_sekolah?: string | null;
  gelombang_penerimaan?: { id: number; nama: string } | null;
  jalur_masuk?: { id: number; kode: string; nama: string } | null;
  program_studi?: { id: number; kode_prodi?: string; nama: string } | null;
  has_attempt: boolean;
  is_invited: boolean;
}

export interface SpmbCbtAttempt {
  id: number;
  cbt_ujian_id: number;
  pendaftaran_id: number;
  user_id: number;
  attempt_ke: number;
  started_at: string;
  deadline_at?: string | null;
  submitted_at?: string | null;
  durasi_detik: number;
  status: CbtStatusAttempt;
  jumlah_benar: number;
  jumlah_salah: number;
  nilai_akhir?: number | null;
  skor_per_kategori?: Array<{
    kategori_id: number | null;
    kategori_nama: string;
    total_soal: number;
    benar: number;
    skor_diperoleh: number;
    skor_maks: number;
    persentase: number;
  }> | null;
  rekomendasi_hasil?: CbtRekomendasiHasil | null;
  butuh_penilaian_manual: boolean;
  catatan_panitia?: string | null;
  pendaftaran?: SpmbCbtPeserta['pendaftaran'];
  ujian?: SpmbCbtUjian | null;
}

export interface SpmbCbtPendaftaranSummary {
  id: number;
  no_pendaftaran: string;
  nama_lengkap: string;
  gelombang_penerimaan?: { id: number; nama: string } | null;
  jalur_masuk?: { id: number; kode: string; nama: string } | null;
  program_studi?: { id: number; kode_prodi?: string; nama: string } | null;
}

export interface SpmbCbtPortalUjian extends SpmbCbtUjian {
  my_attempts?: SpmbCbtAttempt[];
  eligible?: boolean;
  reason?: string | null;
}

export interface SpmbCbtRunnerItem {
  nomor: number;
  cbt_ujian_soal_id: number;
  cbt_soal_id: number;
  soal: SpmbCbtSoal;
  jawaban: {
    opsi_dipilih_id: number | null;
    jawaban_teks: string | null;
    is_ragu: boolean;
  };
}

export interface SpmbCbtRunnerData {
  attempt: SpmbCbtAttempt;
  ujian: SpmbCbtUjian;
  sisa_detik: number;
  items: SpmbCbtRunnerItem[];
}

export interface SpmbCbtAutosaveResult {
  saved_count: number;
  sisa_detik: number;
}

export interface SpmbCbtRekapSummary {
  total_attempt: number;
  total_selesai: number;
  menunggu_evaluasi: number;
  rata_rata_nilai: number | null;
  nilai_tertinggi: number | null;
  nilai_terendah: number | null;
  distribusi_rekomendasi: Record<string, number>;
  ringkasan_kategori: Array<{
    kategori_nama: string;
    jumlah_peserta: number;
    rata_rata_persentase: number;
  }>;
}

export interface SpmbCbtJawabanEvaluasi {
  id: number;
  cbt_soal_id: number;
  cbt_ujian_soal_id?: number | null;
  opsi_dipilih_id?: number | null;
  jawaban_teks?: string | null;
  is_ragu: boolean;
  is_benar?: boolean | null;
  skor_diperoleh: number | string;
  catatan_koreksi?: string | null;
  soal?: SpmbCbtSoal | null;
  opsi_dipilih?: { id: number; teks: string; is_benar?: boolean } | null;
}

export interface SpmbCbtAttemptEvaluasi extends SpmbCbtAttempt {
  jawaban: SpmbCbtJawabanEvaluasi[];
}
