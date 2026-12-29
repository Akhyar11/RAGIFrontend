export type ItemSebaran = { label: string | null; total: number };
export type TrenHarian = { tanggal: string; total: number; bayar: number };
export type WaktuDaftar = { hari: number; jam: number; total: number };
export type PeminatProdi = { nama_prodi: string; pilihan1: number; pilihan2: number };

export type RekapKodeDiskon = {
  kode: string;
  nama: string;
  aktif: boolean;
  batas_penggunaan: number | null;
  dipakai: number;
  sudah_bayar: number;
  total_potongan: number;
};

export type StatistikSpmb = {
  per_kode_diskon: RekapKodeDiskon[];
  per_status: { status: string; total: number }[];
  lulus_per_prodi: { nama_prodi?: string; total_lulus: number }[];
  per_gelombang: { nama_gelombang: string; total: number }[];
  funnel_data: { label: string; value: number }[];
  tren_harian: TrenHarian[];
  waktu_daftar: WaktuDaftar[];
  peminat_prodi: PeminatProdi[];
  per_jalur: ItemSebaran[];
  per_pembayaran: ItemSebaran[];
  per_jenis_kelamin: ItemSebaran[];
  per_sumber_info: ItemSebaran[];
  per_asal_sekolah: ItemSebaran[];
};
