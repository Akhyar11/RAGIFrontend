export interface SdgGoalMeta {
  id: number;
  number: number;
  code: string;
  name: string;
  name_en: string;
  color: string;
}

export const SDG_CATALOG: readonly SdgGoalMeta[] = [
  { id: 1, number: 1, code: 'SDG 1', name: 'Tanpa Kemiskinan', name_en: 'No Poverty', color: '#e5243b' },
  { id: 2, number: 2, code: 'SDG 2', name: 'Tanpa Kelaparan', name_en: 'Zero Hunger', color: '#dda63a' },
  { id: 3, number: 3, code: 'SDG 3', name: 'Kehidupan Sehat dan Sejahtera', name_en: 'Good Health and Well-Being', color: '#4c9f38' },
  { id: 4, number: 4, code: 'SDG 4', name: 'Pendidikan Berkualitas', name_en: 'Quality Education', color: '#c5192d' },
  { id: 5, number: 5, code: 'SDG 5', name: 'Kesetaraan Gender', name_en: 'Gender Equality', color: '#ff3a21' },
  { id: 6, number: 6, code: 'SDG 6', name: 'Air Bersih dan Sanitasi Layak', name_en: 'Clean Water and Sanitation', color: '#26bde2' },
  { id: 7, number: 7, code: 'SDG 7', name: 'Energi Bersih dan Terjangkau', name_en: 'Affordable and Clean Energy', color: '#fcc30b' },
  { id: 8, number: 8, code: 'SDG 8', name: 'Pekerjaan Layak dan Pertumbuhan Ekonomi', name_en: 'Decent Work and Economic Growth', color: '#a21942' },
  { id: 9, number: 9, code: 'SDG 9', name: 'Industri, Inovasi dan Infrastruktur', name_en: 'Industry, Innovation and Infrastructure', color: '#fd6925' },
  { id: 10, number: 10, code: 'SDG 10', name: 'Berkurangnya Kesenjangan', name_en: 'Reduced Inequalities', color: '#dd1367' },
  { id: 11, number: 11, code: 'SDG 11', name: 'Kota dan Permukiman yang Berkelanjutan', name_en: 'Sustainable Cities and Communities', color: '#fd9d24' },
  { id: 12, number: 12, code: 'SDG 12', name: 'Konsumsi dan Produksi yang Bertanggung Jawab', name_en: 'Responsible Consumption and Production', color: '#bf8b2e' },
  { id: 13, number: 13, code: 'SDG 13', name: 'Penanganan Perubahan Iklim', name_en: 'Climate Action', color: '#3f7e44' },
  { id: 14, number: 14, code: 'SDG 14', name: 'Ekosistem Lautan', name_en: 'Life Below Water', color: '#0a97d9' },
  { id: 15, number: 15, code: 'SDG 15', name: 'Ekosistem Daratan', name_en: 'Life on Land', color: '#56c02b' },
  { id: 16, number: 16, code: 'SDG 16', name: 'Perdamaian, Keadilan dan Kelembagaan yang Tangguh', name_en: 'Peace, Justice and Strong Institutions', color: '#00689d' },
  { id: 17, number: 17, code: 'SDG 17', name: 'Kemitraan untuk Mencapai Tujuan', name_en: 'Partnerships for the Goals', color: '#19486a' },
] as const;

export const SDG_CATALOG_BY_NUMBER: Record<number, SdgGoalMeta> = Object.fromEntries(
  SDG_CATALOG.map((item) => [item.number, item])
);

const SDG_CLIENT_KEYWORDS: Record<number, string[]> = {
  1: ['kemiskinan', 'miskin', 'poverty', 'prasejahtera', 'bansos', 'bantuan sosial'],
  2: ['pangan', 'kelaparan', 'stunting', 'gizi', 'nutrisi', 'pertanian', 'agriculture', 'hidroponik'],
  3: ['kesehatan', 'health', 'rekam medis', 'rmik', 'rumah sakit', 'hospital', 'puskesmas', 'klinik', 'pasien', 'penyakit', 'farmasi', 'obat', 'terapi', 'keperawatan', 'kebidanan', 'diagnosis'],
  4: ['pendidikan', 'education', 'pembelajaran', 'learning', 'mahasiswa', 'siswa', 'sekolah', 'kurikulum', 'e-learning', 'literasi', 'guru', 'dosen', 'vokasi', 'politeknik', 'buku ajar'],
  5: ['gender', 'perempuan', 'wanita', 'women', 'pemberdayaan perempuan', 'maternal'],
  6: ['air bersih', 'clean water', 'sanitasi', 'sanitation', 'limbah cair', 'wastewater', 'kualitas air'],
  7: ['energi terbarukan', 'renewable energy', 'panel surya', 'solar', 'biomassa', 'efisiensi energi', 'baterai', 'kendaraan listrik'],
  8: ['umkm', 'kewirausahaan', 'entrepreneurship', 'ekonomi', 'economic', 'pariwisata', 'tourism', 'perhotelan', 'bisnis', 'pemasaran', 'e-commerce', 'fintech', 'akuntansi', 'keuangan'],
  9: ['sistem informasi', 'aplikasi', 'kecerdasan buatan', 'artificial intelligence', 'machine learning', 'deep learning', 'iot', 'internet of things', 'otomasi', 'industri', 'teknologi', 'inovasi', 'jaringan', 'cloud', 'software', 'otomotif', 'mesin', 'rekayasa'],
  10: ['kesenjangan', 'disabilitas', 'difabel', 'inklusi', 'inklusif', 'aksesibilitas'],
  11: ['smart city', 'tata kota', 'urban', 'transportasi', 'lalu lintas', 'desa wisata', 'mitigasi bencana', 'bencana', 'arsitektur'],
  12: ['sampah', 'waste', 'limbah', 'daur ulang', 'recycling', 'ekonomi sirkular', 'ramah lingkungan'],
  13: ['perubahan iklim', 'climate change', 'emisi', 'karbon', 'pemanasan global', 'banjir', 'kekeringan'],
  14: ['laut', 'marine', 'ocean', 'pesisir', 'mangrove', 'terumbu karang', 'kelautan', 'maritim'],
  15: ['hutan', 'forest', 'keanekaragaman hayati', 'biodiversity', 'konservasi', 'reboisasi'],
  16: ['hukum', 'law', 'tata kelola', 'governance', 'pelayanan publik', 'pemerintahan', 'korupsi', 'keamanan siber', 'arsip', 'regulasi', 'hak cipta', 'paten'],
  17: ['kemitraan', 'partnership', 'kolaborasi', 'kerjasama', 'triple helix', 'jejaring', 'pengabdian kepada masyarakat'],
};

export function suggestInitialSdgsFromText(...texts: Array<string | null | undefined>): number[] {
  const combined = texts
    .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
    .join(' ')
    .toLowerCase();

  if (!combined) return [];

  const scored: Array<{ num: number; score: number }> = [];
  for (const [numStr, keywords] of Object.entries(SDG_CLIENT_KEYWORDS)) {
    const num = Number(numStr);
    let score = 0;
    for (const kw of keywords) {
      if (combined.includes(kw)) {
        score += kw.includes(' ') ? 3 : 2;
      }
    }
    if (score > 0) {
      scored.push({ num, score });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((item) => item.num)
    .sort((a, b) => a - b);
}
