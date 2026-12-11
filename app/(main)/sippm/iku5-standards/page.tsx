'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Building2,
  Plus,
  Filter,
  RotateCcw,
  ShieldAlert,
  Eye,
  Edit,
  Send,
  ArchiveRestore,
  Trash2,
  CheckCircle2,
  Clock,
  FolderKanban,
} from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Drawer } from '@/components/ui/Drawer';
import { DataTable, ColumnDef } from '@/components/ui/DataTable';
import { Badge } from '@/components/ui/Badge';
import { DropdownMenu } from '@/components/ui/DropdownMenu';
import { sippmService } from '@/services/sippm.service';
import { useAuth } from '@/hooks/useAuth';
import { formatDate } from '@/lib/utils';
import type { Iku5Bundle } from '@/types/sippm.types';
import type { PaginationMeta } from '@/types/api.types';
import toast from 'react-hot-toast';

const bundleSchema = z.object({
  tahun_akademik: z.string().min(4, 'Tahun akademik wajib diisi (contoh: 2025/2026)').max(15, 'Maksimal 15 karakter'),
  nama_bundle: z.string().min(3, 'Nama bundle minimal 3 karakter').max(150, 'Maksimal 150 karakter'),
  keterangan: z.string().max(1000, 'Maksimal 1000 karakter').optional(),
});

const DEFAULT_BUNDLE_YEARS: string[] = Array.from(
  { length: 12 },
  (_, idx) => `${2024 + idx}/${2025 + idx}`
);

type BundleFormValues = z.infer<typeof bundleSchema>;

export default function Iku5BundleListPage() {
  const router = useRouter();
  const { hasPermission } = useAuth();
  const canRead =
    hasPermission('sippm.iku5.read') ||
    hasPermission('sippm.reviewer.read') ||
    hasPermission('sippm.proposal.finalize');
  const canCreate = hasPermission('sippm.iku5.create');
  const canUpdate = hasPermission('sippm.iku5.update');
  const canDelete = hasPermission('sippm.iku5.delete');

  const [bundles, setBundles] = useState<Iku5Bundle[]>([]);
  const [availableYears, setAvailableYears] = useState<string[]>(DEFAULT_BUNDLE_YEARS);
  const [existingYears, setExistingYears] = useState<string[]>([]);
  const [scope, setScope] = useState<'global' | 'prodi'>('global');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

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
  const [filterStatus, setFilterStatus] = useState('');
  const [appliedStatus, setAppliedStatus] = useState('');
  const [filterOrderBy, setFilterOrderBy] = useState('tahun_akademik');
  const [filterOrderDir, setFilterOrderDir] = useState<'asc' | 'desc'>('desc');
  const [appliedOrderBy, setAppliedOrderBy] = useState('tahun_akademik');
  const [appliedOrderDir, setAppliedOrderDir] = useState<'asc' | 'desc'>('desc');

  // Create/Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBundle, setEditingBundle] = useState<Iku5Bundle | null>(null);

  // Confirm Dialogs
  const [deleteDialog, setDeleteDialog] = useState<{ open: boolean; item: Iku5Bundle | null; loading: boolean }>({
    open: false,
    item: null,
    loading: false,
  });
  const [publishDialog, setPublishDialog] = useState<{
    open: boolean;
    item: Iku5Bundle | null;
    action: 'publish' | 'unpublish';
    loading: boolean;
  }>({
    open: false,
    item: null,
    action: 'publish',
    loading: false,
  });

  const {
    register,
    control,
    handleSubmit,
    reset,
    getValues,
    setValue,
    formState: { errors },
  } = useForm<BundleFormValues>({
    resolver: zodResolver(bundleSchema),
    defaultValues: {
      tahun_akademik: '2025/2026',
      nama_bundle: '',
      keterangan: '',
    },
  });

  const fetchBundles = useCallback(async () => {
    if (!canRead) return;
    try {
      setLoading(true);
      const res = await sippmService.getIku5Bundles({
        search: appliedSearch || undefined,
        status: appliedStatus || undefined,
        sort_by: appliedOrderBy,
        sort_order: appliedOrderDir,
        per_page: limit,
        page,
      });

      setBundles(Array.isArray(res.data) ? res.data : []);
      if (Array.isArray(res.available_years) && res.available_years.length > 0) {
        setAvailableYears(res.available_years);
      }
      if (Array.isArray(res.existing_years)) {
        setExistingYears(res.existing_years);
      }
      if (res.meta) setMeta(res.meta);
      if (res.scope) setScope(res.scope);
    } catch {
      toast.error('Gagal memuat daftar bundle target IKU 5.');
    } finally {
      setLoading(false);
    }
  }, [canRead, appliedSearch, appliedStatus, appliedOrderBy, appliedOrderDir, limit, page]);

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
      void fetchBundles();
    }, 0);
    return () => window.clearTimeout(t);
  }, [fetchBundles]);

  const selectableYearOptions = useMemo(() => {
    const usedSet = new Set(existingYears);
    const filtered = availableYears.filter((yr) => {
      if (editingBundle && editingBundle.tahun_akademik === yr) return true;
      return !usedSet.has(yr);
    });
    const list = filtered.length > 0 ? filtered : availableYears;
    return list.map((yr) => ({
      value: yr,
      label: usedSet.has(yr) && editingBundle?.tahun_akademik !== yr
        ? `TA ${yr} (Sudah ada bundle)`
        : `Tahun Akademik ${yr}`,
    }));
  }, [availableYears, existingYears, editingBundle]);

  const handleOpenCreate = () => {
    const usedSet = new Set(existingYears);
    const curYr = new Date().getFullYear();
    const preferred = `${curYr - 1}/${curYr}`;
    const defaultTahun =
      (!usedSet.has(preferred) && availableYears.includes(preferred) ? preferred : null) ||
      availableYears.find((yr) => !usedSet.has(yr)) ||
      availableYears[0] ||
      '2025/2026';

    setEditingBundle(null);
    reset({
      tahun_akademik: defaultTahun,
      nama_bundle: `Target IKU 5 TA ${defaultTahun}`,
      keterangan: '',
    });
    setModalOpen(true);
  };

  const handleOpenEdit = (item: Iku5Bundle) => {
    setEditingBundle(item);
    reset({
      tahun_akademik: item.tahun_akademik,
      nama_bundle: item.nama_bundle,
      keterangan: item.keterangan || '',
    });
    setModalOpen(true);
  };

  const onSubmitBundle = async (values: BundleFormValues) => {
    try {
      setSubmitting(true);
      if (editingBundle) {
        await sippmService.updateIku5Bundle(editingBundle.id, {
          tahun_akademik: values.tahun_akademik.trim(),
          nama_bundle: values.nama_bundle.trim(),
          keterangan: values.keterangan?.trim() || null,
        });
        toast.success('Informasi bundle target IKU 5 berhasil diperbarui.');
        setModalOpen(false);
        await fetchBundles();
      } else {
        const res = await sippmService.storeIku5Bundle({
          tahun_akademik: values.tahun_akademik.trim(),
          nama_bundle: values.nama_bundle.trim(),
          keterangan: values.keterangan?.trim() || null,
        });
        toast.success(res.message || 'Bundle tahunan berhasil dibuat.');
        setModalOpen(false);
        if (res.data?.id) {
          router.push(`/sippm/iku5-standards/${res.data.id}`);
        } else {
          await fetchBundles();
        }
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Gagal menyimpan bundle target IKU 5.';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteDialog.item) return;
    try {
      setDeleteDialog((prev) => ({ ...prev, loading: true }));
      await sippmService.deleteIku5Bundle(deleteDialog.item.id);
      toast.success('Bundle target IKU 5 berhasil dihapus.');
      setDeleteDialog({ open: false, item: null, loading: false });
      await fetchBundles();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Gagal menghapus bundle.';
      toast.error(msg);
      setDeleteDialog((prev) => ({ ...prev, loading: false }));
    }
  };

  const handleConfirmPublishToggle = async () => {
    if (!publishDialog.item) return;
    try {
      setPublishDialog((prev) => ({ ...prev, loading: true }));
      if (publishDialog.action === 'publish') {
        await sippmService.publishIku5Bundle(publishDialog.item.id);
        toast.success('Bundle berhasil dipublikasikan ke seluruh Program Studi!');
      } else {
        await sippmService.unpublishIku5Bundle(publishDialog.item.id);
        toast.success('Bundle dikembalikan ke status Draft.');
      }
      setPublishDialog({ open: false, item: null, action: 'publish', loading: false });
      await fetchBundles();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string; errors?: { bundle?: string[] } } } })?.response?.data
          ?.errors?.bundle?.[0] ||
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Gagal memperbarui status publikasi bundle.';
      toast.error(msg);
      setPublishDialog((prev) => ({ ...prev, loading: false }));
    }
  };

  const handleApplyFilter = () => {
    setAppliedSearch(search);
    setAppliedStatus(filterStatus);
    setAppliedOrderBy(filterOrderBy);
    setAppliedOrderDir(filterOrderDir);
    setPage(1);
    setShowFilter(false);
  };

  const handleResetFilter = () => {
    setSearch('');
    setAppliedSearch('');
    setFilterStatus('');
    setAppliedStatus('');
    setFilterOrderBy('tahun_akademik');
    setFilterOrderDir('desc');
    setAppliedOrderBy('tahun_akademik');
    setAppliedOrderDir('desc');
    setPage(1);
    setShowFilter(false);
  };

  const columns: ColumnDef<Iku5Bundle>[] = [
    {
      key: 'nama_bundle',
      label: 'BUNDLE TARGET IKU 5',
      render: (item) => (
        <div className="space-y-0.5">
          <button
            type="button"
            onClick={() => router.push(`/sippm/iku5-standards/${item.id}`)}
            className="font-bold text-slate-900 text-xs hover:underline text-left cursor-pointer"
          >
            {item.nama_bundle}
          </button>
          <div className="text-2xs text-slate-500">
            Tahun Akademik {item.tahun_akademik}
            {item.keterangan ? ` • ${item.keterangan}` : ''}
          </div>
          {Array.isArray(item.periode_akademik_ranges) && item.periode_akademik_ranges.length > 0 ? (
            <div className="text-2xs font-mono text-emerald-700 font-semibold">
              Periode Khusus:{' '}
              {item.periode_akademik_ranges
                .map((r) => `${r.tanggal_mulai} s.d. ${r.tanggal_selesai}`)
                .join(', ')}
            </div>
          ) : (
            <div className="text-2xs text-amber-700">
              Mode tahun kalender (belum ada tanggal periode khusus)
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'kelengkapan',
      label: 'KELENGKAPAN PRODI',
      render: (item) => {
        const total = item.total_prodi_count || 0;
        const configured = item.configured_prodi_count || 0;
        const pct = total > 0 ? Math.round((configured / total) * 100) : 0;

        return (
          <div className="space-y-1">
            <div className="text-xs font-bold text-slate-800">
              {configured} / {total} Prodi Lengkap{' '}
              <span className="text-2xs font-normal text-slate-500">({pct}%)</span>
            </div>
            <div className="w-36 bg-slate-100 rounded-full h-1.5 overflow-hidden">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${pct}%`,
                  backgroundColor: pct === 100 ? '#10b981' : 'var(--module-primary, #0d9488)',
                }}
              />
            </div>
          </div>
        );
      },
    },
    {
      key: 'published_at',
      label: 'DIPUBLIKASIKAN',
      render: (item) => (
        <div className="space-y-0.5 text-xs text-slate-700">
          <div>{item.published_at ? formatDate(item.published_at) : '-'}</div>
          <div className="text-2xs text-slate-500">
            {item.published_by_user?.name || item.created_by_user?.name || 'Admin LPPM'}
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'STATUS',
      render: (item) =>
        item.status === 'published' ? (
          <Badge variant="green" className="text-2xs">
            Published
          </Badge>
        ) : (
          <Badge variant="yellow" className="text-2xs">
            Draft
          </Badge>
        ),
    },
    {
      key: 'aksi',
      label: 'AKSI',
      align: 'right',
      render: (item) => {
        const isReady = item.total_prodi_count > 0 && item.configured_prodi_count >= item.total_prodi_count;
        const menuItems = [
          {
            label: canUpdate ? 'Buka & Atur Target Prodi' : 'Lihat Daftar Target Prodi',
            icon: <Eye size={14} style={{ color: 'var(--module-primary, #0d9488)' }} />,
            onClick: () => router.push(`/sippm/iku5-standards/${item.id}`),
          },
          ...(canUpdate
            ? [
                {
                  label: 'Ubah Info Bundle',
                  icon: <Edit size={14} className="text-slate-700" />,
                  onClick: () => handleOpenEdit(item),
                },
                item.status === 'draft'
                  ? {
                      label: isReady ? 'Publish Bundle' : 'Publish Bundle (Belum Lengkap)',
                      icon: <Send size={14} className="text-emerald-600" />,
                      onClick: () =>
                        setPublishDialog({ open: true, item, action: 'publish', loading: false }),
                    }
                  : {
                      label: 'Kembalikan ke Draft',
                      icon: <ArchiveRestore size={14} className="text-amber-600" />,
                      onClick: () =>
                        setPublishDialog({ open: true, item, action: 'unpublish', loading: false }),
                    },
              ]
            : []),
          ...(canDelete
            ? [
                {
                  label: 'Hapus Bundle',
                  icon: <Trash2 size={14} />,
                  variant: 'danger' as const,
                  onClick: () => setDeleteDialog({ open: true, item, loading: false }),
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
          title="Bundle Standar Target IKU 5"
          description="Paket penetapan target luaran penelitian, publikasi, dan HKI per tahun akademik."
        />
        <div className="card p-6 text-center">
          <ShieldAlert size={56} className="mx-auto mb-4 opacity-40 text-rose-500" />
          <h2 className="text-xl font-bold mb-2">Akses Ditolak / Dibatasi</h2>
          <p className="max-w-[500px] mx-auto opacity-70">
            Peran Anda saat ini tidak memiliki permission untuk mengakses Standar IKU 5.
          </p>
        </div>
      </div>
    );
  }

  const publishedCount = bundles.filter((b) => b.status === 'published').length;
  const draftCount = bundles.filter((b) => b.status === 'draft').length;

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      <PageHeader
        title="Bundle Standar Target IKU 5"
        description={
          scope === 'prodi'
            ? 'Daftar paket standar target IKU 5 per tahun yang telah dipublikasikan LPPM. Buka bundle untuk melihat perbandingan target seluruh Program Studi.'
            : 'Buat bundle target IKU 5 per tahun, lengkapi target setiap Program Studi SIAKAD, lalu publish agar tampil ke seluruh Prodi.'
        }
        breadcrumbs={[
          { label: 'Portal SSO', href: '/dashboard' },
          { label: 'SIPPM', href: '/sippm' },
          { label: 'Standar IKU 5' },
        ]}
        action={
          <div className="flex items-center gap-2">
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
            {canCreate && (
              <Button variant="primary" icon={<Plus size={16} />} onClick={handleOpenCreate}>
                Buat Bundle Tahun
              </Button>
            )}
          </div>
        }
      />

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div
          className="card p-4 border-l-4 bg-white shadow-xs"
          style={{ borderLeftColor: 'var(--module-primary, #0d9488)' }}
        >
          <div className="text-2xs font-bold uppercase tracking-wider text-slate-500">Total Bundle Tersedia</div>
          <div className="text-2xl font-black text-slate-900 mt-1 flex items-center gap-2">
            <FolderKanban size={20} style={{ color: 'var(--module-primary, #0d9488)' }} />
            {bundles.length} Bundle
          </div>
          <div className="text-2xs text-slate-400 mt-0.5">
            {scope === 'prodi' ? 'Hanya bundle berstatus Published yang tampil' : 'Draft & Published'}
          </div>
        </div>

        <div className="card p-4 border-l-4 border-l-emerald-600 bg-white shadow-xs">
          <div className="text-2xs font-bold uppercase tracking-wider text-slate-500">Bundle Published</div>
          <div className="text-2xl font-black text-emerald-700 mt-1 flex items-center gap-2">
            <CheckCircle2 size={20} className="text-emerald-600" />
            {publishedCount}
          </div>
          <div className="text-2xs text-slate-400 mt-0.5">Aktif dipantau seluruh Admin Prodi</div>
        </div>

        <div className="card p-4 border-l-4 border-l-amber-500 bg-white shadow-xs">
          <div className="text-2xs font-bold uppercase tracking-wider text-slate-500">
            {scope === 'prodi' ? 'Transparansi Prodi' : 'Bundle Draft'}
          </div>
          <div className="text-2xl font-black text-amber-700 mt-1 flex items-center gap-2">
            {scope === 'prodi' ? (
              <Building2 size={20} className="text-amber-600" />
            ) : (
              <Clock size={20} className="text-amber-600" />
            )}
            {scope === 'prodi' ? 'Semua Prodi' : draftCount}
          </div>
          <div className="text-2xs text-slate-400 mt-0.5">
            {scope === 'prodi'
              ? 'Read-only seluruh prodi untuk jiwa kompetitif'
              : 'Menunggu target semua prodi dilengkapi'}
          </div>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={bundles}
        isLoading={loading}
        meta={meta}
        onPageChange={(newPage) => setPage(newPage)}
        onLimitChange={(newLimit) => {
          setLimit(newLimit);
          setPage(1);
        }}
        emptyMessage={
          scope === 'prodi'
            ? 'Belum ada bundle target IKU 5 yang dipublikasikan oleh LPPM.'
            : 'Belum ada bundle target IKU 5. Klik "Buat Bundle Tahun" untuk memulai.'
        }
      />

      {/* Filter Drawer */}
      <Drawer
        open={showFilter}
        onClose={() => setShowFilter(false)}
        title="Filter Bundle Target IKU 5"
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
            label="Cari Bundle / Tahun Akademik"
            placeholder="Ketik nama bundle atau tahun akademik..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          {scope === 'global' && (
            <Select
              label="Status Publikasi"
              value={filterStatus}
              onChange={(val) => setFilterStatus(String(val))}
              options={[
                { value: '', label: 'Semua Status' },
                { value: 'draft', label: 'Draft' },
                { value: 'published', label: 'Published' },
              ]}
            />
          )}

          <hr className="border-t border-slate-200 my-2" />

          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Urut Berdasarkan"
              value={filterOrderBy}
              onChange={(val) => setFilterOrderBy(String(val))}
              options={[
                { value: 'tahun_akademik', label: 'Tahun Akademik' },
                { value: 'nama_bundle', label: 'Nama Bundle' },
                { value: 'status', label: 'Status' },
                { value: 'published_at', label: 'Tanggal Publish' },
                { value: 'created_at', label: 'Tanggal Dibuat' },
              ]}
            />
            <Select
              label="Arah"
              value={filterOrderDir}
              onChange={(val) => setFilterOrderDir(val as 'asc' | 'desc')}
              options={[
                { value: 'desc', label: 'Terbaru / Z - A' },
                { value: 'asc', label: 'Terlama / A - Z' },
              ]}
            />
          </div>
        </div>
      </Drawer>

      {/* Modal Create / Edit Bundle */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingBundle ? 'Ubah Info Bundle Target IKU 5' : 'Buat Bundle Target IKU 5 Tahunan'}
        size="md"
      >
        <form onSubmit={handleSubmit(onSubmitBundle)} className="space-y-4">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 leading-relaxed">
            Saat bundle dibuat, sistem otomatis memasukkan seluruh Program Studi aktif dari SIAKAD. Target tiap prodi perlu diisi terlebih dahulu sebelum bundle dapat dipublikasikan.
          </div>

          <div className="grid grid-cols-1 gap-4">
            <Controller
              name="tahun_akademik"
              control={control}
              render={({ field }) => (
                <Select
                  label="Tahun Akademik"
                  required
                  placeholder="Pilih Tahun Akademik (s.d. 2035/2036)"
                  options={selectableYearOptions}
                  value={field.value}
                  onChange={(val) => {
                    const nextYear = String(val || '');
                    field.onChange(nextYear);
                    const currentName = (getValues('nama_bundle') || '').trim();
                    if (!editingBundle && (!currentName || currentName.startsWith('Target IKU 5 TA '))) {
                      setValue('nama_bundle', `Target IKU 5 TA ${nextYear}`, { shouldValidate: true });
                    }
                  }}
                  error={errors.tahun_akademik?.message}
                />
              )}
            />

            <Input
              label="Nama Bundle Target"
              required
              placeholder="Contoh: Target IKU 5 TA 2025/2026"
              error={errors.nama_bundle?.message}
              {...register('nama_bundle')}
            />

            <Textarea
              label="Keterangan / Catatan Kebijakan (Opsional)"
              placeholder="Catatan pedoman atau dasar penetapan target..."
              error={errors.keterangan?.message}
              {...register('keterangan')}
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" variant="primary" isLoading={submitting}>
              {editingBundle ? 'Simpan Perubahan' : 'Buat Bundle & Isi Prodi'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Confirm Publish / Unpublish */}
      <ConfirmDialog
        isOpen={publishDialog.open}
        onClose={() => setPublishDialog({ open: false, item: null, action: 'publish', loading: false })}
        onConfirm={handleConfirmPublishToggle}
        isLoading={publishDialog.loading}
        title={publishDialog.action === 'publish' ? 'Publish Bundle Target IKU 5' : 'Kembalikan Bundle ke Draft'}
        message={
          publishDialog.action === 'publish' ? (
            <span>
              Publikasikan <strong>{publishDialog.item?.nama_bundle}</strong> agar dapat dipantau oleh seluruh Admin SIPPM Program Studi?
            </span>
          ) : (
            <span>
              Kembalikan <strong>{publishDialog.item?.nama_bundle}</strong> ke status Draft? Selama berstatus Draft, bundle tidak akan tampil ke Admin Prodi.
            </span>
          )
        }
        confirmText={publishDialog.action === 'publish' ? 'Publish Sekarang' : 'Kembalikan ke Draft'}
        cancelText="Batal"
        variant={publishDialog.action === 'publish' ? 'primary' : 'warning'}
      />

      {/* Confirm Delete */}
      <ConfirmDialog
        isOpen={deleteDialog.open}
        onClose={() => setDeleteDialog({ open: false, item: null, loading: false })}
        onConfirm={handleConfirmDelete}
        isLoading={deleteDialog.loading}
        title="Hapus Bundle Target IKU 5"
        message={
          <span>
            Apakah Anda yakin ingin menghapus bundle <strong>{deleteDialog.item?.nama_bundle}</strong> beserta seluruh konfigurasi target prodi di dalamnya?
          </span>
        }
        confirmText="Hapus"
        cancelText="Batal"
        variant="danger"
      />
    </div>
  );
}
