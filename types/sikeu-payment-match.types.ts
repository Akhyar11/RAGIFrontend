export interface StudentPaymentMatchPayment {
  id: number;
  kode_transaksi: string;
  jumlah_bayar: number;
  waktu_bayar: string | null;
  channel_bayar: string | null;
  catatan?: string | null;
  catatan_bersih?: string | null;
  rincian_pembayaran?: string;
  has_detail_rincian?: boolean;
  tagihan_asal: {
    id: number;
    nomor_tagihan: string;
    catatan_approval?: string | null;
    source_system?: string | null;
    details?: Array<{
      id: number;
      nama_biaya: string;
      keterangan: string;
      terbayar: number;
    }>;
  };
  is_eligible: boolean;
  status_pencocokan: 'pending' | 'approved' | 'rejected' | null;
  alasan_tidak_eligible: string | null;
}

export interface StudentPaymentMatchBill {
  id: number;
  nomor_tagihan: string;
  status: string;
  details: Array<{
    id: number;
    nama_biaya: string;
    nominal_bersih: number;
    terbayar: number;
    sisa: number;
  }>;
}

export interface StudentPaymentMatchOptions {
  pembayaran: StudentPaymentMatchPayment[];
  tagihan_tujuan: StudentPaymentMatchBill[];
}

export interface CreateStudentPaymentMatchRequest {
  pembayaran_id: number;
  to_detail_tagihan_id?: number;
  to_detail_tagihan_ids?: number[];
  alasan: string;
}

export interface CreatedStudentPaymentMatch {
  id: number;
  pembayaran_id: number;
  mahasiswa_id: number;
  from_tagihan_id: number;
  to_tagihan_id: number;
  to_detail_tagihan_id: number;
  alasan: string;
  status: 'pending';
  diajukan_oleh: number;
}

export interface AdminPaymentMatch {
  id: number;
  pembayaran_id: number;
  mahasiswa_id: number;
  from_tagihan_id: number;
  to_tagihan_id: number;
  to_detail_tagihan_id: number;
  alasan: string;
  status: 'pending' | 'approved' | 'rejected';
  catatan_keputusan: string | null;
  diputuskan_pada: string | null;
  created_at: string;
  pembayaran?: {
    id: number;
    kode_transaksi: string;
    jumlah_bayar: number;
    waktu_bayar: string | null;
    channel_bayar: string;
    status: string;
    catatan?: string | null;
  };
  mahasiswa?: {
    id: number;
    nim: string;
    nama_lengkap: string;
  };
  tagihan_asal?: {
    id: number;
    nomor_tagihan: string;
    catatan_approval?: string | null;
    source_system?: string | null;
    details?: Array<{
      id: number;
      keterangan?: string | null;
      terbayar?: number;
      master_biaya?: {
        id: number;
        nama: string;
      };
    }>;
  };
  tagihan_tujuan?: {
    id: number;
    nomor_tagihan: string;
  };
  detail_tagihan_tujuan?: {
    id: number;
    master_biaya?: {
      id: number;
      nama: string;
    };
  };
}

export interface BatchPaymentMatchDecisionRequest {
  request_ids: number[];
  catatan_keputusan?: string;
}

export interface BatchPaymentMatchDecisionResult {
  request_id: number;
  status: 'success' | 'error';
  decision?: 'approved' | 'rejected';
  message?: string;
}

export interface BatchPaymentMatchDecisionResponse {
  results: BatchPaymentMatchDecisionResult[];
  succeeded: number;
  failed: number;
}
