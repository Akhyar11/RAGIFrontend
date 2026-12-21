'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Filter,
  Plus,
  Pencil,
  Trash2,
  ShieldAlert,
  UserCog,
  RotateCcw,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { PageHeader } from '@/components/layout/PageHeader';
import { DataTable, type ColumnDef } from '@/components/ui/DataTable';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { AsyncSelect } from '@/components/ui/AsyncSelect';
import { Modal } from '@/components/ui/Modal';
import { Drawer } from '@/components/ui/Drawer';
import { DropdownMenu, type DropdownMenuItem } from '@/components/ui/DropdownMenu';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { SippmReviewerTab } from '@/components/sippm/SippmReviewerTab';
import { SippmExternalReviewerTab } from '@/components/sippm/SippmExternalReviewerTab';
import { sippmService } from '@/services/sippm.service';
import type { SippmAdminProdiItem } from '@/types/sippm.types';
import type { PaginationMeta } from '@/types/api.types';
import { useAuth } from '@/hooks/useAuth';

const formSchema = z.object({
  user_id: z.number({ message: 'Pilih akun personel / user' }).min(1, 'Akun user wajib dipilih'),
  program_studi_id: z
    .number({ message: 'Pilih program studi' })
    .min(1, 'Program studi wajib dipilih'),
  jabatan: z.string().min(2, 'Jabatan minimal 2 karakter').max(100, 'Jabatan maksimal 100 karakter'),
  is_active: z.boolean(),
});

type FormValues = z.infer<typeof formSchema>;

interface FilterDraft {
  search: string;
  program_studi_id: string;
  program_studi_label: string;
  is_active: string;
  sort_by: string;
  sort_order: string;
}

const DEFAULT_FILTER: FilterDraft = {
  search: '',
  program_studi_id: '',
  program_studi_label: '',
  is_active: '',
  sort_by: 'program_studi',
  sort_order: 'asc',
};

export default function MasterSippmAdminProdiPage() {
  const { hasPermission } = useAuth();

  const canRead =
    hasPermission('sippm.master.read') || hasPermission('sippm.proposal.finalize');
  const canCreate =
    hasPermission('sippm.master.create') || hasPermission('sippm.proposal.finalize');
  const canUpdate =
    hasPermission('sippm.master.update') || hasPermission('sippm.proposal.finalize');
  const canDelete =
    hasPermission('sippm.master.delete') || hasPermission('sippm.proposal.finalize');

  const [activeTab, setActiveTab] = useState<'admin-prodi' | 'reviewer-sippm' | 'reviewer-eksternal'>('admin-prodi');
  const [showReviewerFilter, setShowReviewerFilter] = useState(false);
  const [reviewerModalOpen, setReviewerModalOpen] = useState(false);
  const [showExternalFilter, setShowExternalFilter] = useState(false);
  const [externalModalOpen, setExternalModalOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<SippmAdminProdiItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    current_page: 1,
    per_page: 15,
    total: 0,
    last_page: 1,
  });

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);

  const [showFilter, setShowFilter] = useState(false);
  const [appliedFilter, setAppliedFilter] = useState<FilterDraft>(DEFAULT_FILTER);
  const [draftFilter, setDraftFilter] = useState<FilterDraft>(DEFAULT_FILTER);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<SippmAdminProdiItem | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [selectedUserOption, setSelectedUserOption] = useState<{
    value: number;
    label: string;
  } | null>(null);
  const [selectedProdiOption, setSelectedProdiOption] = useState<{
    value: number;
    label: string;
  } | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<SippmAdminProdiItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      jabatan: 'Admin SIPPM Prodi',
      is_active: true,
    },
  });

  const isActiveWatch = watch('is_active');

  const fetchData = useCallback(async () => {
    if (!canRead) return;
    try {
      setLoading(true);
      const res = await sippmService.getSippmAdminProdiList({
        page,
        per_page: limit,
        search: appliedFilter.search || undefined,
        program_studi_id: appliedFilter.program_studi_id || undefined,
        is_active: appliedFilter.is_active !== '' ? appliedFilter.is_active : undefined,
        sort_by: appliedFilter.sort_by,
        sort_order: appliedFilter.sort_order,
      });

      setRows(Array.isArray(res.data) ? res.data : (res.data as any)?.items || []);
      if (res.meta) setMeta(res.meta);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal memuat data Admin SIPPM Prodi');
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [canRead, page, limit, appliedFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (appliedFilter.search !== draftFilter.search) {
        setAppliedFilter((prev) => ({ ...prev, search: draftFilter.search }));
        setPage(1);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [draftFilter.search, appliedFilter.search]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const loadUserOptions = useCallback(async (inputValue: string) => {
    try {
      const res = await sippmService.getEligibleSippmAdminUsers({
        search: inputValue || undefined,
        per_page: 30,
      });
      const list = Array.isArray(res.data) ? res.data : (res.data as any)?.items || [];
      return list.map((u: any) => ({
        value: u.id,
        label: `${u.name} (${u.username})${u.homebase ? ` — ${u.homebase}` : ''}`,
      }));
    } catch {
      return [];
    }
  }, []);

  const loadProdiOptions = useCallback(async (inputValue: string) => {
    try {
      const res = await sippmService.getProgramStudiReference(inputValue || undefined);
      return (res.data || []).map((p: any) => ({
        value: p.id,
        label: `${p.kode_prodi ? `[${p.kode_prodi}] ` : ''}${p.jenjang ? `${p.jenjang} ` : ''}${p.nama}`,
      }));
    } catch {
      return [];
    }
  }, []);

  const openCreateModal = () => {
    setEditingItem(null);
    setSelectedUserOption(null);
    setSelectedProdiOption(null);
    reset({
      user_id: undefined as any,
      program_studi_id: undefined as any,
      jabatan: 'Admin SIPPM Prodi',
      is_active: true,
    });
    setModalOpen(true);
  };

  const openEditModal = (item: SippmAdminProdiItem) => {
    setEditingItem(item);
    const displayName = item.user?.pegawai?.nama_lengkap || item.user?.name || '-';
    setSelectedUserOption({
      value: item.user_id,
      label: `${displayName} (${item.user?.username || '-'})`,
    });
    setSelectedProdiOption(
      item.program_studi
        ? {
            value: item.program_studi_id,
            label: `${item.program_studi.kode_prodi ? `[${item.program_studi.kode_prodi}] ` : ''}${
              item.program_studi.jenjang ? `${item.program_studi.jenjang} ` : ''
            }${item.program_studi.nama}`,
          }
        : null
    );
    reset({
      user_id: item.user_id,
      program_studi_id: item.program_studi_id,
      jabatan: item.jabatan || 'Admin SIPPM Prodi',
      is_active: Boolean(item.is_active),
    });
    setModalOpen(true);
  };

  const onSubmit = async (values: FormValues) => {
    try {
      setSubmitting(true);
      if (editingItem) {
        await sippmService.updateSippmAdminProdi(editingItem.id, values);
        toast.success('Penugasan Admin SIPPM Prodi berhasil diperbarui');
      } else {
        await sippmService.storeSippmAdminProdi(values);
        toast.success('Admin SIPPM Prodi berhasil ditambahkan');
      }
      setModalOpen(false);
      fetchData();
    } catch (err: any) {
      const apiErrors = err?.response?.data?.errors;
      if (apiErrors && typeof apiErrors === 'object') {
        const firstMsg = Object.values(apiErrors).flat()[0];
        toast.error(String(firstMsg || 'Validasi gagal'));
      } else {
        toast.error(err?.response?.data?.message || 'Gagal menyimpan data Admin SIPPM Prodi');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      await sippmService.destroySippmAdminProdi(deleteTarget.id);
      toast.success('Penugasan Admin SIPPM Prodi berhasil dihapus');
      setDeleteTarget(null);
      fetchData();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal menghapus penugasan');
    } finally {
      setDeleting(false);
    }
  };

  const columns: ColumnDef<SippmAdminProdiItem>[] = [
    {
      key: 'user',
      label: 'Akun Admin / Personel',
      render: (row) => (
        <div className="space-y-0.5">
          <div className="text-xs font-bold text-slate-900">
            {row.user?.pegawai?.nama_lengkap || row.user?.name || '-'}
          </div>
          <div className="text-2xs text-slate-500 flex items-center gap-1.5">
            <span className="font-mono">@{row.user?.username || '-'}</span>
            {row.user?.pegawai?.nip && (
              <>
                <span>•</span>
                <span>NIP: {row.user.pegawai.nip}</span>
              </>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'program_studi',
      label: 'Program Studi Binaan',
      render: (row) => (
        <div className="space-y-0.5">
          <div className="text-xs font-semibold text-slate-800">
            {row.program_studi
              ? `${row.program_studi.jenjang ? `${row.program_studi.jenjang} ` : ''}${row.program_studi.nama}`
              : '-'}
          </div>
          <div className="text-2xs text-slate-400">
            {row.program_studi?.kode_prodi ? `Kode: ${row.program_studi.kode_prodi}` : '-'}
            {row.program_studi?.fakultas?.nama ? ` • ${row.program_studi.fakultas.nama}` : ''}
          </div>
        </div>
      ),
    },
    {
      key: 'jabatan',
      label: 'Jabatan / Peran',
      render: (row) => (
        <span className="text-xs text-slate-700 font-medium">{row.jabatan || 'Admin SIPPM Prodi'}</span>
      ),
    },
    {
      key: 'is_active',
      label: 'Status',
      render: (row) => (
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-2xs font-bold ${
            row.is_active
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              : 'bg-slate-100 text-slate-600 border border-slate-200'
          }`}
        >
          {row.is_active ? 'Aktif' : 'Nonaktif'}
        </span>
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
            label: 'Edit Penugasan',
            icon: <Pencil size={14} />,
            onClick: () => openEditModal(row),
          });
        }
        if (canDelete) {
          items.push({
            label: 'Hapus Penugasan',
            icon: <Trash2 size={14} />,
            variant: 'danger',
            onClick: () => setDeleteTarget(row),
          });
        }
        return items.length > 0 ? <DropdownMenu items={items} align="right" /> : null;
      },
    },
  ];

  if (!canRead) {
    return (
      <div className="animate-fade-in space-y-6 w-full">
        <PageHeader
          title="Master Admin SIPPM Program Studi"
          description="Pemetaan akun Admin SIPPM / Reviewer per Program Studi."
        />
        <div className="card p-6 text-center">
          <ShieldAlert size={56} className="mx-auto mb-4 opacity-40 text-rose-500" />
          <h2 className="text-xl font-bold mb-2">Akses Ditolak / Dibatasi</h2>
          <p className="max-w-[500px] mx-auto opacity-70">
            Peran Anda saat ini tidak memiliki izin untuk mengelola Master Admin SIPPM Prodi.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-in space-y-6 w-full pb-12">
      <PageHeader
        title="Master Admin SIPPM Prodi & Reviewer"
        description="Atur akun Admin SIPPM per Program Studi serta penugasan role Reviewer SIPPM yang tersinkron ke SSO."
        action={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              icon={<Filter size={16} />}
              style={{
                borderColor: 'var(--module-primary, #0d9488)',
                color: 'var(--module-primary, #0d9488)',
              }}
              onClick={() => {
                if (activeTab === 'admin-prodi') {
                  setDraftFilter(appliedFilter);
                  setShowFilter(true);
                } else if (activeTab === 'reviewer-sippm') {
                  setShowReviewerFilter(true);
                } else {
                  setShowExternalFilter(true);
                }
              }}
            >
              Filter
            </Button>
            {canCreate && (
              <Button
                icon={<Plus size={16} />}
                onClick={() => {
                  if (activeTab === 'admin-prodi') {
                    openCreateModal();
                  } else if (activeTab === 'reviewer-sippm') {
                    setReviewerModalOpen(true);
                  } else {
                    setExternalModalOpen(true);
                  }
                }}
              >
                {activeTab === 'admin-prodi'
                  ? 'Tambah Admin Prodi'
                  : activeTab === 'reviewer-sippm'
                  ? 'Tambah Reviewer'
                  : 'Tambah Reviewer Eksternal'}
              </Button>
            )}
          </div>
        }
      />

      <div className="flex items-center gap-1 border-b border-slate-200 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab('admin-prodi')}
          className={`px-4 py-2 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
            activeTab === 'admin-prodi'
              ? 'border-[var(--module-primary)] text-[var(--module-primary)] bg-[var(--module-primary-subtle)] rounded-t-lg border-b-2'
              : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          Admin SIPPM Prodi
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('reviewer-sippm')}
          className={`px-4 py-2 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
            activeTab === 'reviewer-sippm'
              ? 'border-[var(--module-primary)] text-[var(--module-primary)] bg-[var(--module-primary-subtle)] rounded-t-lg border-b-2'
              : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          Reviewer SIPPM (SSO)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('reviewer-eksternal')}
          className={`px-4 py-2 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
            activeTab === 'reviewer-eksternal'
              ? 'border-[var(--module-primary)] text-[var(--module-primary)] bg-[var(--module-primary-subtle)] rounded-t-lg border-b-2'
              : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          Reviewer Eksternal (Tahap 3)
        </button>
      </div>

      {activeTab === 'reviewer-sippm' ? (
        <SippmReviewerTab
          canRead={canRead}
          canCreate={canCreate}
          canDelete={canDelete}
          showFilter={showReviewerFilter}
          setShowFilter={setShowReviewerFilter}
          modalOpen={reviewerModalOpen}
          setModalOpen={setReviewerModalOpen}
        />
      ) : activeTab === 'reviewer-eksternal' ? (
        <SippmExternalReviewerTab
          canRead={canRead}
          canCreate={canCreate}
          canUpdate={canUpdate}
          canDelete={canDelete}
          showFilter={showExternalFilter}
          setShowFilter={setShowExternalFilter}
          modalOpen={externalModalOpen}
          setModalOpen={setExternalModalOpen}
        />
      ) : (
        <>
          <div
            className="rounded-xl border px-4 py-3 flex items-start gap-3"
            style={{
              borderColor: 'var(--module-primary, #0d9488)',
              backgroundColor: 'var(--module-primary-subtle, rgba(13,148,136,0.06))',
            }}
          >
            <UserCog
              size={18}
              className="shrink-0 mt-0.5"
              style={{ color: 'var(--module-primary, #0d9488)' }}
            />
            <p className="text-2xs text-slate-600 leading-relaxed">
              Setiap akun yang ditetapkan di sini otomatis mendapat role SSO{' '}
              <strong>Admin SIPPM Prodi</strong> (tanpa menghapus role lama seperti <strong>Dosen</strong>)
              dan ketika membuka halaman <strong>Evaluasi Reviewer</strong> hanya akan melihat proposal dari{' '}
              <strong>Program Studi</strong> yang ditetapkan.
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
            emptyMessage="Belum ada akun Admin SIPPM Prodi yang terdaftar."
          />
        </>
      )}

      {/* FILTER DRAWER */}
      <Drawer
        open={showFilter}
        onClose={() => setShowFilter(false)}
        title="Filter Admin SIPPM Prodi"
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
            placeholder="Cari nama akun, username, prodi..."
            value={draftFilter.search}
            onChange={(e) => setDraftFilter((prev) => ({ ...prev, search: e.target.value }))}
          />

          <AsyncSelect
            label="Program Studi"
            placeholder="Semua Program Studi..."
            isClearable
            value={
              draftFilter.program_studi_id
                ? {
                    value: Number(draftFilter.program_studi_id),
                    label:
                      draftFilter.program_studi_label || `Prodi #${draftFilter.program_studi_id}`,
                  }
                : null
            }
            loadOptions={loadProdiOptions}
            onChange={(opt: any) =>
              setDraftFilter((prev) => ({
                ...prev,
                program_studi_id: opt ? String(opt.value) : '',
                program_studi_label: opt ? opt.label : '',
              }))
            }
          />

          <Select
            label="Status Penugasan"
            value={draftFilter.is_active}
            options={[
              { value: '', label: 'Semua Status' },
              { value: 'true', label: 'Aktif' },
              { value: 'false', label: 'Nonaktif' },
            ]}
            onChange={(val: any) =>
              setDraftFilter((prev) => ({
                ...prev,
                is_active: typeof val === 'object' ? val?.value || '' : String(val || ''),
              }))
            }
          />

          <hr className="border-t border-slate-200 my-2" />

          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Urutkan"
              value={draftFilter.sort_by}
              options={[
                { value: 'program_studi', label: 'Program Studi' },
                { value: 'user', label: 'Nama User' },
                { value: 'created_at', label: 'Tanggal Dibuat' },
                { value: 'is_active', label: 'Status' },
              ]}
              onChange={(val: any) =>
                setDraftFilter((prev) => ({
                  ...prev,
                  sort_by:
                    typeof val === 'object'
                      ? val?.value || 'program_studi'
                      : String(val || 'program_studi'),
                }))
              }
            />
            <Select
              label="Arah"
              value={draftFilter.sort_order}
              options={[
                { value: 'asc', label: 'A - Z' },
                { value: 'desc', label: 'Z - A' },
              ]}
              onChange={(val: any) =>
                setDraftFilter((prev) => ({
                  ...prev,
                  sort_order: typeof val === 'object' ? val?.value || 'asc' : String(val || 'asc'),
                }))
              }
            />
          </div>
        </div>
      </Drawer>

      {/* FORM MODAL (4 inputs) */}
      <Modal
        isOpen={modalOpen}
        onClose={() => !submitting && setModalOpen(false)}
        title={editingItem ? 'Edit Admin SIPPM Prodi' : 'Tambah Admin SIPPM Prodi'}
        size="md"
      >
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="col-span-full">
              <AsyncSelect
                label="Pilih Akun Personel / User"
                required
                placeholder="Cari nama atau username..."
                value={selectedUserOption}
                error={errors.user_id?.message}
                loadOptions={loadUserOptions}
                onChange={(opt: any) => {
                  setSelectedUserOption(opt);
                  setValue('user_id', opt ? Number(opt.value) : (undefined as any));
                }}
              />
            </div>

            <div className="col-span-full">
              <AsyncSelect
                label="Program Studi Binaan"
                required
                placeholder="Cari kode atau nama program studi..."
                value={selectedProdiOption}
                error={errors.program_studi_id?.message}
                loadOptions={loadProdiOptions}
                onChange={(opt: any) => {
                  setSelectedProdiOption(opt);
                  setValue('program_studi_id', opt ? Number(opt.value) : (undefined as any));
                }}
              />
            </div>

            <Input
              label="Jabatan / Keterangan Peran"
              required
              placeholder="Misal: Admin SIPPM D3 Perhotelan"
              error={errors.jabatan?.message}
              {...register('jabatan')}
            />

            <Select
              label="Status Aktif"
              value={isActiveWatch ? 'true' : 'false'}
              options={[
                { value: 'true', label: 'Aktif' },
                { value: 'false', label: 'Nonaktif' },
              ]}
              onChange={(val: any) => {
                const raw = typeof val === 'object' ? val?.value : val;
                setValue('is_active', raw === 'true' || raw === true);
              }}
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <Button
              type="button"
              variant="secondary"
              disabled={submitting}
              onClick={() => setModalOpen(false)}
            >
              Batal
            </Button>
            <Button type="submit" isLoading={submitting}>
              {editingItem ? 'Simpan Perubahan' : 'Tetapkan Admin Prodi'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* CONFIRM DELETE DIALOG */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Hapus Penugasan Admin SIPPM Prodi"
        message={
          deleteTarget
            ? `Apakah Anda yakin ingin menghapus penugasan ${
                deleteTarget.user?.name || deleteTarget.user?.username
              } dari Program Studi ${deleteTarget.program_studi?.nama || ''}?`
            : undefined
        }
        confirmText="Ya, Hapus"
        isLoading={deleting}
      />
    </div>
  );
}
