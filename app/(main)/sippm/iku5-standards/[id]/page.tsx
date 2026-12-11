'use client';

import { useState, useEffect, useCallback, useMemo, use } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Edit,
  Eye,
  FileSpreadsheet,
  Filter,
  Globe,
  RotateCcw,
  Send,
  ShieldAlert,
  ArchiveRestore,
  Award,
  FolderSync,
} from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Drawer } from '@/components/ui/Drawer';
import { DataTable, ColumnDef } from '@/components/ui/DataTable';
import { Badge } from '@/components/ui/Badge';
import { DropdownMenu } from '@/components/ui/DropdownMenu';
import { sippmService } from '@/services/sippm.service';
import { exportSippmExcel } from '@/lib/sippm/export';
import { useAuth } from '@/hooks/useAuth';
import type { Iku5Bundle, Iku5MonitoringProdiRow } from '@/types/sippm.types';
import type { PaginationMeta } from '@/types/api.types';
import toast from 'react-hot-toast';

const prodiTargetSchema = z.object({
  prodi_id: z.string().min(1, 'Program studi wajib dipilih'),
  target_scopus: z.number().min(0, 'Minimal 0 artikel'),
  target_sinta: z.number().min(0, 'Minimal 0 artikel'),
  target_hki: z.number().min(0, 'Minimal 0 HKI'),
  target_buku: z.number().min(0, 'Minimal 0 buku'),
  target_dikti: z.number().min(0, 'Minimal 0 hibah'),
  target_internal: z.number().min(0, 'Minimal 0 hibah'),
  min_capaian_iku: z.number().min(50, 'Minimal target 50%').max(200, 'Maksimal target 200%'),
});

type ProdiTargetFormValues = z.infer<typeof prodiTargetSchema>;

export default function Iku5BundleDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const bundleId = Number(resolvedParams.id);
  const router = useRouter();
  const { hasPermission } = useAuth();

  const canRead =
    hasPermission('sippm.iku5.read') ||
    hasPermission('sippm.reviewer.read') ||
    hasPermission('sippm.proposal.finalize');
  const canUpdate = hasPermission('sippm.iku5.update') || hasPermission('sippm.iku5.create');

  const [bundle, setBundle] = useState<Iku5Bundle | null>(null);
  const [rows, setRows] = useState<Iku5MonitoringProdiRow[]>([]);
  const [availableFakultas, setAvailableFakultas] = useState<Array<{ id: number; nama: string }>>([]);
  const [scope, setScope] = useState<'global' | 'prodi'>('global');
  const [loading, setLoading] = useState(true);
  const [accessError, setAccessError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [syncingProdi, setSyncingProdi] = useState(false);
  const [exporting, setExporting] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedProdi, setSelectedProdi] = useState<Iku5MonitoringProdiRow | null>(null);
  const [publishDialog, setPublishDialog] = useState<{
    open: boolean;
    action: 'publish' | 'unpublish';
    loading: boolean;
  }>({ open: false, action: 'publish', loading: false });

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);
  const [meta, setMeta] = useState<PaginationMeta>({
    current_page: 1,
    per_page: 15,
    total: 0,
    last_page: 1,
    from: 0,
    to: 0,
  });

  // Filter Drawer
  const [showFilter, setShowFilter] = useState(false);
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [filterFakultasId, setFilterFakultasId] = useState('');
  const [appliedFakultasId, setAppliedFakultasId] = useState('');
  const [filterConfigured, setFilterConfigured] = useState('');
  const [appliedConfigured, setAppliedConfigured] = useState('');
  const [filterOrderBy, setFilterOrderBy] = useState('nama_prodi');
  const [filterOrderDir, setFilterOrderDir] = useState<'asc' | 'desc'>('asc');
  const [appliedOrderBy, setAppliedOrderBy] = useState('nama_prodi');
  const [appliedOrderDir, setAppliedOrderDir] = useState<'asc' | 'desc'>('asc');

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<ProdiTargetFormValues>({
    resolver: zodResolver(prodiTargetSchema),
    defaultValues: {
      prodi_id: '',
      target_scopus: 3,
      target_sinta: 5,
      target_hki: 3,
      target_buku: 2,
      target_dikti: 1,
      target_internal: 3,
      min_capaian_iku: 100,
    },
  });

  const fetchBundleDetail = useCallback(async () => {
    if (!canRead || !bundleId || Number.isNaN(bundleId)) return;
    try {
      setLoading(true);
      setAccessError(null);
      const res = await sippmService.getIku5BundleDetail(bundleId, {
        search: appliedSearch || undefined,
        fakultas_id: appliedFakultasId ? Number(appliedFakultasId) : undefined,
        configured: appliedConfigured || undefined,
        sort_by: appliedOrderBy,
        sort_order: appliedOrderDir,
        per_page: limit,
        page,
      });

      setBundle(res.data || null);
      setRows(Array.isArray(res.items) ? res.items : []);
      if (res.meta) setMeta(res.meta);
      if (Array.isArray(res.available_fakultas)) setAvailableFakultas(res.available_fakultas);
      if (res.scope) setScope(res.scope);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Gagal memuat detail bundle target IKU 5.';
      setAccessError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [
    canRead,
    bundleId,
    appliedSearch,
    appliedFakultasId,
    appliedConfigured,
    appliedOrderBy,
    appliedOrderDir,
    limit,
    page,
  ]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (appliedSearch !== search) {
        setAppliedSearch(search);
        setPage(1);
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [search, appliedSearch]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void fetchBundleDetail();
    }, 0);
    return () => window.clearTimeout(t);
  }, [fetchBundleDetail]);

  const handleOpenTargetModal = (item: Iku5MonitoringProdiRow) => {
    setSelectedProdi(item);
    setValue('prodi_id', String(item.id));
    setValue('target_scopus', item.target_scopus);
    setValue('target_sinta', item.target_sinta);
    setValue('target_hki', item.target_hki);
    setValue('target_buku', item.target_buku);
    setValue('target_dikti', item.target_dikti);
    setValue('target_internal', item.target_internal);
    setValue('min_capaian_iku', item.min_capaian_iku || 100);
    setIsModalOpen(true);
  };

  const onSubmitTarget = async (values: ProdiTargetFormValues) => {
    if (!selectedProdi || !bundle) return;
    try {
      setSubmitting(true);
      await sippmService.storeIku5Standard({
        bundle_id: bundle.id,
        program_studi_id: selectedProdi.id,
        tahun_akademik: bundle.tahun_akademik,
        target_publikasi_scopus: values.target_scopus,
        target_publikasi_sinta: values.target_sinta,
        target_hki_paten: values.target_hki,
        target_buku_isbn: values.target_buku,
        target_hibah_dikti: values.target_dikti,
        target_hibah_internal: values.target_internal,
        min_capaian_iku: values.min_capaian_iku,
      });

      toast.success(`Target "${selectedProdi.nama_prodi}" disimpan.`);
      setIsModalOpen(false);
      await fetchBundleDetail();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Gagal menyimpan target IKU 5 prodi.';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSyncProdiSiakad = async () => {
    if (!bundle) return;
    try {
      setSyncingProdi(true);
      const res = await sippmService.syncIku5BundleProdi(bundle.id);
      toast.success(res.message || 'Sinkronisasi Program Studi SIAKAD selesai.');
      await fetchBundleDetail();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Gagal menyinkronkan Program Studi SIAKAD.';
      toast.error(msg);
    } finally {
      setSyncingProdi(false);
    }
  };

  const handleConfirmPublishToggle = async () => {
    if (!bundle) return;
    try {
      setPublishDialog((prev) => ({ ...prev, loading: true }));
      if (publishDialog.action === 'publish') {
        await sippmService.publishIku5Bundle(bundle.id);
        toast.success('Bundle target IKU 5 berhasil dipublikasikan!');
      } else {
        await sippmService.unpublishIku5Bundle(bundle.id);
        toast.success('Bundle dikembalikan ke status Draft.');
      }
      setPublishDialog({ open: false, action: 'publish', loading: false });
      await fetchBundleDetail();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string; errors?: { bundle?: string[] } } } })?.response?.data
          ?.errors?.bundle?.[0] ||
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Gagal mengubah status publikasi bundle.';
      toast.error(msg);
      setPublishDialog((prev) => ({ ...prev, loading: false }));
    }
  };

  const handleApplyFilter = () => {
    setAppliedSearch(search);
    setAppliedFakultasId(filterFakultasId);
    setAppliedConfigured(filterConfigured);
    setAppliedOrderBy(filterOrderBy);
    setAppliedOrderDir(filterOrderDir);
    setPage(1);
    setShowFilter(false);
  };

  const handleResetFilter = () => {
    setSearch('');
    setAppliedSearch('');
    setFilterFakultasId('');
    setAppliedFakultasId('');
    setFilterConfigured('');
    setAppliedConfigured('');
    setFilterOrderBy('nama_prodi');
    setFilterOrderDir('asc');
    setAppliedOrderBy('nama_prodi');
    setAppliedOrderDir('asc');
    setPage(1);
    setShowFilter(false);
  };

  const handleExportExcel = async () => {
    if (!bundle) {
      toast.error('Data bundle belum siap untuk diekspor');
      return;
    }
    try {
      setExporting(true);
      const exportRows: Iku5MonitoringProdiRow[] = [];
      let curPage = 1;
      let totalPages = 1;

      do {
        const res = await sippmService.getIku5BundleDetail(bundleId, {
          search: appliedSearch || undefined,
          fakultas_id: appliedFakultasId ? Number(appliedFakultasId) : undefined,
          configured: appliedConfigured || undefined,
          sort_by: appliedOrderBy,
          sort_order: appliedOrderDir,
          per_page: 100,
          page: curPage,
        });

        const pageItems = Array.isArray(res.items) ? res.items : [];
        exportRows.push(...pageItems);
        totalPages = Math.max(1, Number(res.meta?.last_page || 1));
        curPage += 1;
      } while (curPage <= totalPages && curPage <= 25);

      if (exportRows.length === 0) {
        toast.error('Tidak ada data Program Studi untuk diekspor');
        return;
      }

      const safeYearTag = bundle.tahun_akademik.replace(/[\\/?*[\]:]+/g, '-');

      await exportSippmExcel(
        `standar_iku5_${safeYearTag}`,
        `IKU 5 ${safeYearTag}`,
        exportRows.map((item, idx) => ({
          No: idx + 1,
          'Kode Prodi': item.kode_prodi,
          'Program Studi': item.nama_prodi,
          Fakultas: item.fakultas,
          'Target Scopus': item.target_scopus,
          'Realisasi Scopus': item.actual_scopus,
          'Target SINTA': item.target_sinta,
          'Realisasi SINTA': item.actual_sinta,
          'Target HKI': item.target_hki,
          'Realisasi HKI': item.actual_hki,
          'Target Buku ISBN': item.target_buku,
          'Realisasi Buku ISBN': item.actual_buku,
          'Target Hibah DIKTI': item.target_dikti,
          'Realisasi Hibah DIKTI': item.actual_dikti,
          'Target Hibah Internal': item.target_internal,
          'Realisasi Hibah Internal': item.actual_internal,
          'Min Capaian (%)': item.min_capaian_iku,
          'Capaian (%)': item.capaian_iku,
          'Status Konfigurasi': item.is_configured ? 'Lengkap' : 'Belum Diatur',
        }))
      );
      toast.success(`Berhasil mengekspor ${exportRows.length} Program Studi.`);
    } catch (err) {
      console.error('Export Target IKU 5 failed:', err);
      toast.error('Gagal mengekspor data Target IKU 5.');
    } finally {
      setExporting(false);
    }
  };

  const fakultasOptions = useMemo(
    () => [
      { value: '', label: 'Semua Fakultas' },
      ...availableFakultas.map((f) => ({ value: String(f.id), label: f.nama })),
    ],
    [availableFakultas]
  );

  const columns: ColumnDef<Iku5MonitoringProdiRow>[] = [
    {
      key: 'nama_prodi',
      label: 'PROGRAM STUDI',
      render: (item) => (
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-bold text-slate-900 text-xs">{item.nama_prodi}</span>
            {item.is_own_prodi && (
              <Badge variant="green" className="text-2xs">
                Prodi Anda
              </Badge>
            )}
          </div>
          <div className="text-2xs text-slate-500">
            {item.kode_prodi} &bull; {item.fakultas} &bull; {item.total_dosen} Dosen
          </div>
        </div>
      ),
    },
    {
      key: 'target_scopus',
      label: 'PUBLIKASI (SCOPUS / SINTA)',
      render: (item) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="purple" className="text-2xs font-mono">
            Scopus: {item.actual_scopus}/{item.target_scopus}
          </Badge>
          <Badge variant="blue" className="text-2xs font-mono">
            SINTA: {item.actual_sinta}/{item.target_sinta}
          </Badge>
        </div>
      ),
    },
    {
      key: 'target_hki',
      label: 'HKI & BUKU ISBN',
      render: (item) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="green" className="text-2xs font-mono">
            HKI: {item.actual_hki}/{item.target_hki}
          </Badge>
          <Badge variant="yellow" className="text-2xs font-mono">
            Buku: {item.actual_buku}/{item.target_buku}
          </Badge>
        </div>
      ),
    },
    {
      key: 'target_dikti',
      label: 'HIBAH (DIKTI / INTERNAL)',
      render: (item) => (
        <div className="space-y-0.5 text-xs">
          <div className="font-semibold text-slate-800">
            DIKTI: {item.actual_dikti}/{item.target_dikti}
          </div>
          <div className="text-2xs text-slate-500">
            Internal: {item.actual_internal}/{item.target_internal}
          </div>
        </div>
      ),
    },
    {
      key: 'is_configured',
      label: 'STATUS TARGET',
      render: (item) => (
        <div className="space-y-0.5">
          {item.is_configured ? (
            <Badge variant="green" className="text-2xs">
              Ditetapkan ({item.min_capaian_iku}%)
            </Badge>
          ) : (
            <Badge variant="yellow" className="text-2xs">
              Belum Diatur
            </Badge>
          )}
          <div className="text-2xs text-slate-500">Capaian: {item.capaian_iku}%</div>
        </div>
      ),
    },
    {
      key: 'aksi',
      label: 'AKSI',
      align: 'right',
      render: (item) => {
        const menuItems = [
          {
            label: 'Monitoring & Kontribusi Dosen',
            icon: <Eye size={14} style={{ color: 'var(--module-primary, #0d9488)' }} />,
            onClick: () =>
              router.push(
                `/sippm/prodi/${item.id}/laporan?tahun_akademik=${encodeURIComponent(
                  bundle?.tahun_akademik || '2025/2026'
                )}&bundle_id=${encodeURIComponent(String(bundle?.id || bundleId))}`
              ),
          },
          ...(canUpdate
            ? [
                {
                  label: item.is_configured ? 'Ubah Target Prodi' : 'Atur Target Prodi',
                  icon: <Edit size={14} className="text-slate-700" />,
                  onClick: () => handleOpenTargetModal(item),
                },
              ]
            : []),
        ];

        return (
          <div className="flex justify-end">
            <DropdownMenu items={menuItems} />
          </div>
        );
      },
    },
  ];

  if (!canRead || accessError) {
    return (
      <div className="space-y-6 animate-fade-in">
        <PageHeader
          title="Detail Bundle Target IKU 5"
          action={
            <Button
              variant="outline"
              icon={<ArrowLeft size={16} />}
              style={{
                borderColor: 'var(--module-primary, #0d9488)',
                color: 'var(--module-primary, #0d9488)',
              }}
              onClick={() => router.push('/sippm/iku5-standards')}
            >
              Kembali
            </Button>
          }
        />
        <div className="card p-6 text-center space-y-2">
          <ShieldAlert size={52} className="mx-auto text-rose-500 opacity-60" />
          <h2 className="text-lg font-bold text-slate-900">Tidak Dapat Membuka Bundle</h2>
          <p className="text-xs text-slate-600">{accessError || 'Anda tidak memiliki hak akses.'}</p>
        </div>
      </div>
    );
  }

  const totalProdi = bundle?.total_prodi_count || 0;
  const configuredProdi = bundle?.configured_prodi_count || 0;
  const isReadyToPublish = totalProdi > 0 && configuredProdi >= totalProdi;
  const pctConfigured = totalProdi > 0 ? Math.round((configuredProdi / totalProdi) * 100) : 0;

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      <PageHeader
        title={bundle ? bundle.nama_bundle : 'Memuat Bundle Target IKU 5...'}
        description={
          bundle
            ? `Tahun Akademik ${bundle.tahun_akademik} • Status: ${
                bundle.status === 'published' ? 'Published (Terbuka ke seluruh Prodi)' : 'Draft (Belum dipublikasikan)'
              }`
            : undefined
        }
        breadcrumbs={[
          { label: 'Portal SSO', href: '/dashboard' },
          { label: 'SIPPM', href: '/sippm' },
          { label: 'Standar IKU 5', href: '/sippm/iku5-standards' },
          { label: bundle?.tahun_akademik || 'Detail' },
        ]}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              icon={<ArrowLeft size={16} />}
              style={{
                borderColor: 'var(--module-primary, #0d9488)',
                color: 'var(--module-primary, #0d9488)',
              }}
              onClick={() => router.push('/sippm/iku5-standards')}
            >
              Kembali
            </Button>
            <Button
              variant="outline"
              icon={<Filter size={16} />}
              style={{
                borderColor: 'var(--module-primary, #0d9488)',
                color: 'var(--module-primary, #0d9488)',
              }}
              onClick={() => setShowFilter(true)}
            >
              Filter
            </Button>
            {canUpdate && bundle && (
              <>
                <Button
                  variant="outline"
                  icon={<FolderSync size={16} />}
                  isLoading={syncingProdi}
                  onClick={handleSyncProdiSiakad}
                >
                  Sinkronkan Prodi SIAKAD
                </Button>
                {bundle.status === 'draft' ? (
                  <Button
                    variant="primary"
                    icon={<Send size={16} />}
                    disabled={!isReadyToPublish}
                    onClick={() => setPublishDialog({ open: true, action: 'publish', loading: false })}
                  >
                    Publish Bundle
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    icon={<ArchiveRestore size={16} />}
                    onClick={() => setPublishDialog({ open: true, action: 'unpublish', loading: false })}
                  >
                    Kembalikan ke Draft
                  </Button>
                )}
              </>
            )}
          </div>
        }
      />

      {/* Status & Completeness Cards */}
      {bundle && (
        <div className="space-y-4">
          {Array.isArray(bundle.periode_akademik_ranges) && bundle.periode_akademik_ranges.length > 0 ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs text-emerald-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <strong>Periode Penarikan Aktif ({bundle.tahun_akademik}):</strong>{' '}
                <span className="font-mono font-semibold">
                  {bundle.periode_akademik_ranges
                    .map((r) => `${r.nama_periode} (${r.tanggal_mulai} s.d. ${r.tanggal_selesai})`)
                    .join(' | ')}
                </span>{' '}
                &mdash; Publikasi, HKI, paten, buku, dan hibah disaring ketat berdasarkan rentang tanggal ini agar tidak terhitung ganda.
              </div>
              {canUpdate && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => router.push('/sippm/master/periode-akademik')}
                >
                  Atur Periode
                </Button>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <strong>Rentang tanggal khusus untuk TA {bundle.tahun_akademik} belum diatur.</strong> Saat ini sistem memakai penyaringan tahun kalender (kecuali tanggal yang sudah dikunci oleh periode akademik lain).
              </div>
              {canUpdate && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => router.push('/sippm/master/periode-akademik')}
                >
                  Atur Periode Akademik
                </Button>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div
            className="card p-4 border-l-4 bg-white shadow-xs"
            style={{ borderLeftColor: 'var(--module-primary, #0d9488)' }}
          >
            <div className="text-2xs font-bold uppercase tracking-wider text-slate-500">Kelengkapan Target Prodi</div>
            <div className="text-2xl font-black text-slate-900 mt-1 flex items-center gap-2">
              <Building2 size={20} style={{ color: 'var(--module-primary, #0d9488)' }} />
              {configuredProdi} / {totalProdi} Prodi
            </div>
            <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden mt-2">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${pctConfigured}%`,
                  backgroundColor: isReadyToPublish ? '#10b981' : 'var(--module-primary, #0d9488)',
                }}
              />
            </div>
          </div>

          <div className="card p-4 border-l-4 border-l-emerald-600 bg-white shadow-xs">
            <div className="text-2xs font-bold uppercase tracking-wider text-slate-500">Status Publikasi</div>
            <div className="text-xl font-black text-slate-900 mt-1 flex items-center gap-2">
              <CheckCircle2
                size={20}
                className={bundle.status === 'published' ? 'text-emerald-600' : 'text-amber-500'}
              />
              {bundle.status === 'published' ? 'Published' : 'Draft'}
            </div>
            <div className="text-2xs text-slate-500 mt-1">
              {bundle.status === 'published'
                ? 'Target terlihat (read-only) oleh semua Prodi'
                : isReadyToPublish
                  ? 'Semua prodi lengkap — siap dipublikasikan'
                  : `Masih ada ${Math.max(0, totalProdi - configuredProdi)} prodi belum diatur`}
            </div>
          </div>

          <div className="card p-4 border-l-4 border-l-sky-600 bg-white shadow-xs">
            <div className="text-2xs font-bold uppercase tracking-wider text-slate-500">
              {scope === 'prodi' ? 'Perbandingan Lintas Prodi' : 'Standar Realisasi'}
            </div>
            <div className="text-xl font-black text-slate-900 mt-1 flex items-center gap-2">
              <Award size={20} className="text-sky-600" />
              {rows.length} Program Studi
            </div>
            <div className="text-2xs text-slate-500 mt-1">
              Realisasi dihitung live dari luaran terverifikasi LPPM
            </div>
          </div>
        </div>
        </div>
      )}

      <DataTable
        columns={columns}
        data={rows}
        isLoading={loading}
        meta={meta}
        onPageChange={(newPage) => setPage(newPage)}
        onLimitChange={(newLimit) => {
          setLimit(newLimit);
          setPage(1);
        }}
        emptyMessage="Belum ada Program Studi di dalam bundle ini."
      />

      {/* Filter Drawer */}
      <Drawer
        open={showFilter}
        onClose={() => setShowFilter(false)}
        title="Filter Daftar Prodi dalam Bundle"
        footer={
          <div className="flex justify-between gap-3">
            <Button variant="outline" icon={<RotateCcw size={16} />} onClick={handleResetFilter}>
              Reset
            </Button>
            <Button onClick={handleApplyFilter}>Terapkan Filter</Button>
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <Input
            label="Cari Program Studi / Fakultas"
            placeholder="Ketik nama prodi, kode, atau fakultas..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <Select
            label="Fakultas / Unit Induk"
            value={filterFakultasId}
            onChange={(val) => setFilterFakultasId(String(val))}
            options={fakultasOptions}
          />

          <Select
            label="Kelengkapan Pengisian"
            value={filterConfigured}
            onChange={(val) => setFilterConfigured(String(val))}
            options={[
              { value: '', label: 'Semua' },
              { value: 'configured', label: 'Sudah Diatur' },
              { value: 'unconfigured', label: 'Belum Diatur' },
            ]}
          />

          <hr className="border-t border-slate-200 my-2" />

          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Urut Berdasarkan"
              value={filterOrderBy}
              onChange={(val) => setFilterOrderBy(String(val))}
              options={[
                { value: 'nama_prodi', label: 'Nama Prodi' },
                { value: 'fakultas', label: 'Fakultas' },
                { value: 'is_configured', label: 'Status Kelengkapan' },
                { value: 'target_scopus', label: 'Target Scopus' },
                { value: 'target_sinta', label: 'Target SINTA' },
                { value: 'target_hki', label: 'Target HKI' },
                { value: 'capaian_iku', label: 'Capaian (%)' },
              ]}
            />
            <Select
              label="Arah"
              value={filterOrderDir}
              onChange={(val) => setFilterOrderDir(val as 'asc' | 'desc')}
              options={[
                { value: 'asc', label: 'A - Z' },
                { value: 'desc', label: 'Z - A' },
              ]}
            />
          </div>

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
                borderColor: 'var(--module-primary)',
                color: 'var(--module-primary)',
              }}
            >
              Export Excel
            </Button>
          </div>
        </div>
      </Drawer>

      {/* Modal Atur Target Prodi */}
      <Modal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Atur Target Program Studi dalam Bundle"
        size="lg"
      >
        {selectedProdi && bundle && (
          <div className="space-y-4">
            <div
              className="p-3 rounded-xl border text-xs space-y-0.5"
              style={{
                backgroundColor: 'var(--module-primary-subtle, rgba(13,148,136,0.08))',
                borderColor: 'var(--module-primary, #0d9488)',
                color: 'var(--text-primary)',
              }}
            >
              <div className="font-bold text-sm">{selectedProdi.nama_prodi}</div>
              <div className="text-2xs text-slate-600">
                {selectedProdi.kode_prodi} &bull; {selectedProdi.fakultas} &bull; {bundle.nama_bundle}
              </div>
            </div>

            <form onSubmit={handleSubmit(onSubmitTarget)} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  label="Target Artikel Scopus / WoS"
                  type="number"
                  error={errors.target_scopus?.message}
                  {...register('target_scopus', { valueAsNumber: true })}
                />

                <Input
                  label="Target Artikel SINTA"
                  type="number"
                  error={errors.target_sinta?.message}
                  {...register('target_sinta', { valueAsNumber: true })}
                />

                <Input
                  label="Target HKI & Paten"
                  type="number"
                  error={errors.target_hki?.message}
                  {...register('target_hki', { valueAsNumber: true })}
                />

                <Input
                  label="Target Buku Ber-ISBN"
                  type="number"
                  error={errors.target_buku?.message}
                  {...register('target_buku', { valueAsNumber: true })}
                />

                <Input
                  label="Target Hibah DIKTI"
                  type="number"
                  error={errors.target_dikti?.message}
                  {...register('target_dikti', { valueAsNumber: true })}
                />

                <Input
                  label="Target Hibah Internal"
                  type="number"
                  error={errors.target_internal?.message}
                  {...register('target_internal', { valueAsNumber: true })}
                />

                <div className="md:col-span-2">
                  <Input
                    label="Minimal Capaian IKU (%)"
                    type="number"
                    error={errors.min_capaian_iku?.message}
                    {...register('min_capaian_iku', { valueAsNumber: true })}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-2xs text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <Globe size={13} /> Prodi otomatis ditandai lengkap setelah target disimpan.
                </span>
                <div className="flex gap-2">
                  <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>
                    Batal
                  </Button>
                  <Button type="submit" variant="primary" isLoading={submitting}>
                    Simpan Target Prodi
                  </Button>
                </div>
              </div>
            </form>
          </div>
        )}
      </Modal>

      {/* Confirm Publish / Unpublish */}
      <ConfirmDialog
        isOpen={publishDialog.open}
        onClose={() => setPublishDialog({ open: false, action: 'publish', loading: false })}
        onConfirm={handleConfirmPublishToggle}
        isLoading={publishDialog.loading}
        title={publishDialog.action === 'publish' ? 'Publish Bundle Target IKU 5' : 'Kembalikan ke Draft'}
        message={
          publishDialog.action === 'publish' ? (
            <span>
              Publikasikan <strong>{bundle?.nama_bundle}</strong> ke halaman Standar IKU 5 &amp; Monitoring seluruh Program Studi?
            </span>
          ) : (
            <span>
              Kembalikan <strong>{bundle?.nama_bundle}</strong> ke status Draft? Selama berstatus Draft, bundle tidak tampil ke Admin Prodi.
            </span>
          )
        }
        confirmText={publishDialog.action === 'publish' ? 'Publish Bundle' : 'Kembalikan ke Draft'}
        cancelText="Batal"
        variant={publishDialog.action === 'publish' ? 'primary' : 'warning'}
      />
    </div>
  );
}
