import type { ApiIntegrationPrerequisite } from '@/types/api-integration.types';
import apiClient from '@/lib/axios';
import { ApiResponse } from '@/types/api.types';

export interface DosenPerluSync {
  id: number;
  nidn: string | null;
  nuptk: string | null;
  nip: string | null;
  nama_lengkap: string;
  jenis_kelamin: string | null;
  tanggal_lahir: string | null;
  program_studi: string | null;
  status_aktif: string | null;
  id_feeder: string | null;
  updated_at: string | null;
  last_synced_at: string | null;
  alasan: string;
  perubahan: { field: string; lokal: string; feeder: string }[];
  pesan: string | null;
}

export interface KelasPerluSync {
  /** "{mata_kuliah_id}-{rombel_id}" dari distribusi mengajar. */
  id: string;
  nama_kelas: string;
  rombel: string;
  nama_feeder: string | null;
  mata_kuliah: string | null;
  kode_mk: string | null;
  program_studi: string | null;
  dosen: { nama: string; sks: number; penugasan: boolean }[];
  last_synced_at: string | null;
  alasan: string;
  pesan: string | null;
  halangan: string | null;
}

export interface PesertaPerluSync {
  /** "{mata_kuliah_id}-{rombel_id}". */
  id: string;
  nama_kelas: string;
  rombel: string | null;
  mata_kuliah: string | null;
  kode_mk: string | null;
  program_studi: string | null;
  jumlah_peserta: number;
  jumlah_kirim: number;
  last_synced_at: string | null;
  alasan: string;
  pesan: string | null;
  halangan: string | null;
}

export interface KelasPerluSyncParams {
  page: number;
  per_page: number;
  semester?: string;
  search?: string;
  program_studi_id?: number;
  alasan?: string;
  kesiapan?: string;
  sync_dari?: string;
  sync_sampai?: string;
}

export interface PenugasanPerluSync {
  id: string;
  nama_dosen: string;
  nidn: string | null;
  program_studi: string | null;
  nomor_surat_tugas: string | null;
  tanggal_surat_tugas: string | null;
  tmt_surat_tugas: string | null;
  is_homebase: boolean;
  alasan: string;
  perubahan: { field: string; lokal: string; feeder: string }[];
  halangan: string | null;
}

export interface SyncProgress {
  status: 'queued' | 'running' | 'completed' | 'failed';
  message: string;
  progress: number | null;
  result?: {
    fetched?: number;
    created?: number;
    updated?: number;
    skipped?: number;
    berhasil?: number;
    gagal?: number;
    alasan_skip?: { id: string | number | null; pesan: string }[];
    rincian?: { id: string | number; nama: string; status: string; pesan: string | null }[];
  };
}

type Paged<T> = ApiResponse<T[]> & {
  meta: { current_page: number; last_page: number; per_page: number; total: number; from: number | null; to: number | null };
};

/** Selaras dengan NEO_FEEDER_PUSH_ENABLED di backend (bawaan mati). */
export const FEEDER_PUSH_ENABLED: boolean = false;

export const feederService = {
  /**
   * Dapatkan konfigurasi koneksi Feeder
   */
  getConfig: async (): Promise<ApiResponse<{ url: string; username: string; password?: string }>> => {
    const response = await apiClient.get('/v1/siakad/feeder-sync/config');
    return response.data;
  },

  /**
   * Simpan konfigurasi koneksi Feeder
   */
  saveConfig: async (payload: { url: string; username: string; password?: string }): Promise<ApiResponse<any>> => {
    const response = await apiClient.post('/v1/siakad/feeder-sync/config', payload);
    return response.data;
  },

  /**
   * Dapatkan status token terbaru dari Feeder (STRICT Mode)
   */
  getToken: async (): Promise<ApiResponse<{ connected: boolean }>> => {
    const response = await apiClient.get('/v1/siakad/feeder-sync/token');
    return response.data;
  },

  /**
   * Trigger sinkronisasi batch berdasarkan entity_type
   */
  triggerSync: async (entity_type: 'mahasiswa' | 'biodata_mahasiswa' | 'riwayat_pendidikan_mahasiswa' | 'dosen' | 'pull_dosen' | 'penugasan_dosen' | 'mata_kuliah' | 'prodi'): Promise<ApiResponse<any>> => {
    const response = await apiClient.post('/v1/siakad/feeder-sync/trigger', { entity_type }, { timeout: 120000 });
    return response.data;
  },

  getDosenPerluSync: async (params: { page: number; per_page: number; search?: string; program_studi_id?: number; jenis_kelamin?: string; status_aktif?: string; alasan?: string; lahir_dari?: string; lahir_sampai?: string; diubah_dari?: string; diubah_sampai?: string; sync_dari?: string; sync_sampai?: string }): Promise<Paged<DosenPerluSync> & { meta: { status_list: string[] } }> => {
    const response = await apiClient.get('/v1/siakad/feeder-sync/dosen/perlu-sync', { params });
    return response.data;
  },

  syncDosen: async (dosen_ids: number[]): Promise<ApiResponse<{ progress_id: string }>> => {
    const response = await apiClient.post('/v1/siakad/feeder-sync/dosen/sync', { dosen_ids });
    return response.data;
  },

  getPenugasanPerluSync: async (params: { tahun?: number; page: number; per_page: number; search?: string; batch?: number; program_studi_id?: number; homebase?: string; alasan?: string; kesiapan?: string; tmt_dari?: string; tmt_sampai?: string; surat_dari?: string; surat_sampai?: string }): Promise<Paged<PenugasanPerluSync> & { meta: { tahun: number; tahun_list: number[]; batch: number; batch_total: number | null } }> => {
    const response = await apiClient.get('/v1/siakad/feeder-sync/penugasan/perlu-sync', { params, timeout: 120000 });
    return response.data;
  },

  syncPenugasan: async (tahun: number, ids: string[]): Promise<ApiResponse<{ progress_id: string }>> => {
    const response = await apiClient.post('/v1/siakad/feeder-sync/penugasan/sync', { tahun, ids });
    return response.data;
  },

  getKelasPerluSync: async (params: KelasPerluSyncParams): Promise<Paged<KelasPerluSync> & { meta: { semester: string; semester_list: { value: string; label: string }[] } }> => {
    const response = await apiClient.get('/v1/siakad/feeder-sync/kelas/perlu-sync', { params });
    return response.data;
  },

  syncKelas: async (semester: string, ids: string[], mode: 'kirim' | 'tarik' = 'kirim'): Promise<ApiResponse<{ progress_id: string }>> => {
    const response = await apiClient.post('/v1/siakad/feeder-sync/kelas/sync', { semester, ids, mode });
    return response.data;
  },

  getPesertaPerluSync: async (params: { page: number; per_page: number; semester?: string; search?: string; program_studi_id?: number; alasan?: string; kesiapan?: string; peserta_dari?: string; peserta_sampai?: string; sync_dari?: string; sync_sampai?: string }): Promise<Paged<PesertaPerluSync> & { meta: { semester: string; semester_list: { value: string; label: string }[] } }> => {
    const response = await apiClient.get('/v1/siakad/feeder-sync/peserta/perlu-sync', { params });
    return response.data;
  },

  syncPeserta: async (semester: string, ids: string[]): Promise<ApiResponse<{ progress_id: string }>> => {
    const response = await apiClient.post('/v1/siakad/feeder-sync/peserta/sync', { semester, ids });
    return response.data;
  },

  getSyncPrerequisites: async (jenis: 'dosen' | 'penugasan' | 'kelas' | 'peserta', tahun?: number, semester?: string, mode?: 'kirim' | 'tarik'): Promise<ApiResponse<ApiIntegrationPrerequisite[]>> => {
    const response = await apiClient.get(`/v1/siakad/feeder-sync/${jenis}/prerequisites`, { params: { tahun, semester, mode } });
    return response.data;
  },

  /** Menunggu job antrean sampai selesai; melempar Error bila gagal atau worker tidak berjalan. */
  tungguSync: async (progressId: string, onProgress: (p: SyncProgress) => void): Promise<SyncProgress> => {
    for (let i = 0; i < 300; i++) {
      const { data } = await apiClient.get<ApiResponse<SyncProgress>>(`/v1/siakad/feeder-sync/progress/${progressId}`);
      const progres = data.data as SyncProgress;
      onProgress(progres);
      if (progres.status === 'completed') return progres;
      if (progres.status === 'failed') throw new Error(progres.message);
      if (progres.status === 'queued' && i >= 30) break;
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
    throw new Error('Sinkronisasi belum selesai. Pastikan queue worker berjalan, lalu muat ulang halaman.');
  },

  /**
   * Dapatkan riwayat log sinkronisasi
   */
  getLogs: async (params?: any): Promise<ApiResponse<any>> => {
    const response = await apiClient.get('/v1/siakad/feeder-sync/logs', { params });
    return response.data;
  },

  /**
   * Dapatkan daftar data penampungan mapping lokal ke ID Feeder
   */
  getMappings: async (params?: any): Promise<ApiResponse<any>> => {
    const response = await apiClient.get('/v1/siakad/feeder-sync/mappings', { params });
    return response.data;
  },
};
