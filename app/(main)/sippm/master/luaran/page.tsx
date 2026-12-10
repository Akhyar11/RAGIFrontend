'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Edit2, Filter, Plus, RotateCcw, ShieldAlert, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { AsyncSelect } from '@/components/ui/AsyncSelect';
import { Textarea } from '@/components/ui/Textarea';
import { Checkbox } from '@/components/ui/Checkbox';
import { Modal } from '@/components/ui/Modal';
import { Drawer } from '@/components/ui/Drawer';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable, type ColumnDef } from '@/components/ui/DataTable';
import { DropdownMenu, type DropdownMenuItem } from '@/components/ui/DropdownMenu';
import { Badge } from '@/components/ui/Badge';
import { SimpleMasterCrudPanel } from '@/components/sippm/SimpleMasterCrudPanel';
import { sippmService } from '@/services/sippm.service';
import type { MasterJenisLuaran } from '@/types/sippm.types';
import type { PaginationMeta } from '@/types/api.types';
import { useAuth } from '@/hooks/useAuth';

const jenisLuaranSchema = z.object({
  kategori_luaran_id: z.number({ message: 'Pilih kategori luaran' }).min(1, 'Pilih kategori luaran'),
  kode: z.string().max(50, 'Kode maksimal 50 karakter').optional(),
  nama: z.string().min(2, 'Nama minimal 2 karakter').max(150, 'Nama maksimal 150 karakter'),
  deskripsi: z.string().optional(),
  is_active: z.boolean().default(true),
});

type JenisLuaranFormValues = z.infer<typeof jenisLuaranSchema>;

export default function MasterLuaranPage() {
  const { hasPermission } = useAuth();
  const canRead = hasPermission('sippm.master.read');
  const canCreate = hasPermission('sippm.master.create');
  const canUpdate = hasPermission('sippm.master.update');
  const canDelete = hasPermission('sippm.master.delete');

  const [activeTab, setActiveTab] = useState<'kategori' | 'jenis'>('kategori');
  const [katFilterSignal, setKatFilterSignal] = useState(0);
  const [katCreateSignal, setKatCreateSignal] = useState(0);

  // Jenis Luaran State
  const [loading, setLoading] = useState(true);
  const [jenisList, setJenisList] = useState<MasterJenisLuaran[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [showJenisFilter, setShowJenisFilter] = useState(false);
  const [search, setSearch] = useState('');
  const [filterKategoriId, setFilterKategoriId] = useState<string>('all');
  const [selectedKategoriFilter, setSelectedKategoriFilter] = useState<any>(null);
  const [filterStatus, setFilterStatus] = useState('all');
  const [sortBy, setSortBy] = useState('nama');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MasterJenisLuaran | null>(null);
  const [selectedKategoriForm, setSelectedKategoriForm] = useState<any>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleteModal, setDeleteModal] = useState<{ isOpen: boolean; item: MasterJenisLuaran | null; isLoading: boolean }>({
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
  } = useForm<JenisLuaranFormValues>({
    resolver: zodResolver(jenisLuaranSchema) as any,
    defaultValues: { kategori_luaran_id: undefined as any, kode: '', nama: '', deskripsi: '', is_active: true },
  });

  const fetchJenisLuaran = useCallback(async () => {
    if (!canRead || activeTab !== 'jenis') return;
    setLoading(true);
    try {
      const res: any = await sippmService.indexMaster<MasterJenisLuaran>('jenis-luaran', {
        page,
        per_page: limit,
        search: search || undefined,
        kategori_luaran_id: filterKategoriId !== 'all' ? Number(filterKategoriId) : undefined,
        is_active: filterStatus !== 'all' ? filterStatus : undefined,
        sort_by: sortBy,
        sort_order: sortDir,
      });
      setJenisList(Array.isArray(res?.data) ? res.data : []);
      if (res?.meta) setMeta(res.meta);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal memuat jenis luaran');
      setJenisList([]);
    } finally {
      setLoading(false);
    }
  }, [canRead, activeTab, page, limit, search, filterKategoriId, filterStatus, sortBy, sortDir]);

  useEffect(() => {
    fetchJenisLuaran();
  }, [fetchJenisLuaran]);

  const loadKategoriOptions = useCallback(async (inputValue: string, includeAll = false) => {
    try {
      const res: any = await sippmService.indexMaster('kategori-luaran', {
        search: inputValue || undefined,
        per_page: 50,
      });
      const list = (res?.data || []).map((k: any) => ({ value: k.id, label: k.nama }));
      return includeAll ? [{ value: 'all', label: 'Semua Kategori' }, ...list] : list;
    } catch {
      return includeAll ? [{ value: 'all', label: 'Semua Kategori' }] : [];
    }
  }, []);

  const handleOpenCreateJenis = () => {
    setEditingItem(null);
    setSelectedKategoriForm(null);
    reset({ kategori_luaran_id: undefined as any, kode: '', nama: '', deskripsi: '', is_active: true });
    setModalOpen(true);
  };

  const handleOpenEditJenis = (item: MasterJenisLuaran) => {
    setEditingItem(item);
    setSelectedKategoriForm(
      item.kategori
        ? { value: item.kategori.id, label: item.kategori.nama }
        : { value: item.kategori_luaran_id, label: `Kategori #${item.kategori_luaran_id}` }
    );
    reset({
      kategori_luaran_id: item.kategori_luaran_id,
      kode: item.kode || '',
      nama: item.nama || '',
      deskripsi: item.deskripsi || '',
      is_active: item.is_active !== false,
    });
    setModalOpen(true);
  };

  const onSubmitJenis = async (data: JenisLuaranFormValues) => {
    try {
      setSubmitting(true);
      if (editingItem) {
        await sippmService.updateMaster('jenis-luaran', editingItem.id, data);
        toast.success('Jenis Luaran berhasil diperbarui');
      } else {
        await sippmService.storeMaster('jenis-luaran', data);
        toast.success('Jenis Luaran berhasil ditambahkan');
      }
      setModalOpen(false);
      fetchJenisLuaran();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal menyimpan jenis luaran');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteModal.item) return;
    try {
      setDeleteModal((prev) => ({ ...prev, isLoading: true }));
      await sippmService.destroyMaster('jenis-luaran', deleteModal.item.id);
      toast.success('Jenis Luaran berhasil dihapus');
      setDeleteModal({ isOpen: false, item: null, isLoading: false });
      fetchJenisLuaran();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal menghapus jenis luaran');
      setDeleteModal((prev) => ({ ...prev, isLoading: false }));
    }
  };

  const jenisColumns: ColumnDef<MasterJenisLuaran>[] = [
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
      label: 'Jenis Luaran',
      render: (row) => (
        <div>
          <div className="font-bold text-slate-800 text-xs">{row.nama}</div>
          <div className="text-2xs text-slate-400 line-clamp-1">{row.deskripsi || '-'}</div>
        </div>
      ),
    },
    {
      key: 'kategori',
      label: 'Kategori Induk',
      render: (row) => <span className="text-xs font-medium text-slate-700">{row.kategori?.nama || '-'}</span>,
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
          menuItems.push({ label: 'Edit', icon: <Edit2 size={14} />, onClick: () => handleOpenEditJenis(row) });
        }
        if (canDelete) {
          menuItems.push({
            label: 'Hapus',
            icon: <Trash2 size={14} />,
            variant: 'danger',
            onClick: () => setDeleteModal({ isOpen: true, item: row, isLoading: false }),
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
      <div className="card p-6 text-center">
        <ShieldAlert size={48} className="mx-auto mb-3 opacity-40 text-rose-500" />
        <p className="text-sm font-bold">Akses Ditolak</p>
      </div>
    );
  }

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader
        title="Master Referensi Luaran"
        description="Kelola master Kategori Luaran dan Jenis Luaran target penelitian & pengabdian."
        action={
          <div className="flex gap-2">
            <Button
              variant="outline"
              icon={<Filter size={16} />}
              style={{ borderColor: 'var(--module-primary, #0d9488)', color: 'var(--module-primary, #0d9488)' }}
              onClick={() => {
                if (activeTab === 'kategori') setKatFilterSignal((c) => c + 1);
                else setShowJenisFilter(true);
              }}
            >
              Filter
            </Button>
            {canCreate && (
              <Button
                icon={<Plus size={16} />}
                onClick={() => {
                  if (activeTab === 'kategori') setKatCreateSignal((c) => c + 1);
                  else handleOpenCreateJenis();
                }}
              >
                Tambah {activeTab === 'kategori' ? 'Kategori Luaran' : 'Jenis Luaran'}
              </Button>
            )}
          </div>
        }
      />

      {/* Rounded-top underline tabs */}
      <div className="flex border-b border-slate-200 gap-1 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab('kategori')}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 rounded-t-lg transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'kategori'
              ? 'border-[var(--module-primary,#0d9488)] text-[var(--module-primary,#0d9488)] bg-[var(--module-primary-subtle,rgba(13,148,136,0.08))]'
              : 'border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-100'
          }`}
        >
          Kategori Luaran
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('jenis')}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 rounded-t-lg transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'jenis'
              ? 'border-[var(--module-primary,#0d9488)] text-[var(--module-primary,#0d9488)] bg-[var(--module-primary-subtle,rgba(13,148,136,0.08))]'
              : 'border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-100'
          }`}
        >
          Jenis Luaran
        </button>
      </div>

      {activeTab === 'kategori' ? (
        <SimpleMasterCrudPanel
          resource="kategori-luaran"
          entityLabel="Kategori Luaran"
          externalFilterSignal={katFilterSignal}
          externalCreateSignal={katCreateSignal}
        />
      ) : (
        <>
          <DataTable
            columns={jenisColumns}
            data={jenisList}
            isLoading={loading}
            meta={meta}
            onPageChange={(p) => setPage(p)}
            onLimitChange={(l) => {
              setLimit(l);
              setPage(1);
            }}
          />

          <Modal
            isOpen={modalOpen}
            onClose={() => setModalOpen(false)}
            title={editingItem ? 'Edit Jenis Luaran' : 'Tambah Jenis Luaran'}
            size="md"
          >
            <form onSubmit={handleSubmit(onSubmitJenis)} noValidate className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <AsyncSelect
                    label="Kategori Luaran Induk"
                    required
                    placeholder="Pilih kategori luaran..."
                    value={selectedKategoriForm}
                    error={errors.kategori_luaran_id?.message}
                    loadOptions={(q) => loadKategoriOptions(q, false)}
                    onChange={(val: any) => {
                      setSelectedKategoriForm(val);
                      setValue('kategori_luaran_id', val ? Number(val.value) : (undefined as any));
                    }}
                  />
                </div>
                <Input label="Kode (Opsional)" placeholder="JL-01" error={errors.kode?.message} {...register('kode')} />
                <Input label="Nama Jenis Luaran" required placeholder="Misal: Artikel Penelitian" error={errors.nama?.message} {...register('nama')} />
                <div className="md:col-span-2">
                  <Textarea label="Deskripsi" rows={2} placeholder="Keterangan singkat..." {...register('deskripsi')} />
                </div>
                <div className="md:col-span-2">
                  <Checkbox label="Status Aktif" checked={watch('is_active')} onChange={(e) => setValue('is_active', e.target.checked)} />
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

          <Drawer
            open={showJenisFilter}
            onClose={() => setShowJenisFilter(false)}
            title="Filter Jenis Luaran"
            footer={
              <div className="flex justify-between gap-3">
                <Button
                  variant="outline"
                  icon={<RotateCcw size={16} />}
                  onClick={() => {
                    setSearch('');
                    setFilterKategoriId('all');
                    setSelectedKategoriFilter(null);
                    setFilterStatus('all');
                    setSortBy('nama');
                    setSortDir('asc');
                    setPage(1);
                    setShowJenisFilter(false);
                  }}
                >
                  Reset
                </Button>
                <Button
                  onClick={() => {
                    setPage(1);
                    setShowJenisFilter(false);
                  }}
                >
                  Terapkan Filter
                </Button>
              </div>
            }
          >
            <div className="flex flex-col gap-4">
              <Input
                label="Pencarian Kode / Nama"
                placeholder="Cari jenis luaran..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
              <AsyncSelect
                label="Kategori Luaran"
                loadOptions={(q) => loadKategoriOptions(q, true)}
                value={filterKategoriId === 'all' ? { value: 'all', label: 'Semua Kategori' } : selectedKategoriFilter}
                onChange={(val: any) => {
                  setFilterKategoriId(val ? String(val.value) : 'all');
                  setSelectedKategoriFilter(val);
                  setPage(1);
                }}
                isClearable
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
            title="Hapus Jenis Luaran"
            message={
              <span>
                Apakah Anda yakin ingin menghapus <strong>{deleteModal.item?.nama}</strong>?
              </span>
            }
            confirmText="Hapus"
            cancelText="Batal"
            variant="danger"
          />
        </>
      )}
    </div>
  );
}
