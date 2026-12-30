'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Award,
  Plus,
  Search,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  FileCheck,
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
import { fetchAllPaginated, exportSippmExcel } from '@/lib/sippm/export';
import type { HkiDanBuku, StatusVerifikasiLuaran } from '@/types/sippm.types';
import type { PaginationMeta } from '@/types/api.types';
import toast from 'react-hot-toast';

const hkiSchema = z.object({
  judul_hki: z.string().min(5, 'Judul HKI / Buku minimal 5 karakter'),
  kategori_hki: z.enum([
    'hak_cipta',
    'paten',
    'desain_industri',
    'rahasia_dagang',
    'buku_ajar',
    'buku_monograf',
    'book_chapter',
  ] as const),
  nomor_pencatatan_isbn: z.string().min(3, 'Nomor pendaftaran / ISBN wajib diisi'),
  penerbit_lembaga: z.string().min(3, 'Penerbit / Lembaga pencatat wajib diisi'),
  tgl_terbit_catat: z.string().min(1, 'Tanggal terbit / pencatatan wajib diisi'),
  tahun: z.number().min(2000, 'Tahun tidak valid').max(2030, 'Tahun tidak valid'),
});

type HkiFormValues = z.infer<typeof hkiSchema>;

export default function HkiRegistryPage() {
  const router = useRouter();
  const { user, isAdmin, isSuperAdmin, hasRole, hasPermission } = useAuth();
  const canRead = hasPermission('sippm.luaran.read');
  const canCreate = hasPermission('sippm.luaran.create');
  const canVerify = hasPermission('sippm.luaran.verify');
  const canPullSister = canCreate;
  const canSyncAllSister =
    isAdmin || isSuperAdmin || hasRole('admin_lppm') || canVerify;
  const ownPegawaiId = user?.pegawai?.id ? Number(user.pegawai.id) : null;
  const canManageItem = (item: HkiDanBuku) =>
    canSyncAllSister || (canCreate && ownPegawaiId !== null && Number(item.pegawai_id) === ownPegawaiId);
  const [hkiList, setHkiList] = useState<HkiDanBuku[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<HkiDanBuku | null>(null);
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
  const [filterJenisLuaran, setFilterJenisLuaran] = useState('');
  const [appliedJenisLuaran, setAppliedJenisLuaran] = useState('');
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
  } = useForm<HkiFormValues>({
    resolver: zodResolver(hkiSchema) as any,
    defaultValues: {
      judul_hki: '',
      kategori_hki: 'hak_cipta',
      nomor_pencatatan_isbn: '',
      penerbit_lembaga: 'DJKI Kementerian Hukum dan HAM',
      tgl_terbit_catat: new Date().toISOString().split('T')[0],
      tahun: new Date().getFullYear(),
    },
  });

  const selectedKategori = watch('kategori_hki');

  const buildHkiFilterParams = useCallback(() => ({
    search: appliedSearch || undefined,
    jenis_luaran: appliedJenisLuaran || undefined,
    is_verified_lppm: appliedVerified || undefined,
    sumber_sinkronisasi: appliedSumber || undefined,
    tahun: appliedTahun || undefined,
    sdg_goal: appliedSdgGoal ? Number(appliedSdgGoal) : undefined,
    pegawai_id: canSyncAllSister && appliedDosenId ? appliedDosenId : undefined,
    sort_by: appliedOrderBy,
    sort_order: appliedOrderDir,
  }), [appliedSearch, appliedJenisLuaran, appliedVerified, appliedSumber, appliedTahun, appliedSdgGoal, canSyncAllSister, appliedDosenId, appliedOrderBy, appliedOrderDir]);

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

  const fetchHki = useCallback(async () => {
    if (!canRead) return;
    try {
      setLoading(true);
      const res = await sippmService.indexHki({
        page,
        per_page: limit,
        ...buildHkiFilterParams(),
      });
      const payload = res?.data as
        | HkiDanBuku[]
        | {
            items?: HkiDanBuku[];
            data?: HkiDanBuku[];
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

      setHkiList(list);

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
      console.error('Failed to fetch HKI list', err);
      toast.error('Gagal memuat data HKI & Paten');
      setHkiList([]);
    } finally {
      setLoading(false);
    }
  }, [canRead, page, limit, buildHkiFilterParams]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setAppliedSearch(search);
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    fetchHki();
  }, [fetchHki]);

  // Apply Filter Handler
  const handleApplyFilter = () => {
    setAppliedSearch(search);
    setAppliedJenisLuaran(filterJenisLuaran);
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
    setFilterJenisLuaran('');
    setAppliedJenisLuaran('');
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
      const data = await fetchAllPaginated<HkiDanBuku>(
        sippmService.indexHki,
        buildHkiFilterParams()
      );
      if (data.length === 0) {
        toast.error('Tidak ada data HKI & Buku untuk diekspor');
        return;
      }
      await exportSippmExcel(
        'portofolio_hki_buku_sippm',
        'HKI dan Buku',
        data.map((h: any, idx: number) => ({
          No: idx + 1,
          'Judul Karya': h.judul || h.judul_hki || '-',
          Pengusul: h.pegawai?.nama_lengkap || '-',
          'Jenis Luaran': h.jenis_luaran || h.kategori_hki || '-',
          'Nomor Pencatatan / ISBN': h.nomor_pencatatan_isbn || h.nomor_pendaftaran || '-',
          'Penerbit / Lembaga': h.penerbit_lembaga || '-',
          'Tgl Terbit / Catat': h.tgl_terbit_catat || '-',
          'Sumber Data': h.sumber_sinkronisasi || 'manual',
          'Status Verifikasi LPPM': h.is_verified_lppm ? 'Terverifikasi' : 'Menunggu',
        }))
      );
      toast.success(`Berhasil mengekspor ${data.length} data HKI & Buku ke Excel`);
    } catch {
      toast.error('Gagal mengekspor data HKI & Buku');
    } finally {
      setExporting(false);
    }
  };

  const onSubmit = async (data: HkiFormValues) => {
    const resolvedPegawaiId = createDosenOption ? Number(createDosenOption.value) : ownPegawaiId;
    if (!resolvedPegawaiId) {
      toast.error('Silakan pilih Dosen / Pengusul pemilik HKI terlebih dahulu.');
      return;
    }

    try {
      setSubmitting(true);
      await sippmService.storeHki({
        pegawai_id: resolvedPegawaiId,
        judul_hki: data.judul_hki,
        judul: data.judul_hki,
        kategori_hki: data.kategori_hki,
        jenis_luaran: data.kategori_hki,
        nomor_pendaftaran: data.nomor_pencatatan_isbn,
        nomor_pencatatan_isbn: data.nomor_pencatatan_isbn,
        penerbit_lembaga: data.penerbit_lembaga,
        tgl_terbit_catat: data.tgl_terbit_catat,
        tahun: data.tahun,
      } as any);
      toast.success('HKI / Buku baru berhasil didaftarkan!');
      setIsModalOpen(false);
      setCreateDosenOption(null);
      reset();
      fetchHki();
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Gagal mendaftarkan HKI / Buku';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerify = async (id: number, status: 'verified' | 'rejected') => {
    try {
      await sippmService.verifyHki(id, status);
      toast.success(`HKI / Paten berhasil ${status === 'verified' ? 'disetujui' : 'ditolak'}`);
      fetchHki();
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Gagal memverifikasi HKI / Paten';
      toast.error(msg);
    }
  };

  const selectedIds = selectedKeys
    .map((key) => Number(key))
    .filter((id) => !Number.isNaN(id) && id > 0);

  const openBulkVerify = (status: 'verified' | 'rejected' = 'verified') => {
    if (selectedIds.length === 0) {
      toast('Centang minimal 1 data HKI / buku pada tabel untuk verifikasi massal.');
      return;
    }
    setBulkVerifyModal({ open: true, status });
  };

  const handleBulkVerifySubmit = async (status: 'verified' | 'rejected', catatan?: string) => {
    if (selectedIds.length === 0) return;
    try {
      const res = await sippmService.bulkVerifyHki(selectedIds, status, catatan);
      const count = res?.data?.updated_count ?? selectedIds.length;
      toast.success(
        `${count} data HKI / Paten berhasil ${status === 'verified' ? 'diverifikasi' : 'ditolak'} secara massal`
      );
      setBulkVerifyModal({ open: false, status: 'verified' });
      setSelectedKeys([]);
      fetchHki();
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { message?: string } } };
      toast.error(apiErr.response?.data?.message || 'Gagal memproses verifikasi massal HKI / Paten');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await sippmService.deleteHki(deleteTarget.id);
      toast.success('Data HKI / Buku berhasil dihapus');
      setDeleteTarget(null);
      fetchHki();
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { message?: string } } };
      const msg = apiErr.response?.data?.message || 'Gagal menghapus data HKI / Buku';
      toast.error(msg);
    } finally {
      setDeleting(false);
    }
  };

  const safeList = Array.isArray(hkiList) ? hkiList : [];

  // DataTable Column Definitions
  const columns: ColumnDef<HkiDanBuku>[] = [
    {
      key: 'judul_hki',
      label: 'Judul HKI / Karya',
      render: (item: HkiDanBuku) => {
        const judulHki = item.judul_hki || (item as any).judul || 'HKI / Karya Terdaftar';
        const authorName = item.pegawai?.nama_lengkap;
        return (
          <div className="space-y-0.5">
            <div className="font-bold text-slate-900 text-xs line-clamp-1">{judulHki}</div>
            {(item.penerbit_lembaga || authorName || item.sumber_sinkronisasi === 'sister') && (
              <div className="text-2xs text-purple-700 font-medium flex flex-wrap items-center gap-1.5">
                {item.penerbit_lembaga && <span>{item.penerbit_lembaga}</span>}
                {authorName && <span className="text-slate-500">· {authorName}</span>}
                {item.sumber_sinkronisasi === 'sister' && (
                  <Badge variant="info" className="text-2xs font-mono">SISTER</Badge>
                )}
              </div>
            )}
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
      label: 'Kategori HKI',
      render: (item: HkiDanBuku) => {
        const kategoriHki = (item.jenis_luaran || item.kategori_hki || 'hak_cipta').replace(/_/g, ' ');
        return (
          <Badge variant="purple" className="font-mono uppercase text-2xs">
            {kategoriHki}
          </Badge>
        );
      },
    },
    {
      key: 'no_sertifikat',
      label: 'No Pendaftaran / Sertifikat',
      render: (item: HkiDanBuku) => {
        const noSertifikat = item.nomor_pencatatan_isbn || item.nomor_sertifikat || item.nomor_pendaftaran || '-';
        return <span className="font-mono text-xs font-bold text-slate-700">{noSertifikat}</span>;
      },
    },
    {
      key: 'tahun',
      label: 'Tahun',
      render: (item: HkiDanBuku) => {
        const displayTahun =
          item.tahun || (item.tgl_terbit_catat ? new Date(item.tgl_terbit_catat).getFullYear() : '2026');
        return <span className="font-bold text-slate-700 text-xs">{displayTahun}</span>;
      },
    },
    {
      key: 'status',
      label: 'Status Verifikasi',
      render: (item: HkiDanBuku) => {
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
      render: (item: HkiDanBuku) => {
        const statusVerifikasi = item.status_verifikasi || (item.is_verified_lppm ? 'verified' : 'pending');
        const isPendingSister = item.sumber_sinkronisasi === 'sister' && statusVerifikasi === 'pending';
        const allowModify = canManageItem(item);

        const menuItems = isPendingSister
          ? [
              canVerify
                ? {
                    label: 'Verifikasi HKI / Paten',
                    icon: <CheckCircle2 size={14} />,
                    onClick: () => router.push(`/sippm/luaran/hki/${item.id}`),
                  }
                : {
                    label: 'Lihat',
                    icon: <Eye size={14} />,
                    onClick: () => router.push(`/sippm/luaran/hki/${item.id}`),
                  },
            ]
          : [
              {
                label: 'Lihat',
                icon: <Eye size={14} />,
                onClick: () => router.push(`/sippm/luaran/hki/${item.id}`),
              },
              ...(allowModify
                ? [
                    {
                      label: 'Ubah',
                      icon: <Pencil size={14} />,
                      onClick: () => router.push(`/sippm/luaran/hki/${item.id}/edit`),
                    },
                    {
                      label: 'Hapus',
                      icon: <Trash2 size={14} />,
                      variant: 'danger' as const,
                      onClick: () => setDeleteTarget(item),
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
          title="Registry HKI, Paten & Intellectual Property"
          description="Pendataan Kekayaan Intelektual, Hak Cipta, Paten, Merek, Desain Industri & Buku Ajar Dosen."
        />
        <div className="card p-6 text-center">
          <ShieldAlert size={56} className="mx-auto mb-4 opacity-40 text-rose-500" />
          <h2 className="text-xl font-bold mb-2">Akses Ditolak / Dibatasi</h2>
          <p className="max-w-[500px] mx-auto opacity-70">
            Peran Anda saat ini tidak memiliki permission untuk melihat portofolio HKI &amp; Paten SIPPM.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page Header (Atomic Standard) */}
      <PageHeader
        title="Registry HKI, Paten & Intellectual Property"
        description="Pendataan Kekayaan Intelektual, Hak Cipta, Paten, Merek, Desain Industri & Buku Ajar Dosen."
        breadcrumbs={[
          { label: 'Portal SSO', href: '/dashboard' },
          { label: 'SIPPM', href: '/sippm' },
          { label: 'HKI & Paten' },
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
                Registrasi HKI Baru
              </Button>
            )}
          </div>
        }
      />

      {canVerify && (
        <LuaranBulkActionBar
          selectedCount={selectedIds.length}
          itemLabel="data HKI / buku"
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
        title="Filter & Pengurutan HKI & Paten"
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
            label="Cari Judul / No. Pencatatan / Penerbit / Pengusul"
            placeholder="Ketik judul HKI, nomor sertifikat/ISBN, atau nama dosen..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          {canSyncAllSister && (
            <AsyncSelect
              label="Dosen / Pengusul"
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
            label="Jenis HKI / Buku"
            value={filterJenisLuaran}
            onChange={(val) => setFilterJenisLuaran(val)}
            options={[
              { value: '', label: 'Semua Jenis Karya' },
              { value: 'hak_cipta', label: 'Hak Cipta' },
              { value: 'paten', label: 'Paten / Paten Sederhana' },
              { value: 'desain_industri', label: 'Desain Industri' },
              { value: 'rahasia_dagang', label: 'Rahasia Dagang' },
              { value: 'buku_ajar', label: 'Buku Ajar' },
              { value: 'buku_monograf', label: 'Buku Monograf' },
              { value: 'book_chapter', label: 'Book Chapter' },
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
                { value: 'manual', label: 'Input Manual' },
              ]}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Tahun Pencatatan / Terbit"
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
                { value: 'judul', label: 'Judul Karya' },
                { value: 'jenis_luaran', label: 'Jenis HKI / Buku' },
                { value: 'nomor_pencatatan_isbn', label: 'Nomor Pencatatan' },
                { value: 'penerbit_lembaga', label: 'Penerbit / Lembaga' },
                { value: 'tgl_terbit_catat', label: 'Tanggal Pencatatan' },
                { value: 'is_verified_lppm', label: 'Status Verifikasi' },
                { value: 'synced_at', label: 'Waktu Sync SISTER' },
                { value: 'id', label: 'ID HKI' },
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
              Export Data HKI &amp; Paten (Excel)
            </Button>
          </div>
        </div>
      </Drawer>

      {/* FORM MODAL REGISTRASI HKI (UI KIT & GRID 2 KOLOM) */}
      <Modal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Registrasi HKI & Buku Baru"
        size="lg"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {(canSyncAllSister || !ownPegawaiId) && (
            <AsyncSelect
              label="Dosen / Pengusul (Pegawai)"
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
            label="Judul HKI / Ciptaan / Buku"
            required
            placeholder="Ketik judul HKI, paten, atau buku karya ilmiah..."
            error={errors.judul_hki?.message}
            {...register('judul_hki')}
          />

          {/* Grid 2 Kolom per crud-ui-standard */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Select
              label="Kategori Kekayaan Intelektual"
              required
              value={selectedKategori}
              onChange={(val) => setValue('kategori_hki', val as any)}
              options={[
                { value: 'hak_cipta', label: 'Hak Cipta Karya / Software' },
                { value: 'paten', label: 'Paten Terdaftar' },
                { value: 'desain_industri', label: 'Desain Industri' },
                { value: 'rahasia_dagang', label: 'Rahasia Dagang' },
                { value: 'buku_ajar', label: 'Buku Ajar' },
                { value: 'buku_monograf', label: 'Buku Monograf' },
                { value: 'book_chapter', label: 'Book Chapter' },
              ]}
              error={errors.kategori_hki?.message}
            />

            <Input
              label="Nomor Pendaftaran / ISBN"
              required
              placeholder="EC002026xxxx / 978-623-..."
              error={errors.nomor_pencatatan_isbn?.message}
              {...register('nomor_pencatatan_isbn')}
            />

            <Input
              label="Penerbit / Lembaga Pencatat"
              required
              placeholder="DJKI Kemenkumham / Nama Penerbit"
              error={errors.penerbit_lembaga?.message}
              {...register('penerbit_lembaga')}
            />

            <Input
              label="Tanggal Terbit / Pencatatan"
              type="date"
              required
              error={errors.tgl_terbit_catat?.message}
              {...register('tgl_terbit_catat')}
            />

            <Input
              label="Tahun Registrasi"
              type="number"
              required
              placeholder="2026"
              error={errors.tahun?.message}
              {...register('tahun', { valueAsNumber: true })}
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
              Simpan HKI &amp; Paten
            </Button>
          </div>
        </form>
      </Modal>

      <SisterLuaranSyncModal
        open={isSisterModalOpen}
        onClose={() => setIsSisterModalOpen(false)}
        type="hki"
        onSuccess={fetchHki}
        canSyncAll={canSyncAllSister}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        isLoading={deleting}
        title="Hapus Data HKI / Buku"
        message={
          deleteTarget
            ? `Apakah Anda yakin ingin menghapus HKI "${deleteTarget.judul || deleteTarget.judul_hki}"?`
            : 'Apakah Anda yakin ingin menghapus data HKI ini?'
        }
        confirmText="Ya, Hapus"
      />

      <LuaranBulkVerifyModal
        open={bulkVerifyModal.open}
        onClose={() => setBulkVerifyModal((prev) => ({ ...prev, open: false }))}
        selectedCount={selectedIds.length}
        itemLabel="data HKI / buku"
        initialStatus={bulkVerifyModal.status}
        onSubmit={handleBulkVerifySubmit}
      />
    </div>
  );
}
