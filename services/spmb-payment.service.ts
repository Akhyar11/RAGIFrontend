import apiClient from '@/lib/axios';
import type { ApiResponse } from '@/types/api.types';
import type { SpmbCheckout, SpmbPaymentBill, SpmbPaymentGateway, SpmbPaymentHistory, SpmbPaymentHistoryFilter, SpmbPaymentQuery } from '@/types/spmb-payment.types';

export const spmbPaymentService = {
  gatewayOptions: async (search?: string): Promise<ApiResponse<SpmbPaymentGateway[]>> => {
    const { data } = await apiClient.get<ApiResponse<SpmbPaymentGateway[]>>('/spmb/master/payment-gateway-options', {
      params: { search: search || undefined, per_page: 25, sort_by: 'gateway_name', sort_order: 'asc' },
    });
    return data;
  },
  bills: async (params?: SpmbPaymentQuery): Promise<ApiResponse<SpmbPaymentBill[]>> => {
    const { data } = await apiClient.get<ApiResponse<SpmbPaymentBill[]>>('/spmb/pembayaran', { params });
    return data;
  },
  history: async (params?: Partial<SpmbPaymentHistoryFilter> & { page?: number; per_page?: number }): Promise<ApiResponse<SpmbPaymentHistory[]>> => {
    const { data } = await apiClient.get<ApiResponse<SpmbPaymentHistory[]>>('/spmb/pembayaran/riwayat', { params });
    return data;
  },
  /** Batalkan seluruh tagihan pendaftaran milik sendiri yang belum dibayar. */
  cancelRegistrationBill: async (): Promise<ApiResponse<null>> => {
    const { data } = await apiClient.post<ApiResponse<null>>('/spmb/pendaftaran/batalkan-tagihan');
    return data;
  },
  /** `nominal` hanya untuk tagihan daftar ulang; tanpa nominal = bayar seluruh sisa. */
  checkout: async (id: number, nominal?: number): Promise<ApiResponse<SpmbCheckout>> => {
    const { data } = await apiClient.post<ApiResponse<SpmbCheckout>>(`/spmb/pembayaran/${id}/checkout`, nominal ? { nominal } : undefined);
    return data;
  },
};
