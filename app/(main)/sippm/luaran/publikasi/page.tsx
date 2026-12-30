'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  BookOpen,
  Plus,
  Search,
  CheckCircle2,
  XCircle,
  ExternalLink,
  Award,
  FileText,
  Filter,
  RotateCcw,
  Eye,
  Pencil,
  Trash2,
  Check,
  CheckCheck,
  X,
  CloudDownload,
  ShieldAlert,
  FileSpreadsheet,
} from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { AsyncSelect } from '@/components/ui/AsyncSelect';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Drawer } from '@/components/ui/Drawer';
import { DataTable, ColumnDef } from '@/components/ui/DataTable';
import { Badge } from '@/components/ui/Badge';
import { DropdownMenu } from '@/components/ui/DropdownMenu';
import { LuaranBulkActionBar, LuaranBulkVerifyModal } from '@/components/sippm/LuaranBulkVerifyControls';
import { SisterLuaranSyncModal } from '@/components/sippm/SisterLuaranSyncModal';
import { SdgBadgeList } from '@/components/sippm/SdgGoalPicker';
import { SDG_CATALOG } from '@/lib/sippm-sdg-constants';
import { useAuth } from '@/hooks/useAuth';
import { sippmService } from '@/services/sippm.service';
import { formatDate } from '@/lib/utils';
import { fetchAllPaginated, exportSippmExcel } from '@/lib/sippm/export';
import type { PublikasiIlmiah, StatusVerifikasiLuaran } from '@/types/sippm.types';
import type { PaginationMeta } from '@/types/api.types';
import toast from 'react-hot-toast';

const publikasiSchema = z.object({
  judul_artikel: z.string().min(5, 'Judul artikel minimal 5 karakter'),
  nama_jurnal: z.string().min(3, 'Nama jurnal / prosiding wajib diisi'),
  jenis_publikasi: z.enum([
    'jurnal_internasional_bereputasi',
    'jurnal_nasional_terakreditasi',
    'prosiding_internasional',
    'prosiding_nasional',
    'jurnal_non_akreditasi',
  ] as const),
  indexing: z.enum([
    'scopus_q1',
    'scopus_q2',
    'scopus_q3',
    'scopus_q4',
    'sinta_1',
    'sinta_2',
    'sinta_3',
    'sinta_4',
    'sinta_5',
    'sinta_6',
    'wos',
    'lainnya',
  ] as const),
  volume_issue_tahun: z.string().min(1, 'Volume / Issue / Tahun wajib diisi'),
  tgl_terbit: z.string().optional(),
  doi: z.string().optional(),
});

type PublikasiFormValues = z.infer<typeof publikasiSchema>;

export default function PublikasiRegistryPage() {
  const router = useRouter();
  const { user, isAdmin, isSuperAdmin, hasRole, hasPermission } = useAuth();
  const canRead = hasPermission('sippm.luaran.read');
  const canCreate = hasPermission('sippm.luaran.create');
  const canVerify = hasPermission('sippm.luaran.verify');
  const canPullSister = canCreate;
  const canSyncAllSister =
    isAdmin || isSuperAdmin || hasRole('admin_lppm') || canVerify;
  const ownPegawaiId = user?.pegawai?.id ? Number(user.pegawai.id) : null;
  const canManageItem = (item: PublikasiIlmiah) =>
    canSyncAllSister || (canCreate && ownPegawaiId !== null && Number(item.pegawai_id) === ownPegawaiId);
  const [publikasiList, setPublikasiList] = useState<PublikasiIlmiah[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<PublikasiIlmiah | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [bulkVerifyModal, setBulkVerifyModal] = useState<{ open: boolean; status: 'verified' | 'rejected' }>({
    open: false,
    status: 'verified',
  });

  // Pagination Meta State
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [meta, setMeta] = useState<PaginationMeta>({
    current_page: 1,
    per_page: 10,
    total: 0,
    last_page: 1,
    from: 0,
    to: 0,
  });

  // Filter & Search State
  const [showFilter, setShowFilter] = useState(false);
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [filterIndexing, setFilterIndexing] = useState('');
  const [appliedIndexing, setAppliedIndexing] = useState('');
  const [filterJenisPublikasi, setFilterJenisPublikasi] = useState('');
  const [appliedJenisPublikasi, setAppliedJenisPublikasi] = useState('');
  const [filterVerified, setFilterVerified] = useState('');
  const [appliedVerified, setAppliedVerified] = useState('');
  const [filterSumber, setFilterSumber] = useState('');
  const [appliedSumber, setAppliedSumber] = useState('');
  const [filterTahun, setFilterTahun] = useState('');
  const [appliedTahun, setAppliedTahun] = useState('');
  const [filterSdgGoal, setFilterSdgGoal] = useState('');
  const [appliedSdgGoal, setAppliedSdgGoal] = useState('');
  const [filterDosenId, setFilterDosenId] = useState('');
  const [selectedDosenOption, setSelectedDosenOption] = useState<any>(null);
  const [appliedDosenId, setAppliedDosenId] = useState('');
  const [filterOrderBy, setFilterOrderBy] = useState('created_at');
  const [filterOrderDir, setFilterOrderDir] = useState('desc');
  const [appliedOrderBy, setAppliedOrderBy] = useState('created_at');
  const [appliedOrderDir, setAppliedOrderDir] = useState('desc');
  const [exporting, setExporting] = useState(false);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSisterModalOpen, setIsSisterModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [createDosenOption, setCreateDosenOption] = useState<{ value: string; label: string } | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<PublikasiFormValues>({
    resolver: zodResolver(publikasiSchema) as any,
    defaultValues: {
      judul_artikel: '',
      nama_jurnal: '',
      jenis_publikasi: 'jurnal_internasional_bereputasi',
      indexing: 'scopus_q1',
      volume_issue_tahun: '',
      tgl_terbit: '',
      doi: '',
    },
  });

  const selectedJenisPublikasi = watch('jenis_publikasi');
  const selectedIndexing = watch('indexing');

  const buildFilterParams = useCallback(() => ({
    search: appliedSearch || undefined,
    indexing: appliedIndexing || undefined,
    jenis_publikasi: appliedJenisPublikasi || undefined,
    is_verified_lppm: appliedVerified || undefined,
    sumber_sinkronisasi: appliedSumber || undefined,
    tahun: appliedTahun || undefined,
    sdg_goal: appliedSdgGoal ? Number(appliedSdgGoal) : undefined,
    pegawai_id: canSyncAllSister && appliedDosenId ? appliedDosenId : undefined,
    sort_by: appliedOrderBy,
    sort_order: appliedOrderDir,
  }), [appliedSearch, appliedIndexing, appliedJenisPublikasi, appliedVerified, appliedSumber, appliedTahun, appliedSdgGoal, canSyncAllSister, appliedDosenId, appliedOrderBy, appliedOrderDir]);

  const loadDosenOptions = useCallback(async (q: string) => {
    try {
      const res = await sippmService.getDosenReference(q || undefined);
      const list = Array.isArray(res.data) ? res.data : [];
      return list.map((d: any) => ({
        value: String(d.id),
        label: `${d.nama_lengkap}${d.nidn ? ` (${d.nidn})` : ''}`,
      }));
    } catch {
      return [];
    }
  }, []);

  const fetchPublikasi = useCallback(async () => {
    if (!canRead) return;
    try {
      setLoading(true);
      const res = await sippmService.indexPublikasi({
        page,
        per_page: limit,
        ...buildFilterParams(),
      });
      const payload = res?.data as
        | PublikasiIlmiah[]
        | {
            items?: PublikasiIlmiah[];
            data?: PublikasiIlmiah[];
            current_page?: number;
            per_page?: number;
            total?: number;
            last_page?: number;
            from?: number;
            to?: number;
          }
        | undefined;
      const list = Array.isArray(payload)
        ? payload
        : payload?.items || payload?.data || [];

      setPublikasiList(list);

      if (!Array.isArray(payload) && typeof payload?.total === 'number') {
        setMeta({
          current_page: payload.current_page ?? page,
          per_page: payload.per_page ?? limit,
          total: payload.total,
          last_page: payload.last_page ?? 1,
          from: payload.from ?? 0,
          to: payload.to ?? 0,
        });
      } else {
        setMeta({
          current_page: page,
          per_page: limit,
          total: list.length,
          last_page: Math.ceil(list.length / limit) || 1,
          from: list.length > 0 ? (page - 1) * limit + 1 : 0,
          to: Math.min(page * limit, list.length),
        });
      }
    } catch (err) {
      console.error('Failed to fetch publikasi list', err);
      toast.error('Gagal memuat daftar publikasi ilmiah');
      setPublikasiList([]);
    } finally {
      setLoading(false);
    }
  }, [canRead, page, limit, buildFilterParams]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setAppliedSearch(search);
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    fetchPublikasi();
  }, [fetchPublikasi]);

  // Apply Filter Handler
  const handleApplyFilter = () => {
    setAppliedSearch(search);
    setAppliedIndexing(filterIndexing);
    setAppliedJenisPublikasi(filterJenisPublikasi);
    setAppliedVerified(filterVerified);
    setAppliedSumber(filterSumber);
    setAppliedTahun(filterTahun);
    setAppliedSdgGoal(filterSdgGoal);
    setAppliedDosenId(filterDosenId);
    setAppliedOrderBy(filterOrderBy);
    setAppliedOrderDir(filterOrderDir);
    setPage(1);
    setShowFilter(false);
  };

  // Reset Filter Handler
  const handleResetFilter = () => {
    setSearch('');
    setAppliedSearch('');
    setFilterIndexing('');
    setAppliedIndexing('');
    setFilterJenisPublikasi('');
    setAppliedJenisPublikasi('');
    setFilterVerified('');
    setAppliedVerified('');
    setFilterSumber('');
    setAppliedSumber('');
    setFilterTahun('');
    setAppliedTahun('');
    setFilterSdgGoal('');
    setAppliedSdgGoal('');
    setFilterDosenId('');
    setSelectedDosenOption(null);
    setAppliedDosenId('');
    setFilterOrderBy('created_at');
    setFilterOrderDir('desc');
    setAppliedOrderBy('created_at');
    setAppliedOrderDir('desc');
    setPage(1);
    setShowFilter(false);
  };

  const handleExportExcel = async () => {
    try {
      setExporting(true);
      const data = await fetchAllPaginated<PublikasiIlmiah>(
        sippmService.indexPublikasi,
        buildFilterParams()
      );
      if (data.length === 0) {
        toast.error('Tidak ada data publikasi ilmiah untuk diekspor');
        return;
      }
      await exportSippmExcel(
        'portofolio_publikasi_sippm',
        'Publikasi Ilmiah',
        data.map((p: any, idx: number) => ({
          No: idx + 1,
          'Judul Artikel': p.judul_artikel,
          Penulis: p.pegawai?.nama_lengkap || '-',
          'Nama Jurnal / Prosiding': p.nama_jurnal_prosiding || p.nama_jurnal || '-',
          'Jenis Publikasi': p.jenis_publikasi || '-',
          Indeksasi: p.indexing || 'lainnya',
          'Volume / Issue / Tahun': p.volume_issue_tahun || '-',
          DOI: p.doi || '-',
          Publisher: p.publisher || '-',
          Sitasi: Number(p.citation_count ?? 0),
          'Sumber Data': p.sumber_sinkronisasi || 'manual',
          'Status Verifikasi LPPM': p.is_verified_lppm ? 'Terverifikasi' : 'Menunggu',
        }))
      );
      toast.success(`Berhasil mengekspor ${data.length} publikasi ilmiah ke Excel`);
    } catch {
      toast.error('Gagal mengekspor data publikasi ilmiah');
    } finally {
      setExporting(false);
    }
  };

  const onSubmit = async (data: PublikasiFormValues) => {
    const resolvedPegawaiId = createDosenOption ? Number(createDosenOption.value) : ownPegawaiId;
    if (!resolvedPegawaiId) {
      toast.error('Silakan pilih Dosen / Penulis pemilik publikasi terlebih dahulu.');
      return;
    }

    try {
      setSubmitting(true);
      await sippmService.storePublikasi({
        pegawai_id: resolvedPegawaiId,
        judul_artikel: data.judul_artikel,
        nama_jurnal: data.nama_jurnal,
        nama_jurnal_prosiding: data.nama_jurnal,
        jenis_publikasi: data.jenis_publikasi,
        indexing: data.indexing,
        volume_issue_tahun: data.volume_issue_tahun,
        tgl_terbit: data.tgl_terbit || undefined,
        doi: data.doi || undefined,
        url_artikel: data.doi ? (data.doi.startsWith('http') ? data.doi : `https://doi.org/${data.doi}`) : undefined,
      } as any);
      toast.success('Publikasi ilmiah baru berhasil didaftarkan!');
      setIsModalOpen(false);
      setCreateDosenOption(null);
      reset();
      fetchPublikasi();
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Gagal mendaftarkan publikasi ilmiah';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerify = async (id: number, status: 'verified' | 'rejected') => {
    try {
      await sippmService.verifyPublikasi(id, status);
      toast.success(`Publikasi berhasil ${status === 'verified' ? 'disetujui' : 'ditolak'}`);
      fetchPublikasi();
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Gagal memverifikasi publikasi';
      toast.error(msg);
    }
  };

  const selectedIds = selectedKeys
    .map((key) => Number(key))
    .filter((id) => !Number.isNaN(id) && id > 0);

  const openBulkVerify = (status: 'verified' | 'rejected' = 'verified') => {
    if (selectedIds.length === 0) {
      toast('Centang minimal 1 publikasi pada tabel untuk verifikasi massal.');
      return;
    }
    setBulkVerifyModal({ open: true, status });
  };

  const handleBulkVerifySubmit = async (status: 'verified' | 'rejected', catatan?: string) => {
    if (selectedIds.length === 0) return;
    try {
      const res = await sippmService.bulkVerifyPublikasi(selectedIds, status, catatan);
      const count = res?.data?.updated_count ?? selectedIds.length;
      toast.success(
        `${count} publikasi berhasil ${status === 'verified' ? 'diverifikasi' : 'ditolak'} secara massal`
      );
      setBulkVerifyModal({ open: false, status: 'verified' });
      setSelectedKeys([]);
      fetchPublikasi();
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { message?: string } } };
      toast.error(apiErr.response?.data?.message || 'Gagal memproses verifikasi massal publikasi');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await sippmService.deletePublikasi(deleteTarget.id);
      toast.success('Publikasi ilmiah berhasil dihapus');
      setDeleteTarget(null);
      fetchPublikasi();
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { message?: string } } };
      const msg = apiErr.response?.data?.message || 'Gagal menghapus publikasi ilmiah';
      toast.error(msg);
    } finally {
      setDeleting(false);
    }
  };

  const safeList = Array.isArray(publikasiList) ? publikasiList : [];

  // DataTable Column Definitions
  const columns: ColumnDef<PublikasiIlmiah>[] = [
    {
      key: 'judul_artikel',
      label: 'Judul Artikel & Nama Jurnal',
      render: (item: PublikasiIlmiah) => {
        const namaJurnal = item.nama_jurnal_prosiding || item.nama_jurnal || 'Jurnal / Prosiding Kampus';
        const authorName = item.pegawai?.nama_lengkap;
        return (
          <div className="space-y-0.5">
            <div className="font-bold text-slate-900 text-xs line-clamp-1">{item.judul_artikel}</div>
            <div className="text-2xs text-purple-700 font-medium flex flex-wrap items-center gap-1.5">
              <span>{namaJurnal}</span>
              {authorName && <span className="text-slate-500">· {authorName}</span>}
              {item.sumber_sinkronisasi === 'sister' && (
                <Badge variant="info" className="text-2xs font-mono">SISTER</Badge>
              )}
            </div>
            {Array.isArray(item.sdg_goals) && item.sdg_goals.length > 0 && (
              <div className="pt-0.5">
                <SdgBadgeList goals={item.sdg_goals} compact />
              </div>
            )}
          </div>
        );
      },
    },
    {
      key: 'kategori',
      label: 'Kategori Indeks',
      render: (item: PublikasiIlmiah) => {
        const indexingBadge = (item.indexing || item.jenis_publikasi || item.kategori_publikasi || 'scopus').replace(/_/g, ' ');
        return (
          <Badge variant="purple" className="font-mono uppercase text-2xs">
            {indexingBadge}
          </Badge>
        );
      },
    },
    {
      key: 'tgl_terbit',
      label: 'Tanggal',
      render: (item: PublikasiIlmiah) => {
        const rawDate = item.tgl_terbit ? String(item.tgl_terbit).trim() : '';
        const normalizedDate = /^\d{4}-\d{2}-\d{2}/.test(rawDate) ? rawDate.slice(0, 10) : rawDate;
        const displayTanggal = normalizedDate
          ? formatDate(normalizedDate, { day: '2-digit', month: 'short', year: 'numeric' })
          : '-';
        return (
          <span className={displayTanggal === '-' ? 'text-xs text-slate-400 font-mono' : 'font-medium text-slate-700 text-xs whitespace-nowrap'}>
            {displayTanggal}
          </span>
        );
      },
    },
    {
      key: 'doi_url',
      label: 'DOI / Link',
      render: (item: PublikasiIlmiah) => {
        const linkUrl = item.url_artikel || item.doi_url || (item.doi ? `https://doi.org/${item.doi}` : null);
        return linkUrl ? (
          <a
            href={linkUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-primary-700 hover:underline inline-flex items-center gap-1 font-mono"
          >
            <ExternalLink size={12} /> Link DOI
          </a>
        ) : (
          <span className="text-xs text-slate-400 font-mono">-</span>
        );
      },
    },
    {
      key: 'status',
      label: 'Status Verifikasi',
      render: (item: PublikasiIlmiah) => {
        const isVerified = item.is_verified_lppm || item.status_verifikasi === 'verified';
        const isRejected = item.status_verifikasi === 'rejected';

        if (isVerified) {
          return (
            <Badge variant="green" className="font-bold text-2xs inline-flex items-center gap-1">
              <CheckCircle2 size={12} /> Terverifikasi LPPM
            </Badge>
          );
        }
        if (isRejected) {
          return (
            <Badge variant="rose" className="font-bold text-2xs inline-flex items-center gap-1">
              <XCircle size={12} /> Ditolak
            </Badge>
          );
        }
        return (
          <Badge variant="amber" className="font-bold text-2xs">
            Menunggu Verifikasi
          </Badge>
        );
      },
    },
    {
      key: 'aksi',
      label: 'Aksi',
      align: 'right',
      render: (item: PublikasiIlmiah) => {
        const statusVerifikasi = item.status_verifikasi || (item.is_verified_lppm ? 'verified' : 'pending');
        const isPendingSister = item.sumber_sinkronisasi === 'sister' && statusVerifikasi === 'pending';
        const allowModify = canManageItem(item);

        const menuItems = isPendingSister
          ? [
              canVerify
                ? {
                    label: 'Verifikasi Luaran',
                    icon: <CheckCircle2 size={14} />,
                    onClick: () => router.push(`/sippm/luaran/publikasi/${item.id}`),
                  }
                : {
                    label: 'Lihat',
                    icon: <Eye size={14} />,
                    onClick: () => router.push(`/sippm/luaran/publikasi/${item.id}`),
                  },
            ]
          : [
              {
                label: 'Lihat',
                icon: <Eye size={14} />,
                onClick: () => router.push(`/sippm/luaran/publikasi/${item.id}`),
              },
              ...(allowModify
                ? [
                    {
                      label: 'Ubah',
                      icon: <Pencil size={14} />,
                      onClick: () => router.push(`/sippm/luaran/publikasi/${item.id}/edit`),
                    },
                    {
                      label: 'Hapus',
                      icon: <Trash2 size={14} />,
                      variant: 'danger' as const,
                      onClick: () => setDeleteTarget(item),
                    },
                  ]
                : []),
              ...(item.url_artikel || item.doi_url
                ? [
                    {
                      label: 'Buka Link DOI Artikel',
                      icon: <ExternalLink size={14} />,
                      onClick: () => {
                        window.open(item.url_artikel || item.doi_url, '_blank');
                      },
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

  if (!canRead) {
    return (
      <div className="animate-fade-in space-y-6 w-full">
        <PageHeader
          title="Registry & Portofolio Publikasi Ilmiah"
          description="Pendataan luaran artikel ilmiah terindeks Scopus, WoS, Sinta, serta verifikasi LPPM."
        />
        <div className="card p-6 text-center">
          <ShieldAlert size={56} className="mx-auto mb-4 opacity-40 text-rose-500" />
          <h2 className="text-xl font-bold mb-2">Akses Ditolak / Dibatasi</h2>
          <p className="max-w-[500px] mx-auto opacity-70">
            Peran Anda saat ini tidak memiliki permission untuk melihat portofolio publikasi ilmiah SIPPM.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page Header (Atomic Standard) */}
      <PageHeader
        title="Registry & Portofolio Publikasi Ilmiah"
        description="Pendataan luaran artikel ilmiah terindeks Scopus, WoS, Sinta, serta verifikasi legal LPPM Kampus."
        breadcrumbs={[
          { label: 'Portal SSO', href: '/dashboard' },
          { label: 'SIPPM', href: '/sippm' },
          { label: 'Publikasi Ilmiah' },
        ]}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {canPullSister && (
              <Button
                variant="outline"
                icon={<CloudDownload size={16} />}
                onClick={() => setIsSisterModalOpen(true)}
              >
                Tarik SISTER
              </Button>
            )}
            {canVerify && (
              <Button
                variant="outline"
                icon={<CheckCheck size={16} />}
                onClick={() => openBulkVerify('verified')}
                className="border-emerald-300 text-emerald-700 hover:bg-emerald-50"
              >
                {selectedIds.length > 0 ? `Verifikasi Massal (${selectedIds.length})` : 'Verifikasi Massal'}
              </Button>
            )}
            <Button
              variant="outline"
              icon={<Filter size={16} />}
              style={{ borderColor: 'var(--module-primary, #0d9488)', color: 'var(--module-primary, #0d9488)' }}
              onClick={() => setShowFilter(true)}
            >
              Filter
            </Button>
            {canCreate && (
              <Button
                variant="primary"
                icon={<Plus size={16} />}
                onClick={() => setIsModalOpen(true)}
              >
                Registrasi Publikasi Baru
              </Button>
            )}
          </div>
        }
      />

      {canVerify && (
        <LuaranBulkActionBar
          selectedCount={selectedIds.length}
          itemLabel="publikasi ilmiah"
          onClear={() => setSelectedKeys([])}
          onApproveClick={() => openBulkVerify('verified')}
          onRejectClick={() => openBulkVerify('rejected')}
        />
      )}

      {/* DataTable Component */}
      <DataTable
        columns={columns}
        data={safeList}
        isLoading={loading}
        meta={meta}
        selectable={canVerify}
        selectedKeys={selectedKeys}
        onSelectionChange={setSelectedKeys}
        onPageChange={(newPage) => {
          setSelectedKeys([]);
          setPage(newPage);
        }}
        onLimitChange={(newLimit) => {
          setSelectedKeys([]);
          setLimit(newLimit);
          setPage(1);
        }}
      />

      {/* FILTER DRAWER SLIDE RIGHT-TO-LEFT */}
      <Drawer
        open={showFilter}
        onClose={() => setShowFilter(false)}
        title="Filter & Pengurutan Publikasi Ilmiah"
        footer={
          <div className="flex justify-between gap-3">
            <Button
              variant="outline"
              icon={<RotateCcw size={16} />}
              onClick={handleResetFilter}
            >
              Reset
            </Button>
            <Button onClick={handleApplyFilter}>
              Terapkan Filter
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <Input
            label="Cari Judul Artikel / Jurnal / DOI / Penulis"
            placeholder="Ketik judul artikel, jurnal, DOI, atau nama dosen..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          {canSyncAllSister && (
            <AsyncSelect
              label="Dosen / Penulis"
              placeholder="Semua Dosen..."
              isClearable
              loadOptions={loadDosenOptions}
              value={selectedDosenOption}
              onChange={(opt: any) => {
                setSelectedDosenOption(opt);
                setFilterDosenId(opt ? String(opt.value) : '');
              }}
            />
          )}

          <Select
            label="Kategori Indeks"
            value={filterIndexing}
            onChange={(val) => setFilterIndexing(val)}
            options={[
              { value: '', label: 'Semua Indeks' },
              { value: 'scopus_q1', label: 'Scopus Q1' },
              { value: 'scopus_q2', label: 'Scopus Q2' },
              { value: 'scopus_q3', label: 'Scopus Q3' },
              { value: 'scopus_q4', label: 'Scopus Q4' },
              { value: 'sinta_1', label: 'SINTA 1' },
              { value: 'sinta_2', label: 'SINTA 2' },
              { value: 'sinta_3', label: 'SINTA 3' },
              { value: 'sinta_4', label: 'SINTA 4' },
              { value: 'sinta_5', label: 'SINTA 5' },
              { value: 'sinta_6', label: 'SINTA 6' },
              { value: 'wos', label: 'Web of Science (WoS)' },
              { value: 'lainnya', label: 'Lainnya' },
            ]}
          />

          <Select
            label="Jenis Publikasi"
            value={filterJenisPublikasi}
            onChange={(val) => setFilterJenisPublikasi(val)}
            options={[
              { value: '', label: 'Semua Jenis Publikasi' },
              { value: 'jurnal_internasional_bereputasi', label: 'Jurnal Internasional Bereputasi' },
              { value: 'jurnal_nasional_terakreditasi', label: 'Jurnal Nasional Terakreditasi' },
              { value: 'prosiding_internasional', label: 'Prosiding Internasional' },
              { value: 'prosiding_nasional', label: 'Prosiding Nasional' },
              { value: 'jurnal_non_akreditasi', label: 'Jurnal Non-Akreditasi' },
            ]}
          />

          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Status Verifikasi LPPM"
              value={filterVerified}
              onChange={(val) => setFilterVerified(val)}
              options={[
                { value: '', label: 'Semua Status' },
                { value: 'verified', label: 'Disetujui / Terverifikasi' },
                { value: 'pending', label: 'Menunggu Verifikasi' },
                { value: 'rejected', label: 'Ditolak' },
              ]}
            />

            <Select
              label="Sumber Data"
              value={filterSumber}
              onChange={(val) => setFilterSumber(val)}
              options={[
                { value: '', label: 'Semua Sumber' },
                { value: 'sister', label: 'Sinkronisasi SISTER' },
                { value: 'scopus', label: 'API Scopus' },
                { value: 'sinta', label: 'API SINTA' },
                { value: 'doi', label: 'Import DOI' },
                { value: 'manual', label: 'Input Manual' },
              ]}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Tahun Terbit"
              placeholder="Contoh: 2025 atau 2026"
              value={filterTahun}
              onChange={(e) => setFilterTahun(e.target.value)}
            />

            <Select
              label="Kontribusi SDGs (1–17)"
              value={filterSdgGoal}
              onChange={(val) => setFilterSdgGoal(val)}
              options={[
                { value: '', label: 'Semua SDGs' },
                ...SDG_CATALOG.map((sdg) => ({
                  value: String(sdg.number),
                  label: `${sdg.code} - ${sdg.name}`,
                })),
              ]}
            />
          </div>

          <hr className="border-t border-slate-200 my-2" />

          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Urut Berdasarkan"
              value={filterOrderBy}
              onChange={(val) => setFilterOrderBy(val)}
              options={[
                { value: 'created_at', label: 'Tanggal Input' },
                { value: 'judul_artikel', label: 'Judul Artikel' },
                { value: 'nama_jurnal_prosiding', label: 'Nama Jurnal' },
                { value: 'indexing', label: 'Kategori Indeks' },
                { value: 'jenis_publikasi', label: 'Jenis Publikasi' },
                { value: 'is_verified_lppm', label: 'Status Verifikasi' },
                { value: 'synced_at', label: 'Waktu Sync SISTER' },
                { value: 'id', label: 'ID Publikasi' },
              ]}
            />
            <Select
              label="Arah"
              value={filterOrderDir}
              onChange={(val) => setFilterOrderDir(val)}
              options={[
                { value: 'desc', label: 'Z - A (Terbaru)' },
                { value: 'asc', label: 'A - Z (Terlama)' },
              ]}
            />
          </div>

          <div className="pt-2 border-t border-slate-200 space-y-2">
            <Button
              variant="outline"
              className="w-full"
              icon={<FileSpreadsheet size={16} />}
              loading={exporting}
              onClick={() => {
                setShowFilter(false);
                handleExportExcel();
              }}
              style={{
                borderColor: 'var(--module-primary)',
                color: 'var(--module-primary)',
              }}
            >
              Export Data Publikasi (Excel)
            </Button>
          </div>
        </div>
      </Drawer>

      {/* FORM MODAL REGISTRASI PUBLIKASI (UI KIT & GRID 2 KOLOM) */}
      <Modal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Registrasi Publikasi Ilmiah Baru"
        size="lg"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {(canSyncAllSister || !ownPegawaiId) && (
            <AsyncSelect
              label="Dosen / Penulis (Pegawai)"
              required={!ownPegawaiId}
              placeholder={
                ownPegawaiId
                  ? 'Kosongkan untuk pakai akun Anda, atau cari dosen...'
                  : 'Cari nama dosen atau NIDN...'
              }
              isClearable
              loadOptions={loadDosenOptions}
              value={createDosenOption}
              onChange={(opt: any) => setCreateDosenOption(opt)}
            />
          )}

          <Input
            label="Judul Artikel Ilmiah"
            required
            placeholder="Ketik judul artikel ilmiah..."
            error={errors.judul_artikel?.message}
            {...register('judul_artikel')}
          />

          {/* Grid 2 Kolom per crud-ui-standard */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Nama Jurnal / Proceedings"
              required
              placeholder="Misal: IEEE Access / Jurnal Rekayasa Sains"
              error={errors.nama_jurnal?.message}
              {...register('nama_jurnal')}
            />

            <Select
              label="Jenis Publikasi"
              required
              value={selectedJenisPublikasi}
              onChange={(val) => setValue('jenis_publikasi', val as any)}
              options={[
                { value: 'jurnal_internasional_bereputasi', label: 'Jurnal Internasional Bereputasi' },
                { value: 'jurnal_nasional_terakreditasi', label: 'Jurnal Nasional Terakreditasi (SINTA)' },
                { value: 'prosiding_internasional', label: 'Prosiding Internasional' },
                { value: 'prosiding_nasional', label: 'Prosiding Nasional' },
                { value: 'jurnal_non_akreditasi', label: 'Jurnal Ilmiah Non-Akreditasi' },
              ]}
              error={errors.jenis_publikasi?.message}
            />

            <Select
              label="Kategori Pengindeks (Indexing)"
              required
              value={selectedIndexing}
              onChange={(val) => setValue('indexing', val as any)}
              options={[
                { value: 'scopus_q1', label: 'Scopus Q1' },
                { value: 'scopus_q2', label: 'Scopus Q2' },
                { value: 'scopus_q3', label: 'Scopus Q3' },
                { value: 'scopus_q4', label: 'Scopus Q4' },
                { value: 'sinta_1', label: 'SINTA 1' },
                { value: 'sinta_2', label: 'SINTA 2' },
                { value: 'sinta_3', label: 'SINTA 3' },
                { value: 'sinta_4', label: 'SINTA 4' },
                { value: 'sinta_5', label: 'SINTA 5' },
                { value: 'sinta_6', label: 'SINTA 6' },
                { value: 'wos', label: 'Web of Science (WoS)' },
                { value: 'lainnya', label: 'Lainnya / Google Scholar' },
              ]}
              error={errors.indexing?.message}
            />

            <Input
              label="Volume / Issue / Tahun Terbit"
              required
              placeholder="Misal: Vol. 14 No. 2 (2026)"
              error={errors.volume_issue_tahun?.message}
              {...register('volume_issue_tahun')}
            />

            <Input
              label="Tanggal Terbit (Opsional)"
              type="date"
              hint="Digunakan untuk penempatan akurat ke Periode Akademik IKU 5"
              error={errors.tgl_terbit?.message}
              {...register('tgl_terbit')}
            />

            <Input
              label="DOI / URL Artikel"
              placeholder="10.1016/j.xxx atau https://doi.org/..."
              error={errors.doi?.message}
              {...register('doi')}
            />
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsModalOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={submitting}
            >
              Simpan Publikasi
            </Button>
          </div>
        </form>
      </Modal>

      <SisterLuaranSyncModal
        open={isSisterModalOpen}
        onClose={() => setIsSisterModalOpen(false)}
        type="publikasi"
        onSuccess={fetchPublikasi}
        canSyncAll={canSyncAllSister}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        isLoading={deleting}
        title="Hapus Publikasi Ilmiah"
        message={
          deleteTarget
            ? `Apakah Anda yakin ingin menghapus publikasi "${deleteTarget.judul_artikel}"?`
            : 'Apakah Anda yakin ingin menghapus publikasi ini?'
        }
        confirmText="Ya, Hapus"
      />

      <LuaranBulkVerifyModal
        open={bulkVerifyModal.open}
        onClose={() => setBulkVerifyModal((prev) => ({ ...prev, open: false }))}
        selectedCount={selectedIds.length}
        itemLabel="publikasi ilmiah"
        initialStatus={bulkVerifyModal.status}
        onSubmit={handleBulkVerifySubmit}
      />
    </div>
  );
}
