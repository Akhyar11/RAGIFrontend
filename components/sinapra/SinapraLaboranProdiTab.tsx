'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Trash2, ShieldCheck, RotateCcw } from 'lucide-react';
import toast from 'react-hot-toast';
import { DataTable, type ColumnDef } from '@/components/ui/DataTable';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { AsyncSelect } from '@/components/ui/AsyncSelect';
import { Checkbox } from '@/components/ui/Checkbox';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Drawer } from '@/components/ui/Drawer';
import { DropdownMenu } from '@/components/ui/DropdownMenu';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { sinapraService } from '@/services/sinapra.service';
import { extractPaginatedResponse } from '@/lib/utils';
import type { LaboranProdi } from '@/types/sinapra.types';
import type { PaginationMeta } from '@/types/api.types';

const laboranProdiSchema = z.object({
  user_id: z.number({ message: 'Pilih akun personel / user' }).min(1, 'Akun user wajib dipilih'),
  program_studi_id: z
    .number({ message: 'Pilih program studi' })
    .min(1, 'Program studi wajib dipilih'),
  is_primary: z.boolean(),
});

type LaboranProdiFormValues = z.infer<typeof laboranProdiSchema>;

interface LaboranFilterDraft {
  search: string;
  program_studi_id: string;
  program_studi_label: string;
  sort_by: string;
  sort_order: 'asc' | 'desc';
}

const DEFAULT_FILTER: LaboranFilterDraft = {
  search: '',
  program_studi_id: '',
  program_studi_label: '',
  sort_by: 'program_studi',
  sort_order: 'asc',
};

interface SinapraLaboranProdiTabProps {
  showFilter: boolean;
  setShowFilter: (open: boolean) => void;
  modalOpen: boolean;
  setModalOpen: (open: boolean) => void;
}

export function SinapraLaboranProdiTab({
  showFilter,
  setShowFilter,
  modalOpen,
  setModalOpen,
}: SinapraLaboranProdiTabProps) {
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<LaboranProdi[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>(undefined);

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);

  const [appliedFilter, setAppliedFilter] = useState<LaboranFilterDraft>(DEFAULT_FILTER);
  const [draftFilter, setDraftFilter] = useState<LaboranFilterDraft>(DEFAULT_FILTER);

  const [submitting, setSubmitting] = useState(false);
  const [selectedUserOption, setSelectedUserOption] = useState<{
    value: number;
    label: string;
  } | null>(null);
  const [selectedProdiOption, setSelectedProdiOption] = useState<{
    value: number;
    label: string;
  } | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<LaboranProdi | null>(null);
  const [deleting, setDeleting] = useState(false);

  const {
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<LaboranProdiFormValues>({
    resolver: zodResolver(laboranProdiSchema),
    defaultValues: {
      is_primary: true,
    },
  });

  const isPrimaryWatch = watch('is_primary');

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const res: any = await sinapraService.getLaboranProdiList({
        page,
        per_page: limit,
        limit,
        search: appliedFilter.search || undefined,
        program_studi_id: appliedFilter.program_studi_id || undefined,
        sort_by: appliedFilter.sort_by,
        sort_order: appliedFilter.sort_order,
      });

      const { items, meta: metaData } = extractPaginatedResponse<LaboranProdi>(res, limit, page);
      setRows(items);
      setMeta(metaData);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal memuat data penugasan personel prodi.');
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [page, limit, appliedFilter]);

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

  useEffect(() => {
    if (modalOpen) {
      setSelectedUserOption(null);
      setSelectedProdiOption(null);
      reset({
        user_id: undefined as any,
        program_studi_id: undefined as any,
        is_primary: true,
      });
    }
  }, [modalOpen, reset]);

  const loadUserOptions = useCallback(async (inputValue: string) => {
    try {
      const res = await sinapraService.getEligibleLaboranUsers({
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
      const res: any = await sinapraService.getProdiRolesList({
        search: inputValue || undefined,
        per_page: 30,
      });
      const { items } = extractPaginatedResponse<any>(res, 30, 1);
      return items.map((p: any) => ({
        value: p.id,
        label: `${p.kode_prodi ? `[${p.kode_prodi}] ` : ''}${p.jenjang ? `${p.jenjang} ` : ''}${p.nama}`,
      }));
    } catch {
      return [];
    }
  }, []);

  const onSubmit = async (values: LaboranProdiFormValues) => {
    try {
      setSubmitting(true);
      await sinapraService.assignLaboranProdi(values);
      toast.success('Personel Prodi berhasil ditugaskan dan disinkronkan ke SSO');
      setModalOpen(false);
      fetchData();
    } catch (err: any) {
      const apiErrors = err?.response?.data?.errors;
      if (apiErrors && typeof apiErrors === 'object') {
        const firstMsg = Object.values(apiErrors).flat()[0];
        toast.error(String(firstMsg || 'Validasi gagal'));
      } else {
        toast.error(err?.response?.data?.message || 'Gagal menugaskan personel program studi.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      await sinapraService.unassignLaboranProdi(deleteTarget.id);
      toast.success('Penugasan personel program studi berhasil dihapus');
      setDeleteTarget(null);
      fetchData();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal menghapus penugasan personel.');
    } finally {
      setDeleting(false);
    }
  };

  const columns: ColumnDef<LaboranProdi>[] = [
    {
      key: 'user',
      label: 'PERSONEL / PENANGGUNG JAWAB',
      render: (row) => (
        <div className="space-y-0.5">
          <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
            {row.user?.pegawai?.nama_lengkap || row.user?.name || '-'}
          </div>
          <div className="text-2xs text-slate-500 flex items-center gap-1.5">
            <span className="font-mono">@{row.user?.username || row.user?.email || '-'}</span>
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
      label: 'PROGRAM STUDI',
      render: (row) => (
        <div className="space-y-0.5">
          <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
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
      key: 'roles',
      label: 'ROLE SSO TERPASANG',
      render: (row) => (
        <div className="flex flex-wrap gap-1">
          {(row.user?.roles || []).map((r) => (
            <Badge
              key={r.id}
              variant="secondary"
              style={
                r.slug.startsWith('laboran') || r.slug === 'admin_laboratorium'
                  ? {
                      backgroundColor: 'color-mix(in srgb, var(--module-primary) 12%, transparent)',
                      color: 'var(--module-primary)',
                      borderColor: 'color-mix(in srgb, var(--module-primary) 25%, transparent)',
                    }
                  : undefined
              }
              className="text-2xs font-medium"
            >
              {r.name}
            </Badge>
          ))}
        </div>
      ),
    },
    {
      key: 'is_primary',
      label: 'STATUS',
      render: (row) => (
        <Badge variant={row.is_primary ? 'success' : 'secondary'} className="text-2xs">
          {row.is_primary ? 'Penanggung Jawab Utama' : 'Pendamping'}
        </Badge>
      ),
    },
    {
      key: 'aksi',
      label: 'AKSI',
      align: 'right',
      render: (row) => (
        <div className="flex justify-end">
          <DropdownMenu
            align="right"
            items={[
              {
                label: 'Hapus Penugasan',
                icon: <Trash2 size={14} />,
                variant: 'danger',
                onClick: () => setDeleteTarget(row),
              },
            ]}
          />
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 flex items-start gap-3">
        <ShieldCheck size={18} className="text-[var(--module-primary)] shrink-0 mt-0.5" />
        <div className="text-2xs text-slate-600 dark:text-slate-400 leading-relaxed">
          <span className="font-bold text-slate-800 dark:text-slate-200">Sinkronisasi Otomatis SSO:</span>{' '}
          Ketika pegawai/dosen ditugaskan ke Program Studi di sini, sistem otomatis menambahkan role yang terplot
          pada prodi tersebut (atau <strong>admin_laboratorium</strong> jika prodi belum diplot) ke akun SSO-nya
          tanpa menghapus role lama (mis. <strong>dosen</strong>).
        </div>
      </div>

      <DataTable
        columns={columns}
        data={rows}
        isLoading={loading}
        meta={meta}
        onPageChange={(p) => setPage(p)}
        onLimitChange={(l) => {
          setLimit(l);
          setPage(1);
        }}
        keyExtractor={(row) => row.id}
        emptyMessage="Belum ada personel yang ditugaskan ke Program Studi di SINAPRA."
      />

      <Drawer
        open={showFilter}
        onClose={() => setShowFilter(false)}
        title="Filter Personel Program Studi"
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
            placeholder="Cari nama pegawai, username, atau prodi..."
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

          <hr className="border-t border-slate-200 my-2" />

          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Urut Berdasarkan"
              value={draftFilter.sort_by}
              options={[
                { value: 'program_studi', label: 'Program Studi' },
                { value: 'user', label: 'Nama Personel' },
                { value: 'created_at', label: 'Tanggal Dibuat' },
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
                  sort_order:
                    (typeof val === 'object' ? val?.value : val) === 'desc' ? 'desc' : 'asc',
                }))
              }
            />
          </div>
        </div>
      </Drawer>

      <Modal
        isOpen={modalOpen}
        onClose={() => !submitting && setModalOpen(false)}
        title="Tugaskan Personel Program Studi (SINAPRA)"
        size="md"
      >
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <div className="grid grid-cols-1 gap-4">
            <AsyncSelect
              label="Pilih Akun Personel / Dosen"
              required
              placeholder="Cari nama, username, NIP, atau NIDN..."
              value={selectedUserOption}
              error={errors.user_id?.message}
              loadOptions={loadUserOptions}
              onChange={(opt: any) => {
                setSelectedUserOption(opt);
                setValue('user_id', opt ? Number(opt.value) : (undefined as any));
              }}
            />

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

            <Checkbox
              label="Penanggung Jawab Utama Program Studi"
              checked={Boolean(isPrimaryWatch)}
              onChange={(e) => setValue('is_primary', e.target.checked)}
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
              Simpan & Sinkronkan SSO
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Hapus Penugasan Personel Prodi"
        message={
          deleteTarget
            ? `Apakah Anda yakin ingin menghapus penugasan ${
                deleteTarget.user?.pegawai?.nama_lengkap ||
                deleteTarget.user?.name ||
                deleteTarget.user?.username
              } dari Program Studi ${deleteTarget.program_studi?.nama || ''}?`
            : undefined
        }
        confirmText="Ya, Hapus"
        isLoading={deleting}
      />
    </div>
  );
}
