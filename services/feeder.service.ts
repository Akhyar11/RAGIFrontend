import apiClient from '@/lib/axios';
import { ApiResponse } from '@/types/api.types';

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
  triggerSync: async (entity_type: 'mahasiswa' | 'biodata_mahasiswa' | 'riwayat_pendidikan_mahasiswa' | 'dosen' | 'pull_dosen' | 'penugasan_dosen' | 'ajar_dosen' | 'mata_kuliah' | 'kelas' | 'prodi'): Promise<ApiResponse<any>> => {
    const response = await apiClient.post('/v1/siakad/feeder-sync/trigger', { entity_type }, { timeout: 120000 });
    return response.data;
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
