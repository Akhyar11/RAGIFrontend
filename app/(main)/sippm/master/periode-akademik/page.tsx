'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  CalendarRange,
  Filter,
  Plus,
  Pencil,
  Trash2,
  RotateCcw,
  ShieldAlert,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { PageHeader } from '@/components/layout/PageHeader';
import { DataTable, type ColumnDef } from '@/components/ui/DataTable';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { Modal } from '@/components/ui/Modal';
import { Drawer } from '@/components/ui/Drawer';
import { Badge } from '@/components/ui/Badge';
import { DropdownMenu } from '@/components/ui/DropdownMenu';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { sippmService } from '@/services/sippm.service';
import { useAuth } from '@/hooks/useAuth';
import { formatDate } from '@/lib/utils';
import type { SippmPeriodeAkademik } from '@/types/sippm.types';
import type { PaginationMeta } from '@/types/api.types';

const DEFAULT_ACADEMIC_YEARS: string[] = Array.from(
  { length: 12 },
  (_, idx) => `${2024 + idx}/${2025 + idx}`
);

const SEMESTER_LABELS: Record<string, string> = {
  tahunan: 'Satu Tahun Akademik Penuh',
  ganjil: 'Semester Ganjil',
  genap: 'Semester Genap',
};

const periodeSchema = z
  .object({
    tahun_akademik: z.string().min(4, 'Tahun akademik wajib dipilih'),
    semester: z.enum(['tahunan', 'ganjil', 'genap']),
    nama_periode: z.string().min(3, 'Nama periode minimal 3 karakter').max(150, 'Maksimal 150 karakter'),
    tanggal_mulai: z.string().min(10, 'Tanggal mulai wajib diisi'),
    tanggal_selesai: z.string().min(10, 'Tanggal selesai wajib diisi'),
    is_active: z.boolean(),
    keterangan: z.string().max(1000, 'Maksimal 1000 karakter').optional(),
  })
  .refine((data) => !data.tanggal_mulai || !data.tanggal_selesai || data.tanggal_selesai >= data.tanggal_mulai, {
    message: 'Tanggal selesai tidak boleh lebih awal dari tanggal mulai',
    path: ['tanggal_selesai'],
  });

type PeriodeFormValues = z.infer<typeof periodeSchema>;

export default function MasterPeriodeAkademikSippmPage() {
  const { hasPermission } = useAuth();
  const canRead = hasPermission('sippm.master.read') || hasPermission('sippm.proposal.finalize');
  const canCreate = hasPermission('sippm.master.create') || hasPermission('sippm.proposal.finalize');
  const canUpdate = hasPermission('sippm.master.update') || hasPermission('sippm.proposal.finalize');
  const canDelete = hasPermission('sippm.master.delete') || hasPermission('sippm.proposal.finalize');

  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<SippmPeriodeAkademik[]>([]);
  const [availableYears, setAvailableYears] = useState<string[]>(DEFAULT_ACADEMIC_YEARS);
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
  const [filterTahunAkademik, setFilterTahunAkademik] = useState('');
  const [appliedTahunAkademik, setAppliedTahunAkademik] = useState('');
  const [filterSemester, setFilterSemester] = useState('');
  const [appliedSemester, setAppliedSemester] = useState('');
  const [filterIsActive, setFilterIsActive] = useState('');
  const [appliedIsActive, setAppliedIsActive] = useState('');
  const [filterOrderBy, setFilterOrderBy] = useState('tanggal_mulai');
  const [filterOrderDir, setFilterOrderDir] = useState<'asc' | 'desc'>('desc');
  const [appliedOrderBy, setAppliedOrderBy] = useState('tanggal_mulai');
  const [appliedOrderDir, setAppliedOrderDir] = useState<'asc' | 'desc'>('desc');

  // Create / Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<SippmPeriodeAkademik | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Confirm Delete
  const [deleteDialog, setDeleteDialog] = useState<{
    open: boolean;
    item: SippmPeriodeAkademik | null;
    loading: boolean;
  }>({ open: false, item: null, loading: false });

  const {
    register,
    control,
    handleSubmit,
    reset,
    getValues,
    setValue,
    setError,
    formState: { errors },
  } = useForm<PeriodeFormValues>({
    resolver: zodResolver(periodeSchema),
    defaultValues: {
      tahun_akademik: '2025/2026',
      semester: 'tahunan',
      nama_periode: 'Periode Akademik 2025/2026',
      tanggal_mulai: '2025-09-01',
      tanggal_selesai: '2026-08-31',
      is_active: true,
      keterangan: '',
    },
  });

  const fetchRows = useCallback(async () => {
    if (!canRead) return;
    try {
      setLoading(true);
      const res = await sippmService.getPeriodeAkademikList({
        search: appliedSearch || undefined,
        tahun_akademik: appliedTahunAkademik || undefined,
        semester: appliedSemester || undefined,
        is_active: appliedIsActive || undefined,
        sort_by: appliedOrderBy,
        sort_order: appliedOrderDir,
        per_page: limit,
        page,
      });
      setRows(Array.isArray(res.data) ? res.data : []);
      if (Array.isArray(res.available_years) && res.available_years.length > 0) {
        setAvailableYears(res.available_years);
      }
      if (res.meta) setMeta(res.meta);
    } catch {
      toast.error('Gagal memuat daftar periode akademik SIPPM.');
    } finally {
      setLoading(false);
    }
  }, [
    canRead,
    appliedSearch,
    appliedTahunAkademik,
    appliedSemester,
    appliedIsActive,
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
      void fetchRows();
    }, 0);
    return () => window.clearTimeout(t);
  }, [fetchRows]);

  const computeSuggestedDates = (ta: string, sem: 'tahunan' | 'ganjil' | 'genap') => {
    const startYr = Number((ta.split('/')[0] || '2025').trim()) || 2025;
    if (sem === 'ganjil') {
      return { start: `${startYr}-09-01`, end: `${startYr + 1}-02-28` };
    }
    if (sem === 'genap') {
      return { start: `${startYr + 1}-03-01`, end: `${startYr + 1}-08-31` };
    }
    return { start: `${startYr}-09-01`, end: `${startYr + 1}-08-31` };
  };

  const buildSuggestedName = (ta: string, sem: 'tahunan' | 'ganjil' | 'genap') => {
    if (sem === 'ganjil') return `Semester Ganjil ${ta}`;
    if (sem === 'genap') return `Semester Genap ${ta}`;
    return `Periode Akademik ${ta}`;
  };

  const handleOpenCreate = () => {
    const defaultTa = '2025/2026';
    const defaultSem: 'tahunan' | 'ganjil' | 'genap' = 'tahunan';
    const dates = computeSuggestedDates(defaultTa, defaultSem);
    setEditingItem(null);
    reset({
      tahun_akademik: defaultTa,
      semester: defaultSem,
      nama_periode: buildSuggestedName(defaultTa, defaultSem),
      tanggal_mulai: dates.start,
      tanggal_selesai: dates.end,
      is_active: true,
      keterangan: '',
    });
    setModalOpen(true);
  };

  const handleOpenEdit = (item: SippmPeriodeAkademik) => {
    setEditingItem(item);
    reset({
      tahun_akademik: item.tahun_akademik,
      semester: item.semester,
      nama_periode: item.nama_periode,
      tanggal_mulai: String(item.tanggal_mulai || '').slice(0, 10),
      tanggal_selesai: String(item.tanggal_selesai || '').slice(0, 10),
      is_active: Boolean(item.is_active),
      keterangan: item.keterangan || '',
    });
    setModalOpen(true);
  };

  const onSubmit = async (values: PeriodeFormValues) => {
    try {
      setSubmitting(true);
      const payload = {
        tahun_akademik: values.tahun_akademik,
        semester: values.semester,
        nama_periode: values.nama_periode.trim(),
        tanggal_mulai: values.tanggal_mulai,
        tanggal_selesai: values.tanggal_selesai,
        is_active: values.is_active,
        keterangan: values.keterangan?.trim() || null,
      };

      if (editingItem) {
        await sippmService.updatePeriodeAkademik(editingItem.id, payload);
        toast.success('Periode akademik khusus IKU 5 berhasil diperbarui.');
      } else {
        await sippmService.storePeriodeAkademik(payload);
        toast.success('Periode akademik khusus IKU 5 berhasil ditambahkan.');
      }

      setModalOpen(false);
      await fetchRows();
    } catch (err: unknown) {
      const errData = (err as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } })
        ?.response?.data;
      const overlapMsg = errData?.errors?.tanggal_mulai?.[0];
      if (overlapMsg) {
        setError('tanggal_mulai', { type: 'manual', message: overlapMsg });
      }
      toast.error(overlapMsg || errData?.message || 'Gagal menyimpan periode akademik.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (item: SippmPeriodeAkademik) => {
    try {
      await sippmService.updatePeriodeAkademik(item.id, { is_active: !item.is_active });
      toast.success(item.is_active ? 'Periode dinonaktifkan.' : 'Periode diaktifkan kembali.');
      await fetchRows();
    } catch (err: unknown) {
      const errData = (err as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } })
        ?.response?.data;
      toast.error(errData?.errors?.tanggal_mulai?.[0] || errData?.message || 'Gagal mengubah status periode.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteDialog.item) return;
    try {
      setDeleteDialog((prev) => ({ ...prev, loading: true }));
      await sippmService.deletePeriodeAkademik(deleteDialog.item.id);
      toast.success('Periode akademik khusus berhasil dihapus.');
      setDeleteDialog({ open: false, item: null, loading: false });
      await fetchRows();
    } catch {
      toast.error('Gagal menghapus periode akademik.');
      setDeleteDialog((prev) => ({ ...prev, loading: false }));
    }
  };

  const handleApplyFilter = () => {
    setAppliedSearch(search);
    setAppliedTahunAkademik(filterTahunAkademik);
    setAppliedSemester(filterSemester);
    setAppliedIsActive(filterIsActive);
    setAppliedOrderBy(filterOrderBy);
    setAppliedOrderDir(filterOrderDir);
    setPage(1);
    setShowFilter(false);
  };

  const handleResetFilter = () => {
    setSearch('');
    setAppliedSearch('');
    setFilterTahunAkademik('');
    setAppliedTahunAkademik('');
    setFilterSemester('');
    setAppliedSemester('');
    setFilterIsActive('');
    setAppliedIsActive('');
    setFilterOrderBy('tanggal_mulai');
    setFilterOrderDir('desc');
    setAppliedOrderBy('tanggal_mulai');
    setAppliedOrderDir('desc');
    setPage(1);
    setShowFilter(false);
  };

  const yearOptions = useMemo(
    () => availableYears.map((yr) => ({ value: yr, label: `Tahun Akademik ${yr}` })),
    [availableYears]
  );

  const columns: ColumnDef<SippmPeriodeAkademik>[] = [
    {
      key: 'nama_periode',
      label: 'PERIODE AKADEMIK',
      render: (item) => (
        <div className="space-y-0.5">
          <div className="font-bold text-slate-900 text-xs">{item.nama_periode}</div>
          <div className="text-2xs text-slate-500">
            TA {item.tahun_akademik}
            {item.keterangan ? ` • ${item.keterangan}` : ''}
          </div>
        </div>
      ),
    },
    {
      key: 'semester',
      label: 'CAKUPAN',
      render: (item) => (
        <Badge variant="blue" className="text-2xs">
          {SEMESTER_LABELS[item.semester] || item.semester}
        </Badge>
      ),
    },
    {
      key: 'tanggal_mulai',
      label: 'RENTANG TANGGAL PENARIKAN',
      render: (item) => (
        <div className="space-y-0.5">
          <div className="font-mono font-bold text-slate-900 text-xs">
            {formatDate(item.tanggal_mulai)} &ndash; {formatDate(item.tanggal_selesai)}
          </div>
          <div className="text-2xs text-slate-500 font-mono">
            {String(item.tanggal_mulai).slice(0, 10)} s.d. {String(item.tanggal_selesai).slice(0, 10)}
          </div>
        </div>
      ),
    },
    {
      key: 'is_active',
      label: 'STATUS',
      render: (item) =>
        item.is_active ? (
          <Badge variant="green" className="text-2xs inline-flex items-center gap-1">
            <CheckCircle2 size={11} /> Aktif
          </Badge>
        ) : (
          <Badge variant="gray" className="text-2xs inline-flex items-center gap-1">
            <XCircle size={11} /> Nonaktif
          </Badge>
        ),
    },
    {
      key: 'aksi',
      label: 'AKSI',
      align: 'right',
      render: (item) => {
        const menuItems = [
          ...(canUpdate
            ? [
                {
                  label: 'Ubah Tanggal / Info',
                  icon: <Pencil size={14} style={{ color: 'var(--module-primary, #0d9488)' }} />,
                  onClick: () => handleOpenEdit(item),
                },
                {
                  label: item.is_active ? 'Nonaktifkan Periode' : 'Aktifkan Periode',
                  icon: <CalendarRange size={14} className="text-slate-700" />,
                  onClick: () => handleToggleActive(item),
                },
              ]
            : []),
          ...(canDelete
            ? [
                {
                  label: 'Hapus Periode',
                  icon: <Trash2 size={14} className="text-rose-600" />,
                  onClick: () => setDeleteDialog({ open: true, item, loading: false }),
                  danger: true,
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
      <div className="space-y-6 animate-fade-in">
        <PageHeader title="Master Periode Akademik IKU 5" />
        <div className="card p-6 text-center space-y-2">
          <ShieldAlert size={52} className="mx-auto text-rose-500 opacity-60" />
          <h2 className="text-lg font-bold text-slate-900">Akses Terbatas</h2>
          <p className="text-xs text-slate-600">Anda tidak memiliki izin melihat Master Periode Akademik SIPPM.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      <PageHeader
        title="Master Periode Akademik Khusus (IKU 5)"
        description="Atur batas tanggal mulai dan selesai per tahun akademik/semester agar penarikan publikasi, HKI, paten, buku, dan hibah pada setiap bundle target IKU 5 akurat dan tidak pernah terhitung ganda."
        breadcrumbs={[
          { label: 'Portal SSO', href: '/dashboard' },
          { label: 'SIPPM', href: '/sippm' },
          { label: 'Master Periode Akademik' },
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
                Tambah Periode
              </Button>
            )}
          </div>
        }
      />

      <div
        className="p-4 rounded-xl border text-xs leading-relaxed flex items-start gap-3"
        style={{
          backgroundColor: 'var(--module-primary-subtle, rgba(13,148,136,0.08))',
          borderColor: 'var(--module-primary, #0d9488)',
          color: 'var(--text-primary)',
        }}
      >
        <CalendarRange size={18} className="shrink-0 mt-0.5" style={{ color: 'var(--module-primary, #0d9488)' }} />
        <div>
          <strong className="block mb-0.5">Aturan Anti-Dobel Penarikan Luaran IKU 5</strong>
          Sistem menolak penyimpanan dua periode aktif dengan tanggal bertabrakan. Saat bundle tahunan IKU 5 dibuka,
          publikasi ilmiah, HKI, paten, buku, dan hibah yang tanggalnya masuk rentang periode khusus di sini tidak
          akan ditarik ulang ke bundle tahun lain.
        </div>
      </div>

      <DataTable
        columns={columns}
        data={rows}
        meta={meta}
        isLoading={loading}
        onPageChange={(newPage) => setPage(newPage)}
        onLimitChange={(newLimit) => {
          setLimit(newLimit);
          setPage(1);
        }}
        emptyMessage="Belum ada periode akademik khusus yang diatur. Klik 'Tambah Periode' untuk menentukan batas tanggal penarikan luaran."
      />

      {/* Filter Drawer */}
      <Drawer
        open={showFilter}
        onClose={() => setShowFilter(false)}
        title="Filter Periode Akademik SIPPM"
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
            label="Cari Nama / Tahun Akademik"
            placeholder="Ketik tahun atau nama periode..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <Select
            label="Tahun Akademik"
            value={filterTahunAkademik}
            onChange={(val) => setFilterTahunAkademik(String(val))}
            options={[{ value: '', label: 'Semua Tahun Akademik' }, ...yearOptions]}
          />

          <Select
            label="Cakupan Semester"
            value={filterSemester}
            onChange={(val) => setFilterSemester(String(val))}
            options={[
              { value: '', label: 'Semua Cakupan' },
              { value: 'tahunan', label: SEMESTER_LABELS.tahunan },
              { value: 'ganjil', label: SEMESTER_LABELS.ganjil },
              { value: 'genap', label: SEMESTER_LABELS.genap },
            ]}
          />

          <Select
            label="Status Aktif"
            value={filterIsActive}
            onChange={(val) => setFilterIsActive(String(val))}
            options={[
              { value: '', label: 'Semua Status' },
              { value: 'true', label: 'Aktif' },
              { value: 'false', label: 'Nonaktif' },
            ]}
          />

          <hr className="border-t border-slate-200 my-2" />

          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Urut Berdasarkan"
              value={filterOrderBy}
              onChange={(val) => setFilterOrderBy(String(val))}
              options={[
                { value: 'tanggal_mulai', label: 'Tanggal Mulai' },
                { value: 'tanggal_selesai', label: 'Tanggal Selesai' },
                { value: 'tahun_akademik', label: 'Tahun Akademik' },
                { value: 'nama_periode', label: 'Nama Periode' },
                { value: 'semester', label: 'Cakupan Semester' },
                { value: 'is_active', label: 'Status Aktif' },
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

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingItem ? 'Ubah Periode Akademik Khusus' : 'Tambah Periode Akademik Khusus'}
        size="lg"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Controller
              name="tahun_akademik"
              control={control}
              render={({ field }) => (
                <Select
                  label="Tahun Akademik"
                  required
                  options={yearOptions}
                  value={field.value}
                  onChange={(val) => {
                    const nextTa = String(val || '2025/2026');
                    field.onChange(nextTa);
                    if (!editingItem) {
                      const curSem = getValues('semester');
                      const dates = computeSuggestedDates(nextTa, curSem);
                      setValue('tanggal_mulai', dates.start, { shouldValidate: true });
                      setValue('tanggal_selesai', dates.end, { shouldValidate: true });
                      setValue('nama_periode', buildSuggestedName(nextTa, curSem), { shouldValidate: true });
                    }
                  }}
                  error={errors.tahun_akademik?.message}
                />
              )}
            />

            <Controller
              name="semester"
              control={control}
              render={({ field }) => (
                <Select
                  label="Cakupan Periode / Semester"
                  required
                  options={[
                    { value: 'tahunan', label: SEMESTER_LABELS.tahunan },
                    { value: 'ganjil', label: SEMESTER_LABELS.ganjil },
                    { value: 'genap', label: SEMESTER_LABELS.genap },
                  ]}
                  value={field.value}
                  onChange={(val) => {
                    const nextSem = (val || 'tahunan') as 'tahunan' | 'ganjil' | 'genap';
                    field.onChange(nextSem);
                    if (!editingItem) {
                      const curTa = getValues('tahun_akademik');
                      const dates = computeSuggestedDates(curTa, nextSem);
                      setValue('tanggal_mulai', dates.start, { shouldValidate: true });
                      setValue('tanggal_selesai', dates.end, { shouldValidate: true });
                      setValue('nama_periode', buildSuggestedName(curTa, nextSem), { shouldValidate: true });
                    }
                  }}
                  error={errors.semester?.message}
                />
              )}
            />

            <Input
              label="Tanggal Mulai Penarikan"
              type="date"
              required
              error={errors.tanggal_mulai?.message}
              {...register('tanggal_mulai')}
            />

            <Input
              label="Tanggal Selesai Penarikan"
              type="date"
              required
              error={errors.tanggal_selesai?.message}
              {...register('tanggal_selesai')}
            />

            <div className="md:col-span-2">
              <Input
                label="Nama Periode"
                required
                placeholder="Contoh: Periode Akademik 2025/2026"
                error={errors.nama_periode?.message}
                {...register('nama_periode')}
              />
            </div>

            <Controller
              name="is_active"
              control={control}
              render={({ field }) => (
                <Select
                  label="Status Periode"
                  options={[
                    { value: 'true', label: 'Aktif (Digunakan untuk filter IKU 5)' },
                    { value: 'false', label: 'Nonaktif' },
                  ]}
                  value={field.value ? 'true' : 'false'}
                  onChange={(val) => field.onChange(val === 'true')}
                />
              )}
            />

            <div className="md:col-span-2">
              <Textarea
                label="Keterangan / Catatan Kebijakan (Opsional)"
                placeholder="Misal: Penarikan luaran SISTER dan hibah untuk TA 2025/2026..."
                error={errors.keterangan?.message}
                {...register('keterangan')}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" variant="primary" isLoading={submitting}>
              {editingItem ? 'Simpan Perubahan' : 'Simpan Periode'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Confirm Delete */}
      <ConfirmDialog
        isOpen={deleteDialog.open}
        onClose={() => setDeleteDialog({ open: false, item: null, loading: false })}
        onConfirm={handleConfirmDelete}
        isLoading={deleteDialog.loading}
        title="Hapus Periode Akademik Khusus"
        message={
          <span>
            Hapus periode <strong>{deleteDialog.item?.nama_periode}</strong>? Jika tidak ada periode aktif lain pada
            tahun akademik ini, bundle akan kembali ke pencocokan tahun kalender.
          </span>
        }
        confirmText="Hapus"
      />
    </div>
  );
}
