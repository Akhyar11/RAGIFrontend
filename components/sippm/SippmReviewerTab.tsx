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
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Drawer } from '@/components/ui/Drawer';
import { DropdownMenu, type DropdownMenuItem } from '@/components/ui/DropdownMenu';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { sippmService } from '@/services/sippm.service';
import type { SippmReviewerItem } from '@/types/sippm.types';
import type { PaginationMeta } from '@/types/api.types';

const reviewerSchema = z.object({
  user_id: z.number({ message: 'Pilih akun personel / dosen' }).min(1, 'Akun personel wajib dipilih'),
});

type ReviewerFormValues = z.infer<typeof reviewerSchema>;

interface ReviewerFilterDraft {
  search: string;
  sort_by: string;
  sort_order: string;
}

const DEFAULT_FILTER: ReviewerFilterDraft = {
  search: '',
  sort_by: 'name',
  sort_order: 'asc',
};

interface SippmReviewerTabProps {
  canRead: boolean;
  canCreate: boolean;
  canDelete: boolean;
  showFilter: boolean;
  setShowFilter: (open: boolean) => void;
  modalOpen: boolean;
  setModalOpen: (open: boolean) => void;
}

export function SippmReviewerTab({
  canRead,
  canCreate,
  canDelete,
  showFilter,
  setShowFilter,
  modalOpen,
  setModalOpen,
}: SippmReviewerTabProps) {
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<SippmReviewerItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    current_page: 1,
    per_page: 15,
    total: 0,
    last_page: 1,
  });

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);

  const [appliedFilter, setAppliedFilter] = useState<ReviewerFilterDraft>(DEFAULT_FILTER);
  const [draftFilter, setDraftFilter] = useState<ReviewerFilterDraft>(DEFAULT_FILTER);

  const [submitting, setSubmitting] = useState(false);
  const [selectedUserOption, setSelectedUserOption] = useState<{
    value: number;
    label: string;
  } | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<SippmReviewerItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const {
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm<ReviewerFormValues>({
    resolver: zodResolver(reviewerSchema),
  });

  const fetchData = useCallback(async () => {
    if (!canRead) return;
    try {
      setLoading(true);
      const res = await sippmService.getSippmReviewers({
        page,
        per_page: limit,
        search: appliedFilter.search || undefined,
        sort_by: appliedFilter.sort_by,
        sort_order: appliedFilter.sort_order,
      });

      setRows(Array.isArray(res.data) ? res.data : (res.data as any)?.items || []);
      if (res.meta) setMeta(res.meta);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal memuat daftar Reviewer SIPPM');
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

  useEffect(() => {
    if (modalOpen) {
      setSelectedUserOption(null);
      reset({ user_id: undefined as any });
    }
  }, [modalOpen, reset]);

  const loadUserOptions = useCallback(async (inputValue: string) => {
    try {
      const res = await sippmService.getEligibleSippmReviewers({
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

  const onSubmit = async (values: ReviewerFormValues) => {
    try {
      setSubmitting(true);
      await sippmService.storeSippmReviewer(values);
      toast.success('Reviewer SIPPM berhasil ditetapkan dan disinkronkan ke SSO');
      setModalOpen(false);
      fetchData();
    } catch (err: any) {
      const apiErrors = err?.response?.data?.errors;
      if (apiErrors && typeof apiErrors === 'object') {
        const firstMsg = Object.values(apiErrors).flat()[0];
        toast.error(String(firstMsg || 'Validasi gagal'));
      } else {
        toast.error(err?.response?.data?.message || 'Gagal menetapkan Reviewer SIPPM');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      await sippmService.destroySippmReviewer(deleteTarget.id);
      toast.success('Role Reviewer SIPPM berhasil dicabut dari SSO');
      setDeleteTarget(null);
      fetchData();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal mencabut role Reviewer SIPPM');
    } finally {
      setDeleting(false);
    }
  };

  const columns: ColumnDef<SippmReviewerItem>[] = [
    {
      key: 'name',
      label: 'Personel Reviewer',
      render: (row) => (
        <div className="space-y-0.5">
          <div className="text-xs font-bold text-slate-900">
            {row.pegawai?.nama_lengkap || row.name || '-'}
          </div>
          <div className="text-2xs text-slate-500 flex items-center gap-1.5">
            <span className="font-mono">@{row.username}</span>
            {(row.pegawai?.nidn || row.pegawai?.nip) && (
              <>
                <span>•</span>
                <span>{row.pegawai?.nidn ? `NIDN: ${row.pegawai.nidn}` : `NIP: ${row.pegawai?.nip}`}</span>
              </>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'homebase',
      label: 'Homebase / Unit',
      render: (row) => {
        const prodi = row.dosen?.program_studi;
        return (
          <div className="space-y-0.5">
            <div className="text-xs font-semibold text-slate-800">
              {prodi ? `${prodi.jenjang ? `${prodi.jenjang} ` : ''}${prodi.nama}` : 'Lintas Program Studi'}
            </div>
            <div className="text-2xs text-slate-400">
              {prodi?.kode_prodi ? `Kode: ${prodi.kode_prodi}` : row.email || '-'}
            </div>
          </div>
        );
      },
    },
    {
      key: 'roles',
      label: 'Role Aktif SSO',
      render: (row) => (
        <div className="flex flex-wrap gap-1.5">
          {(row.roles || []).map((r) => (
            <Badge
              key={r.id}
              variant="secondary"
              style={
                r.slug === 'reviewer_sippm'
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
      key: 'aksi',
      label: 'Aksi',
      align: 'right',
      render: (row) => {
        const items: DropdownMenuItem[] = [];
        if (canDelete) {
          items.push({
            label: 'Cabut Role Reviewer',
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
    <div className="space-y-4">
      <div
        className="rounded-xl border px-4 py-3 flex items-start gap-3"
        style={{
          borderColor: 'var(--module-primary, #0d9488)',
          backgroundColor: 'var(--module-primary-subtle, rgba(13,148,136,0.06))',
        }}
      >
        <ShieldCheck
          size={18}
          className="shrink-0 mt-0.5"
          style={{ color: 'var(--module-primary, #0d9488)' }}
        />
        <p className="text-2xs text-slate-600 leading-relaxed">
          Setiap dosen/pegawai yang ditambahkan di sini otomatis mendapat role SSO{' '}
          <strong>reviewer_sippm</strong> (role lama seperti <strong>dosen</strong> tetap dipertahankan),
          hak akses halaman <strong>Evaluasi Reviewer</strong>, serta dapat mengevaluasi proposal lintas program studi.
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
        emptyMessage="Belum ada akun Reviewer SIPPM yang terdaftar."
      />

      <Drawer
        open={showFilter}
        onClose={() => setShowFilter(false)}
        title="Filter Reviewer SIPPM"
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
            placeholder="Cari nama, username, NIP/NIDN..."
            value={draftFilter.search}
            onChange={(e) => setDraftFilter((prev) => ({ ...prev, search: e.target.value }))}
          />

          <hr className="border-t border-slate-200 my-2" />

          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Urutkan"
              value={draftFilter.sort_by}
              options={[
                { value: 'name', label: 'Nama Personel' },
                { value: 'username', label: 'Username' },
                { value: 'created_at', label: 'Tanggal Terdaftar' },
              ]}
              onChange={(val: any) =>
                setDraftFilter((prev) => ({
                  ...prev,
                  sort_by: typeof val === 'object' ? val?.value || 'name' : String(val || 'name'),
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

      {canCreate && (
        <Modal
          isOpen={modalOpen}
          onClose={() => !submitting && setModalOpen(false)}
          title="Tambah Reviewer SIPPM (SSO)"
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
                Tetapkan Reviewer SIPPM
              </Button>
            </div>
          </form>
        </Modal>
      )}

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Cabut Role Reviewer SIPPM"
        message={
          deleteTarget
            ? `Apakah Anda yakin ingin mencabut role SSO Reviewer SIPPM dari ${
                deleteTarget.pegawai?.nama_lengkap || deleteTarget.name || deleteTarget.username
              }? Role lain (seperti Dosen) tetap dipertahankan.`
            : undefined
        }
        confirmText="Ya, Cabut Role"
        isLoading={deleting}
      />
    </div>
  );
}
