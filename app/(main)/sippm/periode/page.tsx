'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  Plus,
  Filter,
  Calendar,
  Clock,
  ShieldAlert,
  Edit,
  Trash2,
  RotateCcw,
} from 'lucide-react';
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
import { formatDate } from '@/lib/utils';
import type { PeriodeHibah } from '@/types/sippm.types';
import type { PaginationMeta } from '@/types/api.types';
import { useAuth } from '@/hooks/useAuth';

const periodeSchema = z.object({
  tahun_anggaran: z.string().min(4, 'Tahun anggaran wajib diisi (misal: 2026 atau 2026/2027)'),
  nama_gelombang: z.string().min(3, 'Nama gelombang / periode minimal 3 karakter'),
  tgl_buka_proposal: z.string().min(1, 'Tanggal buka proposal wajib diisi'),
  tgl_tutup_proposal: z.string().min(1, 'Tanggal tutup proposal wajib diisi'),
  tgl_tutup_monev: z.string().optional().nullable(),
  tgl_tutup_laporan: z.string().optional().nullable(),
  is_active: z.boolean().default(true),
});

type PeriodeFormValues = z.infer<typeof periodeSchema>;

export default function MasterPeriodePage() {
  const { hasPermission } = useAuth();
  const canRead = hasPermission('sippm.periode.read') || hasPermission('sippm.periode.manage');
  const canCreate = hasPermission('sippm.periode.create') || hasPermission('sippm.periode.manage');
  const canUpdate = hasPermission('sippm.periode.update') || hasPermission('sippm.periode.manage');
  const canDelete = hasPermission('sippm.periode.delete') || hasPermission('sippm.periode.manage');

  const [loading, setLoading] = useState(true);
  const [periodeList, setPeriodeList] = useState<PeriodeHibah[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();

  // Filter Drawer & Pagination state
  const [showFilter, setShowFilter] = useState(false);
  const [search, setSearch] = useState('');
  const [filterTahun, setFilterTahun] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterOrderBy, setFilterOrderBy] = useState('tahun_anggaran');
  const [filterOrderDir, setFilterOrderDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<PeriodeHibah | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<PeriodeFormValues>({
    resolver: zodResolver(periodeSchema) as any,
    defaultValues: {
      tahun_anggaran: `${new Date().getFullYear()}/${new Date().getFullYear() + 1}`,
      nama_gelombang: '',
      tgl_buka_proposal: '',
      tgl_tutup_proposal: '',
      tgl_tutup_monev: '',
      tgl_tutup_laporan: '',
      is_active: true,
    },
  });

  const fetchPeriode = useCallback(async () => {
    if (!canRead) return;
    setLoading(true);
    try {
      const params: Record<string, any> = {
        page,
        per_page: limit,
        search: search || undefined,
        tahun_anggaran: filterTahun || undefined,
        status: filterStatus || undefined,
        sort_by: filterOrderBy,
        sort_order: filterOrderDir,
      };

      const res: any = await sippmService.indexPeriode(params);
      if (res?.data) {
        const dataItems = Array.isArray(res.data.data)
          ? res.data.data
          : Array.isArray(res.data)
          ? res.data
          : (res.data as any)?.items || [];
        setPeriodeList(dataItems);
        if (res.data.meta) setMeta(res.data.meta);
        else if (res.meta) setMeta(res.meta);
      } else if (Array.isArray(res)) {
        setPeriodeList(res);
      } else {
        setPeriodeList([]);
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal memuat periode/gelombang hibah');
      setPeriodeList([]);
    } finally {
      setLoading(false);
    }
  }, [canRead, page, limit, search, filterTahun, filterStatus, filterOrderBy, filterOrderDir]);

  useEffect(() => {
    fetchPeriode();
  }, [fetchPeriode]);

  const handleOpenCreateModal = () => {
    setEditingItem(null);
    const year = new Date().getFullYear();
    reset({
      tahun_anggaran: `${year}/${year + 1}`,
      nama_gelombang: `Hibah Internal Gelombang I ${year}`,
      tgl_buka_proposal: `${year}-01-01`,
      tgl_tutup_proposal: `${year}-03-31`,
      tgl_tutup_monev: '',
      tgl_tutup_laporan: '',
      is_active: true,
    });
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (item: PeriodeHibah) => {
    setEditingItem(item);
    reset({
      tahun_anggaran: item.tahun_anggaran || '',
      nama_gelombang: item.nama_gelombang || item.nama_periode || '',
      tgl_buka_proposal: (item.tgl_buka_proposal || item.tgl_buka || '').slice(0, 10),
      tgl_tutup_proposal: (item.tgl_tutup_proposal || item.tgl_tutup || '').slice(0, 10),
      tgl_tutup_monev: item.tgl_tutup_monev ? String(item.tgl_tutup_monev).slice(0, 10) : '',
      tgl_tutup_laporan: item.tgl_tutup_laporan ? String(item.tgl_tutup_laporan).slice(0, 10) : '',
      is_active: Boolean(item.is_active),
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
      await sippmService.destroyPeriode(deleteConfirmId);
      toast.success('Gelombang periode hibah berhasil dihapus');
      fetchPeriode();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal menghapus periode hibah');
    } finally {
      setDeleting(false);
      setDeleteConfirmId(null);
    }
  };

  const onSubmit = async (data: PeriodeFormValues) => {
    if (editingItem ? !canUpdate : !canCreate) {
      toast.error('Akses Ditolak: Anda tidak memiliki permission mengelola periode.');
      return;
    }

    setSubmitting(true);
    try {
      const payload: any = {
        tahun_anggaran: data.tahun_anggaran,
        nama_gelombang: data.nama_gelombang,
        tgl_buka_proposal: data.tgl_buka_proposal,
        tgl_tutup_proposal: data.tgl_tutup_proposal,
        tgl_tutup_monev: data.tgl_tutup_monev || null,
        tgl_tutup_laporan: data.tgl_tutup_laporan || null,
        is_active: data.is_active,
      };

      if (editingItem) {
        await sippmService.updatePeriode(editingItem.id, payload);
        toast.success('Gelombang periode hibah berhasil diperbarui');
      } else {
        await sippmService.storePeriode(payload);
        toast.success('Gelombang periode hibah baru berhasil ditambahkan');
      }
      setIsModalOpen(false);
      reset();
      fetchPeriode();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal menyimpan periode hibah');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetFilter = () => {
    setSearch('');
    setFilterTahun('');
    setFilterStatus('');
    setFilterOrderBy('tahun_anggaran');
    setFilterOrderDir('desc');
    setPage(1);
    setShowFilter(false);
  };

  const columns: ColumnDef<PeriodeHibah>[] = [
    {
      key: 'tahun_anggaran',
      label: 'Tahun Anggaran',
      render: (row) => <span className="font-mono text-xs font-bold text-slate-800">{row.tahun_anggaran}</span>,
    },
    {
      key: 'nama_gelombang',
      label: 'Nama Gelombang / Periode',
      render: (row) => (
        <div className="space-y-0.5">
          <span className="font-bold text-xs text-slate-800 block">
            {row.nama_gelombang || row.nama_periode || '-'}
          </span>
          <span className="text-2xs text-slate-500 block">
            {row.proposal_kegiatan_count ?? 0} Proposal Terdaftar
          </span>
        </div>
      ),
    },
    {
      key: 'tgl_buka_proposal',
      label: 'Jadwal Pendaftaran Proposal',
      render: (row) => {
        const buka = row.tgl_buka_proposal || row.tgl_buka;
        const tutup = row.tgl_tutup_proposal || row.tgl_tutup;
        return (
          <div className="flex items-center gap-1.5 text-xs text-slate-700">
            <Clock size={14} className="text-slate-400 shrink-0" />
            <span>
              {buka ? formatDate(buka) : '-'} s/d {tutup ? formatDate(tutup) : '-'}
            </span>
          </div>
        );
      },
    },
    {
      key: 'tgl_tutup_laporan',
      label: 'Batas Monev & Laporan',
      render: (row) => (
        <div className="space-y-0.5 text-2xs text-slate-600">
          <div>Monev: {row.tgl_tutup_monev ? formatDate(row.tgl_tutup_monev) : '-'}</div>
          <div>Laporan: {row.tgl_tutup_laporan ? formatDate(row.tgl_tutup_laporan) : '-'}</div>
        </div>
      ),
    },
    {
      key: 'is_active',
      label: 'Status',
      align: 'center',
      render: (row) => (
        <Badge variant={row.is_active ? 'success' : 'gray'}>
          {row.is_active ? 'Aktif' : 'Tutup'}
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
            label: 'Edit Periode',
            icon: <Edit size={14} />,
            onClick: () => handleOpenEditModal(row),
          });
        }
        if (canDelete) {
          menuItems.push({
            label: 'Hapus Periode',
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
          title="Master Gelombang & Periode Hibah"
          description="Pengaturan jadwal penerimaan proposal hibah riset & pengabdian masyarakat"
        />
        <div className="card p-6 text-center">
          <ShieldAlert size={56} className="mx-auto mb-4 opacity-40" />
          <h2 className="text-xl font-bold mb-2">Akses Ditolak / Dibatasi</h2>
          <p className="max-w-[500px] mx-auto opacity-70">
            Peran Anda saat ini tidak memiliki permission untuk melihat Master Periode Hibah.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader
        title="Master Gelombang & Periode Hibah"
        description="Pengaturan jadwal penerimaan proposal, batas monev, dan pelaporan hibah"
        action={
          <div className="flex gap-2">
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
              <Button icon={<Plus size={16} />} onClick={handleOpenCreateModal}>
                Buat Periode Baru
              </Button>
            )}
          </div>
        }
      />

      {/* Main DataTable */}
      <DataTable
        columns={columns}
        data={periodeList}
        isLoading={loading}
        meta={meta}
        onPageChange={(newPage) => setPage(newPage)}
        onLimitChange={(newLimit) => {
          setLimit(newLimit);
          setPage(1);
        }}
        emptyMessage={
          <div className="py-8 text-center opacity-70">
            <Calendar size={48} className="mx-auto mb-4 opacity-40" />
            <p>Belum ada gelombang / periode hibah terdaftar.</p>
          </div>
        }
      />

      {/* Filter Drawer Slide Right-to-Left */}
      <Drawer
        open={showFilter}
        onClose={() => setShowFilter(false)}
        title="Filter & Urutkan Gelombang Hibah"
      >
        <div className="space-y-4">
          <Input
            label="Pencarian Nama Gelombang / Tahun"
            placeholder="Cari gelombang atau tahun anggaran..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />

          <Input
            label="Tahun Anggaran"
            placeholder="Contoh: 2026 atau 2026/2027"
            value={filterTahun}
            onChange={(e) => {
              setFilterTahun(e.target.value);
              setPage(1);
            }}
          />

          <Select
            label="Status Gelombang"
            value={filterStatus}
            onChange={(val) => {
              setFilterStatus(val);
              setPage(1);
            }}
            options={[
              { value: '', label: 'Semua Status' },
              { value: 'active', label: 'Aktif (Dibuka)' },
              { value: 'closed', label: 'Tutup / Nonaktif' },
            ]}
          />

          <hr style={{ borderTop: '1px solid var(--border-light)', margin: '0.5rem 0' }} />

          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Urut Berdasarkan"
              value={filterOrderBy}
              onChange={(val) => {
                setFilterOrderBy(val);
                setPage(1);
              }}
              options={[
                { value: 'tahun_anggaran', label: 'Tahun Anggaran' },
                { value: 'nama_gelombang', label: 'Nama Gelombang' },
                { value: 'tgl_buka_proposal', label: 'Tanggal Buka' },
                { value: 'tgl_tutup_proposal', label: 'Tanggal Tutup' },
                { value: 'tgl_tutup_laporan', label: 'Batas Laporan' },
                { value: 'is_active', label: 'Status' },
                { value: 'created_at', label: 'Tanggal Dibuat' },
              ]}
            />

            <Select
              label="Arah"
              value={filterOrderDir}
              onChange={(val) => {
                setFilterOrderDir(val as 'asc' | 'desc');
                setPage(1);
              }}
              options={[
                { value: 'desc', label: 'Z - A / Terbaru' },
                { value: 'asc', label: 'A - Z / Terlama' },
              ]}
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
            <Button variant="outline" icon={<RotateCcw size={14} />} onClick={handleResetFilter}>
              Reset
            </Button>
            <Button variant="primary" onClick={() => setShowFilter(false)}>
              Terapkan
            </Button>
          </div>
        </div>
      </Drawer>

      {/* Modal Form */}
      <Modal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingItem ? 'Edit Gelombang Periode Hibah' : 'Buat Gelombang Periode Baru'}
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
              {editingItem ? 'Simpan Perubahan' : 'Simpan Periode'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Tahun Anggaran"
              required
              placeholder="2026/2027"
              error={errors.tahun_anggaran?.message}
              {...register('tahun_anggaran')}
            />

            <Input
              label="Nama Gelombang / Periode"
              required
              placeholder="Misal: Gelombang I 2026"
              error={errors.nama_gelombang?.message}
              {...register('nama_gelombang')}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Tanggal Buka Proposal"
              type="date"
              required
              error={errors.tgl_buka_proposal?.message}
              {...register('tgl_buka_proposal')}
            />

            <Input
              label="Tanggal Tutup Proposal"
              type="date"
              required
              error={errors.tgl_tutup_proposal?.message}
              {...register('tgl_tutup_proposal')}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Batas Akhir Monev (Opsional)"
              type="date"
              error={errors.tgl_tutup_monev?.message}
              {...register('tgl_tutup_monev')}
            />

            <Input
              label="Batas Akhir Laporan (Opsional)"
              type="date"
              error={errors.tgl_tutup_laporan?.message}
              {...register('tgl_tutup_laporan')}
            />
          </div>

          <Checkbox
            label="Aktifkan Gelombang / Periode Ini"
            checked={watch('is_active')}
            onChange={(e) => setValue('is_active', e.target.checked)}
          />
        </form>
      </Modal>

      {/* Confirm Dialog for Delete */}
      <ConfirmDialog
        isOpen={!!deleteConfirmId}
        onClose={() => setDeleteConfirmId(null)}
        onConfirm={executeDelete}
        title="Konfirmasi Hapus Periode"
        message="Apakah Anda yakin ingin menghapus data gelombang periode hibah ini? Tindakan ini tidak dapat dibatalkan."
        confirmText="Ya, Hapus"
        variant="danger"
        isLoading={deleting}
      />
    </div>
  );
}
