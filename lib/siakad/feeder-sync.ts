/** Pilihan tetap (closed-set) halaman Sync PDDikti; nilainya mengikuti parameter API. */
export const FEEDER_MANAGE_PERMISSION = 'siakad.feeder.manage';

export const JENIS_KELAMIN = [
  { value: 'L', label: 'Laki-laki' },
  { value: 'P', label: 'Perempuan' },
];

export const DOSEN_ALASAN = [
  { value: 'belum', label: 'Belum pernah sync' },
  { value: 'gagal', label: 'Perlu diperiksa' },
  { value: 'berubah', label: 'Data berubah' },
];

export const PENUGASAN_ALASAN = [
  { value: 'Baru', label: 'Baru' },
  { value: 'Berubah', label: 'Berubah' },
];

export const HOMEBASE = [
  { value: '1', label: 'Homebase' },
  { value: '0', label: 'Bukan homebase' },
];

export const KESIAPAN = [
  { value: 'siap', label: 'Siap di-sync' },
  { value: 'tertahan', label: 'Tertahan' },
];

export const KELAS_ALASAN = [
  { value: 'baru', label: 'Baru' },
  { value: 'berubah', label: 'Berubah' },
  { value: 'dosen', label: 'Dosen belum terkirim' },
  { value: 'gagal', label: 'Gagal' },
];
