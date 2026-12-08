'use client';

import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable, type ColumnDef } from '@/components/ui/DataTable';
import { Drawer } from '@/components/ui/Drawer';
import { DropdownMenu } from '@/components/ui/DropdownMenu';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { SORT_ORDER_OPTIONS } from '@/lib/constants';
import { getApiErrorMessage } from '@/lib/utils';
import { spmbCbtService } from '@/services/spmbCbt.service';
import type { PaginationMeta } from '@/types/api.types';
import {
  CBT_AKTIF_FILTER_OPTIONS,
  CBT_BATCH_SORT_BY_OPTIONS,
  type SpmbCbtBatch,
} from '@/types/spmb-cbt.types';
import { Check, Filter, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';

const EMPTY_FILTER = {
  search: '',
  is_active: '',
  sort_by: 'id',
  sort_order: 'desc' as 'asc' | 'desc',
};

export default function CbtBankSoalTab({
  canManage,
  actionSlot,
}: {
  canManage: boolean;
  actionSlot: HTMLElement | null;
}) {
  const router = useRouter();
  const [rows, setRows] = useState<SpmbCbtBatch[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({ current_page: 1, last_page: 1, per_page: 15, total: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [showFilter, setShowFilter] = useState(false);
  const [draftFilter, setDraftFilter] = useState(EMPTY_FILTER);
  const [applied, setApplied] = useState(EMPTY_FILTER);
  const [deleteTarget, setDeleteTarget] = useState<SpmbCbtBatch | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchBatch = useCallback(
    async (page = 1, perPage = meta.per_page) => {
      setIsLoading(true);
      try {
        const res = await spmbCbtService.getBatchList({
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
        toast.error(getApiErrorMessage(err, 'Gagal memuat bank soal CBT.'));
      } finally {
        setIsLoading(false);
      }
    },
    [applied, meta.per_page]
  );

  useEffect(() => {
    void Promise.resolve().then(() => fetchBatch(1, meta.per_page));
  }, [fetchBatch, meta.per_page]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await spmbCbtService.deleteBatch(deleteTarget.id);
      toast.success('Batch soal berhasil dihapus.');
      setDeleteTarget(null);
      fetchBatch(rows.length === 1 ? Math.max(1, meta.current_page - 1) : meta.current_page);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal menghapus batch soal.'));
    } finally {
      setDeleting(false);
    }
  };

  const columns: ColumnDef<SpmbCbtBatch>[] = [
    {
      key: 'judul',
      label: 'BATCH SOAL',
      render: (row) => (
        <div className="space-y-0.5">
          <Link
            href={`/spmb/cbt/kelola/batch/${row.id}/edit`}
            className="block text-xs font-semibold text-slate-900 hover:underline"
          >
            {row.judul}
          </Link>
          <span className="block text-2xs text-slate-500">{row.deskripsi || 'Tanpa deskripsi'}</span>
        </div>
      ),
    },
    {
      key: 'soal_count',
      label: 'JUMLAH SOAL',
      align: 'center',
      render: (row) => <span className="text-xs text-slate-700">{row.soal_count ?? 0}</span>,
    },
    {
      key: 'total_bobot',
      label: 'TOTAL BOBOT',
      align: 'center',
      render: (row) => <span className="text-xs text-slate-700">{Number(row.total_bobot ?? 0)}</span>,
    },
    {
      key: 'ujian_count',
      label: 'DIPAKAI PERIODE',
      align: 'center',
      render: (row) => <span className="text-xs text-slate-700">{row.ujian_count ?? 0}</span>,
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
              {
                label: 'Buka & Ubah',
                icon: <Pencil size={15} />,
                onClick: () => router.push(`/spmb/cbt/kelola/batch/${row.id}/edit`),
              },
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

  return (
    <div className="space-y-4">
      {actionSlot &&
        createPortal(
          <>
            <Button
              variant="outline"
              icon={<Filter size={16} />}
              style={{ borderColor: 'var(--module-primary)', color: 'var(--module-primary)' }}
              onClick={() => setShowFilter(true)}
            >
              Filter
            </Button>
            {canManage && (
              <Button icon={<Plus size={16} />} onClick={() => router.push('/spmb/cbt/kelola/batch/create')}>
                Buat Batch Soal
              </Button>
            )}
          </>,
          actionSlot
        )}

      <DataTable
        columns={columns}
        data={rows}
        isLoading={isLoading}
        meta={meta}
        onPageChange={(p) => fetchBatch(p, meta.per_page)}
        onLimitChange={(lim) => fetchBatch(1, lim)}
        emptyMessage="Belum ada batch soal."
      />

      <Drawer
        open={showFilter}
        onClose={() => setShowFilter(false)}
        title="Filter Batch Soal"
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
            label="Cari Judul Batch"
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
              options={CBT_BATCH_SORT_BY_OPTIONS}
              value={draftFilter.sort_by}
              onChange={(v) => setDraftFilter((prev) => ({ ...prev, sort_by: String(v) }))}
            />
            <Select
              label="Arah"
              options={SORT_ORDER_OPTIONS}
              value={draftFilter.sort_order}
              onChange={(v) =>
                setDraftFilter((prev) => ({ ...prev, sort_order: v === 'asc' ? 'asc' : 'desc' }))
              }
            />
          </div>
        </div>
      </Drawer>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        isLoading={deleting}
        title="Hapus Batch Soal"
        message={
          <span>
            Yakin menghapus batch <strong>{deleteTarget?.judul}</strong> beserta seluruh soalnya?
          </span>
        }
        confirmText="Hapus"
        cancelText="Batal"
        variant="danger"
      />
    </div>
  );
}
