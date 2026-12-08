import apiClient from '@/lib/axios';
import type { ApiResponse } from '@/types/api.types';
import type {
  SpmbCbtAttempt,
  SpmbCbtAttemptEvaluasi,
  SpmbCbtAutosaveResult,
  SpmbCbtBatch,
  SpmbCbtCalonPeserta,
  CbtCalonPesertaSortBy,
  SpmbCbtKategori,
  SpmbCbtPeserta,
  SpmbCbtPendaftaranSummary,
  SpmbCbtPortalUjian,
  SpmbCbtRekapSummary,
  SpmbCbtRunnerData,
  SpmbCbtSoal,
  SpmbCbtSoalOpsi,
  SpmbCbtUjian,
  SpmbCbtUjianSoal,
} from '@/types/spmb-cbt.types';

export const spmbCbtService = {
  // --- Batch Soal CBT ---
  getBatchList: async (params?: {
    page?: number;
    per_page?: number;
    search?: string;
    is_active?: string | boolean;
    sort_by?: string;
    sort_order?: 'asc' | 'desc';
  }): Promise<ApiResponse<SpmbCbtBatch[]>> => {
    const response = await apiClient.get('/spmb/cbt/batch', { params });
    return response.data;
  },

  getBatchDetail: async (id: number): Promise<ApiResponse<SpmbCbtBatch>> => {
    const response = await apiClient.get(`/spmb/cbt/batch/${id}`);
    return response.data;
  },

  saveBatch: async (id: number | undefined, payload: Record<string, unknown>): Promise<ApiResponse<SpmbCbtBatch>> => {
    const response = id
      ? await apiClient.put(`/spmb/cbt/batch/${id}`, payload)
      : await apiClient.post('/spmb/cbt/batch', payload);
    return response.data;
  },

  deleteBatch: async (id: number): Promise<ApiResponse<null>> => {
    const response = await apiClient.delete(`/spmb/cbt/batch/${id}`);
    return response.data;
  },

  setUjianBatch: async (ujianId: number, batchIds: number[]): Promise<ApiResponse<null>> => {
    const response = await apiClient.put(`/spmb/cbt/ujian/${ujianId}/batch`, { batch_ids: batchIds });
    return response.data;
  },

  // --- Kategori CBT ---
  getKategoriList: async (params?: {
    page?: number;
    per_page?: number;
    search?: string;
    is_active?: string | boolean;
    sort_by?: string;
    sort_order?: 'asc' | 'desc';
  }): Promise<ApiResponse<SpmbCbtKategori[]>> => {
    const response = await apiClient.get('/spmb/cbt/kategori', { params });
    return response.data;
  },

  createKategori: async (payload: {
    kode?: string | null;
    nama: string;
    deskripsi?: string | null;
    is_active?: boolean;
  }): Promise<ApiResponse<SpmbCbtKategori>> => {
    const response = await apiClient.post('/spmb/cbt/kategori', payload);
    return response.data;
  },

  updateKategori: async (
    id: number,
    payload: {
      kode?: string | null;
      nama: string;
      deskripsi?: string | null;
      is_active?: boolean;
    }
  ): Promise<ApiResponse<SpmbCbtKategori>> => {
    const response = await apiClient.put(`/spmb/cbt/kategori/${id}`, payload);
    return response.data;
  },

  deleteKategori: async (id: number): Promise<ApiResponse<null>> => {
    const response = await apiClient.delete(`/spmb/cbt/kategori/${id}`);
    return response.data;
  },

  // --- Bank Soal CBT ---
  getSoalList: async (params?: {
    page?: number;
    per_page?: number;
    search?: string;
    kategori_id?: number | string;
    tipe_soal?: string;
    tingkat_kesulitan?: string;
    is_active?: string | boolean;
    sort_by?: string;
    sort_order?: 'asc' | 'desc';
    cbt_ujian_id?: number;
    status_periode?: string;
  }): Promise<ApiResponse<SpmbCbtSoal[]>> => {
    const response = await apiClient.get('/spmb/cbt/soal', { params });
    return response.data;
  },

  getSoalDetail: async (id: number): Promise<ApiResponse<SpmbCbtSoal>> => {
    const response = await apiClient.get(`/spmb/cbt/soal/${id}`);
    return response.data;
  },

  createSoal: async (payload: Record<string, unknown>): Promise<ApiResponse<SpmbCbtSoal>> => {
    const response = await apiClient.post('/spmb/cbt/soal', payload);
    return response.data;
  },

  updateSoal: async (id: number, payload: Record<string, unknown>): Promise<ApiResponse<SpmbCbtSoal>> => {
    const response = await apiClient.put(`/spmb/cbt/soal/${id}`, payload);
    return response.data;
  },

  deleteSoal: async (id: number): Promise<ApiResponse<null>> => {
    const response = await apiClient.delete(`/spmb/cbt/soal/${id}`);
    return response.data;
  },

  addOpsi: async (
    soalId: number,
    payload: { teks: string; gambar_path?: string | null; is_benar: boolean; urutan?: number }
  ): Promise<ApiResponse<SpmbCbtSoalOpsi>> => {
    const response = await apiClient.post(`/spmb/cbt/soal/${soalId}/opsi`, payload);
    return response.data;
  },

  updateOpsi: async (
    soalId: number,
    opsiId: number,
    payload: { teks: string; gambar_path?: string | null; is_benar: boolean; urutan?: number }
  ): Promise<ApiResponse<SpmbCbtSoalOpsi>> => {
    const response = await apiClient.put(`/spmb/cbt/soal/${soalId}/opsi/${opsiId}`, payload);
    return response.data;
  },

  deleteOpsi: async (soalId: number, opsiId: number): Promise<ApiResponse<null>> => {
    const response = await apiClient.delete(`/spmb/cbt/soal/${soalId}/opsi/${opsiId}`);
    return response.data;
  },

  // --- Periode & Paket Ujian CBT ---
  getUjianList: async (params?: Record<string, unknown>): Promise<ApiResponse<SpmbCbtUjian[]>> => {
    const response = await apiClient.get('/spmb/cbt/ujian', { params });
    return response.data;
  },

  getUjianDetail: async (id: number): Promise<ApiResponse<SpmbCbtUjian>> => {
    const response = await apiClient.get(`/spmb/cbt/ujian/${id}`);
    return response.data;
  },

  createUjian: async (payload: Record<string, unknown>): Promise<ApiResponse<SpmbCbtUjian>> => {
    const response = await apiClient.post('/spmb/cbt/ujian', payload);
    return response.data;
  },

  updateUjian: async (id: number, payload: Record<string, unknown>): Promise<ApiResponse<SpmbCbtUjian>> => {
    const response = await apiClient.put(`/spmb/cbt/ujian/${id}`, payload);
    return response.data;
  },

  deleteUjian: async (id: number): Promise<ApiResponse<null>> => {
    const response = await apiClient.delete(`/spmb/cbt/ujian/${id}`);
    return response.data;
  },

  getUjianSoal: async (ujianId: number): Promise<ApiResponse<SpmbCbtUjianSoal[]>> => {
    const response = await apiClient.get(`/spmb/cbt/ujian/${ujianId}/soal`);
    return response.data;
  },

  syncUjianSoal: async (
    ujianId: number,
    payload: {
      items: Array<{ cbt_soal_id: number; urutan?: number; bobot_override?: number | null; is_active?: boolean }>;
    }
  ): Promise<ApiResponse<SpmbCbtUjianSoal[]>> => {
    const response = await apiClient.post(`/spmb/cbt/ujian/${ujianId}/soal/sync`, payload);
    return response.data;
  },

  getUjianPeserta: async (
    ujianId: number,
    params?: { page?: number; per_page?: number; search?: string }
  ): Promise<ApiResponse<SpmbCbtPeserta[]>> => {
    const response = await apiClient.get(`/spmb/cbt/ujian/${ujianId}/peserta`, { params });
    return response.data;
  },

  getUjianCalonPeserta: async (
    ujianId: number,
    params?: {
      page?: number;
      per_page?: number;
      search?: string;
      has_attempt?: string;
      is_invited?: string;
      status?: string;
      gelombang_id?: string | number;
      program_studi_id?: string | number;
      sort_by?: CbtCalonPesertaSortBy;
      sort_order?: 'asc' | 'desc';
    }
  ): Promise<ApiResponse<SpmbCbtCalonPeserta[]>> => {
    const response = await apiClient.get(`/spmb/cbt/ujian/${ujianId}/calon-peserta`, { params });
    return response.data;
  },

  assignUjianPeserta: async (
    ujianId: number,
    payload: { pendaftaran_ids: number[]; catatan?: string | null }
  ): Promise<ApiResponse<{ attached_count: number }>> => {
    const response = await apiClient.post(`/spmb/cbt/ujian/${ujianId}/peserta`, payload);
    return response.data;
  },

  removeUjianPeserta: async (ujianId: number, pendaftaranId: number): Promise<ApiResponse<null>> => {
    const response = await apiClient.delete(`/spmb/cbt/ujian/${ujianId}/peserta/${pendaftaranId}`);
    return response.data;
  },

  // --- Portal & Runner Calon Mahasiswa ---
  listUjianSaya: async (): Promise<
    ApiResponse<{ pendaftaran: SpmbCbtPendaftaranSummary | null; ujian_list: SpmbCbtPortalUjian[] }>
  > => {
    const response = await apiClient.get<
      ApiResponse<{ pendaftaran: SpmbCbtPendaftaranSummary | null; ujian_list: SpmbCbtPortalUjian[] }>
    >('/spmb/cbt/saya');
    return response.data;
  },

  startAttempt: async (ujianId: number): Promise<ApiResponse<SpmbCbtAttempt>> => {
    const response = await apiClient.post(`/spmb/cbt/saya/${ujianId}/mulai`);
    return response.data;
  },

  getAttemptSoal: async (attemptId: number): Promise<ApiResponse<SpmbCbtRunnerData>> => {
    const response = await apiClient.get<ApiResponse<SpmbCbtRunnerData>>(
      `/spmb/cbt/attempt/${attemptId}/soal`
    );
    return response.data;
  },

  autosaveAttempt: async (
    attemptId: number,
    jawaban: Array<{ cbt_soal_id: number; opsi_dipilih_id?: number | null; jawaban_teks?: string | null; is_ragu?: boolean }>
  ): Promise<ApiResponse<SpmbCbtAutosaveResult>> => {
    const response = await apiClient.put<ApiResponse<SpmbCbtAutosaveResult>>(
      `/spmb/cbt/attempt/${attemptId}/autosave`,
      { jawaban }
    );
    return response.data;
  },

  submitAttempt: async (attemptId: number): Promise<ApiResponse<SpmbCbtAttempt>> => {
    const response = await apiClient.post(`/spmb/cbt/attempt/${attemptId}/submit`);
    return response.data;
  },

  // --- Rekap, Evaluasi & Ekspor ---
  getRekapHasil: async (
    params?: Record<string, unknown>
  ): Promise<ApiResponse<SpmbCbtAttempt[]> & { summary?: SpmbCbtRekapSummary }> => {
    const response = await apiClient.get<
      ApiResponse<SpmbCbtAttempt[]> & { summary?: SpmbCbtRekapSummary }
    >('/spmb/cbt/rekap', { params });
    return response.data;
  },

  getAttemptDetailPanitia: async (
    attemptId: number
  ): Promise<ApiResponse<SpmbCbtAttemptEvaluasi>> => {
    const response = await apiClient.get<ApiResponse<SpmbCbtAttemptEvaluasi>>(
      `/spmb/cbt/attempt/${attemptId}/evaluasi`
    );
    return response.data;
  },

  saveEvaluasiAttempt: async (
    attemptId: number,
    payload: {
      koreksi?: Array<{ jawaban_id: number; skor_diperoleh: number; is_benar?: boolean; catatan_koreksi?: string | null }>;
      rekomendasi_hasil?: string | null;
      catatan_panitia?: string | null;
    }
  ): Promise<ApiResponse<SpmbCbtAttempt>> => {
    const response = await apiClient.patch(`/spmb/cbt/attempt/${attemptId}/evaluasi`, payload);
    return response.data;
  },

  exportRekapBlob: async (params?: Record<string, unknown>): Promise<Blob> => {
    const response = await apiClient.get('/spmb/cbt/rekap/export', {
      params,
      responseType: 'blob',
    });
    return response.data;
  },
};
