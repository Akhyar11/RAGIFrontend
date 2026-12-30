'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Pencil, Trash2, Globe, RotateCcw } from 'lucide-react';
import toast from 'react-hot-toast';
import { DataTable, type ColumnDef } from '@/components/ui/DataTable';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Drawer } from '@/components/ui/Drawer';
import { Checkbox } from '@/components/ui/Checkbox';
import { DropdownMenu, type DropdownMenuItem } from '@/components/ui/DropdownMenu';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { sippmService } from '@/services/sippm.service';
import { KELOMPOK_ILMU_OPTIONS } from '@/lib/sippm/constants';
import type { SippmReviewerEksternalItem } from '@/types/sippm.types';
import type { PaginationMeta } from '@/types/api.types';

const createExternalReviewerSchema = z.object({
  nama_lengkap: z.string().min(2, 'Nama lengkap minimal 2 karakter').max(150),
  email: z.string().email('Format email tidak valid').max(150),
  password: z.string().optional(),
  nidn_nuptk: z.string().max(50).optional(),
  institusi_asal: z.string().min(2, 'Asal institusi wajib diisi').max(200),
  kelompok_ilmu: z.enum(['sains', 'soshum'], { message: 'Pilih kelompok ilmu Sains atau Soshum' }),
  bidang_keahlian: z.string().max(200).optional(),
  is_active: z.boolean(),
});

type ExternalReviewerFormValues = z.infer<typeof createExternalReviewerSchema>;

interface ExternalFilterDraft {
  search: string;
  kelompok_ilmu: string;
  is_active: string;
  sort_by: string;
  sort_order: string;
}

const DEFAULT_FILTER: ExternalFilterDraft = {
  search: '',
  kelompok_ilmu: '',
  is_active: '',
  sort_by: 'nama_lengkap',
  sort_order: 'asc',
};

interface SippmExternalReviewerTabProps {
  canRead: boolean;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  showFilter: boolean;
  setShowFilter: (open: boolean) => void;
  modalOpen: boolean;
  setModalOpen: (open: boolean) => void;
}

export function SippmExternalReviewerTab({
  canRead,
  canCreate,
  canUpdate,
  canDelete,
  showFilter,
  setShowFilter,
  modalOpen,
  setModalOpen,
}: SippmExternalReviewerTabProps) {
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<SippmReviewerEksternalItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    current_page: 1,
    per_page: 15,
    total: 0,
    last_page: 1,
  });

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);

  const [appliedFilter, setAppliedFilter] = useState<ExternalFilterDraft>(DEFAULT_FILTER);
  const [draftFilter, setDraftFilter] = useState<ExternalFilterDraft>(DEFAULT_FILTER);

  const [editingItem, setEditingItem] = useState<SippmReviewerEksternalItem | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<SippmReviewerEksternalItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<ExternalReviewerFormValues>({
    resolver: zodResolver(createExternalReviewerSchema),
    defaultValues: {
      nama_lengkap: '',
      email: '',
      password: '',
      nidn_nuptk: '',
      institusi_asal: '',
      kelompok_ilmu: 'sains',
      bidang_keahlian: '',
      is_active: true,
    },
  });

  const fetchData = useCallback(async () => {
    if (!canRead) return;
    try {
      setLoading(true);
      const res = await sippmService.getSippmReviewerEksternal({
        page,
        per_page: limit,
        search: appliedFilter.search || undefined,
        kelompok_ilmu: appliedFilter.kelompok_ilmu || undefined,
        is_active: appliedFilter.is_active || undefined,
        sort_by: appliedFilter.sort_by,
        sort_order: appliedFilter.sort_order,
      });
      setRows(Array.isArray(res.data) ? res.data : []);
      if (res.meta) setMeta(res.meta);
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { message?: string } } };
      toast.error(apiErr?.response?.data?.message || 'Gagal memuat daftar Reviewer Eksternal');
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [canRead, page, limit, appliedFilter]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (modalOpen && !editingItem) {
      reset({
        nama_lengkap: '',
        email: '',
        password: '',
        nidn_nuptk: '',
        institusi_asal: '',
        kelompok_ilmu: 'sains',
        bidang_keahlian: '',
        is_active: true,
      });
    }
  }, [modalOpen, editingItem, reset]);

  const openEditModal = (item: SippmReviewerEksternalItem) => {
    setEditingItem(item);
    reset({
      nama_lengkap: item.nama_lengkap || '',
      email: item.email || '',
      password: '',
      nidn_nuptk: item.nidn_nuptk || '',
      institusi_asal: item.institusi_asal || '',
      kelompok_ilmu: item.kelompok_ilmu || 'sains',
      bidang_keahlian: item.bidang_keahlian || '',
      is_active: Boolean(item.is_active),
    });
    setModalOpen(true);
  };

  const closeModal = () => {
    if (submitting) return;
    setModalOpen(false);
    setEditingItem(null);
  };

  const onSubmit = async (values: ExternalReviewerFormValues) => {
    if (!editingItem && (!values.password || values.password.trim().length < 6)) {
      toast.error('Password akun login wajib diisi minimal 6 karakter.');
      return;
    }

    try {
      setSubmitting(true);
      if (editingItem) {
        await sippmService.updateSippmReviewerEksternal(editingItem.id, {
          nama_lengkap: values.nama_lengkap,
          email: values.email,
          ...(values.password && values.password.trim().length >= 6 ? { password: values.password.trim() } : {}),
          nidn_nuptk: values.nidn_nuptk || undefined,
          institusi_asal: values.institusi_asal,
          kelompok_ilmu: values.kelompok_ilmu,
          bidang_keahlian: values.bidang_keahlian || undefined,
          is_active: values.is_active,
        });
        toast.success('Data Reviewer Eksternal berhasil diperbarui.');
      } else {
        await sippmService.storeSippmReviewerEksternal({
          nama_lengkap: values.nama_lengkap,
          email: values.email,
          password: (values.password || '').trim(),
          nidn_nuptk: values.nidn_nuptk || undefined,
          institusi_asal: values.institusi_asal,
          kelompok_ilmu: values.kelompok_ilmu,
          bidang_keahlian: values.bidang_keahlian || undefined,
          is_active: values.is_active,
        });
        toast.success('Akun Reviewer Eksternal berhasil dibuat.');
      }
      setModalOpen(false);
      setEditingItem(null);
      fetchData();
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } };
      const firstErr = apiErr?.response?.data?.errors
        ? Object.values(apiErr.response.data.errors).flat()[0]
        : undefined;
      toast.error(firstErr || apiErr?.response?.data?.message || 'Gagal menyimpan Reviewer Eksternal');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      await sippmService.destroySippmReviewerEksternal(deleteTarget.id);
      toast.success('Reviewer Eksternal berhasil dihapus dan loginnya dinonaktifkan.');
      setDeleteTarget(null);
      fetchData();
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { message?: string } } };
      toast.error(apiErr?.response?.data?.message || 'Gagal menghapus Reviewer Eksternal');
    } finally {
      setDeleting(false);
    }
  };

  const columns: ColumnDef<SippmReviewerEksternalItem>[] = [
    {
      key: 'nama_lengkap',
      label: 'Nama & Email Login',
      render: (row) => (
        <div className="space-y-0.5">
          <div className="text-xs font-bold text-slate-900">{row.nama_lengkap}</div>
          <div className="text-2xs text-slate-500">
            {row.email} • @{row.user?.username || '-'}
          </div>
          {row.nidn_nuptk && (
            <div className="text-2xs text-slate-400 font-mono">NIDN/NUPTK: {row.nidn_nuptk}</div>
          )}
        </div>
      ),
    },
    {
      key: 'institusi_asal',
      label: 'Institusi Asal & Kepakaran',
      render: (row) => (
        <div className="space-y-0.5">
          <div className="text-xs font-semibold text-slate-800">{row.institusi_asal}</div>
          {row.bidang_keahlian && (
            <div className="text-2xs text-slate-500">{row.bidang_keahlian}</div>
          )}
        </div>
      ),
    },
    {
      key: 'kelompok_ilmu',
      label: 'Kelompok Ilmu',
      align: 'center',
      render: (row) => (
        <Badge variant={row.kelompok_ilmu === 'sains' ? 'blue' : 'warning'}>
          {row.kelompok_ilmu === 'sains' ? 'Sains' : 'Soshum'}
        </Badge>
      ),
    },
    {
      key: 'assigned_proposals_count',
      label: 'Plotting Proposal',
      align: 'center',
      render: (row) => (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-2xs font-bold bg-slate-100 text-slate-700">
          {row.assigned_proposals_count ?? 0} Proposal
        </span>
      ),
    },
    {
      key: 'is_active',
      label: 'Status',
      align: 'center',
      render: (row) => (
        <Badge variant={row.is_active ? 'success' : 'gray'}>
          {row.is_active ? 'Aktif' : 'Nonaktif'}
        </Badge>
      ),
    },
    {
      key: 'aksi',
      label: 'Aksi',
      align: 'right',
      render: (row) => {
        const items: DropdownMenuItem[] = [];
        if (canUpdate) {
          items.push({
            label: 'Edit / Reset Password',
            icon: <Pencil size={14} />,
            onClick: () => openEditModal(row),
          });
        }
        if (canDelete) {
          items.push({
            label: 'Hapus Reviewer Eksternal',
            icon: <Trash2 size={14} />,
            variant: 'danger',
            onClick: () => setDeleteTarget(row),
          });
        }
        return items.length > 0 ? <DropdownMenu items={items} align="right" /> : null;
      },
    },
  ];

  return (
    <>
      <div
        className="rounded-xl border px-4 py-3 flex items-start gap-3"
        style={{
          borderColor: 'var(--module-primary, #0d9488)',
          backgroundColor: 'var(--module-primary-subtle, rgba(13,148,136,0.06))',
        }}
      >
        <Globe
          size={18}
          className="shrink-0 mt-0.5"
          style={{ color: 'var(--module-primary, #0d9488)' }}
        />
        <p className="text-2xs text-slate-600 leading-relaxed">
          Akun <strong>Reviewer Eksternal</strong> dikhususkan bagi dosen dari perguruan tinggi luar (kelompok ilmu{' '}
          <strong>Sains</strong> &amp; <strong>Soshum</strong>) untuk menilai isi proposal pada{' '}
          <strong>Tahap 3</strong>. Akun ini terisolasi dan hanya menampilkan halaman{' '}
          <strong>Evaluasi Reviewer</strong> tanpa akses ke modul atau halaman lain.
        </p>
      </div>

      <DataTable
        columns={columns}
        data={rows}
        isLoading={loading}
        meta={meta}
        onPageChange={(newPage) => setPage(newPage)}
        onLimitChange={(newLimit) => {
          setLimit(newLimit);
          setPage(1);
        }}
        emptyMessage="Belum ada Reviewer Eksternal yang terdaftar."
      />

      {/* FILTER DRAWER */}
      <Drawer
        open={showFilter}
        onClose={() => setShowFilter(false)}
        title="Filter Reviewer Eksternal"
        footer={
          <div className="flex justify-between gap-3">
            <Button
              variant="outline"
              icon={<RotateCcw size={16} />}
              onClick={() => {
                setPage(1);
                setDraftFilter(DEFAULT_FILTER);
                setAppliedFilter(DEFAULT_FILTER);
                setShowFilter(false);
              }}
            >
              Reset
            </Button>
            <Button
              onClick={() => {
                setPage(1);
                setAppliedFilter({ ...draftFilter });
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
            label="Kata Kunci"
            placeholder="Cari nama, email, institusi asal..."
            value={draftFilter.search}
            onChange={(e) => setDraftFilter((prev) => ({ ...prev, search: e.target.value }))}
          />
          <Select
            label="Kelompok Ilmu"
            value={draftFilter.kelompok_ilmu}
            options={[
              { value: '', label: 'Semua Kelompok Ilmu' },
              ...KELOMPOK_ILMU_OPTIONS,
            ]}
            onChange={(val) => setDraftFilter((prev) => ({ ...prev, kelompok_ilmu: val }))}
          />
          <Select
            label="Status Aktif"
            value={draftFilter.is_active}
            options={[
              { value: '', label: 'Semua Status' },
              { value: 'true', label: 'Aktif' },
              { value: 'false', label: 'Nonaktif' },
            ]}
            onChange={(val) => setDraftFilter((prev) => ({ ...prev, is_active: val }))}
          />
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Urut Berdasarkan"
              value={draftFilter.sort_by}
              options={[
                { value: 'nama_lengkap', label: 'Nama Lengkap' },
                { value: 'institusi_asal', label: 'Institusi Asal' },
                { value: 'kelompok_ilmu', label: 'Kelompok Ilmu' },
                { value: 'created_at', label: 'Tanggal Dibuat' },
              ]}
              onChange={(val) => setDraftFilter((prev) => ({ ...prev, sort_by: val }))}
            />
            <Select
              label="Arah Urutan"
              value={draftFilter.sort_order}
              options={[
                { value: 'asc', label: 'A - Z' },
                { value: 'desc', label: 'Z - A' },
              ]}
              onChange={(val) => setDraftFilter((prev) => ({ ...prev, sort_order: val }))}
            />
          </div>
        </div>
      </Drawer>

      {/* MODAL CREATE / EDIT EXTERNAL REVIEWER */}
      <Modal
        isOpen={modalOpen && (editingItem ? canUpdate : canCreate)}
        onClose={closeModal}
        title={editingItem ? 'Edit Akun Reviewer Eksternal' : 'Tambah Akun Reviewer Eksternal'}
        size="md"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Nama Lengkap & Gelar"
              required
              placeholder="Contoh: Dr. Budi Santoso, M.Kom."
              error={errors.nama_lengkap?.message}
              {...register('nama_lengkap')}
            />
            <Input
              label="Email Login"
              type="email"
              required
              placeholder="reviewer@kampuslain.ac.id"
              error={errors.email?.message}
              {...register('email')}
            />
            <Input
              label={editingItem ? 'Password Baru (Opsional)' : 'Password Login Awal'}
              type="password"
              required={!editingItem}
              placeholder={editingItem ? 'Kosongkan jika tidak diganti' : 'Minimal 6 karakter'}
              error={errors.password?.message}
              {...register('password')}
            />
            <Select
              label="Kelompok Ilmu"
              required
              value={watch('kelompok_ilmu')}
              options={KELOMPOK_ILMU_OPTIONS}
              onChange={(val) => setValue('kelompok_ilmu', (val === 'soshum' ? 'soshum' : 'sains'))}
              error={errors.kelompok_ilmu?.message}
            />
            <Input
              label="Asal Kampus / Institusi"
              required
              placeholder="Contoh: Universitas Sebelas Maret"
              error={errors.institusi_asal?.message}
              {...register('institusi_asal')}
            />
            <Input
              label="NIDN / NUPTK (Opsional)"
              placeholder="Contoh: 0612345678"
              error={errors.nidn_nuptk?.message}
              {...register('nidn_nuptk')}
            />
          </div>

          <Input
            label="Bidang Kepakaran (Opsional)"
            placeholder="Contoh: Rekayasa Perangkat Lunak / Manajemen Pariwisata"
            error={errors.bidang_keahlian?.message}
            {...register('bidang_keahlian')}
          />

          <Checkbox
            label="Aktifkan akun ini untuk login & evaluasi Tahap 3"
            checked={watch('is_active')}
            onChange={(e) => setValue('is_active', e.target.checked)}
          />

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <Button type="button" variant="secondary" disabled={submitting} onClick={closeModal}>
              Batal
            </Button>
            <Button type="submit" isLoading={submitting}>
              {editingItem ? 'Simpan Perubahan' : 'Buat Akun Reviewer'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        isLoading={deleting}
        title="Hapus Reviewer Eksternal"
        message={`Hapus Reviewer Eksternal "${deleteTarget?.nama_lengkap || ''}"? Akun login eksternalnya juga akan dinonaktifkan.`}
        confirmText="Ya, Hapus"
      />
    </>
  );
}
