'use client';

import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import CbtKodeAkses from '@/components/spmb/cbt/CbtKodeAkses';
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
  CBT_STATUS_UJIAN_LABEL,
  CBT_STATUS_UJIAN_OPTIONS,
  CBT_UJIAN_SORT_BY_OPTIONS,
  type CbtStatusUjian,
  type SpmbCbtUjian,
} from '@/types/spmb-cbt.types';
import {
  CalendarClock,
  Filter,
  ListChecks,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Users,
} from 'lucide-react';
import toast from 'react-hot-toast';

function formatDateTime(iso?: string | null): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function badgeVariantStatus(status: CbtStatusUjian): 'gray' | 'success' | 'warning' {
  if (status === 'aktif') return 'success';
  if (status === 'ditutup') return 'warning';
  return 'gray';
}

export default function CbtPeriodeTab({
  canManage,
  actionSlot,
}: {
  canManage: boolean;
  actionSlot: HTMLElement | null;
}) {
  const router = useRouter();
  const [ujianList, setUjianList] = useState<SpmbCbtUjian[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [draftSearch, setDraftSearch] = useState('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(15);
  const [statusFilter, setStatusFilter] = useState('');
  const [sortBy, setSortBy] = useState('id');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [draftStatus, setDraftStatus] = useState('');
  const [draftSortBy, setDraftSortBy] = useState('id');
  const [draftSortOrder, setDraftSortOrder] = useState<'asc' | 'desc'>('desc');

  const [deleteTarget, setDeleteTarget] = useState<SpmbCbtUjian | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchUjian = useCallback(async () => {
    try {
      setLoading(true);
      const res = await spmbCbtService.getUjianList({
        page,
        per_page: perPage,
        search: search || undefined,
        status: statusFilter || undefined,
        sort_by: sortBy,
        sort_order: sortOrder,
      });
      setUjianList(Array.isArray(res?.data) ? res.data : []);
      setMeta((res?.meta as PaginationMeta) || null);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat daftar periode ujian CBT.'));
    } finally {
      setLoading(false);
    }
  }, [page, perPage, search, statusFilter, sortBy, sortOrder]);

  useEffect(() => {
    void Promise.resolve().then(fetchUjian);
  }, [fetchUjian]);

  const openFilterDrawer = () => {
    setDraftSearch(search);
    setDraftStatus(statusFilter);
    setDraftSortBy(sortBy);
    setDraftSortOrder(sortOrder);
    setIsDrawerOpen(true);
  };

  const applyDrawerFilters = () => {
    setSearch(draftSearch);
    setStatusFilter(draftStatus);
    setSortBy(draftSortBy);
    setSortOrder(draftSortOrder);
    setPage(1);
    setIsDrawerOpen(false);
  };

  const resetAllFilters = () => {
    setSearch('');
    setDraftSearch('');
    setStatusFilter('');
    setSortBy('id');
    setSortOrder('desc');
    setDraftStatus('');
    setDraftSortBy('id');
    setDraftSortOrder('desc');
    setPage(1);
    setIsDrawerOpen(false);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      await spmbCbtService.deleteUjian(deleteTarget.id);
      toast.success('Periode ujian CBT berhasil dihapus.');
      setDeleteTarget(null);
      await fetchUjian();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal menghapus periode ujian CBT.'));
    } finally {
      setDeleting(false);
    }
  };

  const columns: ColumnDef<SpmbCbtUjian>[] = [
    {
      key: 'judul',
      label: 'PERIODE UJIAN CBT',
      render: (row) => (
        <div className="max-w-xs space-y-1">
          <div className="flex items-center gap-2">
            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-700">
              {row.kode_ujian}
            </span>
          </div>
          <Link
            href={`/spmb/cbt/kelola/${row.id}`}
            className="block text-xs font-semibold text-slate-900 hover:underline"
          >
            {row.judul}
          </Link>
        </div>
      ),
    },
    {
      key: 'kode_akses',
      label: 'KODE PESERTA',
      render: (row) => <CbtKodeAkses kode={row.kode_akses} />,
    },
    {
      key: 'jadwal',
      label: 'JADWAL & DURASI',
      render: (row) => (
        <div className="space-y-0.5 text-xs text-slate-600">
          <div className="flex items-center gap-1">
            <CalendarClock className="h-3.5 w-3.5 text-slate-400" />
            <span>{formatDateTime(row.dibuka_at)}</span>
          </div>
          <div className="text-slate-500">s.d. {formatDateTime(row.ditutup_at)}</div>
          <div className="font-medium text-slate-700">
            {row.durasi_menit} menit • Maks {row.maks_percobaan}x
          </div>
        </div>
      ),
    },
    {
      key: 'soal_count',
      label: 'SOAL / ATTEMPT',
      render: (row) => (
        <div className="space-y-1 text-xs">
          <div className="flex items-center gap-1.5 font-medium text-slate-800">
            <ListChecks className="h-3.5 w-3.5 text-slate-500" />
            <span>{row.soal_count ?? 0} soal aktif</span>
          </div>
          <div className="flex items-center gap-1.5 text-slate-500">
            <Users className="h-3.5 w-3.5" />
            <span>
              {row.peserta_count ?? 0} peserta{' '}
              • {row.attempts_count ?? 0} ujian
            </span>
          </div>
        </div>
      ),
    },
    {
      key: 'ambang',
      label: 'AMBANG NILAI',
      render: (row) => (
        <div className="space-y-0.5 text-xs text-slate-600">
          <div>
            Lulus:{' '}
            <span className="font-semibold text-slate-800">
              {row.nilai_ambang_lulus !== null && row.nilai_ambang_lulus !== undefined
                ? row.nilai_ambang_lulus
                : '-'}
            </span>
          </div>
          <div>
            Beasiswa:{' '}
            <span className="font-semibold text-emerald-700">
              {row.nilai_ambang_beasiswa !== null && row.nilai_ambang_beasiswa !== undefined
                ? row.nilai_ambang_beasiswa
                : '-'}
            </span>
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'STATUS',
      align: 'center',
      render: (row) => (
        <Badge variant={badgeVariantStatus(row.status)}>
          {CBT_STATUS_UJIAN_LABEL[row.status] || row.status}
        </Badge>
      ),
    },
    {
      key: 'aksi',
      label: 'AKSI',
      align: 'right',
      render: (row) => {
        const items = [
          {
            label: 'Atur Soal & Lihat Kode',
            icon: <ListChecks className="h-4 w-4" />,
            onClick: () => router.push(`/spmb/cbt/kelola/${row.id}`),
          },
          ...(canManage
            ? [
                {
                  label: 'Edit Periode',
                  icon: <Pencil className="h-4 w-4" />,
                  onClick: () => router.push(`/spmb/cbt/kelola/periode/${row.id}/edit`),
                },
                {
                  label: 'Hapus Periode',
                  icon: <Trash2 className="h-4 w-4" />,
                  variant: 'danger' as const,
                  onClick: () => setDeleteTarget(row),
                },
              ]
            : []),
        ];
        return <DropdownMenu items={items} />;
      },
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
            onClick={openFilterDrawer}
          >
            Filter
          </Button>
          {canManage && (
            <Button icon={<Plus size={16} />} onClick={() => router.push('/spmb/cbt/kelola/periode/create')}>
              Buat Periode CBT
            </Button>
          )}
          </>,
          actionSlot
        )}

      <DataTable
        data={ujianList}
        columns={columns}
        isLoading={loading}
        meta={meta ?? undefined}
        onPageChange={(p) => setPage(p)}
        onLimitChange={(n) => {
          setPerPage(n);
          setPage(1);
        }}
        emptyMessage="Belum ada periode ujian CBT. Buat periode ujian CBT baru lalu pilih soal aktif dari Bank Soal."
      />

      <Drawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        title="Filter Periode Ujian CBT"
      >
        <div className="space-y-4">
          <Input
            label="Pencarian"
            placeholder="Judul atau kode ujian..."
            value={draftSearch}
            onChange={(e) => setDraftSearch(e.target.value)}
          />
          <Select
 label="Status Ujian"
              value={draftStatus}
              onChange={(v) => setDraftStatus(String(v))}
              options={[{ value: '', label: 'Semua Status' }, ...CBT_STATUS_UJIAN_OPTIONS]}
            />
          <div className="grid grid-cols-2 gap-3">
            <Select
 label="Urutkan Berdasarkan"
                value={draftSortBy}
                onChange={(v) => setDraftSortBy(String(v))}
                options={CBT_UJIAN_SORT_BY_OPTIONS}
              />
            <Select
 label="Arah"
                value={draftSortOrder}
                onChange={(v) => setDraftSortOrder(v === 'asc' ? 'asc' : 'desc')}
                options={SORT_ORDER_OPTIONS}
              />
          </div>

          <div className="flex items-center justify-between border-t border-slate-200 pt-4">
            <Button variant="outline" size="sm" onClick={resetAllFilters}>
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
              Reset Filter
            </Button>
            <Button size="sm" onClick={applyDrawerFilters}>
              Terapkan Filter
            </Button>
          </div>
        </div>
      </Drawer>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title="Hapus Periode Ujian CBT"
        message={`Periode ujian "${deleteTarget?.judul}" akan dihapus. Lanjutkan?`}
        confirmText="Ya, Hapus"
        isLoading={deleting}
      />
    </div>
  );
}
