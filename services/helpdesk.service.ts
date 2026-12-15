import apiClient from '@/lib/axios';
import type { ApiResponse } from '@/types/api.types';

export interface LampiranChat {
  nama: string;
  ukuran: number | null;
  is_gambar: boolean;
  kedaluwarsa: boolean;
  url: string | null;
}

export interface PesanChat {
  id: number;
  isi: string | null;
  is_balasan: boolean;
  pengirim: string | null;
  lampiran: LampiranChat | null;
  dikirim_at: string;
  status: 'terkirim' | 'diterima' | 'dibaca';
}

export interface RingkasanChat {
  saluran_pengguna: string;
  label_balasan: string;
  belum_dibaca: number;
  notifikasi_belum_dibaca: number;
  notifikasi_terakhir_at: string | null;
  retensi_lampiran_hari: number;
  maks_lampiran_kb: number;
  tipe_lampiran: string[];
}

export interface PercakapanRingkas {
  id: number;
  pengguna: { id: number; nama: string | null; username: string | null; email: string | null };
  cuplikan: string | null;
  belum_dibaca: number;
  pesan_terakhir_at: string | null;
}

export interface FilterPercakapan {
  search?: string;
  status?: 'belum_dibaca';
  sort_order?: 'asc' | 'desc';
  page?: number;
  per_page?: number;
}

const BASE = '/v1/helpdesk';

export const SALURAN_PETUGAS = 'helpdesk.petugas';

async function kirim(url: string, isi: string, lampiran: File | null): Promise<void> {
  const form = new FormData();
  if (isi) form.append('isi', isi);
  if (lampiran) form.append('lampiran', lampiran);
  await apiClient.post(url, form, { headers: { 'Content-Type': 'multipart/form-data' } });
}

export const helpdeskService = {
  getRingkasan: async () => (await apiClient.get<ApiResponse<RingkasanChat>>(`${BASE}/saya/ringkasan`)).data,
  getPercakapanSaya: async () => (await apiClient.get<ApiResponse<PesanChat[]>>(`${BASE}/saya`)).data,
  kirimPesanSaya: (isi: string, lampiran: File | null) => kirim(`${BASE}/saya/pesan`, isi, lampiran),
  getDaftarPercakapan: async (params?: FilterPercakapan) =>
    (await apiClient.get<ApiResponse<PercakapanRingkas[]>>(`${BASE}/percakapan`, { params })).data,
  getPercakapan: async (id: number) => (await apiClient.get<ApiResponse<PesanChat[]>>(`${BASE}/percakapan/${id}`)).data,
  balas: (id: number, isi: string, lampiran: File | null) => kirim(`${BASE}/percakapan/${id}/pesan`, isi, lampiran),
};
