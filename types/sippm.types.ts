// ============================================================
// SIPPM TYPES — Typescript Definitions for SIPPM Module
// (Sistem Informasi Penelitian dan Pengabdian Masyarakat)
// Standardized 1-to-1 matching with Laravel Backend Eloquent Models
// ============================================================

import type { PaginationMeta } from './api.types';

export type JenisKegiatan = 'penelitian' | 'pengabdian';
export type SumberDanaSkema = 'internal' | 'dikti_bima' | 'mitra_industri' | 'mandiri';
export type KategoriSkema = 'dasar' | 'terapan' | 'pengembangan';
export type StatusProposal = 
  | 'draft' 
  | 'diajukan'
  | 'plot_reviewer'
  | 'penilaian'
  | 'revisi'
  | 'lolos'
  | 'ditolak'
  | 'berjalan'
  | 'selesai'
  | 'submitted' 
  | 'under_review' 
  | 'revision' 
  | 'approved' 
  | 'rejected' 
  | 'contracted'
  | 'completed'
  | 'disetujui_kaprodi'
  | 'lolos_administrasi'
  | 'disetujui_admin';

export type PeranAnggota = 'ketua' | 'anggota_dosen' | 'anggota_mahasiswa' | 'mitra';
export type JenisTim = 'dosen' | 'tendik' | 'mahasiswa' | 'alumni' | 'dosen_eksternal' | 'eksternal';
export type StatusReviewer = 'assigned' | 'in_review' | 'completed';
export type RekomendasiReviewer = 'terima' | 'revisi' | 'tolak';

export type StatusPencairan = 'pending' | 'verified' | 'disbursed' | 'rejected' | 'pengajuan' | 'disetujui' | 'dicairkan' | 'cair' | 'ditolak';
export type JenisLaporan = 'kemajuan' | 'akhir';
export type StatusLaporan = 'draft' | 'submitted' | 'approved' | 'revision';

export type JenisPublikasi = 
  | 'jurnal_internasional_bereputasi' 
  | 'jurnal_nasional_terakreditasi' 
  | 'prosiding_internasional' 
  | 'prosiding_nasional' 
  | 'jurnal_non_akreditasi';

export type IndexingPublikasi = 
  | 'scopus_q1' | 'scopus_q2' | 'scopus_q3' | 'scopus_q4'
  | 'sinta_1' | 'sinta_2' | 'sinta_3' | 'sinta_4' | 'sinta_5' | 'sinta_6'
  | 'wos' | 'lainnya';

export type JenisLuaranHki = 
  | 'paten' 
  | 'hak_cipta' 
  | 'desain_industri' 
  | 'rahasia_dagang' 
  | 'buku_ajar' 
  | 'buku_monograf' 
  | 'book_chapter';

export type KategoriPublikasi = 'scopus' | 'wos' | 'sinta_1_2' | 'sinta_3_6' | 'international' | 'national_indexed';
export type KategoriHki = 'paten' | 'paten_sederhana' | 'hak_cipta' | 'merek' | 'desain_industri' | 'buku_ajar' | 'prototype' | JenisLuaranHki;
export interface SdgGoalOption {
  id: number;
  number: number;
  code: string;
  name: string;
  name_en: string;
  color: string;
}

export type StatusVerifikasiLuaran = 'pending' | 'verified' | 'rejected';

export type TipeReviewerRubrik = 'tahap1' | 'admin' | 'eksternal' | (string & {});

export interface RubrikIndikator {
  id: number;
  tipe_reviewer: TipeReviewerRubrik;
  nama_indikator: string;
  deskripsi?: string;
  bobot: number;
  skor_minimal_default: number;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface CreateRubrikPayload {
  tipe_reviewer: TipeReviewerRubrik;
  nama_indikator: string;
  deskripsi?: string;
  bobot: number;
  skor_minimal_default: number;
  is_active?: boolean;
}

// ------------------------------------------------------------
// Master Entities
// ------------------------------------------------------------

export interface PeriodeHibah {
  id: number;
  tahun_anggaran: string;
  nama_periode?: string;
  nama_gelombang?: string;
  tgl_buka?: string;
  tgl_tutup?: string;
  tgl_buka_proposal?: string | null;
  tgl_tutup_proposal?: string | null;
  tgl_tutup_monev?: string | null;
  tgl_tutup_laporan?: string | null;
  tgl_tutup_review?: string;
  total_anggaran?: number;
  proposal_kegiatan_count?: number;
  is_active: boolean;
  keterangan?: string;
  created_at?: string;
  updated_at?: string;
}

export interface SkemaKegiatan {
  id: number;
  nama_skema: string;
  kode_skema: string;
  jenis_kegiatan: JenisKegiatan;
  sumber_dana?: string;
  kategori_skema?: KategoriSkema;
  maksimal_dana: number;
  kuota_proposal?: number;
  persyaratan?: string;
  template_proposal_url?: string;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;

  // Optional fallbacks
  nama?: string;
  kode?: string;
  tipe?: string;
  maksimal_anggaran?: number;
}

// ------------------------------------------------------------
// Master Referensi Tambahan (Mitra, Luaran, Sumber Dana, Template)
// ------------------------------------------------------------

export interface MasterReferensiItem {
  id: number;
  kode?: string;
  nama: string;
  deskripsi?: string;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export type MasterTipeMitra = MasterReferensiItem;
export type MasterJenisMitra = MasterReferensiItem;
export type MasterKategoriLuaran = MasterReferensiItem;
export type MasterSumberDana = MasterReferensiItem;

export interface MasterJenisLuaran extends MasterReferensiItem {
  kategori_luaran_id: number;
  kategori?: MasterKategoriLuaran;
}

export interface MasterTemplateDokumen {
  id: number;
  jenis_kegiatan: JenisKegiatan;
  tipe_dokumen: 'proposal' | 'laporan';
  nama: string;
  kategori?: string;
  file_path: string;
  file_url?: string;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface ProposalMitra {
  id?: number;
  proposal_id?: number;
  tipe_mitra_id: number;
  jenis_mitra_id: number;
  nama_mitra: string;
  nama_pimpinan?: string;
  jabatan_pimpinan?: string;
  alamat_mitra?: string;
  jarak_mitra_pt?: number | string;
  kontribusi_pendanaan?: string;
  bidang_masalah?: string;
  file_surat_permintaan_path?: string;
  file_surat_pernyataan_path?: string;
  file_surat_permintaan_url?: string;
  file_surat_pernyataan_url?: string;
  tipe_mitra?: MasterTipeMitra;
  jenis_mitra?: MasterJenisMitra;
}

export interface ProposalLuaran {
  id?: number;
  proposal_id?: number;
  kategori_luaran_id: number;
  jenis_luaran_id?: number;
  deskripsi: string;
  link_luaran?: string;
  file_luaran_path?: string;
  kategori_luaran?: MasterKategoriLuaran;
  jenis_luaran?: MasterJenisLuaran;
}

export interface ProposalDana {
  id?: number;
  proposal_id?: number;
  sumber_dana_id: number;
  jumlah: number;
  keterangan?: string;
  sumber_dana?: MasterSumberDana;
}

export interface ProposalMataKuliah {
  id?: number;
  proposal_id?: number;
  mata_kuliah_id?: number;
  program_studi_id?: number;
  kode_mata_kuliah?: string;
  nama_mata_kuliah?: string;
  deskripsi?: string;
  mata_kuliah?: {
    id: number;
    kode_mk: string;
    nama: string;
    total_sks?: number;
  };
  program_studi?: {
    id: number;
    kode_prodi: string;
    nama: string;
  };
}

// ------------------------------------------------------------
// Proposal & Anggota
// ------------------------------------------------------------

export interface AnggotaKegiatan {
  id: number;
  proposal_id: number;
  jenis_tim: JenisTim;
  pegawai_id?: number;
  mahasiswa_id?: number;
  nim_mahasiswa?: string;
  nama_mahasiswa?: string;
  program_studi_id?: number;
  mata_kuliah_id?: number;
  nama_eksternal?: string;
  instansi_eksternal?: string;
  nidn_eksternal?: string;
  nik_eksternal?: string;
  alamat_eksternal?: string;
  email_eksternal?: string;
  telepon_eksternal?: string;
  whatsapp_eksternal?: string;
  file_ktm_path?: string;
  file_ktm_url?: string;
  peran_dalam_tim?: string;
  tugas_kegiatan?: string;
  pegawai?: {
    id: number;
    nip: string;
    nama_lengkap: string;
  };
  mahasiswa?: {
    id: number;
    nim: string;
    nama_lengkap: string;
  };
  program_studi?: {
    id: number;
    nama: string;
  };
  created_at?: string;

  // Optional fallbacks
  nama?: string;
  tugas?: string;
  peran?: string;
}

export interface MataKuliahAktif {
  mata_kuliah_id: number;
  kode_mk: string;
  nama_mk: string;
  total_sks: number;
  nama_kelas?: string;
}

export interface ProposalKegiatan {
  id: number;
  periode_id: number;
  skema_id?: number;
  ketua_pegawai_id: number;
  program_studi_id?: number;
  mitra_kerjasama_id?: number;
  mata_kuliah_id?: number;
  kode_proposal?: string;
  jenis_kegiatan: JenisKegiatan;
  judul: string;
  abstrak: string;
  rumpun_ilmu?: string;
  kelompok_ilmu?: 'sains' | 'soshum' | null;
  sdg_goals?: number[] | null;
  target_tkt?: number;
  anggaran_diajukan: number;
  anggaran_disetujui?: number;
  is_pengumuman_locked?: boolean;
  tgl_mulai?: string;
  tgl_selesai?: string;
  tempat_pengabdian?: string;
  alamat_pengabdian?: string;
  provinsi?: string;
  kabupaten_kota?: string;
  kecamatan?: string;
  kelurahan_desa?: string;
  status: StatusProposal;
  revisi_dari_stage?: TipeReviewerRubrik | null;
  reviewer_eksternal_id?: number | null;
  tgl_plot_eksternal?: string | null;
  reviewer_eksternal?: SippmReviewerEksternalItem | null;
  file_proposal?: string;
  file_proposal_url?: string;
  file_form_penilaian_path?: string;
  file_form_penilaian_url?: string;
  penilai_lppm_user_id?: number;
  penilai_lppm_nama?: string;
  tgl_penilaian_lppm?: string;
  tgl_submission?: string;
  catatan_revisi?: string;

  // Convenient accessors/relations from Backend Eloquent
  periode?: PeriodeHibah;
  skema?: SkemaKegiatan;
  ketua?: {
    id: number;
    nip: string;
    nama_lengkap: string;
    program_studi?: string;
  };
  ketua_pegawai?: {
    id: number;
    nip: string;
    nama_lengkap: string;
    unit_kerja?: {
      id: number;
      nama?: string;
      nama_unit?: string;
    };
  };
  program_studi?: {
    id: number;
    kode_prodi: string;
    nama: string;
    jenjang?: string;
  };
  anggota?: AnggotaKegiatan[];
  mitra?: ProposalMitra[];
  target_luaran?: ProposalLuaran[];
  sumber_dana?: ProposalDana[];
  mata_kuliah_integrasi?: ProposalMataKuliah[];
  reviewers?: ReviewerKegiatan[];
  reviewer?: ReviewerKegiatan[];
  penilaian_rubrik_details?: any[];
  logbooks?: any[];
  publikasi?: PublikasiIlmiah[];
  hki_dan_buku?: HkiDanBuku[];
  kontrak?: KontrakKegiatan;
  created_at?: string;
  updated_at?: string;

  // Legacy field fallbacks for backward compatibility
  dana_diusulkan?: number;
  dana_disetujui?: number;
  periode_hibah_id?: number;
  skema_kegiatan_id?: number;
  dosen_ketua_id?: number;
}

// ------------------------------------------------------------
// Reviewer & Penilaian
// ------------------------------------------------------------

export interface PenilaianProposal {
  id: number;
  reviewer_kegiatan_id: number;
  skor_rekam_jejak: number;
  skor_substansi: number;
  skor_rab: number;
  total_skor: number;
  catatan_reviewer?: string;
  rekomendasi: RekomendasiReviewer;
  tgl_penilaian: string;
  created_at?: string;
}

export interface ReviewerKegiatan {
  id: number;
  proposal_id: number;
  reviewer_pegawai_id: number;
  status: StatusReviewer;
  tgl_assigned: string;
  proposal?: ProposalKegiatan;
  reviewer?: {
    id: number;
    nip: string;
    nama_lengkap: string;
  };
  penilaian?: PenilaianProposal;
  created_at?: string;
}

// ------------------------------------------------------------
// Kontrak & Keuangan / Monev
// ------------------------------------------------------------

export interface PencairanDanaHibah {
  id: number;
  kontrak_id: number;
  periode_id?: number;
  sikeu_pengajuan_id?: number;
  termin_ke: number; // 1 (70%), 2 (30%)
  persen_pencairan: number;
  nominal: number;
  status: StatusPencairan;
  status_termin?: string;
  tgl_cair?: string;
  catatan_keuangan?: string;
  catatan_pengajuan?: string;
  catatan_verifikasi?: string;
  bukti_transfer?: string;
  bukti_transfer_url?: string | null;
  periode?: {
    id: number;
    nama_periode: string;
    tahun_anggaran?: string | number;
  };
  created_at?: string;
}

export interface MonevHibah {
  id: number;
  proposal_id: number;
  kontrak_id: number;
  tanggal_pelaksanaan?: string | null;
  bidang_keahlian?: string | null;
  lokasi_jenis: 'laboratorium' | 'lapangan' | 'lainnya';
  lokasi_lainnya?: string | null;
  nama_alamat_lokasi?: string | null;
  cara_pemantauan: 'kunjungan_laboratorium' | 'peninjauan_lapangan' | 'wawancara' | 'lainnya';
  cara_pemantauan_lainnya?: string | null;
  capaian_tahapan: 'persiapan' | 'pelaksanaan' | 'pengolahan_data' | 'penulisan_laporan';
  persentase_capaian: number;
  kesesuaian_waktu: boolean;
  alasan_tidak_sesuai?: 'pencairan_terlambat' | 'pemesanan_lama' | 'sumber_data' | 'lainnya' | null;
  alasan_lainnya?: string | null;
  publikasi_ada: boolean;
  judul_artikel?: string | null;
  nama_jurnal?: string | null;
  nama_prosiding?: string | null;
  tanggal_publikasi?: string | null;
  potensi_hki: 'hak_cipta' | 'hak_paten' | 'tidak_ada';
  status_bahan_ajar: 'direncanakan' | 'digunakan' | 'tidak_ada';
  penilaian_umum?: string | null;
  pemonev_user_id?: number | null;
  pemonev_nama?: string | null;
  tanggal_monev?: string | null;
  status_monev?: string | null;
  monev_completed_at?: string | null;
  file_monev_pdf_path?: string | null;
  file_monev_pdf_url?: string | null;
  proposal?: ProposalKegiatan;
  kontrak?: KontrakKegiatan;
  created_at?: string;
  updated_at?: string;
}

export interface UpdateMonevHibahPayload {
  tanggal_pelaksanaan?: string | null;
  bidang_keahlian?: string | null;
  lokasi_jenis: 'laboratorium' | 'lapangan' | 'lainnya';
  lokasi_lainnya?: string | null;
  nama_alamat_lokasi?: string | null;
  cara_pemantauan: 'kunjungan_laboratorium' | 'peninjauan_lapangan' | 'wawancara' | 'lainnya';
  cara_pemantauan_lainnya?: string | null;
  capaian_tahapan: 'persiapan' | 'pelaksanaan' | 'pengolahan_data' | 'penulisan_laporan';
  persentase_capaian: number;
  kesesuaian_waktu: boolean;
  alasan_tidak_sesuai?: 'pencairan_terlambat' | 'pemesanan_lama' | 'sumber_data' | 'lainnya' | null;
  alasan_lainnya?: string | null;
  publikasi_ada: boolean;
  judul_artikel?: string | null;
  nama_jurnal?: string | null;
  nama_prosiding?: string | null;
  tanggal_publikasi?: string | null;
  potensi_hki: 'hak_cipta' | 'hak_paten' | 'tidak_ada';
  status_bahan_ajar: 'direncanakan' | 'digunakan' | 'tidak_ada';
  penilaian_umum: string;
  pemonev_nama?: string | null;
  tanggal_monev?: string | null;
}

export interface PencairanBundleItemPayload {
  kontrak_id: number;
  termin_ke: 1 | 2;
  nominal: number;
  persen_pencairan?: number;
  catatan?: string;
}

export interface KirimBundlePencairanPayload {
  catatan_bundle?: string;
  items: PencairanBundleItemPayload[];
}

export interface KontrakKegiatan {
  id: number;
  proposal_id: number;
  nomor_kontrak: string;
  dana_disetujui: number;
  tgl_mulai: string;
  tgl_selesai: string;
  file_kontrak?: string;
  file_kontrak_url?: string;
  file_spk_ttd?: string;
  file_spk_ttd_url?: string;
  status_spk?: string;
  status_spk_label?: string;
  tgl_kontrak?: string;
  tgl_upload_scan?: string;
  status: string;
  is_signed?: boolean;
  proposal?: ProposalKegiatan;
  pencairan_dana?: PencairanDanaHibah[];
  monev?: MonevHibah;
  laporan?: LaporanKegiatan[];
  created_at?: string;

  // Legacy fallback
  nominal_dana?: number;
}

export interface LaporanKegiatan {
  id: number;
  kontrak_id: number;
  jenis_laporan: JenisLaporan;
  persentase_capaian: number;
  ringkasan_progress?: string;
  file_laporan?: string;
  file_laporan_url?: string | null;
  file_logbook?: string;
  file_logbook_url?: string | null;
  file_penggunaan_anggaran?: string;
  file_penggunaan_anggaran_url?: string | null;
  status_verifikasi?: StatusLaporan | 'diajukan' | 'disetujui' | 'revisi';
  catatan_lppm?: string | null;
  submitted_at?: string | null;
  catatan_reviewer?: string;
  created_at?: string;
}

// ------------------------------------------------------------
// Luaran (Publikasi & HKI)
// ------------------------------------------------------------

export interface PublikasiIlmiah {
  id: number;
  proposal_id?: number;
  pegawai_id: number;
  judul_artikel: string;
  nama_jurnal?: string;
  kategori_publikasi?: KategoriPublikasi;
  issn_isbn?: string;
  volume?: string;
  nomor?: string;
  tahun?: number;
  doi?: string;
  url_artikel?: string;
  status_verifikasi?: StatusVerifikasiLuaran;
  is_verified_lppm?: boolean;
  catatan_verifikasi?: string | null;
  verified_by?: number | null;
  verified_at?: string | null;
  verifier?: { id: number; name: string } | null;
  sdg_goals?: number[] | null;
  created_at?: string;

  // Optional fallbacks & API Sync Metadata
  nama_jurnal_prosiding?: string;
  jenis_publikasi?: string;
  indexing?: string;
  volume_issue_tahun?: string;
  tgl_terbit?: string | null;
  doi_url?: string;
  scopus_eid?: string;
  sinta_article_id?: string;
  sister_id?: string | null;
  citation_count?: number;
  publisher?: string;
  synced_at?: string;
  sumber_sinkronisasi?: string | null;
  keterangan?: string | null;
  file_artikel?: string | null;
  file_proposal_path?: string | null;
  file_laporan_path?: string | null;
  file_pendukung_path?: string | null;
  file_artikel_url?: string | null;
  file_proposal_url?: string | null;
  file_laporan_url?: string | null;
  file_pendukung_url?: string | null;
  proposal?: ProposalKegiatan | null;
  pegawai?: {
    id: number;
    nip?: string | null;
    nidn?: string | null;
    nama_lengkap: string;
    unit_kerja?: { id: number; nama: string } | null;
  } | null;
}

export interface HkiDanBuku {
  id: number;
  proposal_id?: number;
  pegawai_id: number;
  judul_hki?: string;
  kategori_hki?: KategoriHki;
  nomor_pendaftaran?: string;
  nomor_sertifikat?: string;
  tahun?: number;
  status_verifikasi?: StatusVerifikasiLuaran;
  is_verified_lppm?: boolean;
  catatan_verifikasi?: string | null;
  verified_by?: number | null;
  verified_at?: string | null;
  verifier?: { id: number; name: string } | null;
  sdg_goals?: number[] | null;
  created_at?: string;

  // Optional fallbacks & SISTER Metadata
  judul?: string;
  jenis_luaran?: string;
  nomor_pencatatan_isbn?: string;
  tgl_terbit_catat?: string;
  penerbit_lembaga?: string;
  sister_id?: string | null;
  sumber_sinkronisasi?: string | null;
  synced_at?: string | null;
  keterangan?: string | null;
  file_sertifikat_buku?: string | null;
  file_proposal_path?: string | null;
  file_laporan_path?: string | null;
  file_pendukung_path?: string | null;
  file_sertifikat_buku_url?: string | null;
  file_proposal_url?: string | null;
  file_laporan_url?: string | null;
  file_pendukung_url?: string | null;
  proposal?: ProposalKegiatan | null;
  pegawai?: {
    id: number;
    nip?: string | null;
    nidn?: string | null;
    nama_lengkap: string;
    unit_kerja?: { id: number; nama: string } | null;
  } | null;
}

export interface LuaranProposalOption {
  id: number;
  kode_proposal?: string | null;
  judul: string;
  jenis_kegiatan: string;
  status: string;
  tahun_anggaran?: string | null;
  skema_nama?: string | null;
  ketua_nama?: string | null;
}

export interface SisterLuaranDosenOption {
  id: number;
  nip?: string | null;
  nidn?: string | null;
  nuptk?: string | null;
  nama_lengkap: string;
  sister_id_sdm: string;
  unit_kerja?: string;
}

export interface SisterLuaranSyncPayload {
  type: 'publikasi' | 'hki';
  mode: 'single' | 'all';
  pegawai_id?: number | null;
}

export interface SisterLuaranSyncResult {
  type: 'publikasi' | 'hki';
  mode: 'single' | 'all';
  dosen_total: number;
  dosen_processed: number;
  source_total: number;
  created: number;
  updated: number;
  unchanged: number;
  skipped: number;
  failed: number;
  skipped_items?: Array<{
    source_id: string | null;
    item_ref?: string;
    reason: string;
  }>;
}

export interface SisterLuaranBatchStartResponse {
  progress_id: string;
  type: 'publikasi' | 'hki';
  mode: 'all';
  dosen_total: number;
}

export interface SisterLuaranProgress {
  progress_id: string;
  type: 'publikasi' | 'hki';
  status: 'queued' | 'running' | 'completed' | 'failed';
  phase: string;
  progress: number;
  processed: number;
  total: number;
  message: string;
  started_at: string;
  finished_at?: string | null;
  result?: SisterLuaranSyncResult | null;
}

// ------------------------------------------------------------
// Params & Payloads (Standardized 1-to-1 with Backend)
// ------------------------------------------------------------

export interface ProposalFilterParams {
  page?: number;
  per_page?: number;
  search?: string;
  periode_id?: number;
  skema_id?: number;
  program_studi_id?: number;
  ketua_pegawai_id?: number;
  pegawai_id?: number;
  jenis_kegiatan?: JenisKegiatan;
  status?: StatusProposal;
  sdg_goal?: number;
  sort_by?: string;
  sort_dir?: 'asc' | 'desc';

  // Optional fallbacks
  periode_hibah_id?: number;
  skema_kegiatan_id?: number;
}

export interface CreateProposalPayload {
  periode_id: number;
  jenis_kegiatan: JenisKegiatan;
  skema_id?: number;
  ketua_pegawai_id: number;
  program_studi_id?: number;
  mitra_kerjasama_id?: number;
  mata_kuliah_id?: number;
  judul: string;
  abstrak: string;
  rumpun_ilmu?: string;
  sdg_goals?: number[] | null;
  target_tkt?: number;
  anggaran_diajukan: number;
  tgl_mulai?: string;
  tgl_selesai?: string;
  tempat_pengabdian?: string;
  alamat_pengabdian?: string;
  provinsi?: string;
  kabupaten_kota?: string;
  kecamatan?: string;
  kelurahan_desa?: string;
  file_proposal?: File | string;
  anggota?: Array<{
    jenis_tim: JenisTim;
    pegawai_id?: number;
    mahasiswa_id?: number;
    nim_mahasiswa?: string;
    nama_mahasiswa?: string;
    program_studi_id?: number;
    mata_kuliah_id?: number;
    nama_eksternal?: string;
    instansi_eksternal?: string;
    nidn_eksternal?: string;
    nik_eksternal?: string;
    alamat_eksternal?: string;
    email_eksternal?: string;
    telepon_eksternal?: string;
    whatsapp_eksternal?: string;
    file_ktm?: File | null;
    file_ktm_path?: string;
    peran_dalam_tim?: string;
    tugas_kegiatan?: string;
  }>;
  mitra?: Array<ProposalMitra & {
    file_surat_permintaan?: File | null;
    file_surat_pernyataan?: File | null;
  }>;
  target_luaran?: ProposalLuaran[];
  sumber_dana?: ProposalDana[];
  mata_kuliah_integrasi?: ProposalMataKuliah[];
}

export type UpdateProposalPayload = Partial<CreateProposalPayload>;

export interface CreatePeriodePayload {
  tahun_anggaran: string;
  nama_periode: string;
  tgl_buka: string;
  tgl_tutup: string;
  tgl_tutup_review: string;
  total_anggaran: number;
  is_active?: boolean;
  keterangan?: string;
}

export interface CreateSkemaPayload {
  nama_skema: string;
  kode_skema: string;
  jenis_kegiatan: JenisKegiatan;
  sumber_dana?: SumberDanaSkema;
  kategori_skema?: KategoriSkema;
  maksimal_dana: number;
  kuota_proposal?: number;
  persyaratan?: string;
  is_active?: boolean;
}

export interface AssignReviewerPayload {
  reviewer_pegawai_ids?: number[];
  reviewer_ids?: number[];
}

export interface SubmitPenilaianPayload {
  skor_rekam_jejak: number;
  skor_substansi: number;
  skor_rab: number;
  skor_rencana_anggaran?: number;
  skor_total?: number;
  catatan_reviewer: string;
  catatan_revisi?: string;
  rekomendasi: RekomendasiReviewer | 'diterima' | 'ditolak';
  file_penilaian?: string;
  rubrik_details?: Array<{
    rubrik_id: number;
    skor: number;
    catatan?: string;
  }>;
}

export interface FinalizeDecisionPayload {
  status: 'approved' | 'rejected' | 'revision';
  dana_disetujui?: number;
  catatan_revisi?: string;
}

export interface CreateKontrakPayload {
  nomor_kontrak: string;
  dana_disetujui: number;
  tgl_mulai: string;
  tgl_selesai: string;
  file_kontrak?: string;
}

export interface RequestPencairanPayload {
  termin_ke?: number;
  termin?: number;
  persen_pencairan?: number;
  nominal: number;
  catatan_keuangan?: string;
  file_lpj?: File;
}

export interface SubmitLaporanPayload {
  jenis_laporan: JenisLaporan;
  persentase_capaian: number;
  ringkasan_progress: string;
  file_laporan?: File;
}

export interface CreatePublikasiPayload {
  proposal_id?: number;
  pegawai_id?: number;
  judul_artikel: string;
  nama_jurnal?: string;
  nama_jurnal_prosiding?: string;
  jenis_publikasi?: JenisPublikasi | string;
  indexing?: IndexingPublikasi | string;
  volume_issue_tahun?: string;
  tgl_terbit?: string | null;
  kategori_publikasi?: KategoriPublikasi;
  issn_isbn?: string;
  volume?: string;
  nomor?: string;
  tahun?: number;
  doi?: string;
  url_artikel?: string;
  sdg_goals?: number[];
}

export interface UpdatePublikasiPayload {
  proposal_id?: number | null;
  pegawai_id?: number | null;
  judul_artikel: string;
  jenis_publikasi: string;
  nama_jurnal_prosiding: string;
  indexing?: string | null;
  volume_issue_tahun: string;
  tgl_terbit?: string | null;
  doi?: string | null;
  url_artikel?: string | null;
  publisher?: string | null;
  citation_count?: number | null;
  scopus_eid?: string | null;
  sinta_article_id?: string | null;
  keterangan?: string | null;
  sdg_goals?: number[];
  file_artikel?: File | null;
  file_proposal?: File | null;
  file_laporan?: File | null;
  file_pendukung?: File | null;
  remove_file_artikel?: boolean;
  remove_file_proposal?: boolean;
  remove_file_laporan?: boolean;
  remove_file_pendukung?: boolean;
}

export interface CreateHkiPayload {
  proposal_id?: number;
  pegawai_id?: number;
  judul_hki?: string;
  judul?: string;
  kategori_hki?: KategoriHki;
  jenis_luaran?: JenisLuaranHki | string;
  nomor_pendaftaran?: string;
  nomor_sertifikat?: string;
  nomor_pencatatan_isbn?: string;
  penerbit_lembaga?: string;
  tgl_terbit_catat?: string;
  tahun?: number;
  sdg_goals?: number[];
}

export interface UpdateHkiPayload {
  proposal_id?: number | null;
  pegawai_id?: number | null;
  jenis_luaran: string;
  judul: string;
  nomor_pencatatan_isbn: string;
  penerbit_lembaga: string;
  tgl_terbit_catat: string;
  keterangan?: string | null;
  sdg_goals?: number[];
  file_sertifikat_buku?: File | null;
  file_proposal?: File | null;
  file_laporan?: File | null;
  file_pendukung?: File | null;
  remove_file_sertifikat_buku?: boolean;
  remove_file_proposal?: boolean;
  remove_file_laporan?: boolean;
  remove_file_pendukung?: boolean;
}

export interface Iku5StandardProdi {
  id: string;
  program_studi_id?: number;
  unit_kerja_id?: number;
  kode_prodi?: string;
  nama_prodi: string;
  fakultas: string;
  target_scopus: number;
  target_sinta: number;
  target_buku: number;
  target_dikti: number;
  target_internal: number;
  target_hki: number;
  min_capaian_iku: number;
  tahun_akademik: string;
  is_configured?: boolean;
  updated_at?: string | null;
  updated_by_nama?: string | null;
}

export type Iku5MonitoringStatus = 'mencapai' | 'dalam_progres' | 'perlu_perhatian' | 'belum_diatur';

export interface Iku5PeriodeRange {
  id: number;
  semester: 'tahunan' | 'ganjil' | 'genap';
  nama_periode: string;
  tanggal_mulai: string;
  tanggal_selesai: string;
}

export interface SippmPeriodeAkademik {
  id: number;
  tahun_akademik: string;
  semester: 'tahunan' | 'ganjil' | 'genap';
  nama_periode: string;
  tanggal_mulai: string;
  tanggal_selesai: string;
  is_active: boolean;
  keterangan?: string | null;
  created_by_user?: { id: number; name: string } | null;
  updated_by_user?: { id: number; name: string } | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface SippmPeriodeAkademikListResponse {
  status: 'success' | 'error';
  message: string;
  data: SippmPeriodeAkademik[];
  meta: PaginationMeta;
  available_years?: string[];
}

export interface Iku5Bundle {
  id: number;
  tahun_akademik: string;
  nama_bundle: string;
  keterangan?: string | null;
  status: 'draft' | 'published';
  total_prodi_count: number;
  configured_prodi_count: number;
  periode_akademik_ranges?: Iku5PeriodeRange[];
  published_at?: string | null;
  published_by_user?: { id: number; name: string } | null;
  created_by_user?: { id: number; name: string } | null;
  updated_by_user?: { id: number; name: string } | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface Iku5BundleListResponse {
  status: 'success' | 'error';
  message: string;
  data: Iku5Bundle[];
  meta: PaginationMeta;
  scope: 'global' | 'prodi';
  available_years?: string[];
  existing_years?: string[];
}

export interface Iku5BundleDetailResponse {
  status: 'success' | 'error';
  message: string;
  data: Iku5Bundle;
  items: Iku5MonitoringProdiRow[];
  meta: PaginationMeta;
  available_fakultas: Array<{ id: number; nama: string }>;
  periode_akademik_ranges?: Iku5PeriodeRange[];
  scope: 'global' | 'prodi';
}

export interface Iku5MonitoringProdiRow {
  id: number;
  standar_id: number | null;
  bundle_id?: number | null;
  kode_prodi: string;
  nama_prodi: string;
  jenjang: string;
  fakultas_id: number;
  fakultas: string;
  kaprodi_nama: string;
  tahun_akademik: string;
  is_configured: boolean;
  is_own_prodi?: boolean;
  total_dosen: number;
  target_scopus: number;
  actual_scopus: number;
  pending_scopus: number;
  target_sinta: number;
  actual_sinta: number;
  pending_sinta: number;
  target_hki: number;
  actual_hki: number;
  pending_hki: number;
  target_buku: number;
  actual_buku: number;
  pending_buku: number;
  target_dikti: number;
  actual_dikti: number;
  target_internal: number;
  actual_internal: number;
  min_capaian_iku: number;
  total_target: number;
  total_actual: number;
  total_pending: number;
  total_dana: number;
  capaian_iku: number;
  status: Iku5MonitoringStatus;
  updated_at?: string | null;
  updated_by_nama?: string | null;
}

export interface Iku5MonitoringSummary {
  total_prodi: number;
  mencapai: number;
  dalam_progres: number;
  perlu_perhatian: number;
  belum_diatur: number;
}

export interface Iku5MonitoringResponse {
  status: 'success' | 'error';
  message: string;
  data: Iku5MonitoringProdiRow[];
  meta: PaginationMeta;
  summary: Iku5MonitoringSummary;
  available_years: string[];
  available_fakultas: Array<{ id: number; nama: string }>;
  scope: 'global' | 'prodi';
}

export interface Iku5DosenContribution {
  pegawai_id: number;
  nama_lengkap: string;
  nidn?: string | null;
  scopus: number;
  sinta: number;
  hki: number;
  buku: number;
  hibah: number;
  pending: number;
}

export interface Iku5ProdiDetailResponse {
  prodi: Iku5MonitoringProdiRow;
  available_years: string[];
  periode_akademik_ranges?: Iku5PeriodeRange[];
  dosen_contributions: Iku5DosenContribution[];
  publikasi: Array<{
    id: number;
    dosen: string;
    nidn: string;
    judul: string;
    jurnal: string;
    tanggal: string;
    kategori: string;
    status_verifikasi: 'verified' | 'pending';
    link?: string | null;
  }>;
  hki: Array<{
    id: number;
    inventor: string;
    judul: string;
    jenis: string;
    no_cipta: string;
    tanggal: string;
    status_verifikasi: 'verified' | 'pending';
  }>;
  hibah: Array<{
    id: number;
    ketua: string;
    judul: string;
    skema: string;
    sumber: string;
    dana: number;
    status: string;
  }>;
}

export type StatusPengumuman = 'draft' | 'pending_scan' | 'published';

export interface JadwalItem {
  waktu?: string;
  kegiatan: string;
  tgl_mulai?: string;
  tgl_selesai?: string;
}

export interface PengumumanHibah {
  id: number;
  periode_id?: number;
  jenis_pengumuman?: 'penerimaan' | 'hasil_lolos';
  program_studi_id?: number;
  jenis_kegiatan?: JenisKegiatan;
  nomor_surat: string;
  tgl_surat: string;
  hal_surat: string;
  tahun_anggaran: string;
  tujuan_yth?: string;
  kualifikasi_dosen?: string;
  kategori_pendanaan: string;
  tgl_buka_proposal: string;
  tgl_tutup_proposal: string;
  tgl_batas_revisi?: string;
  nama_ketua_uppm: string;
  nik_ketua_uppm?: string;
  nama_direktur: string;
  nik_direktur?: string;
  file_draft_pdf_path?: string;
  file_draft_pdf_url?: string;
  file_signed_pdf_path?: string;
  file_signed_pdf_url?: string;
  file_template_mitra_indo_path?: string;
  file_template_mitra_intl_path?: string;
  status: StatusPengumuman;
  lampiran_jadwal?: JadwalItem[];
  lampiran_proposal_ids?: number[];
  program_studi?: {
    id: number;
    kode_prodi: string;
    nama: string;
    jenjang?: string;
  };
  published_at?: string;
  created_at?: string;
  updated_at?: string;
}

export interface PublishPengumumanLolosPayload {
  nomor_surat: string;
  tgl_surat: string;
  hal_surat?: string;
  tahun_anggaran?: string;
  periode_id?: number;
  program_studi_id?: number | null;
  jenis_kegiatan?: JenisKegiatan | null;
  tgl_batas_revisi?: string;
  nama_direktur: string;
  nik_direktur?: string;
  nama_ketua_uppm: string;
  nik_ketua_uppm?: string;
  tujuan_yth?: string;
  proposal_ids?: number[];
}

export interface CreatePengumumanPayload {
  periode_id?: number;
  nomor_surat: string;
  tgl_surat: string;
  hal_surat?: string;
  tahun_anggaran: string;
  tgl_buka_proposal: string;
  tgl_tutup_proposal: string;
  nama_ketua_uppm: string;
  nik_ketua_uppm?: string;
  nama_direktur: string;
  nik_direktur?: string;
  kualifikasi_dosen?: string;
  kategori_pendanaan?: string;
  lampiran_jadwal?: JadwalItem[];
  lampiran_alokasi_waktu?: JadwalItem[];
}

export interface LogbookKegiatan {
  id: number;
  proposal_kegiatan_id: number;
  tanggal: string;
  uraian_kegiatan: string;
  persentase_capaian: number;
  anggaran_terpakai: number;
  file_bukti_path?: string;
  created_at?: string;
  updated_at?: string;
}

export interface CreateLogbookPayload {
  tanggal: string;
  uraian_kegiatan: string;
  persentase_capaian: number;
  anggaran_terpakai?: number;
  file_bukti?: File | string;
}

export interface SippmAdminProdiItem {
  id: number;
  user_id: number;
  program_studi_id: number;
  jabatan: string;
  is_active: boolean;
  assigned_by?: number;
  user?: {
    id: number;
    name: string;
    username: string;
    email?: string;
    pegawai?: {
      id: number;
      nama_lengkap?: string;
      nip?: string;
      nidn?: string;
    };
  };
  program_studi?: {
    id: number;
    kode_prodi: string;
    nama: string;
    jenjang?: string;
    fakultas?: {
      id: number;
      nama: string;
    };
  };
  assigner?: {
    id: number;
    name: string;
    username: string;
  };
  created_at?: string;
  updated_at?: string;
}

export interface EligibleSippmAdminUser {
  id: number;
  name: string;
  username: string;
  email?: string;
  identifier?: string;
  homebase?: string;
}

export interface SippmReviewerItem {
  id: number;
  name: string;
  username: string;
  email?: string;
  pegawai?: {
    id: number;
    nama_lengkap?: string;
    nip?: string;
    nidn?: string;
  };
  dosen?: {
    id: number;
    nidn?: string;
    program_studi?: {
      id: number;
      kode_prodi?: string;
      nama: string;
      jenjang?: string;
    };
  };
  roles?: {
    id: number;
    name: string;
    slug: string;
  }[];
  created_at?: string;
}

export interface SippmReviewerEksternalItem {
  id: number;
  user_id: number;
  nama_lengkap: string;
  email: string;
  nidn_nuptk?: string | null;
  institusi_asal: string;
  kelompok_ilmu: 'sains' | 'soshum';
  bidang_keahlian?: string | null;
  is_active: boolean;
  assigned_proposals_count?: number;
  user?: {
    id: number;
    name: string;
    username: string;
    email: string;
    is_active: boolean;
  };
  created_at?: string;
}

export interface EvaluateReviewerProposalPayload {
  stage: 'tahap1' | 'admin' | 'eksternal' | (string & {});
  scores: Record<number, number>;
  catatan?: string;
  keputusan?: 'lanjut' | 'revisi' | 'ditolak';
  kelompok_ilmu?: 'sains' | 'soshum';
  reviewer_eksternal_id?: number;
  penilai_nama?: string;
}

export interface ReviewerProposalsResponse {
  status: string;
  message: string;
  data: ProposalKegiatan[];
  meta: PaginationMeta;
  stage_counts: {
    tahap1: number;
    tahap2: number;
    tahap3: number;
    final?: number;
    revisi: number;
  };
  is_prodi_scoped: boolean;
  is_external_reviewer?: boolean;
  external_reviewer?: SippmReviewerEksternalItem | null;
  scoped_prodis: Array<{
    id: number;
    kode_prodi: string;
    nama: string;
    jenjang?: string;
  }>;
  filters?: Record<string, any>;
}

// ------------------------------------------------------------
// Dashboard Analytics Types
// ------------------------------------------------------------

export interface SippmProposalStatusBucket {
  status: string;
  label: string;
  count: number;
  percentage: number;
  color: string;
}

export interface SippmProposalYearlyPoint {
  tahun: string;
  penelitian: number;
  pengabdian: number;
  total: number;
  lolos: number;
}

export interface SippmProdiProposalPoint {
  prodi_id: number;
  nama_prodi: string;
  kode_prodi: string;
  penelitian: number;
  pengabdian: number;
  total: number;
  dana_disetujui: number;
}

export interface SippmPublikasiIndexBucket {
  key: string;
  label: string;
  group: 'internasional' | 'nasional' | 'lainnya' | string;
  count: number;
  percentage: number;
  color: string;
}

export interface SippmPublikasiJenisBucket {
  jenis: string;
  label: string;
  count: number;
}

export interface SippmHkiJenisBucket {
  jenis: string;
  label: string;
  count: number;
  verified: number;
}

export interface SippmRecentProposalRow {
  id: number;
  kode_proposal?: string | null;
  judul: string;
  jenis_kegiatan: string;
  status: string;
  anggaran_diajukan: number;
  anggaran_disetujui: number;
  ketua_nama: string;
  skema_nama: string;
  prodi_nama: string;
  created_at?: string | null;
}

export interface SippmRecentPublikasiRow {
  id: number;
  judul_artikel: string;
  nama_jurnal_prosiding?: string | null;
  indexing: string;
  jenis_publikasi?: string | null;
  volume_issue_tahun?: string | null;
  is_verified_lppm: boolean;
  dosen_nama: string;
  sumber_sinkronisasi?: string | null;
}

export interface SippmDashboardAnalytics {
  scope: 'global' | 'prodi' | 'personal';
  selected_year: string;
  available_years: string[];
  active_periode: {
    id: number;
    tahun_anggaran: string;
    nama_gelombang: string;
    tgl_buka_proposal?: string | null;
    tgl_tutup_proposal?: string | null;
  } | null;
  active_pengumuman: {
    id: number;
    hal_surat: string;
    nomor_surat: string;
    tahun_anggaran?: string | null;
    tgl_buka_proposal?: string | null;
    tgl_tutup_proposal?: string | null;
    file_signed_pdf_url?: string | null;
    file_draft_pdf_url?: string | null;
  } | null;
  summary: {
    total_proposal: number;
    proposal_penelitian: number;
    proposal_pengabdian: number;
    proposal_lolos_berjalan: number;
    proposal_review_revisi: number;
    total_anggaran_disetujui: number;
    total_dana_cair: number;
    total_kontrak_aktif: number;
    kontrak_spk_approved: number;
    total_publikasi: number;
    publikasi_terverifikasi: number;
    publikasi_bereputasi: number;
    publikasi_sinta: number;
    total_hki_buku: number;
    hki_terverifikasi: number;
  };
  proposal_by_status: SippmProposalStatusBucket[];
  proposal_by_tahun: SippmProposalYearlyPoint[];
  proposal_by_prodi: SippmProdiProposalPoint[];
  publikasi_by_indexing: SippmPublikasiIndexBucket[];
  publikasi_by_jenis: SippmPublikasiJenisBucket[];
  hki_by_jenis: SippmHkiJenisBucket[];
  pencairan_by_termin: {
    termin_1_cair: number;
    termin_1_pending: number;
    termin_2_cair: number;
    termin_2_pending: number;
    nominal_cair: number;
    nominal_pending: number;
  };
  recent_proposals: SippmRecentProposalRow[];
  recent_publikasi: SippmRecentPublikasiRow[];
  iku5_overview?: {
    scope: 'global' | 'prodi';
    prodi_items: Iku5MonitoringProdiRow[];
    total_prodi: number;
    configured_prodi: number;
    mencapai_count: number;
  } | null;
}

export type JenisHibahPublikasi = 'syarat_lk_gb' | 'kewajiban_lk';
export type StatusHibahPublikasi = 'menunggu_verifikasi' | 'disetujui' | 'ditolak' | 'cair';

export interface HibahPublikasiEligibility {
  jenis_hibah: JenisHibahPublikasi;
  jenis_hibah_label: string;
  allowed_indexing: string[];
  is_verifier: boolean;
  pegawai_id?: number | null;
  nama_lengkap: string;
  jabatan_fungsional?: string | null;
  jabatan_eligible: boolean;
  can_access_page: boolean;
  can_submit: boolean;
  has_approved_lifetime: boolean;
  has_pending: boolean;
  last_approved_year?: number | null;
  next_eligible_year?: number | null;
  reason?: string | null;
  bank_info: {
    nama_bank?: string | null;
    nomor_rekening?: string | null;
    nama_rekening?: string | null;
  };
}

export interface HibahPublikasi {
  id: number;
  kode_pengajuan: string;
  jenis_hibah: JenisHibahPublikasi;
  jenis_hibah_label?: string;
  pegawai_id: number;
  user_id: number;
  publikasi_id: number;
  judul_publikasi_snapshot: string;
  indexing_snapshot: string;
  jabatan_fungsional_snapshot: string;
  dokumen_pendukung_path?: string | null;
  dokumen_pendukung_nama?: string | null;
  dokumen_pendukung_url?: string | null;
  has_dokumen_pendukung?: boolean;
  catatan_pengusul?: string | null;
  status: StatusHibahPublikasi;
  nominal_disetujui?: number | string | null;
  catatan_verifikasi?: string | null;
  verified_by?: number | null;
  verified_at?: string | null;
  tahun_disetujui?: number | null;
  sikeu_pengajuan_id?: number | null;
  tgl_cair?: string | null;
  bukti_transfer_path?: string | null;
  bukti_transfer_url?: string | null;
  has_bukti_transfer?: boolean;
  created_at: string;
  updated_at?: string;
  pegawai?: {
    id: number;
    nama_lengkap: string;
    nip?: string | null;
    nidn?: string | null;
    nama_bank?: string | null;
    nomor_rekening?: string | null;
    nama_rekening?: string | null;
    unit_kerja?: { id: number; nama: string } | null;
    jabatan_fungsional?: { id: number; nama: string } | null;
  } | null;
  publikasi?: PublikasiIlmiah | null;
  verifier?: { id: number; name: string; email?: string } | null;
  sikeu_pengajuan?: {
    id: number;
    nomor_pengajuan: string;
    status: string;
    nominal_diajukan?: number | string;
    nominal_disetujui?: number | string;
    tanggal_pencairan?: string | null;
    bukti_pencairan_path?: string | null;
    nama_bank_penerima?: string | null;
    nomor_rekening_penerima?: string | null;
    nama_rekening_penerima?: string | null;
  } | null;
}

export interface VerifyHibahPublikasiPayload {
  action: 'setujui' | 'tolak';
  nominal_disetujui?: number;
  catatan_verifikasi?: string | null;
}



