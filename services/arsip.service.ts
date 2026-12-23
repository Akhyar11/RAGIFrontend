import apiClient from '@/lib/axios';
import type { ApiResponse, PaginatedResponse } from '@/types/api.types';
import type {
  ArsipDashboardData,
  NomorSurat,
  KopSurat,
  RequestNomorSurat,
  KlasifikasiSurat,
  GenerateNomorSuratPayload,
  ApplyRequestNomorSuratPayload,
  VerifyRequestNomorSuratPayload,
  CheckSkResult,
  SuratMasuk,
  SuratMasukPegawaiOption,
  SuratMasukPayload,
  DisposisiSuratMasukPayload,
} from '@/types/arsip.types';

export const arsipService = {
  // ── DASHBOARD ──────────────────────────────────────────────────
  getDashboard: async (): Promise<ApiResponse<ArsipDashboardData>> => {
    const { data } = await apiClient.get<ApiResponse<ArsipDashboardData>>('/arsip/dashboard');
    return data;
  },

  // ── NOMOR SURAT ───────────────────────────────────────────────
  getNomorSuratList: async (params?: Record<string, any>): Promise<PaginatedResponse<NomorSurat>> => {
    const { data } = await apiClient.get<PaginatedResponse<NomorSurat>>('/arsip/nomor-surat', { params });
    return data;
  },

  getNomorSuratDetail: async (id: number): Promise<ApiResponse<NomorSurat>> => {
    const { data } = await apiClient.get<ApiResponse<NomorSurat>>(`/arsip/nomor-surat/${id}`);
    return data;
  },

  checkNomorSk: async (nomorSurat: string): Promise<ApiResponse<CheckSkResult>> => {
    const { data } = await apiClient.get<ApiResponse<CheckSkResult>>('/arsip/nomor-surat/check', {
      params: { nomor_surat: nomorSurat },
    });
    return data;
  },

  generateNomorSurat: async (payload: GenerateNomorSuratPayload): Promise<ApiResponse<NomorSurat | NomorSurat[]>> => {
    if (payload.file_surat) {
      const formData = new FormData();
      if (payload.mode) formData.append('mode', payload.mode);
      formData.append('tanggal_surat', payload.tanggal_surat);
      formData.append('kode_unit', payload.kode_unit);
      formData.append('kode_klasifikasi', payload.kode_klasifikasi);
      formData.append('perihal', payload.perihal);
      if (payload.tujuan) formData.append('tujuan', payload.tujuan);
      if (payload.status) formData.append('status', payload.status);
      if (payload.module_origin) formData.append('module_origin', payload.module_origin);
      if (payload.catatan) formData.append('catatan', payload.catatan);
      if (payload.jumlah_nomor) formData.append('jumlah_nomor', String(payload.jumlah_nomor));
      if (payload.pegawai_id) formData.append('pegawai_id', String(payload.pegawai_id));
      if (payload.alasan_backdate) formData.append('alasan_backdate', payload.alasan_backdate);
      formData.append('file_surat', payload.file_surat);

      const { data } = await apiClient.post<ApiResponse<NomorSurat | NomorSurat[]>>('/arsip/nomor-surat', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return data;
    }

    const { data } = await apiClient.post<ApiResponse<NomorSurat | NomorSurat[]>>('/arsip/nomor-surat', payload);
    return data;
  },

  updateNomorSurat: async (id: number, payload: Partial<NomorSurat>): Promise<ApiResponse<NomorSurat>> => {
    const { data } = await apiClient.put<ApiResponse<NomorSurat>>(`/arsip/nomor-surat/${id}`, payload);
    return data;
  },

  uploadFileSurat: async (id: number, file: File): Promise<ApiResponse<NomorSurat>> => {
    const formData = new FormData();
    formData.append('file_surat', file);
    const { data } = await apiClient.post<ApiResponse<NomorSurat>>(`/arsip/nomor-surat/${id}/upload-surat`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },

  uploadDokumenNomorSurat: async (id: number, file: File): Promise<ApiResponse<NomorSurat>> => {
    const formData = new FormData();
    formData.append('dokumen', file);
    const { data } = await apiClient.post<ApiResponse<NomorSurat>>(`/arsip/nomor-surat/${id}/upload-dokumen`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },

  downloadFileSurat: async (id: number): Promise<{ url?: string; blob?: Blob }> => {
    try {
      const { data } = await apiClient.get<ApiResponse<{ download_url?: string }>>(`/arsip/nomor-surat/${id}/download-surat`);
      if (data?.data?.download_url) {
        return { url: data.data.download_url };
      }
    } catch (e: any) {
      // Fallback direct blob download jika response berupa binary
      const response = await apiClient.get(`/arsip/nomor-surat/${id}/download-surat`, {
        responseType: 'blob',
      });
      return { blob: response.data };
    }
    const response = await apiClient.get(`/arsip/nomor-surat/${id}/download-surat`, {
      responseType: 'blob',
    });
    return { blob: response.data };
  },
  batalkanNomorSurat: async (id: number, alasan: string): Promise<ApiResponse<NomorSurat>> => {
    const { data } = await apiClient.post<ApiResponse<NomorSurat>>(`/arsip/nomor-surat/${id}/batalkan`, { alasan });
    return data;
  },

  // ── KOP SURAT (2 VERSI) ───────────────────────────────────────
  getKopSuratList: async (params?: Record<string, any>): Promise<PaginatedResponse<KopSurat>> => {
    const { data } = await apiClient.get<PaginatedResponse<KopSurat>>('/arsip/kop-surat', { params });
    return data;
  },

  getKopSuratByYear: async (year?: number): Promise<ApiResponse<KopSurat>> => {
    const { data } = await apiClient.get<ApiResponse<KopSurat>>('/arsip/kop-surat/by-year', {
      params: year ? { year } : undefined,
    });
    return data;
  },

  getKopSuratDetail: async (id: number): Promise<ApiResponse<KopSurat>> => {
    const { data } = await apiClient.get<ApiResponse<KopSurat>>(`/arsip/kop-surat/${id}`);
    return data;
  },

  storeKopSurat: async (formData: FormData): Promise<ApiResponse<KopSurat>> => {
    const { data } = await apiClient.post<ApiResponse<KopSurat>>('/arsip/kop-surat', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },

  updateKopSurat: async (id: number, formData: FormData): Promise<ApiResponse<KopSurat>> => {
    const { data } = await apiClient.post<ApiResponse<KopSurat>>(`/arsip/kop-surat/${id}`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      params: { _method: 'PUT' },
    });
    return data;
  },

  deleteKopSurat: async (id: number): Promise<ApiResponse<null>> => {
    const { data } = await apiClient.delete<ApiResponse<null>>(`/arsip/kop-surat/${id}`);
    return data;
  },

  toggleActiveKopSurat: async (id: number): Promise<ApiResponse<KopSurat>> => {
    const { data } = await apiClient.post<ApiResponse<KopSurat>>(`/arsip/kop-surat/${id}/toggle-active`);
    return data;
  },

  // ── REQUEST NOMOR SURAT ───────────────────────────────────────
  getRequestList: async (params?: Record<string, any>): Promise<PaginatedResponse<RequestNomorSurat>> => {
    const { data } = await apiClient.get<PaginatedResponse<RequestNomorSurat>>('/arsip/request-nomor', { params });
    return data;
  },

  getRequestDetail: async (id: number): Promise<ApiResponse<RequestNomorSurat>> => {
    const { data } = await apiClient.get<ApiResponse<RequestNomorSurat>>(`/arsip/request-nomor/${id}`);
    return data;
  },

  applyRequest: async (payload: ApplyRequestNomorSuratPayload): Promise<ApiResponse<RequestNomorSurat>> => {
    const formData = new FormData();
    formData.append('module_origin', payload.module_origin);
    formData.append('perihal', payload.perihal);
    if (payload.tujuan) formData.append('tujuan', payload.tujuan);
    formData.append('tanggal_surat', payload.tanggal_surat);
    formData.append('kode_unit', payload.kode_unit);
    formData.append('kode_klasifikasi', payload.kode_klasifikasi);
    if (payload.jumlah_nomor) formData.append('jumlah_nomor', String(payload.jumlah_nomor));
    if (payload.catatan_pemohon) formData.append('catatan_pemohon', payload.catatan_pemohon);
    if (payload.lampiran) formData.append('lampiran', payload.lampiran);

    const { data } = await apiClient.post<ApiResponse<RequestNomorSurat>>('/arsip/request-nomor', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },

  verifyRequest: async (id: number, payload: VerifyRequestNomorSuratPayload): Promise<ApiResponse<RequestNomorSurat>> => {
    const { data } = await apiClient.post<ApiResponse<RequestNomorSurat>>(`/arsip/request-nomor/${id}/verify`, payload);
    return data;
  },

  // ── MASTER KLASIFIKASI & KODE UNIT ────────────────────────────
  getKlasifikasiList: async (params?: Record<string, any>): Promise<PaginatedResponse<KlasifikasiSurat> | ApiResponse<KlasifikasiSurat[]>> => {
    const { data } = await apiClient.get<PaginatedResponse<KlasifikasiSurat> | ApiResponse<KlasifikasiSurat[]>>('/arsip/klasifikasi', { params });
    return data;
  },

  getAllKlasifikasi: async (kategori?: string): Promise<KlasifikasiSurat[]> => {
    const { data } = await apiClient.get<ApiResponse<KlasifikasiSurat[]>>('/arsip/klasifikasi', {
      params: { all: true, kategori },
    });
    return data.data || [];
  },

  storeKlasifikasi: async (payload: Partial<KlasifikasiSurat>): Promise<ApiResponse<KlasifikasiSurat>> => {
    const { data } = await apiClient.post<ApiResponse<KlasifikasiSurat>>('/arsip/klasifikasi', payload);
    return data;
  },

  updateKlasifikasi: async (id: number, payload: Partial<KlasifikasiSurat>): Promise<ApiResponse<KlasifikasiSurat>> => {
    const { data } = await apiClient.put<ApiResponse<KlasifikasiSurat>>(`/arsip/klasifikasi/${id}`, payload);
    return data;
  },

  deleteKlasifikasi: async (id: number): Promise<ApiResponse<null>> => {
    const { data } = await apiClient.delete<ApiResponse<null>>(`/arsip/klasifikasi/${id}`);
    return data;
  },

  // ── SURAT MASUK EKSTERNAL & DISPOSISI ─────────────────────────
  getSuratMasukList: async (params?: Record<string, any>): Promise<PaginatedResponse<SuratMasuk>> => {
    const { data } = await apiClient.get<PaginatedResponse<SuratMasuk>>('/arsip/surat-masuk', { params });
    return data;
  },

  getSuratMasukDetail: async (id: number): Promise<ApiResponse<SuratMasuk>> => {
    const { data } = await apiClient.get<ApiResponse<SuratMasuk>>(`/arsip/surat-masuk/${id}`);
    return data;
  },

  getSuratMasukPegawaiOptions: async (params?: { search?: string; limit?: number }): Promise<ApiResponse<SuratMasukPegawaiOption[]>> => {
    const { data } = await apiClient.get<ApiResponse<SuratMasukPegawaiOption[]>>('/arsip/surat-masuk/pegawai-options', { params });
    return data;
  },

  createSuratMasuk: async (payload: SuratMasukPayload): Promise<ApiResponse<SuratMasuk>> => {
    if (payload.file_surat instanceof File) {
      const formData = new FormData();
      formData.append('nomor_surat_asal', payload.nomor_surat_asal);
      formData.append('asal_surat', payload.asal_surat);
      formData.append('tanggal_surat', payload.tanggal_surat);
      formData.append('tanggal_terima', payload.tanggal_terima);
      formData.append('perihal', payload.perihal);
      if (payload.nama_acara) formData.append('nama_acara', payload.nama_acara);
      if (payload.tanggal_acara) formData.append('tanggal_acara', payload.tanggal_acara);
      if (payload.jam_mulai_acara) formData.append('jam_mulai_acara', payload.jam_mulai_acara);
      if (payload.jam_selesai_acara) formData.append('jam_selesai_acara', payload.jam_selesai_acara);
      if (payload.lokasi_acara) formData.append('lokasi_acara', payload.lokasi_acara);
      if (payload.sifat_surat) formData.append('sifat_surat', payload.sifat_surat);
      if (payload.isi_ringkas) formData.append('isi_ringkas', payload.isi_ringkas);
      if (payload.disposisi_pegawai_id) formData.append('disposisi_pegawai_id', String(payload.disposisi_pegawai_id));
      if (payload.disposisi_catatan) formData.append('disposisi_catatan', payload.disposisi_catatan);
      formData.append('file_surat', payload.file_surat);

      const { data } = await apiClient.post<ApiResponse<SuratMasuk>>('/arsip/surat-masuk', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return data;
    }

    const { data } = await apiClient.post<ApiResponse<SuratMasuk>>('/arsip/surat-masuk', payload);
    return data;
  },

  updateSuratMasuk: async (id: number, payload: Partial<SuratMasukPayload>): Promise<ApiResponse<SuratMasuk>> => {
    if (payload.file_surat instanceof File) {
      const formData = new FormData();
      if (payload.nomor_surat_asal !== undefined) formData.append('nomor_surat_asal', payload.nomor_surat_asal);
      if (payload.asal_surat !== undefined) formData.append('asal_surat', payload.asal_surat);
      if (payload.tanggal_surat !== undefined) formData.append('tanggal_surat', payload.tanggal_surat);
      if (payload.tanggal_terima !== undefined) formData.append('tanggal_terima', payload.tanggal_terima);
      if (payload.perihal !== undefined) formData.append('perihal', payload.perihal);
      if (payload.tanggal_acara !== undefined && payload.tanggal_acara !== null) formData.append('tanggal_acara', payload.tanggal_acara);
      if (payload.sifat_surat !== undefined) formData.append('sifat_surat', payload.sifat_surat);
      if (payload.isi_ringkas !== undefined && payload.isi_ringkas !== null) formData.append('isi_ringkas', payload.isi_ringkas);
      if (payload.disposisi_pegawai_id) formData.append('disposisi_pegawai_id', String(payload.disposisi_pegawai_id));
      if (payload.disposisi_catatan !== undefined && payload.disposisi_catatan !== null) formData.append('disposisi_catatan', payload.disposisi_catatan);
      formData.append('file_surat', payload.file_surat);

      const { data } = await apiClient.post<ApiResponse<SuratMasuk>>(`/arsip/surat-masuk/${id}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        params: { _method: 'PUT' },
      });
      return data;
    }

    const { data } = await apiClient.put<ApiResponse<SuratMasuk>>(`/arsip/surat-masuk/${id}`, payload);
    return data;
  },

  assignDisposisiSuratMasuk: async (id: number, payload: DisposisiSuratMasukPayload): Promise<ApiResponse<SuratMasuk>> => {
    const { data } = await apiClient.post<ApiResponse<SuratMasuk>>(`/arsip/surat-masuk/${id}/disposisi`, payload);
    return data;
  },

  downloadSuratMasukFile: async (id: number): Promise<{ url?: string; blob?: Blob }> => {
    try {
      const { data } = await apiClient.get<ApiResponse<{ download_url?: string }>>(`/arsip/surat-masuk/${id}/download-file`);
      if (data?.data?.download_url) {
        return { url: data.data.download_url };
      }
    } catch {
      const response = await apiClient.get(`/arsip/surat-masuk/${id}/download-file`, {
        responseType: 'blob',
      });
      return { blob: response.data };
    }
    const response = await apiClient.get(`/arsip/surat-masuk/${id}/download-file`, {
      responseType: 'blob',
    });
    return { blob: response.data };
  },

  downloadLembarDisposisi: async (id: number, asAttachment = false): Promise<Blob> => {
    const response = await apiClient.get(`/arsip/surat-masuk/${id}/download-lembar-disposisi`, {
      params: asAttachment ? { download: 1 } : undefined,
      responseType: 'blob',
    });
    return new Blob([response.data], { type: 'application/pdf' });
  },

  deleteSuratMasuk: async (id: number): Promise<ApiResponse<null>> => {
    const { data } = await apiClient.delete<ApiResponse<null>>(`/arsip/surat-masuk/${id}`);
    return data;
  },
};
