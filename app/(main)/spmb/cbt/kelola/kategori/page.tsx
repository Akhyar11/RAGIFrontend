'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Checkbox } from '@/components/ui/Checkbox';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable, type ColumnDef } from '@/components/ui/DataTable';
import { Drawer } from '@/components/ui/Drawer';
import { DropdownMenu } from '@/components/ui/DropdownMenu';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { useAuth } from '@/hooks/useAuth';
import { SORT_ORDER_OPTIONS } from '@/lib/constants';
import { getApiErrorMessage } from '@/lib/utils';
import { spmbCbtService } from '@/services/spmbCbt.service';
import type { PaginationMeta } from '@/types/api.types';
import {
  CBT_AKTIF_FILTER_OPTIONS,
  CBT_KATEGORI_SORT_BY_OPTIONS,
  type SpmbCbtKategori,
} from '@/types/spmb-cbt.types';
import { ArrowLeft, Check, Filter, Pencil, Plus, RotateCcw, Save, ShieldAlert, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';

const kategoriSchema = z.object({
  kode: z.string().trim().max(30, 'Kode maksimal 30 karakter.'),
  nama: z.string().trim().min(1, 'Nama kategori wajib diisi.').max(100, 'Maksimal 100 karakter.'),
  deskripsi: z.string().max(1000, 'Maksimal 1000 karakter.'),
  is_active: z.boolean(),
});

type KategoriFormValues = z.infer<typeof kategoriSchema>;

const EMPTY_FORM: KategoriFormValues = { kode: '', nama: '', deskripsi: '', is_active: true };

const EMPTY_FILTER = {
  search: '',
  is_active: '',
  sort_by: 'nama',
  sort_order: 'asc' as 'asc' | 'desc',
};

export default function SpmbCbtKategoriPage() {
  const router = useRouter();
  const { hasPermission, is_loading: authLoading } = useAuth();
  const canManage = hasPermission('spmb.cbt.manage') || hasPermission('spmb.manage');
  const canRead = canManage || hasPermission('spmb.cbt.read');

  const [rows, setRows] = useState<SpmbCbtKategori[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({ current_page: 1, last_page: 1, per_page: 15, total: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [showFilter, setShowFilter] = useState(false);
  const [draftFilter, setDraftFilter] = useState(EMPTY_FILTER);
  const [applied, setApplied] = useState(EMPTY_FILTER);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<SpmbCbtKategori | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SpmbCbtKategori | null>(null);
  const [deleting, setDeleting] = useState(false);

  const form = useForm<KategoriFormValues>({
    resolver: zodResolver(kategoriSchema),
    defaultValues: EMPTY_FORM,
  });

  const fetchKategori = useCallback(
    async (page = 1, perPage = meta.per_page) => {
      setIsLoading(true);
      try {
        const res = await spmbCbtService.getKategoriList({
          page,
          per_page: perPage,
          search: applied.search || undefined,
          is_active: applied.is_active || undefined,
          sort_by: applied.sort_by,
          sort_order: applied.sort_order,
        });
        setRows(res.data || []);
        if (res.meta) setMeta(res.meta);
      } catch (err) {
        toast.error(getApiErrorMessage(err, 'Gagal memuat kategori soal CBT.'));
      } finally {
        setIsLoading(false);
      }
    },
    [applied, meta.per_page]
  );

  useEffect(() => {
    if (!canRead) return;
    void Promise.resolve().then(() => fetchKategori(1, meta.per_page));
  }, [canRead, fetchKategori, meta.per_page]);

  const openForm = (row: SpmbCbtKategori | null) => {
    setEditing(row);
    form.reset(
      row
        ? { kode: row.kode || '', nama: row.nama, deskripsi: row.deskripsi || '', is_active: row.is_active }
        : EMPTY_FORM
    );
    setFormOpen(true);
  };

  const onSave = async (values: KategoriFormValues) => {
    const payload = {
      kode: values.kode || null,
      nama: values.nama,
      deskripsi: values.deskripsi.trim() || null,
      is_active: values.is_active,
    };
    try {
      if (editing) {
        await spmbCbtService.updateKategori(editing.id, payload);
      } else {
        await spmbCbtService.createKategori(payload);
      }
      toast.success('Kategori soal CBT berhasil disimpan.');
      setFormOpen(false);
      fetchKategori(editing ? meta.current_page : 1, meta.per_page);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal menyimpan kategori soal CBT.'));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await spmbCbtService.deleteKategori(deleteTarget.id);
      toast.success('Kategori soal CBT berhasil dihapus.');
      setDeleteTarget(null);
      // Mundur satu halaman bila baris terakhir di halaman ini terhapus.
      const page = rows.length === 1 ? Math.max(1, meta.current_page - 1) : meta.current_page;
      fetchKategori(page, meta.per_page);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal menghapus kategori soal CBT.'));
    } finally {
      setDeleting(false);
    }
  };

  const columns: ColumnDef<SpmbCbtKategori>[] = [
    {
      key: 'nama',
      label: 'KATEGORI',
      render: (row) => (
        <div className="space-y-0.5">
          <span className="block text-xs font-semibold text-slate-900">{row.nama}</span>
          <span className="block text-2xs text-slate-500">{row.deskripsi || 'Tanpa deskripsi'}</span>
        </div>
      ),
    },
    {
      key: 'kode',
      label: 'KODE',
      render: (row) => <span className="font-mono text-xs text-slate-700">{row.kode || '-'}</span>,
    },
    {
      key: 'soal_count',
      label: 'JUMLAH SOAL',
      align: 'center',
      render: (row) => <span className="text-xs text-slate-700">{row.soal_count ?? 0}</span>,
    },
    {
      key: 'is_active',
      label: 'STATUS',
      align: 'center',
      render: (row) => (
        <Badge variant={row.is_active ? 'green' : 'gray'}>{row.is_active ? 'Aktif' : 'Nonaktif'}</Badge>
      ),
    },
    {
      key: 'aksi',
      label: 'AKSI',
      align: 'right',
      render: (row) =>
        canManage ? (
          <DropdownMenu
            items={[
              { label: 'Ubah', icon: <Pencil size={15} />, onClick: () => openForm(row) },
              {
                label: 'Hapus',
                icon: <Trash2 size={15} />,
                variant: 'danger',
                onClick: () => setDeleteTarget(row),
              },
            ]}
          />
        ) : (
          <span className="text-2xs text-slate-400">Read-only</span>
        ),
    },
  ];

  const breadcrumbs = [
    { label: 'SPMB', href: '/spmb' },
    { label: 'Manajemen CBT', href: '/spmb/cbt/kelola' },
    { label: 'Kategori Soal' },
  ];

  if (!authLoading && !canRead) {
    return (
      <div className="space-y-6">
        <PageHeader title="Master Kategori Soal CBT" breadcrumbs={breadcrumbs} />
        <Card className="p-4 md:p-6">
          <EmptyState
            icon={<ShieldAlert className="h-10 w-10 text-slate-400" />}
            title="Akses Ditolak"
            description="Anda tidak memiliki hak akses (spmb.cbt.read) untuk membuka halaman ini."
          />
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Master Kategori Soal CBT"
        description="Kelompok kemampuan untuk bank soal dan rincian skor peserta."
        breadcrumbs={breadcrumbs}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              icon={<ArrowLeft size={16} />}
              onClick={() => router.push('/spmb/cbt/kelola')}
            >
              Kembali
            </Button>
            <Button
              variant="outline"
              icon={<Filter size={16} />}
              style={{ borderColor: 'var(--module-primary)', color: 'var(--module-primary)' }}
              onClick={() => setShowFilter(true)}
            >
              Filter
            </Button>
            {canManage && (
              <Button icon={<Plus size={16} />} onClick={() => openForm(null)}>
                Tambah Kategori
              </Button>
            )}
          </div>
        }
      />

      <DataTable
        columns={columns}
        data={rows}
        isLoading={isLoading}
        meta={meta}
        onPageChange={(p) => fetchKategori(p, meta.per_page)}
        onLimitChange={(lim) => fetchKategori(1, lim)}
        emptyMessage="Belum ada kategori soal CBT."
      />

      <Drawer
        open={showFilter}
        onClose={() => setShowFilter(false)}
        title="Filter Kategori Soal"
        footer={
          <div className="grid w-full grid-cols-2 gap-2">
            <Button
              variant="outline"
              icon={<RotateCcw size={16} />}
              onClick={() => {
                setDraftFilter(EMPTY_FILTER);
                setApplied(EMPTY_FILTER);
                setShowFilter(false);
              }}
            >
              Reset
            </Button>
            <Button
              icon={<Check size={16} />}
              onClick={() => {
                setApplied(draftFilter);
                setShowFilter(false);
              }}
            >
              Terapkan
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Input
            label="Cari Nama / Kode"
            value={draftFilter.search}
            onChange={(e) => setDraftFilter((prev) => ({ ...prev, search: e.target.value }))}
          />
          <Select
            label="Status Aktif"
            options={CBT_AKTIF_FILTER_OPTIONS}
            value={draftFilter.is_active}
            onChange={(v) => setDraftFilter((prev) => ({ ...prev, is_active: String(v) }))}
          />
          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Urutkan Berdasarkan"
              options={CBT_KATEGORI_SORT_BY_OPTIONS}
              value={draftFilter.sort_by}
              onChange={(v) => setDraftFilter((prev) => ({ ...prev, sort_by: String(v) }))}
            />
            <Select
              label="Arah Urutan"
              options={SORT_ORDER_OPTIONS}
              value={draftFilter.sort_order}
              onChange={(v) =>
                setDraftFilter((prev) => ({ ...prev, sort_order: v === 'desc' ? 'desc' : 'asc' }))
              }
            />
          </div>
        </div>
      </Drawer>

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Ubah Kategori Soal CBT' : 'Tambah Kategori Soal CBT'}
        footer={
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
              Batal
            </Button>
            <Button
              type="submit"
              form="form-master-kategori-cbt"
              icon={<Save size={16} />}
              loading={form.formState.isSubmitting}
              disabled={form.formState.isSubmitting}
            >
              Simpan
            </Button>
          </div>
        }
      >
        <form id="form-master-kategori-cbt" onSubmit={form.handleSubmit(onSave)} className="space-y-4">
          <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
            <Input
              label="Kode (Opsional)"
              placeholder="cth: TPA"
              error={form.formState.errors.kode?.message}
              {...form.register('kode')}
            />
            <Input
              label="Nama Kategori"
              required
              placeholder="cth: Tes Potensi Akademik"
              error={form.formState.errors.nama?.message}
              {...form.register('nama')}
            />
          </div>
          <Textarea
            label="Deskripsi (Opsional)"
            rows={2}
            error={form.formState.errors.deskripsi?.message}
            {...form.register('deskripsi')}
          />
          <Checkbox label="Kategori aktif" {...form.register('is_active')} />
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        isLoading={deleting}
        title="Hapus Kategori Soal"
        message={<span>Yakin menghapus kategori <strong>{deleteTarget?.nama}</strong>?</span>}
        confirmText="Hapus"
        cancelText="Batal"
        variant="danger"
      />
    </div>
  );
}
