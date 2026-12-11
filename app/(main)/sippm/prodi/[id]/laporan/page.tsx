'use client';

import { useState, use, useEffect, useCallback, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Award,
  Globe,
  Printer,
  ExternalLink,
  CheckCircle2,
  User,
  Users,
  TrendingUp,
  FileCheck,
  FileSpreadsheet,
  Filter,
  RotateCcw,
  Loader2,
  ShieldAlert,
} from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Drawer } from '@/components/ui/Drawer';
import { DataTable, ColumnDef } from '@/components/ui/DataTable';
import { Badge } from '@/components/ui/Badge';
import { DropdownMenu } from '@/components/ui/DropdownMenu';
import { Hero } from '@/components/ui/Hero';
import { useAuth } from '@/hooks/useAuth';
import { sippmService } from '@/services/sippm.service';
import { exportToExcel } from '@/lib/excel';
import type {
  Iku5DosenContribution,
  Iku5MonitoringProdiRow,
  Iku5ProdiDetailResponse,
} from '@/types/sippm.types';
import type { PaginationMeta } from '@/types/api.types';
import toast from 'react-hot-toast';

type PublikasiDetailRow = Iku5ProdiDetailResponse['publikasi'][number];
type HibahDetailRow = Iku5ProdiDetailResponse['hibah'][number];
type HkiDetailRow = Iku5ProdiDetailResponse['hki'][number];

function IndicatorProgressCard({
  label,
  actual,
  target,
  pending = 0,
}: {
  label: string;
  actual: number;
  target: number;
  pending?: number;
}) {
  const pct = target > 0 ? Math.min(100, Math.round((actual / target) * 100)) : actual > 0 ? 100 : 0;

  return (
    <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-slate-800">{label}</span>
        <span className="text-xs font-black font-mono text-slate-900">
          {actual} / {target}
        </span>
      </div>
      <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
        <div
          className="h-full rounded-full transition-all"
          style={{
            width: `${pct}%`,
            backgroundColor: pct >= 100 ? '#10b981' : 'var(--module-primary, #0d9488)',
          }}
        />
      </div>
      <div className="flex items-center justify-between text-2xs text-slate-500">
        <span>{pct}% tercapai</span>
        {pending > 0 && <span className="text-amber-700 font-semibold">+{pending} pending LPPM</span>}
      </div>
    </div>
  );
}

export default function LaporanProdiDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const router = useRouter();
  const searchParams = useSearchParams();
  const { hasPermission } = useAuth();
  const prodiId = Number(resolvedParams.id);

  const canRead =
    hasPermission('sippm.iku5.read') ||
    hasPermission('sippm.reviewer.read') ||
    hasPermission('sippm.proposal.finalize');

  const initialYear = searchParams.get('tahun_akademik') || '2025/2026';
  const bundleIdParam = searchParams.get('bundle_id');
  const backHref = bundleIdParam ? `/sippm/iku5-standards/${bundleIdParam}` : '/sippm/iku5-standards';

  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [accessError, setAccessError] = useState<string | null>(null);
  const [prodi, setProdi] = useState<Iku5MonitoringProdiRow | null>(null);
  const [availableYears, setAvailableYears] = useState<string[]>(['2025/2026', '2026/2027']);
  const [dosenList, setDosenList] = useState<Iku5DosenContribution[]>([]);
  const [publikasiList, setPublikasiList] = useState<PublikasiDetailRow[]>([]);
  const [hibahList, setHibahList] = useState<HibahDetailRow[]>([]);
  const [hkiList, setHkiList] = useState<HkiDetailRow[]>([]);
  const [activeTab, setActiveTab] = useState<'dosen' | 'publikasi' | 'hibah' | 'hki'>('dosen');

  // Filter Drawer State
  const [showFilter, setShowFilter] = useState(false);
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [filterTahunAkademik, setFilterTahunAkademik] = useState(initialYear);
  const [appliedTahunAkademik, setAppliedTahunAkademik] = useState(initialYear);

  const formatRupiah = (val: number) =>
    new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(val);

  const fetchDetail = useCallback(async () => {
    if (!canRead || !prodiId || Number.isNaN(prodiId)) return;
    try {
      setLoading(true);
      setAccessError(null);
      const res = await sippmService.getIku5ProdiDetail(prodiId, {
        tahun_akademik: appliedTahunAkademik || undefined,
      });

      const payload = res.data;
      if (!payload) {
        setAccessError('Data monitoring program studi tidak ditemukan.');
        return;
      }

      setProdi(payload.prodi);
      if (Array.isArray(payload.available_years) && payload.available_years.length > 0) {
        setAvailableYears(payload.available_years);
      }
      setDosenList(Array.isArray(payload.dosen_contributions) ? payload.dosen_contributions : []);
      setPublikasiList(Array.isArray(payload.publikasi) ? payload.publikasi : []);
      setHibahList(Array.isArray(payload.hibah) ? payload.hibah : []);
      setHkiList(Array.isArray(payload.hki) ? payload.hki : []);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Gagal memuat rincian laporan program studi';
      setAccessError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [canRead, prodiId, appliedTahunAkademik]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setAppliedSearch(search);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void fetchDetail();
    }, 0);
    return () => window.clearTimeout(t);
  }, [fetchDetail]);

  const keyword = appliedSearch.toLowerCase();

  const filteredDosen = useMemo(
    () =>
      dosenList.filter(
        (d) =>
          !keyword ||
          d.nama_lengkap.toLowerCase().includes(keyword) ||
          (d.nidn || '').toLowerCase().includes(keyword)
      ),
    [dosenList, keyword]
  );

  const filteredPublikasi = useMemo(
    () =>
      publikasiList.filter(
        (p) =>
          !keyword ||
          p.dosen.toLowerCase().includes(keyword) ||
          p.judul.toLowerCase().includes(keyword) ||
          p.jurnal.toLowerCase().includes(keyword)
      ),
    [publikasiList, keyword]
  );

  const filteredHibah = useMemo(
    () =>
      hibahList.filter(
        (h) =>
          !keyword ||
          h.ketua.toLowerCase().includes(keyword) ||
          h.judul.toLowerCase().includes(keyword) ||
          h.skema.toLowerCase().includes(keyword)
      ),
    [hibahList, keyword]
  );

  const filteredHki = useMemo(
    () =>
      hkiList.filter(
        (hk) =>
          !keyword ||
          hk.inventor.toLowerCase().includes(keyword) ||
          hk.judul.toLowerCase().includes(keyword) ||
          hk.no_cipta.toLowerCase().includes(keyword)
      ),
    [hkiList, keyword]
  );

  const dosenColumns: ColumnDef<Iku5DosenContribution>[] = [
    {
      key: 'nama_lengkap',
      label: 'NAMA DOSEN & NIDN',
      render: (d) => (
        <div className="space-y-0.5">
          <div className="font-bold text-slate-900 text-xs">{d.nama_lengkap}</div>
          <div className="text-2xs text-slate-500 font-mono">NIDN: {d.nidn || '-'}</div>
        </div>
      ),
    },
    {
      key: 'scopus',
      label: 'SCOPUS / BEREPUTASI',
      render: (d) => <span className="text-xs font-bold text-slate-800">{d.scopus}</span>,
    },
    {
      key: 'sinta',
      label: 'SINTA',
      render: (d) => <span className="text-xs font-bold text-slate-800">{d.sinta}</span>,
    },
    {
      key: 'hki',
      label: 'HKI & BUKU',
      render: (d) => (
        <div className="text-xs text-slate-700">
          HKI: <strong>{d.hki}</strong> &bull; Buku: <strong>{d.buku}</strong>
        </div>
      ),
    },
    {
      key: 'hibah',
      label: 'HIBAH KETUA',
      render: (d) => <span className="text-xs font-bold text-slate-800">{d.hibah}</span>,
    },
    {
      key: 'status',
      label: 'STATUS',
      render: (d) => {
        const total = d.scopus + d.sinta + d.hki + d.buku + d.hibah;
        return total > 0 ? (
          <Badge variant="green" className="text-2xs">
            Aktif ({total})
          </Badge>
        ) : d.pending > 0 ? (
          <Badge variant="yellow" className="text-2xs">
            Menunggu LPPM ({d.pending})
          </Badge>
        ) : (
          <Badge variant="gray" className="text-2xs">
            Belum Ada Luaran
          </Badge>
        );
      },
    },
  ];

  const publikasiColumns: ColumnDef<PublikasiDetailRow>[] = [
    {
      key: 'dosen',
      label: 'DOSEN PENULIS',
      render: (pub) => (
        <div className="space-y-0.5">
          <div className="font-bold text-slate-900 text-xs">{pub.dosen}</div>
          <div className="text-2xs text-slate-400 font-mono">NIDN: {pub.nidn}</div>
        </div>
      ),
    },
    {
      key: 'judul',
      label: 'JUDUL ARTIKEL & JURNAL',
      render: (pub) => (
        <div className="space-y-0.5">
          <div className="font-bold text-slate-900 text-xs line-clamp-1">{pub.judul}</div>
          <div className="text-2xs text-slate-600 font-medium">{pub.jurnal}</div>
        </div>
      ),
    },
    {
      key: 'kategori',
      label: 'INDEKSASI',
      render: (pub) => (
        <Badge variant={pub.kategori.includes('SCOPUS') ? 'purple' : 'blue'} className="text-2xs font-mono">
          {pub.kategori}
        </Badge>
      ),
    },
    {
      key: 'status',
      label: 'STATUS',
      render: (pub) => (
        <Badge variant={pub.status_verifikasi === 'verified' ? 'green' : 'yellow'} className="text-2xs">
          {pub.status_verifikasi === 'verified' ? 'Terverifikasi' : 'Menunggu LPPM'}
        </Badge>
      ),
    },
    {
      key: 'aksi',
      label: 'AKSI',
      align: 'right',
      render: (pub) => (
        <div className="flex justify-end">
          <DropdownMenu
            items={[
              {
                label: 'Lihat Detail Publikasi',
                icon: <ExternalLink size={14} style={{ color: 'var(--module-primary, #0d9488)' }} />,
                onClick: () => router.push(`/sippm/luaran/publikasi/${pub.id}`),
              },
              ...(pub.link
                ? [
                    {
                      label: 'Buka Tautan DOI / URL',
                      icon: <Globe size={14} className="text-slate-600" />,
                      onClick: () => window.open(pub.link as string, '_blank'),
                    },
                  ]
                : []),
            ]}
          />
        </div>
      ),
    },
  ];

  const hibahColumns: ColumnDef<HibahDetailRow>[] = [
    {
      key: 'ketua',
      label: 'KETUA PENELITI',
      render: (hib) => <div className="font-bold text-slate-900 text-xs">{hib.ketua}</div>,
    },
    {
      key: 'judul',
      label: 'JUDUL PROPOSAL',
      render: (hib) => <div className="font-bold text-slate-900 text-xs line-clamp-1">{hib.judul}</div>,
    },
    {
      key: 'skema',
      label: 'SKEMA & SUMBER',
      render: (hib) => (
        <div className="space-y-0.5">
          <div className="text-xs font-bold text-slate-800">{hib.skema}</div>
          <div className="text-2xs text-slate-500">{hib.sumber}</div>
        </div>
      ),
    },
    {
      key: 'dana',
      label: 'DANA DISETUJUI',
      render: (hib) => <span className="font-mono font-bold text-slate-900 text-xs">{formatRupiah(hib.dana)}</span>,
    },
    {
      key: 'status',
      label: 'STATUS',
      render: (hib) => (
        <Badge variant="green" className="text-2xs">
          {hib.status}
        </Badge>
      ),
    },
  ];

  const hkiColumns: ColumnDef<HkiDetailRow>[] = [
    {
      key: 'inventor',
      label: 'INVENTOR / PENULIS',
      render: (hki) => <div className="font-bold text-slate-900 text-xs">{hki.inventor}</div>,
    },
    {
      key: 'judul',
      label: 'JUDUL KARYA',
      render: (hki) => <div className="font-bold text-slate-900 text-xs line-clamp-1">{hki.judul}</div>,
    },
    {
      key: 'jenis',
      label: 'JENIS LUARAN',
      render: (hki) => (
        <div className="space-y-0.5">
          <Badge variant="purple" className="text-2xs">
            {hki.jenis}
          </Badge>
          <div className="text-2xs text-slate-500 font-mono">{hki.no_cipta}</div>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'STATUS',
      render: (hki) => (
        <Badge variant={hki.status_verifikasi === 'verified' ? 'green' : 'yellow'} className="text-2xs">
          {hki.status_verifikasi === 'verified' ? 'Terverifikasi' : 'Menunggu LPPM'}
        </Badge>
      ),
    },
    {
      key: 'aksi',
      label: 'AKSI',
      align: 'right',
      render: (hki) => (
        <div className="flex justify-end">
          <DropdownMenu
            items={[
              {
                label: 'Lihat Detail HKI / Buku',
                icon: <ExternalLink size={14} style={{ color: 'var(--module-primary, #0d9488)' }} />,
                onClick: () => router.push(`/sippm/luaran/hki/${hki.id}`),
              },
            ]}
          />
        </div>
      ),
    },
  ];

  const activeRowsCount =
    activeTab === 'dosen'
      ? filteredDosen.length
      : activeTab === 'publikasi'
        ? filteredPublikasi.length
        : activeTab === 'hibah'
          ? filteredHibah.length
          : filteredHki.length;

  const metaData: PaginationMeta = {
    current_page: 1,
    per_page: activeRowsCount || 10,
    total: activeRowsCount,
    last_page: 1,
    from: activeRowsCount > 0 ? 1 : 0,
    to: activeRowsCount,
  };

  const tahunOptions = useMemo(
    () => [
      { value: 'all', label: 'Semua Periode' },
      ...availableYears.map((yr) => ({ value: yr, label: `TA ${yr}` })),
    ],
    [availableYears]
  );

  const handleExportExcel = async () => {
    if (!prodi) {
      toast.error('Data laporan prodi belum siap untuk diekspor');
      return;
    }

    try {
      setExporting(true);
      const safeKode = (prodi.kode_prodi || `prodi_${prodiId}`).replace(/[^a-zA-Z0-9_-]+/g, '_');
      const safeTahun = (prodi.tahun_akademik || appliedTahunAkademik || 'all').replace(/[\\/?*[\]:]+/g, '-');
      const dateTag = new Date().toISOString().slice(0, 10);

      await exportToExcel(`laporan_kinerja_iku5_${safeKode}_${safeTahun}_${dateTag}.xlsx`, [
        {
          name: 'Ringkasan Target',
          data: [
            {
              'Kode Prodi': prodi.kode_prodi,
              'Program Studi': prodi.nama_prodi,
              Fakultas: prodi.fakultas,
              'Pimpinan Unit': prodi.kaprodi_nama,
              'Tahun Akademik': prodi.tahun_akademik,
              'Jumlah Dosen': prodi.total_dosen,
              'Scopus (Realisasi / Target)': `${prodi.actual_scopus} / ${prodi.target_scopus}`,
              'SINTA (Realisasi / Target)': `${prodi.actual_sinta} / ${prodi.target_sinta}`,
              'HKI (Realisasi / Target)': `${prodi.actual_hki} / ${prodi.target_hki}`,
              'Buku ISBN (Realisasi / Target)': `${prodi.actual_buku} / ${prodi.target_buku}`,
              'Hibah DIKTI (Realisasi / Target)': `${prodi.actual_dikti} / ${prodi.target_dikti}`,
              'Hibah Internal (Realisasi / Target)': `${prodi.actual_internal} / ${prodi.target_internal}`,
              'Menunggu Verifikasi LPPM': prodi.total_pending,
              'Total Pagu Hibah (Rp)': prodi.total_dana,
              'Capaian IKU 5 (%)': prodi.capaian_iku,
              'Target Minimal (%)': prodi.min_capaian_iku,
            },
          ],
        },
        {
          name: 'Kontribusi Dosen',
          data:
            filteredDosen.length > 0
              ? filteredDosen.map((d, idx) => ({
                  No: idx + 1,
                  'Nama Dosen': d.nama_lengkap,
                  NIDN: d.nidn || '-',
                  'Scopus / WoS': d.scopus,
                  SINTA: d.sinta,
                  HKI: d.hki,
                  Buku: d.buku,
                  'Hibah Ketua': d.hibah,
                }))
              : [{ Keterangan: 'Tidak ada data kontribusi dosen' }],
        },
        {
          name: 'Publikasi Ilmiah',
          data:
            filteredPublikasi.length > 0
              ? filteredPublikasi.map((p, idx) => ({
                  No: idx + 1,
                  Dosen: p.dosen,
                  NIDN: p.nidn,
                  Judul: p.judul,
                  'Jurnal / Prosiding': p.jurnal,
                  Indeksasi: p.kategori,
                  Status: p.status_verifikasi === 'verified' ? 'Terverifikasi' : 'Menunggu LPPM',
                  Tautan: p.link || '-',
                }))
              : [{ Keterangan: 'Tidak ada data publikasi ilmiah' }],
        },
        {
          name: 'Hibah Terdanai',
          data:
            filteredHibah.length > 0
              ? filteredHibah.map((h, idx) => ({
                  No: idx + 1,
                  Ketua: h.ketua,
                  Judul: h.judul,
                  Skema: h.skema,
                  Sumber: h.sumber,
                  'Dana Disetujui (Rp)': h.dana,
                  Status: h.status,
                }))
              : [{ Keterangan: 'Tidak ada data hibah terdanai' }],
        },
        {
          name: 'HKI dan Buku',
          data:
            filteredHki.length > 0
              ? filteredHki.map((hk, idx) => ({
                  No: idx + 1,
                  'Inventor / Penulis': hk.inventor,
                  Judul: hk.judul,
                  Jenis: hk.jenis,
                  'Nomor / ISBN': hk.no_cipta,
                  Status: hk.status_verifikasi === 'verified' ? 'Terverifikasi' : 'Menunggu LPPM',
                }))
              : [{ Keterangan: 'Tidak ada data HKI atau buku ber-ISBN' }],
        },
      ]);

      toast.success(`Berhasil mengekspor Laporan Kinerja IKU 5 ${prodi.nama_prodi}.`);
    } catch (err) {
      console.error('Export Laporan Kinerja IKU 5 failed:', err);
      toast.error('Gagal mengekspor Laporan Kinerja IKU 5.');
    } finally {
      setExporting(false);
    }
  };

  if (!canRead || accessError) {
    return (
      <div className="space-y-6 animate-fade-in">
        <PageHeader
          title="Laporan Kinerja Riset & IKU 5 Prodi"
          action={
            <Button
              variant="outline"
              icon={<ArrowLeft size={16} />}
              style={{ borderColor: 'var(--module-primary, #0d9488)', color: 'var(--module-primary, #0d9488)' }}
              onClick={() => router.push(backHref)}
            >
              Kembali
            </Button>
          }
        />
        <div className="card p-6 text-center space-y-2">
          <ShieldAlert size={52} className="mx-auto text-rose-500 opacity-60" />
          <h2 className="text-lg font-bold text-slate-900">Akses Tidak Tersedia</h2>
          <p className="text-xs text-slate-600">{accessError || 'Anda tidak memiliki hak akses ke monitoring prodi ini.'}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in pb-16 max-w-7xl mx-auto">
      <PageHeader
        title={`Laporan Kinerja IKU 5: ${prodi?.nama_prodi || 'Memuat...'}`}
        description={`${prodi?.fakultas || '-'} • Kaprodi: ${prodi?.kaprodi_nama || '-'} • TA ${
          prodi?.tahun_akademik || appliedTahunAkademik
        }`}
        breadcrumbs={[
          { label: 'Portal SSO', href: '/dashboard' },
          { label: 'SIPPM', href: '/sippm' },
          { label: 'Standar IKU 5', href: backHref },
          { label: prodi?.kode_prodi || 'Detail' },
        ]}
        action={
          <div className="flex items-center gap-2 print:hidden">
            <Button
              variant="outline"
              icon={<ArrowLeft size={16} />}
              style={{ borderColor: 'var(--module-primary, #0d9488)', color: 'var(--module-primary, #0d9488)' }}
              onClick={() => router.push(backHref)}
            >
              Kembali
            </Button>
            <Button
              variant="outline"
              icon={<Filter size={16} />}
              style={{ borderColor: 'var(--module-primary, #0d9488)', color: 'var(--module-primary, #0d9488)' }}
              onClick={() => setShowFilter(true)}
            >
              Filter
            </Button>
            <Button
              variant="outline"
              icon={<FileSpreadsheet size={16} />}
              loading={exporting}
              onClick={() => void handleExportExcel()}
              style={{ borderColor: 'var(--module-primary, #0d9488)', color: 'var(--module-primary, #0d9488)' }}
            >
              Export Excel
            </Button>
            <Button variant="primary" icon={<Printer size={16} />} onClick={() => window.print()}>
              Cetak Laporan PDF
            </Button>
          </div>
        }
      />

      <div className="print-document space-y-6">
        <div className="hidden print:block border-b-2 border-slate-800 pb-3 mb-4">
          <h1 className="text-lg font-bold text-slate-900">
            Laporan Kinerja IKU 5 Program Studi: {prodi?.nama_prodi || '-'} ({prodi?.kode_prodi || '-'})
          </h1>
          <p className="text-xs text-slate-600">
            {prodi?.fakultas || '-'} • Pimpinan Unit: {prodi?.kaprodi_nama || '-'} • Tahun Akademik{' '}
            {prodi?.tahun_akademik || appliedTahunAkademik}
          </p>
        </div>

      {/* TOP STATS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card p-5 bg-white border border-slate-200 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-600 text-xs font-semibold">
            <span>DOSEN HOMEBASE</span>
            <User size={18} style={{ color: 'var(--module-primary, #0d9488)' }} />
          </div>
          <div className="text-3xl font-black font-mono text-slate-900">
            {loading ? <Loader2 size={24} className="animate-spin text-slate-400" /> : `${prodi?.total_dosen ?? 0} Dosen`}
          </div>
          <div className="text-2xs text-slate-500 font-semibold">Terdaftar di SIAKAD Prodi</div>
        </div>

        <div className="card p-5 bg-white border border-slate-200 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-600 text-xs font-semibold">
            <span>PUBLIKASI TERVERIFIKASI</span>
            <Globe size={18} style={{ color: 'var(--module-primary, #0d9488)' }} />
          </div>
          <div className="text-3xl font-black font-mono text-slate-900">
            {loading ? (
              <Loader2 size={24} className="animate-spin text-slate-400" />
            ) : (
              <>
                {(prodi?.actual_scopus ?? 0) + (prodi?.actual_sinta ?? 0)}{' '}
                <span className="text-sm font-normal text-slate-500">Artikel</span>
              </>
            )}
          </div>
          <div className="text-2xs font-semibold text-slate-600">
            {prodi?.actual_scopus ?? 0} Scopus &bull; {prodi?.actual_sinta ?? 0} SINTA
          </div>
        </div>

        <div className="card p-5 bg-white border border-slate-200 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-600 text-xs font-semibold">
            <span>HKI, BUKU &amp; HIBAH</span>
            <Award size={18} style={{ color: 'var(--module-primary, #0d9488)' }} />
          </div>
          <div className="text-3xl font-black font-mono text-slate-900">
            {loading ? (
              <Loader2 size={24} className="animate-spin text-slate-400" />
            ) : (
              (prodi?.actual_hki ?? 0) +
              (prodi?.actual_buku ?? 0) +
              (prodi?.actual_dikti ?? 0) +
              (prodi?.actual_internal ?? 0)
            )}
          </div>
          <div className="text-2xs font-semibold text-slate-600">
            {prodi?.actual_hki ?? 0} HKI &bull; {prodi?.actual_buku ?? 0} Buku &bull;{' '}
            {(prodi?.actual_dikti ?? 0) + (prodi?.actual_internal ?? 0)} Hibah
          </div>
        </div>

        <div className="card p-5 bg-white border border-slate-200 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-600 text-xs font-semibold">
            <span>CAPAIAN IKU 5 &amp; PAGU</span>
            <TrendingUp size={18} style={{ color: 'var(--module-primary, #0d9488)' }} />
          </div>
          <div className="text-3xl font-black font-mono text-slate-900">
            {loading ? <Loader2 size={24} className="animate-spin text-slate-400" /> : `${prodi?.capaian_iku ?? 0}%`}
          </div>
          <div className="text-2xs text-emerald-700 font-bold flex items-center gap-1">
            <CheckCircle2 size={13} /> Pagu Hibah: {formatRupiah(prodi?.total_dana ?? 0)}
          </div>
        </div>
      </div>

      {/* PROGRESS TARGET IKU 5 PER INDIKATOR */}
      {prodi && (
        <div className="card p-5 bg-white border border-slate-200 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                Progres Target IKU 5 per Indikator ({prodi.is_configured ? `Target Minimal ${prodi.min_capaian_iku}%` : 'Target Belum Ditetapkan LPPM'})
              </h3>
              <p className="text-2xs text-slate-500">
                Realisasi dihitung langsung dari luaran terverifikasi LPPM pada TA {prodi.tahun_akademik}.
              </p>
            </div>
            {prodi.total_pending > 0 && (
              <Badge variant="yellow" className="text-2xs">
                {prodi.total_pending} Luaran Menunggu Verifikasi LPPM
              </Badge>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <IndicatorProgressCard
              label="Publikasi Scopus / WoS"
              actual={prodi.actual_scopus}
              target={prodi.target_scopus}
              pending={prodi.pending_scopus}
            />
            <IndicatorProgressCard
              label="Publikasi SINTA"
              actual={prodi.actual_sinta}
              target={prodi.target_sinta}
              pending={prodi.pending_sinta}
            />
            <IndicatorProgressCard
              label="HKI & Paten"
              actual={prodi.actual_hki}
              target={prodi.target_hki}
              pending={prodi.pending_hki}
            />
            <IndicatorProgressCard
              label="Buku Ber-ISBN"
              actual={prodi.actual_buku}
              target={prodi.target_buku}
              pending={prodi.pending_buku}
            />
            <IndicatorProgressCard
              label="Hibah DIKTI / Eksternal"
              actual={prodi.actual_dikti}
              target={prodi.target_dikti}
            />
            <IndicatorProgressCard
              label="Hibah Internal Kampus"
              actual={prodi.actual_internal}
              target={prodi.target_internal}
            />
          </div>
        </div>
      )}

      {/* TABS */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200">
        <div className="flex gap-1 overflow-x-auto">
          <button
            onClick={() => setActiveTab('dosen')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-t-lg transition-all border-b-2 cursor-pointer whitespace-nowrap ${
              activeTab === 'dosen'
                ? 'border-[var(--module-primary)] text-[var(--module-primary)] bg-[var(--module-primary-subtle)]'
                : 'border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Users size={15} />
            <span>Kontribusi Dosen</span>
            <Badge variant={activeTab === 'dosen' ? 'blue' : 'gray'} className="text-2xs">
              {dosenList.length}
            </Badge>
          </button>

          <button
            onClick={() => setActiveTab('publikasi')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-t-lg transition-all border-b-2 cursor-pointer whitespace-nowrap ${
              activeTab === 'publikasi'
                ? 'border-[var(--module-primary)] text-[var(--module-primary)] bg-[var(--module-primary-subtle)]'
                : 'border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Globe size={15} />
            <span>Publikasi Jurnal</span>
            <Badge variant={activeTab === 'publikasi' ? 'blue' : 'gray'} className="text-2xs">
              {publikasiList.length}
            </Badge>
          </button>

          <button
            onClick={() => setActiveTab('hibah')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-t-lg transition-all border-b-2 cursor-pointer whitespace-nowrap ${
              activeTab === 'hibah'
                ? 'border-[var(--module-primary)] text-[var(--module-primary)] bg-[var(--module-primary-subtle)]'
                : 'border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Award size={15} />
            <span>Hibah Riset</span>
            <Badge variant={activeTab === 'hibah' ? 'blue' : 'gray'} className="text-2xs">
              {hibahList.length}
            </Badge>
          </button>

          <button
            onClick={() => setActiveTab('hki')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-t-lg transition-all border-b-2 cursor-pointer whitespace-nowrap ${
              activeTab === 'hki'
                ? 'border-[var(--module-primary)] text-[var(--module-primary)] bg-[var(--module-primary-subtle)]'
                : 'border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-100'
            }`}
          >
            <FileCheck size={15} />
            <span>HKI &amp; Paten</span>
            <Badge variant={activeTab === 'hki' ? 'blue' : 'gray'} className="text-2xs">
              {hkiList.length}
            </Badge>
          </button>
        </div>
      </div>

      {/* DATA TABLE PER TAB */}
      {activeTab === 'dosen' && (
        <DataTable
          columns={dosenColumns}
          data={filteredDosen}
          meta={metaData}
          isLoading={loading}
          emptyMessage="Belum ada dosen homebase yang terdata pada program studi ini."
        />
      )}
      {activeTab === 'publikasi' && (
        <DataTable
          columns={publikasiColumns}
          data={filteredPublikasi}
          meta={metaData}
          isLoading={loading}
          emptyMessage="Belum ada riwayat publikasi ilmiah untuk program studi ini."
        />
      )}
      {activeTab === 'hibah' && (
        <DataTable
          columns={hibahColumns}
          data={filteredHibah}
          meta={metaData}
          isLoading={loading}
          emptyMessage="Belum ada riwayat hibah riset terdanai untuk program studi ini."
        />
      )}
      {activeTab === 'hki' && (
        <DataTable
          columns={hkiColumns}
          data={filteredHki}
          meta={metaData}
          isLoading={loading}
          emptyMessage="Belum ada riwayat HKI atau buku ber-ISBN untuk program studi ini."
        />
      )}
      </div>

      {/* FILTER DRAWER */}
      <Drawer
        open={showFilter}
        onClose={() => setShowFilter(false)}
        title="Filter Laporan Kinerja Prodi"
        footer={
          <div className="flex justify-between gap-3">
            <Button
              variant="outline"
              icon={<RotateCcw size={16} />}
              onClick={() => {
                setSearch('');
                setAppliedSearch('');
                setFilterTahunAkademik('2025/2026');
                setAppliedTahunAkademik('2025/2026');
                setShowFilter(false);
              }}
            >
              Reset
            </Button>
            <Button
              onClick={() => {
                setAppliedSearch(search);
                setAppliedTahunAkademik(filterTahunAkademik);
                setShowFilter(false);
              }}
            >
              Terapkan Filter
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <Input
            label="Cari Judul / Nama Dosen"
            placeholder="Ketik judul riset, jurnal, atau nama dosen..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <Select
            label="Tahun Akademik"
            value={filterTahunAkademik}
            onChange={(val) => setFilterTahunAkademik(String(val))}
            options={tahunOptions}
          />

          <div className="pt-2 border-t border-slate-200 space-y-2">
            <Button
              variant="outline"
              className="w-full"
              icon={<FileSpreadsheet size={16} />}
              loading={exporting}
              onClick={async () => {
                await handleExportExcel();
                setShowFilter(false);
              }}
              style={{
                borderColor: 'var(--module-primary, #0d9488)',
                color: 'var(--module-primary, #0d9488)',
              }}
            >
              Export Excel Laporan Prodi
            </Button>
          </div>
        </div>
      </Drawer>

      {/* HERO FOOTER */}
      <Hero
        badge={
          <span className="flex items-center gap-2 text-primary-200 font-extrabold text-sm tracking-wide">
            <CheckCircle2 size={20} /> REKAPITULASI CAPAIAN IKU 5 PROGRAM STUDI
          </span>
        }
        title=""
        description={
          <span className="text-xs md:text-sm text-primary-50 leading-relaxed font-semibold max-w-4xl opacity-95 block">
            Data capaian IKU 5 Program Studi <strong>{prodi?.nama_prodi || '-'}</strong> dihitung secara dinamis dari pangkalan data proposal hibah dan luaran dosen yang telah diverifikasi oleh LPPM.
          </span>
        }
        actions={
          <div className="text-left md:text-right shrink-0 bg-primary-950/80 p-3.5 rounded-xl border border-primary-700/60">
            <div className="text-2xs text-primary-300 uppercase font-black tracking-wider">KODE PRODI</div>
            <div className="text-xl font-black text-emerald-300 font-mono">{prodi?.kode_prodi || '-'}</div>
          </div>
        }
      />
    </div>
  );
}
