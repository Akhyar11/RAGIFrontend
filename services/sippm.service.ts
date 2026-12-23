// ============================================================
// SIPPM SERVICE — API Integration Layer for SIPPM Module
// Standardized 1-to-1 matching with Laravel Backend API
// ============================================================

import apiClient from '@/lib/axios';
import type { ApiResponse, PaginatedResponse } from '@/types/api.types';
import type {
  PeriodeHibah,
  SkemaKegiatan,
  ProposalKegiatan,
  ReviewerKegiatan,
  KontrakKegiatan,
  PublikasiIlmiah,
  HkiDanBuku,
  ProposalFilterParams,
  CreateProposalPayload,
  UpdateProposalPayload,
  CreatePeriodePayload,
  CreateSkemaPayload,
  AssignReviewerPayload,
  SubmitPenilaianPayload,
  FinalizeDecisionPayload,
  CreateKontrakPayload,
  RequestPencairanPayload,
  SubmitLaporanPayload,
  CreatePublikasiPayload,
  CreateHkiPayload,
  RubrikIndikator,
  CreateRubrikPayload,
  PengumumanHibah,
  CreatePengumumanPayload,
  PublishPengumumanLolosPayload,
  LogbookKegiatan,
  CreateLogbookPayload,
  MasterReferensiItem,
  SippmAdminProdiItem,
  EligibleSippmAdminUser,
  SippmReviewerItem,
  EvaluateReviewerProposalPayload,
  ReviewerProposalsResponse,
  MasterTemplateDokumen,
  SippmDashboardAnalytics,
  HibahPublikasi,
  HibahPublikasiEligibility,
  VerifyHibahPublikasiPayload,
} from '@/types/sippm.types';

export type MasterResourceSlug =
  | 'tipe-mitra'
  | 'jenis-mitra'
  | 'kategori-luaran'
  | 'jenis-luaran'
  | 'sumber-dana'
  | 'template-dokumen';

function buildLuaranFormData(payload: Record<string, unknown>): FormData {
  const formData = new FormData();
  Object.entries(payload).forEach(([key, value]) => {
    if (value === undefined) return;
    if (value instanceof File) {
      formData.append(key, value);
    } else if (Array.isArray(value)) {
      formData.append(key, JSON.stringify(value));
    } else if (typeof value === 'boolean') {
      formData.append(key, value ? '1' : '0');
    } else if (value === null) {
      formData.append(key, '');
    } else {
      formData.append(key, String(value));
    }
  });
  return formData;
}

function buildProposalRequestBody(payload: CreateProposalPayload | UpdateProposalPayload | any): {
  body: FormData | Record<string, any>;
  isMultipart: boolean;
} {
  const hasProposalFile = payload.file_proposal instanceof File;
  const hasMemberKtmFiles = Array.isArray(payload.anggota) && payload.anggota.some((a: any) => a?.file_ktm instanceof File);
  const hasMitraFiles =
    Array.isArray(payload.mitra) &&
    payload.mitra.some((m: any) => m?.file_surat_permintaan instanceof File || m?.file_surat_pernyataan instanceof File);

  if (!hasProposalFile && !hasMemberKtmFiles && !hasMitraFiles) {
    return { body: payload, isMultipart: false };
  }

  const formData = new FormData();
  const scalarFields = [
    'periode_id', 'jenis_kegiatan', 'skema_id', 'ketua_pegawai_id', 'program_studi_id',
    'mitra_kerjasama_id', 'mata_kuliah_id', 'judul', 'abstrak', 'rumpun_ilmu',
    'target_tkt', 'anggaran_diajukan', 'anggaran_disetujui', 'tgl_mulai', 'tgl_selesai',
    'tempat_pengabdian', 'alamat_pengabdian', 'provinsi', 'kabupaten_kota',
    'kecamatan', 'kelurahan_desa', 'status',
  ];

  scalarFields.forEach((field) => {
    const val = payload[field];
    if (val !== undefined && val !== null && val !== '') {
      formData.append(field, String(val));
    }
  });

  if (Array.isArray(payload.anggota)) {
    const cleanAnggota = payload.anggota.map((a: any, idx: number) => {
      if (a?.file_ktm instanceof File) {
        formData.append(`anggota_ktm_files[${idx}]`, a.file_ktm);
      }
      const rest = { ...(a || {}) };
      delete rest.file_ktm;
      return rest;
    });
    formData.append('anggota', JSON.stringify(cleanAnggota));
  }

  if (Array.isArray(payload.mitra)) {
    const cleanMitra = payload.mitra.map((m: any, idx: number) => {
      if (m?.file_surat_permintaan instanceof File) {
        formData.append(`mitra_surat_permintaan_files[${idx}]`, m.file_surat_permintaan);
      }
      if (m?.file_surat_pernyataan instanceof File) {
        formData.append(`mitra_surat_pernyataan_files[${idx}]`, m.file_surat_pernyataan);
      }
      const rest = { ...(m || {}) };
      delete rest.file_surat_permintaan;
      delete rest.file_surat_pernyataan;
      return rest;
    });
    formData.append('mitra', JSON.stringify(cleanMitra));
  }

  ['target_luaran', 'sumber_dana', 'mata_kuliah_integrasi', 'sdg_goals'].forEach((key) => {
    if (Array.isArray(payload[key])) {
      formData.append(key, JSON.stringify(payload[key]));
    }
  });

  if (payload.file_proposal instanceof File) {
    formData.append('file_proposal', payload.file_proposal);
  }

  return { body: formData, isMultipart: true };
}


export const sippmService = {
  // ------------------------------------------------------------
  // Master Skema & Periode
  // ------------------------------------------------------------
  indexSkema: async (params?: Record<string, any>): Promise<ApiResponse<SkemaKegiatan[]>> => {
    const { data } = await apiClient.get<ApiResponse<SkemaKegiatan[]>>('/sippm/skema', { params });
    return data;
  },

  storeSkema: async (payload: CreateSkemaPayload): Promise<ApiResponse<SkemaKegiatan>> => {
    const { data } = await apiClient.post<ApiResponse<SkemaKegiatan>>('/sippm/skema', payload);
    return data;
  },

  updateSkema: async (id: number, payload: Partial<CreateSkemaPayload>): Promise<ApiResponse<SkemaKegiatan>> => {
    const { data } = await apiClient.put<ApiResponse<SkemaKegiatan>>(`/sippm/skema/${id}`, payload);
    return data;
  },

  destroySkema: async (id: number): Promise<ApiResponse<void>> => {
    const { data } = await apiClient.delete<ApiResponse<void>>(`/sippm/skema/${id}`);
    return data;
  },

  indexPeriode: async (params?: Record<string, any>): Promise<ApiResponse<PeriodeHibah[]>> => {
    const { data } = await apiClient.get<ApiResponse<PeriodeHibah[]>>('/sippm/periode', { params });
    return data;
  },

  storePeriode: async (payload: CreatePeriodePayload): Promise<ApiResponse<PeriodeHibah>> => {
    const { data } = await apiClient.post<ApiResponse<PeriodeHibah>>('/sippm/periode', payload);
    return data;
  },

  updatePeriode: async (id: number, payload: Partial<CreatePeriodePayload>): Promise<ApiResponse<PeriodeHibah>> => {
    const { data } = await apiClient.put<ApiResponse<PeriodeHibah>>(`/sippm/periode/${id}`, payload);
    return data;
  },

  destroyPeriode: async (id: number): Promise<ApiResponse<void>> => {
    const { data } = await apiClient.delete<ApiResponse<void>>(`/sippm/periode/${id}`);
    return data;
  },

  // ------------------------------------------------------------
  // Proposal Kegiatan
  // ------------------------------------------------------------
  getProposals: async (params?: ProposalFilterParams): Promise<PaginatedResponse<ProposalKegiatan>> => {
    const { data } = await apiClient.get<PaginatedResponse<ProposalKegiatan>>('/sippm/proposal', { params });
    return data;
  },

  getProposalDetail: async (id: number): Promise<ApiResponse<ProposalKegiatan>> => {
    const { data } = await apiClient.get<ApiResponse<ProposalKegiatan>>(`/sippm/proposal/${id}`);
    return data;
  },

  createProposal: async (payload: CreateProposalPayload | any): Promise<ApiResponse<ProposalKegiatan>> => {
    const { body, isMultipart } = buildProposalRequestBody(payload);
    const { data } = await apiClient.post<ApiResponse<ProposalKegiatan>>(
      '/sippm/proposal',
      body,
      isMultipart ? { headers: { 'Content-Type': 'multipart/form-data' } } : undefined
    );
    return data;
  },

  updateProposal: async (id: number, payload: UpdateProposalPayload | any): Promise<ApiResponse<ProposalKegiatan>> => {
    const { body, isMultipart } = buildProposalRequestBody(payload);
    if (isMultipart) {
      const { data } = await apiClient.post<ApiResponse<ProposalKegiatan>>(`/sippm/proposal/${id}`, body, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return data;
    }
    const { data } = await apiClient.put<ApiResponse<ProposalKegiatan>>(`/sippm/proposal/${id}`, body);
    return data;
  },

  deleteProposal: async (id: number): Promise<ApiResponse<void>> => {
    const { data } = await apiClient.delete<ApiResponse<void>>(`/sippm/proposal/${id}`);
    return data;
  },

  submitProposal: async (id: number): Promise<ApiResponse<ProposalKegiatan>> => {
    const { data } = await apiClient.post<ApiResponse<ProposalKegiatan>>(`/sippm/proposal/${id}/submit`);
    return data;
  },

  assignReviewer: async (id: number, payload: AssignReviewerPayload): Promise<ApiResponse<ReviewerKegiatan[]>> => {
    const { data } = await apiClient.post<ApiResponse<ReviewerKegiatan[]>>(`/sippm/proposal/${id}/assign-reviewer`, payload);
    return data;
  },

  getLogbooks: async (proposalId: number): Promise<ApiResponse<LogbookKegiatan[]>> => {
    const { data } = await apiClient.get<ApiResponse<LogbookKegiatan[]>>(`/sippm/proposal/${proposalId}/logbook`);
    return data;
  },

  storeLogbook: async (proposalId: number, payload: CreateLogbookPayload): Promise<ApiResponse<LogbookKegiatan>> => {
    if (payload.file_bukti instanceof File) {
      const formData = new FormData();
      formData.append('tanggal', payload.tanggal);
      formData.append('uraian_kegiatan', payload.uraian_kegiatan);
      formData.append('persentase_capaian', payload.persentase_capaian.toString());
      if (payload.anggaran_terpakai !== undefined) {
        formData.append('anggaran_terpakai', payload.anggaran_terpakai.toString());
      }
      formData.append('file_bukti', payload.file_bukti);
      const { data } = await apiClient.post<ApiResponse<LogbookKegiatan>>(`/sippm/proposal/${proposalId}/logbook`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return data;
    }
    const { data } = await apiClient.post<ApiResponse<LogbookKegiatan>>(`/sippm/proposal/${proposalId}/logbook`, payload);
    return data;
  },

  // ------------------------------------------------------------
  // Reviewer & Decision
  // ------------------------------------------------------------
  getReviewerProposals: async (params?: Record<string, any>): Promise<ReviewerProposalsResponse> => {
    const { data } = await apiClient.get<ReviewerProposalsResponse>('/sippm/reviewer/proposals', { params });
    return data;
  },

  evaluateReviewerProposal: async (
    proposalId: number,
    payload: EvaluateReviewerProposalPayload
  ): Promise<ApiResponse<any>> => {
    const { data } = await apiClient.post<ApiResponse<any>>(
      `/sippm/reviewer/proposals/${proposalId}/evaluate`,
      payload
    );
    return data;
  },

  assignExternalReviewer: async (
    proposalId: number,
    payload: { reviewer_eksternal_id: number; kelompok_ilmu?: 'sains' | 'soshum' }
  ): Promise<ApiResponse<ProposalKegiatan>> => {
    const { data } = await apiClient.post<ApiResponse<ProposalKegiatan>>(
      `/sippm/reviewer/proposals/${proposalId}/assign-external-reviewer`,
      payload
    );
    return data;
  },

  myAssignedProposals: async (): Promise<ApiResponse<ReviewerKegiatan[]>> => {
    const { data } = await apiClient.get<ApiResponse<ReviewerKegiatan[]>>('/sippm/reviewer/assigned');
    return data;
  },

  submitPenilaian: async (reviewerKegiatanId: number, payload: SubmitPenilaianPayload): Promise<ApiResponse<any>> => {
    const { data } = await apiClient.post<ApiResponse<any>>(`/sippm/reviewer/${reviewerKegiatanId}/penilaian`, payload);
    return data;
  },

  finalizeDecision: async (proposalId: number, payload: FinalizeDecisionPayload): Promise<ApiResponse<ProposalKegiatan>> => {
    const { data } = await apiClient.post<ApiResponse<ProposalKegiatan>>(`/sippm/proposal/${proposalId}/finalize`, payload);
    return data;
  },

  // ------------------------------------------------------------
  // Kontrak, Pencairan, & Monev/Laporan
  // ------------------------------------------------------------
  indexKontrak: async (params?: Record<string, any>): Promise<PaginatedResponse<KontrakKegiatan>> => {
    const { data } = await apiClient.get<PaginatedResponse<KontrakKegiatan>>('/sippm/kontrak', { params });
    return data;
  },

  fetchKontrakPdfBlob: async (kontrakId: number): Promise<Blob> => {
    const { data } = await apiClient.get<Blob>(`/sippm/kontrak/${kontrakId}/pdf`, {
      responseType: 'blob',
    });
    return data;
  },

  fetchKontrakScanBlob: async (kontrakId: number): Promise<Blob> => {
    const { data } = await apiClient.get<Blob>(`/sippm/kontrak/${kontrakId}/scan`, {
      responseType: 'blob',
    });
    return data;
  },

  fetchBuktiTransferFile: async (
    pencairanId: number,
    download = false
  ): Promise<{ blob: Blob; filename: string; contentType: string }> => {
    const response = await apiClient.get<Blob>(`/sippm/pencairan/${pencairanId}/bukti-transfer`, {
      params: download ? { download: 1 } : undefined,
      responseType: 'blob',
    });
    const contentType = String(response.headers?.['content-type'] || response.data?.type || 'application/pdf');
    const disposition = String(response.headers?.['content-disposition'] || '');
    const match = disposition.match(/filename\*?=(?:UTF-8'')?["']?([^"';]+)["']?/i);
    const ext = contentType.includes('png')
      ? 'png'
      : contentType.includes('jpeg') || contentType.includes('jpg')
        ? 'jpg'
        : contentType.includes('webp')
          ? 'webp'
          : 'pdf';
    const filename = match?.[1] || `Bukti_Pembayaran_${pencairanId}.${ext}`;
    return { blob: response.data, filename, contentType };
  },

  storeKontrak: async (proposalId: number, payload: CreateKontrakPayload): Promise<ApiResponse<KontrakKegiatan>> => {
    const { data } = await apiClient.post<ApiResponse<KontrakKegiatan>>(`/sippm/proposal/${proposalId}/kontrak`, payload);
    return data;
  },

  requestPencairan: async (kontrakId: number, payload: RequestPencairanPayload): Promise<ApiResponse<any>> => {
    const formData = new FormData();
    const terminVal = ((payload as any).termin_ke || (payload as any).termin || 1).toString();
    const nominalVal = ((payload as any).nominal_pencairan || payload.nominal || 0).toString();
    formData.append('termin', terminVal);
    formData.append('termin_ke', terminVal);
    formData.append('nominal', nominalVal);
    formData.append('nominal_pencairan', nominalVal);
    if (payload.catatan_keuangan) formData.append('catatan_keuangan', payload.catatan_keuangan);
    if (payload.file_lpj) formData.append('file_lpj', payload.file_lpj);

    const { data } = await apiClient.post<ApiResponse<any>>(`/sippm/kontrak/${kontrakId}/pencairan`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },

  uploadSpkTtdBasah: async (kontrakId: number, fileOrPath: File | string): Promise<ApiResponse<KontrakKegiatan>> => {
    if (fileOrPath instanceof File) {
      const formData = new FormData();
      formData.append('file_scan', fileOrPath);
      const { data } = await apiClient.post<ApiResponse<KontrakKegiatan>>(
        `/sippm/kontrak/${kontrakId}/upload-spk-ttd`,
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );
      return data;
    }

    const { data } = await apiClient.post<ApiResponse<KontrakKegiatan>>(
      `/sippm/kontrak/${kontrakId}/upload-spk-ttd`,
      { file_spk_ttd: fileOrPath }
    );
    return data;
  },

  approveSpk: async (kontrakId: number, catatan?: string): Promise<ApiResponse<any>> => {
    const { data } = await apiClient.post<ApiResponse<any>>(`/sippm/kontrak/${kontrakId}/approve-spk`, {
      catatan,
    });
    return data;
  },

  uploadResiSikeu: async (pencairanId: number, buktiTransfer: string): Promise<ApiResponse<any>> => {
    const { data } = await apiClient.post<ApiResponse<any>>(`/sippm/pencairan/${pencairanId}/upload-resi-sikeu`, {
      bukti_transfer: buktiTransfer,
    });
    return data;
  },

  indexPencairan: async (params?: Record<string, any>): Promise<PaginatedResponse<KontrakKegiatan>> => {
    const { data } = await apiClient.get<PaginatedResponse<KontrakKegiatan>>('/sippm/pencairan', { params });
    return data;
  },

  kirimBundlePencairan: async (payload: any): Promise<ApiResponse<any[]>> => {
    const { data } = await apiClient.post<ApiResponse<any[]>>('/sippm/pencairan/kirim-bundle', payload);
    return data;
  },

  indexMonev: async (params?: Record<string, any>): Promise<PaginatedResponse<any>> => {
    const { data } = await apiClient.get<PaginatedResponse<any>>('/sippm/monev', { params });
    return data;
  },

  showMonev: async (id: number): Promise<ApiResponse<any>> => {
    const { data } = await apiClient.get<ApiResponse<any>>(`/sippm/monev/${id}`);
    return data;
  },

  updateMonev: async (id: number, payload: any): Promise<ApiResponse<any>> => {
    const { data } = await apiClient.put<ApiResponse<any>>(`/sippm/monev/${id}`, payload);
    return data;
  },

  fetchMonevPdfBlob: async (id: number): Promise<Blob> => {
    const { data } = await apiClient.get<Blob>(`/sippm/monev/${id}/pdf`, {
      responseType: 'blob',
    });
    return data;
  },

  // ------------------------------------------------------------
  // Laporan Akhir (Termin 2 Sudah Dicairkan -> Detail End-to-End)
  // ------------------------------------------------------------
  indexLaporanAkhir: async (params?: Record<string, any>): Promise<PaginatedResponse<KontrakKegiatan>> => {
    const { data } = await apiClient.get<PaginatedResponse<KontrakKegiatan>>('/sippm/laporan-akhir', { params });
    return data;
  },

  showLaporanAkhir: async (kontrakId: number): Promise<ApiResponse<KontrakKegiatan>> => {
    const { data } = await apiClient.get<ApiResponse<KontrakKegiatan>>(`/sippm/laporan-akhir/${kontrakId}`);
    return data;
  },

  uploadLaporanAkhir: async (kontrakId: number, formData: FormData): Promise<ApiResponse<any>> => {
    const { data } = await apiClient.post<ApiResponse<any>>(`/sippm/laporan-akhir/${kontrakId}/upload`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },

  verifyLaporanAkhir: async (
    kontrakId: number,
    payload: { status_verifikasi: 'disetujui' | 'revisi'; catatan_lppm?: string }
  ): Promise<ApiResponse<any>> => {
    const { data } = await apiClient.post<ApiResponse<any>>(`/sippm/laporan-akhir/${kontrakId}/verify`, payload);
    return data;
  },

  fetchLaporanAkhirFileBlob: async (kontrakId: number, type: 'laporan' | 'logbook' | 'anggaran'): Promise<Blob> => {
    const { data } = await apiClient.get<Blob>(`/sippm/laporan-akhir/${kontrakId}/file/${type}`, {
      responseType: 'blob',
    });
    return data;
  },

  submitLaporan: async (kontrakId: number, payload: SubmitLaporanPayload): Promise<ApiResponse<any>> => {
    const formData = new FormData();
    formData.append('jenis_laporan', payload.jenis_laporan);
    formData.append('persentase_capaian', payload.persentase_capaian.toString());
    formData.append('ringkasan_progress', payload.ringkasan_progress);
    if (payload.file_laporan) formData.append('file_laporan', payload.file_laporan);

    const { data } = await apiClient.post<ApiResponse<any>>(`/sippm/kontrak/${kontrakId}/laporan`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },

  // ------------------------------------------------------------
  // Luaran Riset (Publikasi & HKI)
  // ------------------------------------------------------------
  indexPublikasi: async (params?: Record<string, any>): Promise<ApiResponse<PublikasiIlmiah[]>> => {
    const { data } = await apiClient.get<ApiResponse<PublikasiIlmiah[]>>('/sippm/luaran/publikasi', { params });
    return data;
  },

  storePublikasi: async (payload: CreatePublikasiPayload): Promise<ApiResponse<PublikasiIlmiah>> => {
    const { data } = await apiClient.post<ApiResponse<PublikasiIlmiah>>('/sippm/luaran/publikasi', payload);
    return data;
  },

  getPublikasiDetail: async (id: number): Promise<ApiResponse<PublikasiIlmiah>> => {
    const { data } = await apiClient.get<ApiResponse<PublikasiIlmiah>>(`/sippm/luaran/publikasi/${id}`);
    return data;
  },

  updatePublikasi: async (
    id: number,
    payload: import('@/types/sippm.types').UpdatePublikasiPayload
  ): Promise<ApiResponse<PublikasiIlmiah>> => {
    const formData = buildLuaranFormData(payload as unknown as Record<string, unknown>);
    const { data } = await apiClient.post<ApiResponse<PublikasiIlmiah>>(`/sippm/luaran/publikasi/${id}`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },

  deletePublikasi: async (id: number): Promise<ApiResponse<void>> => {
    const { data } = await apiClient.delete<ApiResponse<void>>(`/sippm/luaran/publikasi/${id}`);
    return data;
  },

  fetchExternalPublikasi: async (source: string, identifier: string): Promise<ApiResponse<any[]>> => {
    const { data } = await apiClient.post<ApiResponse<any[]>>('/sippm/luaran/fetch-external', {
      source,
      identifier,
    });
    return data;
  },

  importExternalPublikasi: async (payload: any): Promise<ApiResponse<PublikasiIlmiah>> => {
    const { data } = await apiClient.post<ApiResponse<PublikasiIlmiah>>('/sippm/luaran/import-external', payload);
    return data;
  },

  verifyPublikasi: async (
    id: number,
    status: 'verified' | 'rejected',
    catatan_verifikasi?: string
  ): Promise<ApiResponse<PublikasiIlmiah>> => {
    const { data } = await apiClient.post<ApiResponse<PublikasiIlmiah>>(`/sippm/luaran/publikasi/${id}/verify`, {
      status,
      ...(catatan_verifikasi ? { catatan_verifikasi } : {}),
    });
    return data;
  },

  bulkVerifyPublikasi: async (
    ids: number[],
    status: 'verified' | 'rejected' = 'verified',
    catatan_verifikasi?: string
  ): Promise<ApiResponse<{ updated_count: number; status_verifikasi: 'verified' | 'rejected'; items: PublikasiIlmiah[] }>> => {
    const { data } = await apiClient.post<
      ApiResponse<{ updated_count: number; status_verifikasi: 'verified' | 'rejected'; items: PublikasiIlmiah[] }>
    >('/sippm/luaran/publikasi/bulk-verify', {
      ids,
      status,
      ...(catatan_verifikasi ? { catatan_verifikasi } : {}),
    });
    return data;
  },

  indexHki: async (params?: Record<string, any>): Promise<ApiResponse<HkiDanBuku[]>> => {
    const { data } = await apiClient.get<ApiResponse<HkiDanBuku[]>>('/sippm/luaran/hki', { params });
    return data;
  },

  storeHki: async (payload: CreateHkiPayload): Promise<ApiResponse<HkiDanBuku>> => {
    const { data } = await apiClient.post<ApiResponse<HkiDanBuku>>('/sippm/luaran/hki', payload);
    return data;
  },

  getHkiDetail: async (id: number): Promise<ApiResponse<HkiDanBuku>> => {
    const { data } = await apiClient.get<ApiResponse<HkiDanBuku>>(`/sippm/luaran/hki/${id}`);
    return data;
  },

  updateHki: async (
    id: number,
    payload: import('@/types/sippm.types').UpdateHkiPayload
  ): Promise<ApiResponse<HkiDanBuku>> => {
    const formData = buildLuaranFormData(payload as unknown as Record<string, unknown>);
    const { data } = await apiClient.post<ApiResponse<HkiDanBuku>>(`/sippm/luaran/hki/${id}`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },

  deleteHki: async (id: number): Promise<ApiResponse<void>> => {
    const { data } = await apiClient.delete<ApiResponse<void>>(`/sippm/luaran/hki/${id}`);
    return data;
  },

  getLuaranProposalOptions: async (
    search?: string,
    pegawaiId?: number | null
  ): Promise<ApiResponse<import('@/types/sippm.types').LuaranProposalOption[]>> => {
    const { data } = await apiClient.get<ApiResponse<import('@/types/sippm.types').LuaranProposalOption[]>>(
      '/sippm/luaran/proposal-options',
      {
        params: {
          ...(search ? { search } : {}),
          ...(pegawaiId ? { pegawai_id: pegawaiId } : {}),
        },
      }
    );
    return data;
  },

  verifyHki: async (
    id: number,
    status: 'verified' | 'rejected',
    catatan_verifikasi?: string
  ): Promise<ApiResponse<HkiDanBuku>> => {
    const { data } = await apiClient.post<ApiResponse<HkiDanBuku>>(`/sippm/luaran/hki/${id}/verify`, {
      status,
      ...(catatan_verifikasi ? { catatan_verifikasi } : {}),
    });
    return data;
  },

  bulkVerifyHki: async (
    ids: number[],
    status: 'verified' | 'rejected' = 'verified',
    catatan_verifikasi?: string
  ): Promise<ApiResponse<{ updated_count: number; status_verifikasi: 'verified' | 'rejected'; items: HkiDanBuku[] }>> => {
    const { data } = await apiClient.post<
      ApiResponse<{ updated_count: number; status_verifikasi: 'verified' | 'rejected'; items: HkiDanBuku[] }>
    >('/sippm/luaran/hki/bulk-verify', {
      ids,
      status,
      ...(catatan_verifikasi ? { catatan_verifikasi } : {}),
    });
    return data;
  },

  getSdgOptions: async (): Promise<ApiResponse<import('@/types/sippm.types').SdgGoalOption[]>> => {
    const { data } = await apiClient.get<ApiResponse<import('@/types/sippm.types').SdgGoalOption[]>>(
      '/sippm/luaran/sdg-options'
    );
    return data;
  },

  classifySdgs: async (
    force = false
  ): Promise<ApiResponse<{ proposal_updated: number; publikasi_updated: number; hki_updated: number }>> => {
    const { data } = await apiClient.post<
      ApiResponse<{ proposal_updated: number; publikasi_updated: number; hki_updated: number }>
    >('/sippm/luaran/classify-sdgs', { force });
    return data;
  },

  getSisterDosenOptions: async (search?: string): Promise<ApiResponse<import('@/types/sippm.types').SisterLuaranDosenOption[]>> => {
    const { data } = await apiClient.get<ApiResponse<import('@/types/sippm.types').SisterLuaranDosenOption[]>>('/sippm/luaran/sister/dosen-options', {
      params: search ? { search } : undefined,
    });
    return data;
  },

  syncSisterLuaran: async (
    payload: import('@/types/sippm.types').SisterLuaranSyncPayload
  ): Promise<ApiResponse<import('@/types/sippm.types').SisterLuaranSyncResult | import('@/types/sippm.types').SisterLuaranBatchStartResponse>> => {
    const { data } = await apiClient.post<
      ApiResponse<import('@/types/sippm.types').SisterLuaranSyncResult | import('@/types/sippm.types').SisterLuaranBatchStartResponse>
    >('/sippm/luaran/sister/sync', payload);
    return data;
  },

  getSisterLuaranProgress: async (progressId: string): Promise<ApiResponse<import('@/types/sippm.types').SisterLuaranProgress>> => {
    const { data } = await apiClient.get<ApiResponse<import('@/types/sippm.types').SisterLuaranProgress>>(`/sippm/luaran/sister/progress/${progressId}`);
    return data;
  },

  // ------------------------------------------------------------
  // Cross-Module Integration & Reference Endpoints
  // ------------------------------------------------------------
  getUpmMetrics: async (): Promise<ApiResponse<any>> => {
    const { data } = await apiClient.get<ApiResponse<any>>('/sippm/integration/upm-iku-metrics');
    return data;
  },

  getDosenReference: async (search?: string): Promise<ApiResponse<any[]>> => {
    const { data } = await apiClient.get<ApiResponse<any[]>>('/sippm/ref/dosen', { params: search ? { search } : undefined });
    return data;
  },

  getTendikReference: async (search?: string): Promise<ApiResponse<any[]>> => {
    const { data } = await apiClient.get<ApiResponse<any[]>>('/sippm/ref/tendik', { params: search ? { search } : undefined });
    return data;
  },

  getProgramStudiReference: async (search?: string): Promise<ApiResponse<any[]>> => {
    const { data } = await apiClient.get<ApiResponse<any[]>>('/sippm/ref/program-studi', { params: search ? { search } : undefined });
    return data;
  },

  getMahasiswaReference: async (search?: string): Promise<ApiResponse<any[]>> => {
    const { data } = await apiClient.get<ApiResponse<any[]>>('/sippm/ref/mahasiswa', { params: search ? { search } : undefined });
    return data;
  },

  getMataKuliahReference: async (search?: string): Promise<ApiResponse<any[]>> => {
    const { data } = await apiClient.get<ApiResponse<any[]>>('/sippm/ref/mata-kuliah', { params: search ? { search } : undefined });
    return data;
  },

  // ------------------------------------------------------------
  // Master Referensi SIPPM (Mitra, Luaran, Sumber Dana, Template)
  // ------------------------------------------------------------
  indexMaster: async <T = MasterReferensiItem>(
    resource: MasterResourceSlug,
    params?: Record<string, any>
  ): Promise<PaginatedResponse<T>> => {
    const { data } = await apiClient.get<PaginatedResponse<T>>(`/sippm/master/${resource}`, { params });
    return data;
  },

  storeMaster: async <T = MasterReferensiItem>(
    resource: Exclude<MasterResourceSlug, 'template-dokumen'>,
    payload: Record<string, any>
  ): Promise<ApiResponse<T>> => {
    const { data } = await apiClient.post<ApiResponse<T>>(`/sippm/master/${resource}`, payload);
    return data;
  },

  updateMaster: async <T = MasterReferensiItem>(
    resource: Exclude<MasterResourceSlug, 'template-dokumen'>,
    id: number,
    payload: Record<string, any>
  ): Promise<ApiResponse<T>> => {
    const { data } = await apiClient.put<ApiResponse<T>>(`/sippm/master/${resource}/${id}`, payload);
    return data;
  },

  destroyMaster: async (resource: MasterResourceSlug, id: number): Promise<ApiResponse<void>> => {
    const { data } = await apiClient.delete<ApiResponse<void>>(`/sippm/master/${resource}/${id}`);
    return data;
  },

  storeTemplateDokumen: async (payload: {
    jenis_kegiatan: 'penelitian' | 'pengabdian';
    tipe_dokumen?: 'proposal' | 'laporan';
    nama: string;
    kategori?: string;
    file: File;
    is_active?: boolean;
  }): Promise<ApiResponse<MasterTemplateDokumen>> => {
    const formData = new FormData();
    formData.append('jenis_kegiatan', payload.jenis_kegiatan);
    formData.append('tipe_dokumen', payload.tipe_dokumen || 'proposal');
    formData.append('nama', payload.nama);
    if (payload.kategori) formData.append('kategori', payload.kategori);
    formData.append('is_active', payload.is_active === false ? '0' : '1');
    formData.append('file', payload.file);

    const { data } = await apiClient.post<ApiResponse<MasterTemplateDokumen>>('/sippm/master/template-dokumen', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },

  updateTemplateDokumen: async (
    id: number,
    payload: {
      jenis_kegiatan?: 'penelitian' | 'pengabdian';
      tipe_dokumen?: 'proposal' | 'laporan';
      nama?: string;
      kategori?: string;
      file?: File | null;
      is_active?: boolean;
    }
  ): Promise<ApiResponse<MasterTemplateDokumen>> => {
    const formData = new FormData();
    if (payload.jenis_kegiatan) formData.append('jenis_kegiatan', payload.jenis_kegiatan);
    if (payload.tipe_dokumen) formData.append('tipe_dokumen', payload.tipe_dokumen);
    if (payload.nama) formData.append('nama', payload.nama);
    if (payload.kategori !== undefined) formData.append('kategori', payload.kategori || '');
    if (payload.is_active !== undefined) formData.append('is_active', payload.is_active ? '1' : '0');
    if (payload.file instanceof File) formData.append('file', payload.file);

    const { data } = await apiClient.post<ApiResponse<MasterTemplateDokumen>>(`/sippm/master/template-dokumen/${id}`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },

  getActiveMataKuliahMahasiswa: async (mahasiswaId: number): Promise<ApiResponse<any[]>> => {
    const { data } = await apiClient.get<ApiResponse<any[]>>(`/sippm/ref/mahasiswa/${mahasiswaId}/mata-kuliah-aktif`);
    return data;
  },

  // ------------------------------------------------------------
  // Master Rubrik Indikator Penilaian
  // ------------------------------------------------------------
  indexRubrik: async (params?: Record<string, any>): Promise<PaginatedResponse<RubrikIndikator>> => {
    const { data } = await apiClient.get<PaginatedResponse<RubrikIndikator>>('/sippm/rubrik', { params });
    return data;
  },

  storeRubrik: async (payload: CreateRubrikPayload): Promise<ApiResponse<RubrikIndikator>> => {
    const { data } = await apiClient.post<ApiResponse<RubrikIndikator>>('/sippm/rubrik', payload);
    return data;
  },

  updateRubrik: async (id: number, payload: Partial<CreateRubrikPayload>): Promise<ApiResponse<RubrikIndikator>> => {
    const { data } = await apiClient.put<ApiResponse<RubrikIndikator>>(`/sippm/rubrik/${id}`, payload);
    return data;
  },

  // ------------------------------------------------------------
  // Master Standar IKU 5 Prodi
  // ------------------------------------------------------------
  getIku5Bundles: async (params?: {
    search?: string;
    status?: string;
    tahun_akademik?: string;
    sort_by?: string;
    sort_order?: 'asc' | 'desc';
    per_page?: number;
    page?: number;
  }): Promise<import('@/types/sippm.types').Iku5BundleListResponse> => {
    const { data } = await apiClient.get<import('@/types/sippm.types').Iku5BundleListResponse>(
      '/sippm/iku5-bundles',
      { params }
    );
    return data;
  },

  storeIku5Bundle: async (payload: {
    tahun_akademik: string;
    nama_bundle?: string;
    keterangan?: string | null;
  }): Promise<ApiResponse<import('@/types/sippm.types').Iku5Bundle>> => {
    const { data } = await apiClient.post<ApiResponse<import('@/types/sippm.types').Iku5Bundle>>(
      '/sippm/iku5-bundles',
      payload
    );
    return data;
  },

  getIku5BundleDetail: async (
    bundleId: number,
    params?: {
      search?: string;
      fakultas_id?: number;
      configured?: string;
      sort_by?: string;
      sort_order?: 'asc' | 'desc';
      per_page?: number;
      page?: number;
    }
  ): Promise<import('@/types/sippm.types').Iku5BundleDetailResponse> => {
    const { data } = await apiClient.get<import('@/types/sippm.types').Iku5BundleDetailResponse>(
      `/sippm/iku5-bundles/${bundleId}`,
      { params }
    );
    return data;
  },

  updateIku5Bundle: async (
    bundleId: number,
    payload: { tahun_akademik?: string; nama_bundle?: string; keterangan?: string | null }
  ): Promise<ApiResponse<import('@/types/sippm.types').Iku5Bundle>> => {
    const { data } = await apiClient.put<ApiResponse<import('@/types/sippm.types').Iku5Bundle>>(
      `/sippm/iku5-bundles/${bundleId}`,
      payload
    );
    return data;
  },

  deleteIku5Bundle: async (bundleId: number): Promise<ApiResponse<null>> => {
    const { data } = await apiClient.delete<ApiResponse<null>>(`/sippm/iku5-bundles/${bundleId}`);
    return data;
  },

  syncIku5BundleProdi: async (
    bundleId: number
  ): Promise<ApiResponse<{ added_count: number; total_prodi_count: number; configured_prodi_count: number }>> => {
    const { data } = await apiClient.post<
      ApiResponse<{ added_count: number; total_prodi_count: number; configured_prodi_count: number }>
    >(`/sippm/iku5-bundles/${bundleId}/sync-prodi`);
    return data;
  },

  publishIku5Bundle: async (
    bundleId: number
  ): Promise<ApiResponse<import('@/types/sippm.types').Iku5Bundle>> => {
    const { data } = await apiClient.post<ApiResponse<import('@/types/sippm.types').Iku5Bundle>>(
      `/sippm/iku5-bundles/${bundleId}/publish`
    );
    return data;
  },

  unpublishIku5Bundle: async (
    bundleId: number
  ): Promise<ApiResponse<import('@/types/sippm.types').Iku5Bundle>> => {
    const { data } = await apiClient.post<ApiResponse<import('@/types/sippm.types').Iku5Bundle>>(
      `/sippm/iku5-bundles/${bundleId}/unpublish`
    );
    return data;
  },

  indexIku5Standards: async (params?: {
    search?: string;
    tahun_akademik?: string;
    program_studi_id?: number;
    unit_kerja_id?: number;
    fakultas_id?: number;
    sort_by?: string;
    sort_order?: 'asc' | 'desc';
    per_page?: number;
    page?: number;
  }): Promise<PaginatedResponse<Record<string, unknown>>> => {
    const { data } = await apiClient.get<PaginatedResponse<Record<string, unknown>>>('/sippm/iku5-standards', { params });
    return data;
  },

  getIku5Standards: async (params?: Record<string, unknown>): Promise<PaginatedResponse<Record<string, unknown>>> => {
    const { data } = await apiClient.get<PaginatedResponse<Record<string, unknown>>>('/sippm/iku5-standards', { params });
    return data;
  },

  getIku5Monitoring: async (params?: {
    search?: string;
    status?: string;
    tahun_akademik?: string;
    fakultas_id?: number;
    sort_by?: string;
    sort_order?: 'asc' | 'desc';
    per_page?: number;
    page?: number;
  }): Promise<import('@/types/sippm.types').Iku5MonitoringResponse> => {
    const { data } = await apiClient.get<import('@/types/sippm.types').Iku5MonitoringResponse>(
      '/sippm/iku5-monitoring',
      { params }
    );
    return data;
  },

  getIku5ProdiDetail: async (
    programStudiId: number,
    params?: { tahun_akademik?: string }
  ): Promise<ApiResponse<import('@/types/sippm.types').Iku5ProdiDetailResponse>> => {
    const { data } = await apiClient.get<ApiResponse<import('@/types/sippm.types').Iku5ProdiDetailResponse>>(
      `/sippm/iku5-monitoring/${programStudiId}`,
      { params }
    );
    return data;
  },

  storeIku5Standard: async (payload: {
    bundle_id?: number;
    program_studi_id?: number;
    unit_kerja_id?: number;
    tahun_akademik?: string;
    target_publikasi_scopus: number;
    target_publikasi_sinta: number;
    target_hki_paten: number;
    target_buku_isbn: number;
    target_hibah_dikti?: number;
    target_hibah_internal?: number;
    min_capaian_iku?: number;
  }): Promise<ApiResponse<Record<string, unknown>>> => {
    const { data } = await apiClient.post<ApiResponse<Record<string, unknown>>>('/sippm/iku5-standards', payload);
    return data;
  },

  updateIku5Standard: async (id: number, payload: Record<string, unknown>): Promise<ApiResponse<Record<string, unknown>>> => {
    const { data } = await apiClient.put<ApiResponse<Record<string, unknown>>>(`/sippm/iku5-standards/${id}`, payload);
    return data;
  },

  destroyRubrik: async (id: number): Promise<ApiResponse<void>> => {
    const { data } = await apiClient.delete<ApiResponse<void>>(`/sippm/rubrik/${id}`);
    return data;
  },

  // ------------------------------------------------------------
  // Pengumuman Penerimaan Proposal Hibah
  // ------------------------------------------------------------
  getActivePengumuman: async (): Promise<ApiResponse<PengumumanHibah>> => {
    const { data } = await apiClient.get<ApiResponse<PengumumanHibah>>('/sippm/pengumuman/active');
    return data;
  },

  indexPengumuman: async (params?: Record<string, any>): Promise<ApiResponse<PaginatedResponse<PengumumanHibah>>> => {
    const { data } = await apiClient.get<ApiResponse<PaginatedResponse<PengumumanHibah>>>('/sippm/pengumuman', { params });
    return data;
  },

  storePengumuman: async (payload: CreatePengumumanPayload): Promise<ApiResponse<PengumumanHibah>> => {
    const { data } = await apiClient.post<ApiResponse<PengumumanHibah>>('/sippm/pengumuman', payload);
    return data;
  },

  createPengumuman: async (payload: CreatePengumumanPayload): Promise<ApiResponse<PengumumanHibah>> => {
    const { data } = await apiClient.post<ApiResponse<PengumumanHibah>>('/sippm/pengumuman', payload);
    return data;
  },

  uploadSignedPengumuman: async (id: number, file: File): Promise<ApiResponse<PengumumanHibah>> => {
    const formData = new FormData();
    formData.append('file_signed_pdf', file);

    const { data } = await apiClient.post<ApiResponse<PengumumanHibah>>(`/sippm/pengumuman/${id}/upload-signed`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },

  uploadTemplatePengumuman: async (id: number, type: 'mitra_indo' | 'mitra_intl', file: File): Promise<ApiResponse<PengumumanHibah>> => {
    const formData = new FormData();
    formData.append('type', type);
    formData.append('file_template', file);

    const { data } = await apiClient.post<ApiResponse<PengumumanHibah>>(`/sippm/pengumuman/${id}/upload-template`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },

  publishPengumuman: async (id: number): Promise<ApiResponse<PengumumanHibah>> => {
    const { data } = await apiClient.post<ApiResponse<PengumumanHibah>>(`/sippm/pengumuman/${id}/publish`);
    return data;
  },

  updateLolosProposalAnggaran: async (
    proposalId: number,
    anggaran_disetujui: number
  ): Promise<ApiResponse<ProposalKegiatan>> => {
    const { data } = await apiClient.patch<ApiResponse<ProposalKegiatan>>(
      `/sippm/pengumuman/lolos-proposals/${proposalId}/anggaran`,
      { anggaran_disetujui }
    );
    return data;
  },

  getLolosProposalsForPengumuman: async (
    params?: Record<string, any>
  ): Promise<PaginatedResponse<ProposalKegiatan>> => {
    const { data } = await apiClient.get<PaginatedResponse<ProposalKegiatan>>(
      '/sippm/pengumuman/lolos-proposals',
      { params }
    );
    return data;
  },

  publishPengumumanLolos: async (
    payload: PublishPengumumanLolosPayload
  ): Promise<ApiResponse<PengumumanHibah>> => {
    const { data } = await apiClient.post<ApiResponse<PengumumanHibah>>(
      '/sippm/pengumuman/publish-lolos',
      payload
    );
    return data;
  },

  fetchPengumumanLolosPdfBlob: async (pengumumanId: number): Promise<Blob> => {
    const { data } = await apiClient.get<Blob>(`/sippm/pengumuman/${pengumumanId}/pdf-lolos`, {
      responseType: 'blob',
    });
    return data;
  },

  fetchFormPenilaianPdfBlob: async (proposalId: number): Promise<Blob> => {
    const { data } = await apiClient.get<Blob>(`/sippm/proposal/${proposalId}/form-penilaian`, {
      responseType: 'blob',
    });
    return data;
  },

  // ------------------------------------------------------------
  // Master Admin SIPPM Prodi
  // ------------------------------------------------------------
  getSippmAdminProdiList: async (params?: Record<string, any>): Promise<PaginatedResponse<SippmAdminProdiItem>> => {
    const { data } = await apiClient.get<PaginatedResponse<SippmAdminProdiItem>>('/sippm/master/admin-prodi', {
      params,
    });
    return data;
  },

  getEligibleSippmAdminUsers: async (params?: Record<string, any>): Promise<PaginatedResponse<EligibleSippmAdminUser>> => {
    const { data } = await apiClient.get<PaginatedResponse<EligibleSippmAdminUser>>(
      '/sippm/master/admin-prodi/eligible-users',
      { params }
    );
    return data;
  },

  storeSippmAdminProdi: async (payload: {
    user_id: number;
    program_studi_id: number;
    jabatan?: string;
    is_active?: boolean;
  }): Promise<ApiResponse<SippmAdminProdiItem>> => {
    const { data } = await apiClient.post<ApiResponse<SippmAdminProdiItem>>('/sippm/master/admin-prodi', payload);
    return data;
  },

  updateSippmAdminProdi: async (
    id: number,
    payload: {
      user_id?: number;
      program_studi_id?: number;
      jabatan?: string;
      is_active?: boolean;
    }
  ): Promise<ApiResponse<SippmAdminProdiItem>> => {
    const { data } = await apiClient.put<ApiResponse<SippmAdminProdiItem>>(`/sippm/master/admin-prodi/${id}`, payload);
    return data;
  },

  destroySippmAdminProdi: async (id: number): Promise<ApiResponse<void>> => {
    const { data } = await apiClient.delete<ApiResponse<void>>(`/sippm/master/admin-prodi/${id}`);
    return data;
  },

  // ------------------------------------------------------------
  // Master Reviewer SIPPM (SSO Role reviewer_sippm)
  // ------------------------------------------------------------
  getSippmReviewers: async (params?: Record<string, any>): Promise<PaginatedResponse<SippmReviewerItem>> => {
    const { data } = await apiClient.get<PaginatedResponse<SippmReviewerItem>>('/sippm/master/reviewers', {
      params,
    });
    return data;
  },

  getEligibleSippmReviewers: async (params?: Record<string, any>): Promise<PaginatedResponse<EligibleSippmAdminUser>> => {
    const { data } = await apiClient.get<PaginatedResponse<EligibleSippmAdminUser>>(
      '/sippm/master/reviewers/eligible-users',
      { params }
    );
    return data;
  },

  storeSippmReviewer: async (payload: { user_id: number }): Promise<ApiResponse<SippmReviewerItem>> => {
    const { data } = await apiClient.post<ApiResponse<SippmReviewerItem>>('/sippm/master/reviewers', payload);
    return data;
  },

  destroySippmReviewer: async (userId: number): Promise<ApiResponse<void>> => {
    const { data } = await apiClient.delete<ApiResponse<void>>(`/sippm/master/reviewers/${userId}`);
    return data;
  },

  // ------------------------------------------------------------
  // Master Reviewer Eksternal SIPPM (Sains & Soshum)
  // ------------------------------------------------------------
  getSippmReviewerEksternal: async (params?: {
    search?: string;
    kelompok_ilmu?: string;
    is_active?: string;
    sort_by?: string;
    sort_order?: string;
    per_page?: number;
    page?: number;
  }): Promise<PaginatedResponse<import('@/types/sippm.types').SippmReviewerEksternalItem>> => {
    const { data } = await apiClient.get<
      PaginatedResponse<import('@/types/sippm.types').SippmReviewerEksternalItem>
    >('/sippm/master/reviewer-eksternal', { params });
    return data;
  },

  getSippmReviewerEksternalOptions: async (params?: {
    kelompok_ilmu?: string;
    search?: string;
  }): Promise<ApiResponse<import('@/types/sippm.types').SippmReviewerEksternalItem[]>> => {
    const { data } = await apiClient.get<
      ApiResponse<import('@/types/sippm.types').SippmReviewerEksternalItem[]>
    >('/sippm/master/reviewer-eksternal/options', { params });
    return data;
  },

  storeSippmReviewerEksternal: async (payload: {
    nama_lengkap: string;
    email: string;
    username?: string;
    password: string;
    nidn_nuptk?: string;
    institusi_asal: string;
    kelompok_ilmu: 'sains' | 'soshum';
    bidang_keahlian?: string;
    is_active?: boolean;
  }): Promise<ApiResponse<import('@/types/sippm.types').SippmReviewerEksternalItem>> => {
    const { data } = await apiClient.post<
      ApiResponse<import('@/types/sippm.types').SippmReviewerEksternalItem>
    >('/sippm/master/reviewer-eksternal', payload);
    return data;
  },

  updateSippmReviewerEksternal: async (
    id: number,
    payload: {
      nama_lengkap?: string;
      email?: string;
      password?: string;
      nidn_nuptk?: string;
      institusi_asal?: string;
      kelompok_ilmu?: 'sains' | 'soshum';
      bidang_keahlian?: string;
      is_active?: boolean;
    }
  ): Promise<ApiResponse<import('@/types/sippm.types').SippmReviewerEksternalItem>> => {
    const { data } = await apiClient.put<
      ApiResponse<import('@/types/sippm.types').SippmReviewerEksternalItem>
    >(`/sippm/master/reviewer-eksternal/${id}`, payload);
    return data;
  },

  destroySippmReviewerEksternal: async (id: number): Promise<ApiResponse<void>> => {
    const { data } = await apiClient.delete<ApiResponse<void>>(`/sippm/master/reviewer-eksternal/${id}`);
    return data;
  },

  // ------------------------------------------------------------
  // Master Periode Akademik Khusus IKU 5
  // ------------------------------------------------------------
  getPeriodeAkademikList: async (params?: {
    search?: string;
    tahun_akademik?: string;
    semester?: string;
    is_active?: string;
    sort_by?: string;
    sort_order?: 'asc' | 'desc';
    per_page?: number;
    page?: number;
  }): Promise<import('@/types/sippm.types').SippmPeriodeAkademikListResponse> => {
    const { data } = await apiClient.get<import('@/types/sippm.types').SippmPeriodeAkademikListResponse>(
      '/sippm/master/periode-akademik',
      { params }
    );
    return data;
  },

  storePeriodeAkademik: async (payload: {
    tahun_akademik: string;
    semester: 'tahunan' | 'ganjil' | 'genap';
    nama_periode?: string;
    tanggal_mulai: string;
    tanggal_selesai: string;
    is_active?: boolean;
    keterangan?: string | null;
  }): Promise<ApiResponse<import('@/types/sippm.types').SippmPeriodeAkademik>> => {
    const { data } = await apiClient.post<ApiResponse<import('@/types/sippm.types').SippmPeriodeAkademik>>(
      '/sippm/master/periode-akademik',
      payload
    );
    return data;
  },

  updatePeriodeAkademik: async (
    id: number,
    payload: {
      tahun_akademik?: string;
      semester?: 'tahunan' | 'ganjil' | 'genap';
      nama_periode?: string;
      tanggal_mulai?: string;
      tanggal_selesai?: string;
      is_active?: boolean;
      keterangan?: string | null;
    }
  ): Promise<ApiResponse<import('@/types/sippm.types').SippmPeriodeAkademik>> => {
    const { data } = await apiClient.put<ApiResponse<import('@/types/sippm.types').SippmPeriodeAkademik>>(
      `/sippm/master/periode-akademik/${id}`,
      payload
    );
    return data;
  },

  deletePeriodeAkademik: async (id: number): Promise<ApiResponse<null>> => {
    const { data } = await apiClient.delete<ApiResponse<null>>(`/sippm/master/periode-akademik/${id}`);
    return data;
  },

  // ------------------------------------------------------------
  // Dashboard Analitik SIPPM
  // ------------------------------------------------------------
  getDashboardAnalytics: async (params?: { tahun?: string }): Promise<ApiResponse<SippmDashboardAnalytics>> => {
    const { data } = await apiClient.get<ApiResponse<SippmDashboardAnalytics>>('/sippm/dashboard/analytics', {
      params,
    });
    return data;
  },

  // ------------------------------------------------------------
  // Hibah Publikasi (Syarat LK/GB & Kewajiban LK)
  // ------------------------------------------------------------
  getHibahPublikasiEligibility: async (
    jenisSlug: 'syarat-lk-gb' | 'kewajiban-lk'
  ): Promise<ApiResponse<HibahPublikasiEligibility>> => {
    const { data } = await apiClient.get<ApiResponse<HibahPublikasiEligibility>>(
      `/sippm/hibah-publikasi/${jenisSlug}/eligibility`
    );
    return data;
  },

  getEligiblePublikasiForHibah: async (
    jenisSlug: 'syarat-lk-gb' | 'kewajiban-lk',
    search?: string
  ): Promise<ApiResponse<PublikasiIlmiah[]>> => {
    const { data } = await apiClient.get<ApiResponse<PublikasiIlmiah[]>>(
      `/sippm/hibah-publikasi/${jenisSlug}/eligible-publikasi`,
      { params: search ? { search } : undefined }
    );
    return data;
  },

  getHibahPublikasiList: async (
    jenisSlug: 'syarat-lk-gb' | 'kewajiban-lk',
    params?: Record<string, string | number | undefined>
  ): Promise<PaginatedResponse<HibahPublikasi> & { eligibility?: HibahPublikasiEligibility }> => {
    const { data } = await apiClient.get<
      PaginatedResponse<HibahPublikasi> & { eligibility?: HibahPublikasiEligibility }
    >(`/sippm/hibah-publikasi/${jenisSlug}`, { params });
    return data;
  },

  getHibahPublikasiDetail: async (id: number): Promise<ApiResponse<HibahPublikasi>> => {
    const { data } = await apiClient.get<ApiResponse<HibahPublikasi>>(`/sippm/hibah-publikasi/${id}`);
    return data;
  },

  createHibahPublikasi: async (
    jenisSlug: 'syarat-lk-gb' | 'kewajiban-lk',
    payload: {
      publikasi_id: number;
      dokumen_pendukung: File;
      catatan_pengusul?: string | null;
    }
  ): Promise<ApiResponse<HibahPublikasi>> => {
    const formData = new FormData();
    formData.append('publikasi_id', String(payload.publikasi_id));
    formData.append('dokumen_pendukung', payload.dokumen_pendukung);
    if (payload.catatan_pengusul) {
      formData.append('catatan_pengusul', payload.catatan_pengusul);
    }

    const { data } = await apiClient.post<ApiResponse<HibahPublikasi>>(
      `/sippm/hibah-publikasi/${jenisSlug}`,
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } }
    );
    return data;
  },

  verifyHibahPublikasi: async (
    id: number,
    payload: VerifyHibahPublikasiPayload
  ): Promise<ApiResponse<HibahPublikasi>> => {
    const { data } = await apiClient.post<ApiResponse<HibahPublikasi>>(
      `/sippm/hibah-publikasi/${id}/verify`,
      payload
    );
    return data;
  },

  downloadHibahPublikasiDokumen: async (id: number): Promise<{ download_url: string; nama_file: string }> => {
    const { data } = await apiClient.get<ApiResponse<{ download_url: string; nama_file: string }>>(
      `/sippm/hibah-publikasi/${id}/download-dokumen`
    );
    if (!data.data?.download_url) {
      throw new Error('URL unduhan dokumen pendukung tidak tersedia.');
    }
    return data.data;
  },

  downloadHibahPublikasiBukti: async (id: number): Promise<{ download_url: string }> => {
    const { data } = await apiClient.get<ApiResponse<{ download_url: string }>>(
      `/sippm/hibah-publikasi/${id}/download-bukti-transfer`
    );
    if (!data.data?.download_url) {
      throw new Error('URL unduhan bukti transfer tidak tersedia.');
    }
    return data.data;
  },
};

