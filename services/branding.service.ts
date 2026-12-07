import apiClient from '@/lib/axios';
import type { ApiResponse } from '@/types/api.types';
import type { PublicSystemBranding } from '@/types/branding.types';

export const brandingService = {
  getPublicBranding: async (): Promise<PublicSystemBranding> => {
    const { data } = await apiClient.get<
      Pick<ApiResponse<PublicSystemBranding>, 'status' | 'data'>
    >('/auth/branding');

    if (!data.data) {
      throw new Error('Respons branding website tidak berisi data.');
    }

    return data.data;
  },
};
