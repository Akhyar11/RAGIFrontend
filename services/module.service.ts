import apiClient from '@/lib/axios';
import { ApiResponse } from '@/types/api.types';

export interface AppModule {
  id: number;
  name: string;
  code: string;
  description: string | null;
  primary_color: string | null;
  is_active: boolean;
}

export interface CreateModulePayload {
  name: string;
  code: string;
  description?: string;
  primary_color?: string;
  is_active?: boolean;
}

export interface UpdateModulePayload {
  name: string;
  code: string;
  description?: string;
  primary_color?: string;
  is_active?: boolean;
}

export const moduleService = {
  /**
   * Mengambil metadata warna tema semua module aktif (akses terbuka untuk semua user)
   */
  getModuleThemes: async (): Promise<AppModule[]> => {
    const response = await apiClient.get<ApiResponse<AppModule[]>>('/modules/themes');
    return response.data.data || [];
  },

  /**
   * Mengambil semua module (Khusus Admin)
   */
  getAllModules: async (): Promise<AppModule[]> => {
    const response = await apiClient.get<ApiResponse<AppModule[]>>('/admin/modules');
    return response.data.data || [];
  },

  /**
   * Mengambil module aktif yang berizin diakses oleh user login (dinamis dari server)
   */
  getMyModules: async (): Promise<AppModule[]> => {
    const response = await apiClient.get<ApiResponse<AppModule[]>>('/modules/my-modules');
    return response.data.data || [];
  },

  /**
   * Menambah module baru
   */
  createModule: async (payload: CreateModulePayload): Promise<AppModule> => {
    const response = await apiClient.post<ApiResponse<AppModule>>('/admin/modules', payload);
    return response.data.data!;
  },

  /**
   * Mengubah module
   */
  updateModule: async (id: number, payload: UpdateModulePayload): Promise<AppModule> => {
    const response = await apiClient.put<ApiResponse<AppModule>>(`/admin/modules/${id}`, payload);
    return response.data.data!;
  },

  /**
   * Menghapus module
   */
  deleteModule: async (id: number): Promise<void> => {
    await apiClient.delete(`/admin/modules/${id}`);
  },

  /**
   * Mengubah status aktif/nonaktif module
   */
  toggleModuleStatus: async (moduleId: number): Promise<AppModule> => {
    const response = await apiClient.put<ApiResponse<AppModule>>(`/admin/modules/${moduleId}/toggle`);
    return response.data.data!;
  }
};
