'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Edit2, Filter, Plus, ShieldAlert, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { Checkbox } from '@/components/ui/Checkbox';
import { Modal } from '@/components/ui/Modal';
import { Drawer } from '@/components/ui/Drawer';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable, type ColumnDef } from '@/components/ui/DataTable';
import { DropdownMenu, type DropdownMenuItem } from '@/components/ui/DropdownMenu';
import { Badge } from '@/components/ui/Badge';
import { sippmService, type MasterResourceSlug } from '@/services/sippm.service';
import type { MasterReferensiItem } from '@/types/sippm.types';
import type { PaginationMeta } from '@/types/api.types';
import { useAuth } from '@/hooks/useAuth';

const simpleMasterSchema = z.object({
  kode: z.string().max(50, 'Kode maksimal 50 karakter').optional(),
  nama: z.string().min(2, 'Nama minimal 2 karakter').max(150, 'Nama maksimal 150 karakter'),
  deskripsi: z.string().optional(),
  is_active: z.boolean().default(true),
});

type SimpleMasterFormValues = z.infer<typeof simpleMasterSchema>;

interface SimpleMasterCrudPanelProps {
  resource: Exclude<MasterResourceSlug, 'jenis-luaran' | 'template-dokumen'>;
  entityLabel: string;
  standaloneTitle?: string;
  standaloneDescription?: string;
  externalFilterSignal?: number;
  externalCreateSignal?: number;
}

export function SimpleMasterCrudPanel({
  resource,
  entityLabel,
  standaloneTitle,
  standaloneDescription,
  externalFilterSignal,
  externalCreateSignal,
}: SimpleMasterCrudPanelProps) {
  const { hasPermission } = useAuth();
  const canRead = hasPermission('sippm.master.read') || hasPermission('sippm.proposal.read');
  const canCreate = hasPermission('sippm.master.create');
  const canUpdate = hasPermission('sippm.master.update');
  const canDelete = hasPermission('sippm.master.delete');

  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<MasterReferensiItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();

  const [showFilter, setShowFilter] = useState(false);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [sortBy, setSortBy] = useState('nama');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MasterReferensiItem | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleteModal, setDeleteModal] = useState<{ isOpen: boolean; item: MasterReferensiItem | null; isLoading: boolean }>({
    isOpen: false,
    item: null,
    isLoading: false,
  });

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<SimpleMasterFormValues>({
    resolver: zodResolver(simpleMasterSchema) as any,
    defaultValues: { kode: '', nama: '', deskripsi: '', is_active: true },
  });

  const fetchItems = useCallback(async () => {
    if (!canRead) return;
    setLoading(true);
    try {
      const res: any = await sippmService.indexMaster(resource, {
        page,
        per_page: limit,
        search: search || undefined,
        is_active: filterStatus !== 'all' ? filterStatus : undefined,
        sort_by: sortBy,
        sort_order: sortDir,
      });
      setItems(Array.isArray(res?.data) ? res.data : []);
      if (res?.meta) setMeta(res.meta);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || `Gagal memuat data ${entityLabel}`);
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [canRead, resource, entityLabel, page, limit, search, filterStatus, sortBy, sortDir]);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  useEffect(() => {
    if (externalFilterSignal && externalFilterSignal > 0) {
      setShowFilter(true);
    }
  }, [externalFilterSignal]);

  const handleOpenCreate = useCallback(() => {
    setEditingItem(null);
    reset({ kode: '', nama: '', deskripsi: '', is_active: true });
    setModalOpen(true);
  }, [reset]);

  useEffect(() => {
    if (externalCreateSignal && externalCreateSignal > 0) {
      handleOpenCreate();
    }
  }, [externalCreateSignal, handleOpenCreate]);

  const handleOpenEdit = (item: MasterReferensiItem) => {
    setEditingItem(item);
    reset({
      kode: item.kode || '',
      nama: item.nama || '',
      deskripsi: item.deskripsi || '',
      is_active: item.is_active !== false,
    });
    setModalOpen(true);
  };

  const onSubmit = async (data: SimpleMasterFormValues) => {
    try {
      setSubmitting(true);
      if (editingItem) {
        await sippmService.updateMaster(resource, editingItem.id, data);
        toast.success(`${entityLabel} berhasil diperbarui`);
      } else {
        await sippmService.storeMaster(resource, data);
        toast.success(`${entityLabel} berhasil ditambahkan`);
      }
      setModalOpen(false);
      fetchItems();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || `Gagal menyimpan ${entityLabel}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteModal.item) return;
    try {
      setDeleteModal((prev) => ({ ...prev, isLoading: true }));
      await sippmService.destroyMaster(resource, deleteModal.item.id);
      toast.success(`${entityLabel} berhasil dihapus`);
      setDeleteModal({ isOpen: false, item: null, isLoading: false });
      fetchItems();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || `Gagal menghapus ${entityLabel}`);
      setDeleteModal((prev) => ({ ...prev, isLoading: false }));
    }
  };

  const columns: ColumnDef<MasterReferensiItem>[] = [
    {
      key: 'kode',
      label: 'Kode',
      render: (row) => (
        <span className="font-mono font-bold text-xs" style={{ color: 'var(--module-primary, #0d9488)' }}>
          {row.kode || '-'}
        </span>
      ),
    },
    {
      key: 'nama',
      label: `Nama ${entityLabel}`,
      render: (row) => (
        <div>
          <div className="font-bold text-slate-800 text-xs">{row.nama}</div>
          <div className="text-2xs text-slate-400 line-clamp-1">{row.deskripsi || '-'}</div>
        </div>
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
            label: 'Edit',
            icon: <Edit2 size={14} />,
            onClick: () => handleOpenEdit(row),
          });
        }
        if (canDelete) {
          menuItems.push({
            label: 'Hapus',
            icon: <Trash2 size={14} />,
            variant: 'danger',
            onClick: () => setDeleteModal({ isOpen: true, item: row, isLoading: false }),
          });
        }
        if (menuItems.length === 0) return <span className="text-2xs text-slate-400">-</span>;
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
      <div className="card p-6 text-center">
        <ShieldAlert size={48} className="mx-auto mb-3 opacity-40 text-rose-500" />
        <p className="text-sm font-bold">Akses Ditolak</p>
        <p className="text-xs text-slate-500 mt-1">Anda tidak memiliki permission melihat Master {entityLabel}.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {standaloneTitle && (
        <PageHeader
          title={standaloneTitle}
          description={standaloneDescription}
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
                <Button icon={<Plus size={16} />} onClick={handleOpenCreate}>
                  Tambah {entityLabel}
                </Button>
              )}
            </div>
          }
        />
      )}

      <DataTable
        columns={columns}
        data={items}
        isLoading={loading}
        meta={meta}
        onPageChange={(p) => setPage(p)}
        onLimitChange={(l) => {
          setLimit(l);
          setPage(1);
        }}
      />

      {/* Modal Create / Edit (<= 4 inputs) */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingItem ? `Edit ${entityLabel}` : `Tambah ${entityLabel}`}
        size="md"
      >
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Kode (Opsional)"
              placeholder="Misal: KODE-01"
              error={errors.kode?.message}
              {...register('kode')}
            />
            <Input
              label={`Nama ${entityLabel}`}
              required
              placeholder={`Masukkan nama ${entityLabel.toLowerCase()}...`}
              error={errors.nama?.message}
              {...register('nama')}
            />
            <div className="md:col-span-2">
              <Textarea
                label="Deskripsi"
                rows={3}
                placeholder="Keterangan singkat..."
                error={errors.deskripsi?.message}
                {...register('deskripsi')}
              />
            </div>
            <div className="md:col-span-2">
              <Checkbox
                label="Status Aktif"
                checked={watch('is_active')}
                onChange={(e) => setValue('is_active', e.target.checked)}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" isLoading={submitting}>
              Simpan
            </Button>
          </div>
        </form>
      </Modal>

      {/* Filter Drawer */}
      <Drawer open={showFilter} onClose={() => setShowFilter(false)} title={`Filter ${entityLabel}`}>
        <div className="space-y-4">
          <Input
            label="Pencarian Kode / Nama"
            placeholder="Cari..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />

          <Select
            label="Status"
            value={filterStatus}
            onChange={(val) => {
              setFilterStatus(val);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'Semua Status' },
              { value: 'true', label: 'Aktif' },
              { value: 'false', label: 'Non-Aktif' },
            ]}
          />

          <hr className="border-t border-slate-200 my-2" />

          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Urut Berdasarkan"
              value={sortBy}
              onChange={(val) => setSortBy(val)}
              options={[
                { value: 'nama', label: 'Nama' },
                { value: 'kode', label: 'Kode' },
                { value: 'is_active', label: 'Status' },
                { value: 'created_at', label: 'Tanggal Dibuat' },
              ]}
            />
            <Select
              label="Arah"
              value={sortDir}
              onChange={(val) => setSortDir(val as 'asc' | 'desc')}
              options={[
                { value: 'asc', label: 'A - Z (Naik)' },
                { value: 'desc', label: 'Z - A (Turun)' },
              ]}
            />
          </div>
        </div>
      </Drawer>

      <ConfirmDialog
        isOpen={deleteModal.isOpen}
        onClose={() => setDeleteModal({ isOpen: false, item: null, isLoading: false })}
        onConfirm={handleConfirmDelete}
        isLoading={deleteModal.isLoading}
        title={`Hapus ${entityLabel}`}
        message={
          <span>
            Apakah Anda yakin ingin menghapus <strong>{deleteModal.item?.nama}</strong>? Tindakan ini tidak dapat dibatalkan.
          </span>
        }
        confirmText="Hapus"
        cancelText="Batal"
        variant="danger"
      />
    </div>
  );
}
