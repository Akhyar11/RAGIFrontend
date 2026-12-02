import apiClient from '@/lib/axios';
import type { ApiResponse } from '@/types/api.types';
import type { SuratTugas } from '@/types/simpeg.surat-tugas.types';

export const simpegPelaporanSuratTugasService = {
  getList: async (params?: Record<string, unknown>): Promise<ApiResponse<SuratTugas[]>> => {
    const { data } = await apiClient.get<ApiResponse<SuratTugas[]>>('/simpeg/pelaporan-surat-tugas', {
      params,
    });
    return data;
  },

  getById: async (id: number): Promise<ApiResponse<SuratTugas>> => {
    const { data } = await apiClient.get<ApiResponse<SuratTugas>>(`/simpeg/pelaporan-surat-tugas/${id}`);
    return data;
  },

  create: async (formData: FormData): Promise<ApiResponse<SuratTugas>> => {
    const { data } = await apiClient.post<ApiResponse<SuratTugas>>('/simpeg/pelaporan-surat-tugas', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },

  update: async (id: number, formData: FormData): Promise<ApiResponse<SuratTugas>> => {
    const { data } = await apiClient.post<ApiResponse<SuratTugas>>(`/simpeg/pelaporan-surat-tugas/${id}`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },

  verify: async (
    id: number,
    payload: {
      status: 'selesai' | 'ditolak';
      catatan_approval?: string;
    }
  ): Promise<ApiResponse<SuratTugas>> => {
    const { data } = await apiClient.post<ApiResponse<SuratTugas>>(
      `/simpeg/pelaporan-surat-tugas/${id}/verifikasi`,
      payload
    );
    return data;
  },

  delete: async (id: number): Promise<ApiResponse<null>> => {
    const { data } = await apiClient.delete<ApiResponse<null>>(`/simpeg/pelaporan-surat-tugas/${id}`);
    return data;
  },
};
