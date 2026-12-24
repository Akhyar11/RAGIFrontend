export interface SpmbPaymentGateway {
  id: number | null;
  gateway_name: string;
  environment: string | null;
  is_active: boolean;
  is_configured?: boolean;
  is_spmb_supported?: boolean;
}

export interface SpmbPaymentBill {
  id: number;
  nomor_tagihan: string;
  status: string;
  tipe_referensi: string | null;
  payment_gateway_config_id: number | null;
  gateway_name: string | null;
  environment: string | null;
  total_tagihan: number;
  total_potongan: number;
  total_denda: number;
  total_bayar: number;
  sisa_tagihan: number;
  jatuh_tempo: string | null;
  details: { id: number; keterangan: string; nominal: number }[];
  virtual_account: { va_number: string; bank_nama: string } | null;
  /** Biaya gateway yang sudah termasuk dalam total tagihan. */
  biaya_admin: number;
}

export interface SpmbPaymentHistory {
  id: string;
  kode_transaksi: string;
  waktu: string | null;
  nominal: number;
  biaya_bank: number;
  metode: string | null;
  status: 'success' | 'pending' | 'failed' | 'reversed' | 'rejected' | 'menunggu' | 'expired';
  status_label: string;
  punya_kwitansi: boolean;
  nomor_tagihan: string;
  tahap: 'pendaftaran' | 'daftar_ulang';
}

export interface SpmbCheckout {
  method: 'snap' | 'redirect' | 'h2h' | 'virtual_account';
  gateway_name: string | null;
  amount: number;
  /** Biaya admin di atas nominal pokok (pembayaran sebagian). */
  admin_fee?: number;
  redirect_url?: string;
  snap_token?: string;
  client_key?: string;
  order_id?: string;
  environment?: string;
  expires_at?: string | null;
  custid?: string;
  bank_name?: string;
  va_number?: string;
  va_fee?: number;
  total_bridge?: number;
}

export interface SpmbPaymentQuery {
  tahap?: 'pendaftaran' | 'daftar_ulang';
  search?: string;
  page?: number;
  per_page?: number;
  sort_by?: 'id' | 'nomor_tagihan' | 'created_at';
  sort_order?: 'asc' | 'desc';
}

export interface SpmbPaymentHistoryFilter {
  search: string;
  tahap: string;
  status: string;
  metode: string;
  tanggal_dari: string;
  tanggal_sampai: string;
  nominal_min: string;
  nominal_max: string;
  sort_by: string;
  sort_order: string;
}
