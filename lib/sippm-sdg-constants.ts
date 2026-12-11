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
  1: ['kemiskinan', 'miskin', 'poverty', 'prasejahtera', 'bansos', 'bantuan sosial', 'microfinance', 'kesejahteraan sosial', 'subsidi', 'rentan ekonomi'],
  2: ['pangan', 'kelaparan', 'hunger', 'food security', 'stunting', 'gizi', 'nutrisi', 'malnutrisi', 'pertanian', 'agriculture', 'agribisnis', 'padi', 'tanaman', 'hidroponik', 'perkebunan', 'peternakan', 'budidaya ikan'],
  3: ['kesehatan', 'health', 'rekam medis', 'medical record', 'rmik', 'rumah sakit', 'hospital', 'puskesmas', 'klinik', 'clinical', 'pasien', 'patient', 'penyakit', 'disease', 'keperawatan', 'nursing', 'kebidanan', 'farmasi', 'pharmacy', 'obat', 'terapi', 'diagnosis', 'icd', 'radiologi', 'telemedicine', 'bpjs', 'kesejahteraan mental', 'imunisasi', 'keselamatan pasien', 'epidemiologi'],
  4: ['pendidikan', 'education', 'pembelajaran', 'learning', 'mahasiswa', 'student', 'siswa', 'sekolah', 'school', 'kampus', 'perguruan tinggi', 'universitas', 'akademik', 'perkuliahan', 'kurikulum', 'curriculum', 'e-learning', 'lms', 'literasi', 'literacy', 'guru', 'dosen', 'vokasi', 'vocational', 'politeknik', 'media pembelajaran', 'modul ajar', 'buku ajar', 'pedagogi'],
  5: ['gender', 'perempuan', 'wanita', 'women', 'female', 'kesetaraan', 'pemberdayaan perempuan', 'kekerasan seksual', 'perlindungan ibu', 'maternal'],
  6: ['air bersih', 'clean water', 'sanitasi', 'sanitation', 'limbah cair', 'wastewater', 'kualitas air', 'water quality', 'air minum', 'pencemaran air', 'drainase'],
  7: ['energi terbarukan', 'renewable energy', 'panel surya', 'solar', 'photovoltaic', 'tenaga surya', 'listrik', 'biomassa', 'biogas', 'efisiensi energi', 'energy efficiency', 'baterai', 'kendaraan listrik', 'electric vehicle', 'hybrid'],
  8: ['umkm', 'msme', 'sme', 'kewirausahaan', 'entrepreneurship', 'ekonomi', 'economic', 'pariwisata', 'tourism', 'perhotelan', 'hospitality', 'kuliner', 'tenaga kerja', 'workforce', 'produktivitas', 'bisnis', 'pemasaran', 'marketing', 'e-commerce', 'fintech', 'akuntansi', 'keuangan', 'koperasi', 'ekspor', 'sdm', 'karyawan'],
  9: ['ai', 'kecerdasan buatan', 'artificial intelligence', 'machine learning', 'deep learning', 'sistem informasi', 'information system', 'aplikasi', 'mobile app', 'web', 'presensi', 'absensi', 'biometrik', 'face recognition', 'rfid', 'informatika', 'komputer', 'computer', 'digital', 'digitalisasi', 'smart', 'iot', 'internet of things', 'otomasi', 'automation', 'manufaktur', 'industri', 'industry', 'teknologi', 'technology', 'inovasi', 'innovation', 'jaringan', 'cloud', 'algoritma', 'perangkat lunak', 'software', 'otomotif', 'mesin', 'rekayasa', 'robotik', 'data mining', 'blockchain', 'sim', 'erp', 'framework'],
  10: ['kesenjangan', 'inequality', 'disabilitas', 'disability', 'difabel', 'inklusi', 'inclusion', 'inklusif', 'daerah tertinggal', 'kelompok rentan', 'aksesibilitas', 'accessibility'],
  11: ['smart city', 'kota pintar', 'tata kota', 'urban', 'transportasi', 'transportation', 'lalu lintas', 'traffic', 'permukiman', 'desa wisata', 'mitigasi bencana', 'bencana', 'disaster', 'kebakaran', 'arsitektur', 'budaya lokal', 'warisan budaya', 'heritage'],
  12: ['sampah', 'waste', 'limbah', 'daur ulang', 'recycling', 'ekonomi sirkular', 'circular economy', 'ramah lingkungan', 'kemasan', 'produksi bersih', 'zero waste', 'kompos', 'sustainability'],
  13: ['perubahan iklim', 'climate change', 'emisi', 'emission', 'karbon', 'carbon', 'pemanasan global', 'global warming', 'banjir', 'kekeringan', 'greenhouse', 'cuaca ekstrem'],
  14: ['laut', 'marine', 'ocean', 'pesisir', 'coastal', 'mangrove', 'terumbu karang', 'kelautan', 'perikanan laut', 'nelayan', 'maritim'],
  15: ['hutan', 'forest', 'kehutanan', 'keanekaragaman hayati', 'biodiversity', 'konservasi', 'conservation', 'tanah', 'soil', 'flora', 'fauna', 'reboisasi', 'ekosistem darat'],
  16: ['hukum', 'law', 'legal', 'keadilan', 'justice', 'tata kelola', 'governance', 'pelayanan publik', 'public service', 'pemerintahan', 'korupsi', 'keamanan siber', 'cybersecurity', 'privasi data', 'arsip', 'regulasi', 'kebijakan publik', 'hak kekayaan intelektual', 'paten', 'hak cipta'],
  17: ['kemitraan', 'partnership', 'kolaborasi', 'collaboration', 'kerjasama', 'triple helix', 'sinergi', 'jejaring', 'stakeholder', 'pengabdian kepada masyarakat'],
};

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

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
      const pattern = new RegExp(`\\b${escapeRegExp(kw)}\\b`, 'gi');
      const matches = combined.match(pattern);
      if (matches && matches.length > 0) {
        score += matches.length * (kw.includes(' ') ? 3 : 2);
      } else if (kw.length >= 5 && combined.includes(kw)) {
        score += 1;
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
