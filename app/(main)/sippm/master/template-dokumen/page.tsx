'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Download, Edit2, Filter, Plus, RotateCcw, ShieldAlert, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Checkbox } from '@/components/ui/Checkbox';
import { Modal } from '@/components/ui/Modal';
import { Drawer } from '@/components/ui/Drawer';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable, type ColumnDef } from '@/components/ui/DataTable';
import { DropdownMenu, type DropdownMenuItem } from '@/components/ui/DropdownMenu';
import { Badge } from '@/components/ui/Badge';
import { sippmService } from '@/services/sippm.service';
import { JENIS_KEGIATAN_OPTIONS, TIPE_DOKUMEN_OPTIONS } from '@/lib/sippm/constants';
import type { MasterTemplateDokumen } from '@/types/sippm.types';
import type { PaginationMeta } from '@/types/api.types';
import { useAuth } from '@/hooks/useAuth';

const templateSchema = z.object({
  jenis_kegiatan: z.enum(['penelitian', 'pengabdian'] as const),
  tipe_dokumen: z.enum(['proposal', 'laporan'] as const),
  nama: z.string().min(2, 'Nama template minimal 2 karakter').max(150),
  kategori: z.string().max(100).optional(),
  is_active: z.boolean().default(true),
});

type TemplateFormValues = z.infer<typeof templateSchema>;

export default function MasterTemplateDokumenPage() {
  const { hasPermission } = useAuth();
  const canRead = hasPermission('sippm.master.read');
  const canCreate = hasPermission('sippm.master.create');
  const canUpdate = hasPermission('sippm.master.update');
  const canDelete = hasPermission('sippm.master.delete');

  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<MasterTemplateDokumen[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();

  const [showFilter, setShowFilter] = useState(false);
  const [search, setSearch] = useState('');
  const [filterJenis, setFilterJenis] = useState('all');
  const [filterTipe, setFilterTipe] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [sortBy, setSortBy] = useState('nama');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MasterTemplateDokumen | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleteModal, setDeleteModal] = useState<{ isOpen: boolean; item: MasterTemplateDokumen | null; isLoading: boolean }>({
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
  } = useForm<TemplateFormValues>({
    resolver: zodResolver(templateSchema) as any,
    defaultValues: {
      jenis_kegiatan: 'penelitian',
      tipe_dokumen: 'proposal',
      nama: '',
      kategori: '',
      is_active: true,
    },
  });

  const fetchTemplates = useCallback(async () => {
    if (!canRead) return;
    setLoading(true);
    try {
      const res: any = await sippmService.indexMaster<MasterTemplateDokumen>('template-dokumen', {
        page,
        per_page: limit,
        search: search || undefined,
        jenis_kegiatan: filterJenis !== 'all' ? filterJenis : undefined,
        tipe_dokumen: filterTipe !== 'all' ? filterTipe : undefined,
        is_active: filterStatus !== 'all' ? filterStatus : undefined,
        sort_by: sortBy,
        sort_order: sortDir,
      });
      setItems(Array.isArray(res?.data) ? res.data : []);
      if (res?.meta) setMeta(res.meta);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal memuat template dokumen');
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [canRead, page, limit, search, filterJenis, filterTipe, filterStatus, sortBy, sortDir]);

  useEffect(() => {
    fetchTemplates();
  }, [fetchTemplates]);

  const handleOpenCreate = () => {
    setEditingItem(null);
    setSelectedFile(null);
    reset({
      jenis_kegiatan: 'penelitian',
      tipe_dokumen: 'proposal',
      nama: '',
      kategori: '',
      is_active: true,
    });
    setModalOpen(true);
  };

  const handleOpenEdit = (item: MasterTemplateDokumen) => {
    setEditingItem(item);
    setSelectedFile(null);
    reset({
      jenis_kegiatan: item.jenis_kegiatan,
      tipe_dokumen: item.tipe_dokumen || 'proposal',
      nama: item.nama || '',
      kategori: item.kategori || '',
      is_active: item.is_active !== false,
    });
    setModalOpen(true);
  };

  const onSubmit = async (data: TemplateFormValues) => {
    if (!editingItem && !selectedFile) {
      toast.error('File template (PDF/DOC/DOCX) wajib diunggah');
      return;
    }

    try {
      setSubmitting(true);
      if (editingItem) {
        await sippmService.updateTemplateDokumen(editingItem.id, {
          ...data,
          file: selectedFile,
        });
        toast.success('Template dokumen berhasil diperbarui');
      } else if (selectedFile) {
        await sippmService.storeTemplateDokumen({
          ...data,
          file: selectedFile,
        });
        toast.success('Template dokumen berhasil ditambahkan');
      }
      setModalOpen(false);
      fetchTemplates();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal menyimpan template dokumen');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteModal.item) return;
    try {
      setDeleteModal((prev) => ({ ...prev, isLoading: true }));
      await sippmService.destroyMaster('template-dokumen', deleteModal.item.id);
      toast.success('Template dokumen berhasil dihapus');
      setDeleteModal({ isOpen: false, item: null, isLoading: false });
      fetchTemplates();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal menghapus template dokumen');
      setDeleteModal((prev) => ({ ...prev, isLoading: false }));
    }
  };

  const columns: ColumnDef<MasterTemplateDokumen>[] = [
    {
      key: 'nama',
      label: 'Nama Template',
      render: (row) => (
        <div>
          <div className="font-bold text-slate-800 text-xs">{row.nama}</div>
          <div className="text-2xs text-slate-400">{row.kategori || 'Umum'}</div>
        </div>
      ),
    },
    {
      key: 'jenis_kegiatan',
      label: 'Jenis Kegiatan',
      render: (row) => (
        <Badge variant={row.jenis_kegiatan === 'penelitian' ? 'blue' : 'success'}>
          {row.jenis_kegiatan === 'penelitian' ? 'Penelitian' : 'Pengabdian'}
        </Badge>
      ),
    },
    {
      key: 'tipe_dokumen',
      label: 'Tipe',
      render: (row) => <span className="capitalize text-xs font-medium text-slate-700">{row.tipe_dokumen}</span>,
    },
    {
      key: 'file_path',
      label: 'Berkas',
      render: (row) =>
        row.file_url ? (
          <a
            href={row.file_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-bold underline"
            style={{ color: 'var(--module-primary, #0d9488)' }}
          >
            <Download size={13} /> Unduh
          </a>
        ) : (
          <span className="text-2xs text-slate-400">-</span>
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
          menuItems.push({ label: 'Edit', icon: <Edit2 size={14} />, onClick: () => handleOpenEdit(row) });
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
        title="Master Template Dokumen SIPPM"
        description="Kelola berkas template proposal & laporan untuk penelitian dan pengabdian."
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
                Tambah Template
              </Button>
            )}
          </div>
        }
      />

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

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingItem ? 'Edit Template Dokumen' : 'Tambah Template Dokumen'}
        size="md"
      >
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Select
              label="Jenis Kegiatan"
              required
              options={JENIS_KEGIATAN_OPTIONS}
              value={watch('jenis_kegiatan')}
              onChange={(val) => setValue('jenis_kegiatan', val as any)}
            />
            <Select
              label="Tipe Dokumen"
              required
              options={TIPE_DOKUMEN_OPTIONS}
              value={watch('tipe_dokumen')}
              onChange={(val) => setValue('tipe_dokumen', val as any)}
            />
            <Input
              label="Nama Template"
              required
              placeholder="Misal: Template Proposal Penelitian 2026"
              error={errors.nama?.message}
              {...register('nama')}
            />
            <Input
              label="Kategori (Opsional)"
              placeholder="Misal: Hibah Internal / BIMA"
              {...register('kategori')}
            />
            <div className="md:col-span-2">
              <Input
                label={editingItem ? 'Ganti File Template (PDF/DOC/DOCX, Opsional)' : 'File Template (PDF/DOC/DOCX)'}
                required={!editingItem}
                type="file"
                accept=".pdf,.doc,.docx"
                onChange={(e) => {
                  if (e.target.files?.[0]) setSelectedFile(e.target.files[0]);
                }}
              />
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
        open={showFilter}
        onClose={() => setShowFilter(false)}
        title="Filter Template Dokumen"
        footer={
          <div className="flex justify-between gap-3">
            <Button
              variant="outline"
              icon={<RotateCcw size={16} />}
              onClick={() => {
                setSearch('');
                setFilterJenis('all');
                setFilterTipe('all');
                setFilterStatus('all');
                setSortBy('nama');
                setSortDir('asc');
                setPage(1);
                setShowFilter(false);
              }}
            >
              Reset
            </Button>
            <Button
              onClick={() => {
                setPage(1);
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
            label="Pencarian Nama / Kategori"
            placeholder="Cari template..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
          <Select
            label="Jenis Kegiatan"
            value={filterJenis}
            onChange={(val) => {
              setFilterJenis(val);
              setPage(1);
            }}
            options={[{ value: 'all', label: 'Semua Jenis' }, ...JENIS_KEGIATAN_OPTIONS]}
          />
          <Select
            label="Tipe Dokumen"
            value={filterTipe}
            onChange={(val) => {
              setFilterTipe(val);
              setPage(1);
            }}
            options={[{ value: 'all', label: 'Semua Tipe' }, ...TIPE_DOKUMEN_OPTIONS]}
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
                { value: 'jenis_kegiatan', label: 'Jenis Kegiatan' },
                { value: 'tipe_dokumen', label: 'Tipe Dokumen' },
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
        title="Hapus Template Dokumen"
        message={
          <span>
            Apakah Anda yakin ingin menghapus <strong>{deleteModal.item?.nama}</strong>?
          </span>
        }
        confirmText="Hapus"
        cancelText="Batal"
        variant="danger"
      />
    </div>
  );
}
