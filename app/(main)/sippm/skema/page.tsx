'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Filter, Layers, ShieldAlert, Edit, Trash2, FileText, RotateCcw } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { PageHeader } from '@/components/layout/PageHeader';
import { Drawer } from '@/components/ui/Drawer';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Checkbox } from '@/components/ui/Checkbox';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable, ColumnDef } from '@/components/ui/DataTable';
import { DropdownMenu, DropdownMenuItem } from '@/components/ui/DropdownMenu';
import { Badge } from '@/components/ui/Badge';
import { sippmService } from '@/services/sippm.service';
import type { SkemaKegiatan } from '@/types/sippm.types';
import type { PaginationMeta } from '@/types/api.types';
import { useAuth } from '@/hooks/useAuth';

const skemaSchema = z.object({
  nama_skema: z.string().min(3, 'Nama skema minimal 3 karakter'),
  kode_skema: z.string().min(2, 'Kode skema minimal 2 karakter'),
  jenis_kegiatan: z.enum(['penelitian', 'pengabdian'] as const),
  sumber_dana: z.enum(['internal', 'dikti_bima', 'mitra_industri', 'mandiri'] as const),
  maksimal_dana: z.number().min(1000000, 'Dana minimal Rp 1.000.000'),
  is_active: z.boolean(),
});

type SkemaFormValues = z.infer<typeof skemaSchema>;

export default function MasterSkemaPage() {
  const { hasPermission } = useAuth();
  const canRead = hasPermission('sippm.skema.read') || hasPermission('sippm.skema.manage');
  const canCreate = hasPermission('sippm.skema.create') || hasPermission('sippm.skema.manage');
  const canUpdate = hasPermission('sippm.skema.update') || hasPermission('sippm.skema.manage');
  const canDelete = hasPermission('sippm.skema.delete') || hasPermission('sippm.skema.manage');

  const [loading, setLoading] = useState(true);
  const [skemaList, setSkemaList] = useState<SkemaKegiatan[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();

  // Filter Drawer & Pagination state
  const [showFilter, setShowFilter] = useState(false);
  const [search, setSearch] = useState('');
  const [filterJenis, setFilterJenis] = useState('');
  const [filterSumberDana, setFilterSumberDana] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterOrderBy, setFilterOrderBy] = useState('created_at');
  const [filterOrderDir, setFilterOrderDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<SkemaKegiatan | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<SkemaFormValues>({
    resolver: zodResolver(skemaSchema),
    defaultValues: {
      nama_skema: '',
      kode_skema: '',
      jenis_kegiatan: 'penelitian',
      sumber_dana: 'internal',
      maksimal_dana: 25000000,
      is_active: true,
    },
  });

  const fetchSkema = useCallback(async () => {
    if (!canRead) return;
    setLoading(true);
    try {
      const params: Record<string, any> = {
        page,
        limit,
        search: search || undefined,
        jenis_kegiatan: filterJenis || undefined,
        sumber_dana: filterSumberDana || undefined,
        is_active: filterStatus || undefined,
        orderBy: filterOrderBy,
        orderDir: filterOrderDir,
      };

      const res: any = await sippmService.indexSkema(params);
      if (res?.data) {
        const dataItems = Array.isArray(res.data.data)
          ? res.data.data
          : Array.isArray(res.data)
          ? res.data
          : (res.data as any)?.items || [];
        setSkemaList(dataItems);
        if (res.data.meta) setMeta(res.data.meta);
        else if (res.meta) setMeta(res.meta);
      } else if (Array.isArray(res)) {
        setSkemaList(res);
      } else {
        setSkemaList([]);
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal memuat skema kegiatan');
      setSkemaList([]);
    } finally {
      setLoading(false);
    }
  }, [canRead, page, limit, search, filterJenis, filterSumberDana, filterStatus, filterOrderBy, filterOrderDir]);

  useEffect(() => {
    fetchSkema();
  }, [fetchSkema]);

  const handleOpenCreateModal = () => {
    setEditingItem(null);
    reset({
      nama_skema: '',
      kode_skema: '',
      jenis_kegiatan: 'penelitian',
      sumber_dana: 'internal',
      maksimal_dana: 25000000,
      is_active: true,
    });
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (item: SkemaKegiatan) => {
    setEditingItem(item);
    reset({
      nama_skema: item.nama || item.nama_skema || '',
      kode_skema: item.kode || item.kode_skema || '',
      jenis_kegiatan: (item.tipe || item.jenis_kegiatan || 'penelitian') as any,
      sumber_dana: ((item.sumber_dana || 'internal') as any),
      maksimal_dana: Number(item.maksimal_anggaran || item.maksimal_dana || 25000000),
      is_active: item.is_active !== false,
    });
    setIsModalOpen(true);
  };

  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handleDelete = (id: number) => {
    setDeleteConfirmId(id);
  };

  const executeDelete = async () => {
    if (!deleteConfirmId) return;
    try {
      setDeleting(true);
      await sippmService.destroySkema(deleteConfirmId);
      toast.success('Skema kegiatan berhasil dihapus');
      fetchSkema();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal menghapus skema kegiatan');
    } finally {
      setDeleting(false);
      setDeleteConfirmId(null);
    }
  };

  const onSubmit = async (data: SkemaFormValues) => {
    const isAllowed = editingItem ? canUpdate : canCreate;
    if (!isAllowed) {
      toast.error('Akses Ditolak: Anda tidak memiliki permission mengelola skema.');
      return;
    }

    setSubmitting(true);
    try {
      if (editingItem) {
        await sippmService.updateSkema(editingItem.id, data);
        toast.success('Skema kegiatan berhasil diperbarui');
      } else {
        await sippmService.storeSkema(data);
        toast.success('Skema kegiatan baru berhasil ditambahkan');
      }
      setIsModalOpen(false);
      reset();
      fetchSkema();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal menyimpan skema kegiatan');
    } finally {
      setSubmitting(false);
    }
  };

  const formatRupiah = (val: number) => {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(val);
  };

  const columns: ColumnDef<SkemaKegiatan>[] = [
    {
      key: 'kode_skema',
      label: 'Kode',
      render: (row) => (
        <span className="font-mono text-xs font-bold">{row.kode || row.kode_skema || 'SKM'}</span>
      ),
    },
    {
      key: 'nama_skema',
      label: 'Nama Skema',
      render: (row) => <span className="font-bold text-xs">{row.nama || row.nama_skema || '-'}</span>,
    },
    {
      key: 'jenis_kegiatan',
      label: 'Jenis Kegiatan',
      render: (row) => {
        const jenis = row.tipe || row.jenis_kegiatan || 'penelitian';
        return (
          <Badge variant={jenis === 'penelitian' ? 'blue' : 'success'}>
            {jenis.toUpperCase()}
          </Badge>
        );
      },
    },
    {
      key: 'sumber_dana',
      label: 'Sumber Dana',
      render: (row) => {
        const sumber = row.sumber_dana || 'internal';
        const labelMap: Record<string, string> = {
          internal: 'Internal LPPM',
          dikti_bima: 'Kemendikbud (BIMA)',
          mitra_industri: 'Mitra Industri',
          mandiri: 'Mandiri',
        };
        return <span className="capitalize font-medium opacity-80 text-xs">{labelMap[sumber] || sumber.replace(/_/g, ' ')}</span>;
      },
    },
    {
      key: 'maksimal_dana',
      label: 'Maksimal Dana',
      render: (row) => (
        <span className="font-bold text-xs">{formatRupiah(Number(row.maksimal_anggaran || row.maksimal_dana || 0))}</span>
      ),
    },
    {
      key: 'is_active',
      label: 'Status',
      render: (row) => (
        <Badge variant={row.is_active !== false ? 'success' : 'gray'}>
          {row.is_active !== false ? 'Aktif' : 'Non-Aktif'}
        </Badge>
      ),
    },
    {
      key: 'aksi',
      label: 'Aksi',
      align: 'right',
      render: (row) => {
        const menuItems: DropdownMenuItem[] = [];
        if (canUpdate) {
          menuItems.push({
            label: 'Edit Skema',
            icon: <Edit size={14} />,
            onClick: () => handleOpenEditModal(row),
          });
        }
        if (canDelete) {
          menuItems.push({
            label: 'Hapus Skema',
            icon: <Trash2 size={14} />,
            variant: 'danger',
            onClick: () => handleDelete(row.id),
          });
        }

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
      <div className="animate-fade-in space-y-6">
        <PageHeader
          title="Master Skema Kegiatan"
          description="Kelola skema hibah penelitian & pengabdian masyarakat beserta pagu maksimal dana"
        />
        <div className="card p-6 text-center">
          <ShieldAlert size={56} className="mx-auto mb-4 opacity-40" />
          <h2 className="text-xl font-bold mb-2">Akses Ditolak / Dibatasi</h2>
          <p className="max-w-[500px] mx-auto opacity-70">
            Peran Anda saat ini tidak memiliki permission untuk melihat Master Skema Kegiatan.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader
        title="Master Skema Kegiatan"
        description="Kelola skema hibah penelitian & pengabdian masyarakat beserta pagu maksimal dana"
        action={
          <div className="flex gap-2">
            <Button
              variant="outline"
              icon={<Filter size={16} />}
              style={{ borderColor: 'var(--module-primary, #0d9488)', color: 'var(--module-primary, #0d9488)' }}
              onClick={() => setShowFilter(true)}
            >
              Filter
            </Button>
            {canCreate && (
              <Button icon={<Plus size={16} />} onClick={handleOpenCreateModal}>
                Tambah Skema Baru
              </Button>
            )}
          </div>
        }
      />

      {/* Main DataTable */}
      <DataTable
        columns={columns}
        data={skemaList}
        isLoading={loading}
        meta={meta}
        onPageChange={(newPage) => setPage(newPage)}
        onLimitChange={(newLimit) => {
          setLimit(newLimit);
          setPage(1);
        }}
        emptyMessage={
          <div className="py-8 text-center opacity-70">
            <Layers size={48} className="mx-auto mb-4 opacity-40" />
            <p>Belum ada skema kegiatan terdaftar.</p>
          </div>
        }
      />

      {/* Filter Drawer Slide Right-to-Left */}
      <Drawer
        open={showFilter}
        onClose={() => setShowFilter(false)}
        title="Filter & Urutkan Skema Kegiatan"
        footer={
          <div className="flex justify-between gap-3">
            <Button
              variant="outline"
              icon={<RotateCcw size={16} />}
              onClick={() => {
                setSearch('');
                setFilterJenis('');
                setFilterSumberDana('');
                setFilterStatus('');
                setFilterOrderBy('created_at');
                setFilterOrderDir('desc');
                setPage(1);
                setShowFilter(false);
              }}
            >
              Reset
            </Button>
            <Button onClick={() => setShowFilter(false)}>
              Terapkan Filter
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <Input
            label="Pencarian Skema / Kode"
            placeholder="Cari skema atau kode..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />

          <Select
            label="Filter Jenis Kegiatan"
            value={filterJenis}
            onChange={(val) => {
              setFilterJenis(val);
              setPage(1);
            }}
            options={[
              { value: '', label: 'Semua Jenis' },
              { value: 'penelitian', label: 'Penelitian' },
              { value: 'pengabdian', label: 'Pengabdian Masyarakat' },
            ]}
          />

          <Select
            label="Filter Sumber Dana"
            value={filterSumberDana}
            onChange={(val) => {
              setFilterSumberDana(val);
              setPage(1);
            }}
            options={[
              { value: '', label: 'Semua Sumber Dana' },
              { value: 'internal', label: 'Dana Internal LPPM' },
              { value: 'dikti_bima', label: 'Kemendikbudristek (BIMA/DRTPM)' },
              { value: 'mitra_industri', label: 'Mitra Industri / Kerjasama' },
              { value: 'mandiri', label: 'Mandiri' },
            ]}
          />

          <Select
            label="Filter Status"
            value={filterStatus}
            onChange={(val) => {
              setFilterStatus(val);
              setPage(1);
            }}
            options={[
              { value: '', label: 'Semua Status' },
              { value: 'true', label: 'Aktif' },
              { value: 'false', label: 'Non-Aktif' },
            ]}
          />

          <hr className="border-t border-slate-200 my-2" />

          {/* Grid 2 Kolom Sorting */}
          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Urut Berdasarkan"
              value={filterOrderBy}
              onChange={(val) => setFilterOrderBy(val)}
              options={[
                { value: 'created_at', label: 'Tanggal Dibuat' },
                { value: 'kode_skema', label: 'Kode Skema' },
                { value: 'nama_skema', label: 'Nama Skema' },
                { value: 'jenis_kegiatan', label: 'Jenis Kegiatan' },
                { value: 'sumber_dana', label: 'Sumber Dana' },
                { value: 'maksimal_dana', label: 'Maksimal Dana' },
                { value: 'is_active', label: 'Status' },
              ]}
            />

            <Select
              label="Arah Pengurutan"
              value={filterOrderDir}
              onChange={(val) => setFilterOrderDir(val as 'asc' | 'desc')}
              options={[
                { value: 'desc', label: 'Mundur (DESC)' },
                { value: 'asc', label: 'Maju (ASC)' },
              ]}
            />
          </div>
        </div>
      </Drawer>

      {/* Modal Form <= 5 inputs (Grid 2 Kolom per Admin CRUD Rule 8) */}
      <Modal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingItem ? 'Edit Skema Kegiatan' : 'Tambah Skema Kegiatan Baru'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsModalOpen(false)}>
              Batal
            </Button>
            <Button
              onClick={handleSubmit(onSubmit)}
              loading={submitting}
              disabled={submitting}
            >
              {editingItem ? 'Simpan Perubahan' : 'Simpan Skema'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Kode Skema"
              required
              placeholder="Misal: SKM-PD"
              error={errors.kode_skema?.message}
              {...register('kode_skema')}
            />

            <Input
              label="Maksimal Dana (Rp)"
              type="number"
              required
              placeholder="25000000"
              error={errors.maksimal_dana?.message}
              {...register('maksimal_dana', { valueAsNumber: true })}
            />
          </div>

          <Input
            label="Nama Skema Kegiatan"
            required
            placeholder="Misal: Penelitian Dasar Dosen Pemula"
            error={errors.nama_skema?.message}
            {...register('nama_skema')}
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Select
              label="Jenis Kegiatan"
              required
              value={watch('jenis_kegiatan')}
              onChange={(val) => setValue('jenis_kegiatan', val as any)}
              options={[
                { value: 'penelitian', label: 'Penelitian' },
                { value: 'pengabdian', label: 'Pengabdian Masyarakat' },
              ]}
              error={errors.jenis_kegiatan?.message}
            />

            <Select
              label="Sumber Pendanaan"
              required
              value={watch('sumber_dana')}
              onChange={(val) => setValue('sumber_dana', val as any)}
              options={[
                { value: 'internal', label: 'Dana Internal LPPM' },
                { value: 'dikti_bima', label: 'Kemendikbudristek (BIMA/DRTPM)' },
                { value: 'mitra_industri', label: 'Mitra Industri / Kerjasama' },
                { value: 'mandiri', label: 'Mandiri' },
              ]}
              error={errors.sumber_dana?.message}
            />
          </div>

          <div className="pt-1">
            <Checkbox
              label="Skema Aktif (dapat dipilih saat pengajuan hibah)"
              checked={watch('is_active')}
              onChange={(e) => setValue('is_active', e.target.checked)}
            />
          </div>
        </form>
      </Modal>

      {/* Confirm Dialog for Delete */}
      <ConfirmDialog
        isOpen={!!deleteConfirmId}
        onClose={() => setDeleteConfirmId(null)}
        onConfirm={executeDelete}
        title="Konfirmasi Hapus Skema Kegiatan"
        message="Apakah Anda yakin ingin menghapus skema kegiatan ini? Tindakan ini tidak dapat dibatalkan."
        confirmText="Ya, Hapus"
        variant="danger"
        isLoading={deleting}
      />
    </div>
  );
}
