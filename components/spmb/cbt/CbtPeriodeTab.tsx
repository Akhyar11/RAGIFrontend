'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AsyncSelect } from '@/components/ui/AsyncSelect';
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
import { spmbService } from '@/services/spmb.service';
import { spmbCbtService } from '@/services/spmbCbt.service';
import type { PaginationMeta } from '@/types/api.types';
import {
  CBT_MODE_PESERTA_LABEL,
  CBT_MODE_PESERTA_OPTIONS,
  CBT_STATUS_UJIAN_LABEL,
  CBT_STATUS_UJIAN_OPTIONS,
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

const SORT_BY_OPTIONS = [
  { value: 'id', label: 'Terbaru' },
  { value: 'kode_ujian', label: 'Kode Ujian' },
  { value: 'judul', label: 'Judul Ujian' },
  { value: 'dibuka_at', label: 'Jadwal Buka' },
  { value: 'status', label: 'Status' },
];

function extractVal(val: unknown): string {
  if (val === null || val === undefined || val === '') return '';
  if (typeof val === 'object' && val !== null && 'value' in (val as Record<string, unknown>)) {
    const v = (val as { value: unknown }).value;
    return v === null || v === undefined ? '' : String(v);
  }
  return String(val);
}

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

export default function CbtPeriodeTab({ canManage }: { canManage: boolean }) {
  const router = useRouter();
  const [ujianList, setUjianList] = useState<SpmbCbtUjian[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(15);
  const [gelombangId, setGelombangId] = useState('');
  const [jalurId, setJalurId] = useState('');
  const [prodiId, setProdiId] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modeFilter, setModeFilter] = useState('');
  const [sortBy, setSortBy] = useState('id');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [draftGelombang, setDraftGelombang] = useState('');
  const [draftJalur, setDraftJalur] = useState('');
  const [draftProdi, setDraftProdi] = useState('');
  const [draftStatus, setDraftStatus] = useState('');
  const [draftMode, setDraftMode] = useState('');
  const [draftSortBy, setDraftSortBy] = useState('id');
  const [draftSortOrder, setDraftSortOrder] = useState<'asc' | 'desc'>('desc');

  const [deleteTarget, setDeleteTarget] = useState<SpmbCbtUjian | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadGelombangOptions = useCallback(async (q: string) => {
    const res = await spmbService.getGelombang({ nama: q, per_page: 30 });
    const rows = Array.isArray(res?.data) ? res.data : [];
    return rows.map((r: { id: number; nama: string }) => ({ value: String(r.id), label: r.nama }));
  }, []);

  const loadJalurOptions = useCallback(async (q: string) => {
    const res = await spmbService.getJalurMasuk({ name: q, limit: 30 });
    const rows = Array.isArray(res?.data) ? res.data : [];
    return rows.map((r: { id: number; kode?: string; nama: string }) => ({
      value: String(r.id),
      label: r.kode ? `${r.kode} — ${r.nama}` : r.nama,
    }));
  }, []);

  const loadProdiOptions = useCallback(async (q: string) => {
    const res = await spmbService.getProgramStudi({ search: q, limit: 30 });
    const rows = Array.isArray(res?.data) ? res.data : [];
    return rows.map((r: { id: number; kode_prodi?: string; nama: string }) => ({
      value: String(r.id),
      label: r.kode_prodi ? `${r.kode_prodi} — ${r.nama}` : r.nama,
    }));
  }, []);

  const fetchUjian = useCallback(async () => {
    try {
      setLoading(true);
      const res = await spmbCbtService.getUjianList({
        page,
        per_page: perPage,
        search: search || undefined,
        gelombang_id: gelombangId || undefined,
        jalur_masuk_id: jalurId || undefined,
        program_studi_id: prodiId || undefined,
        status: statusFilter || undefined,
        mode_peserta: modeFilter || undefined,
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
  }, [page, perPage, search, gelombangId, jalurId, prodiId, statusFilter, modeFilter, sortBy, sortOrder]);

  useEffect(() => {
    void Promise.resolve().then(fetchUjian);
  }, [fetchUjian]);

  const activeFilterCount =
    (gelombangId ? 1 : 0) +
    (jalurId ? 1 : 0) +
    (prodiId ? 1 : 0) +
    (statusFilter ? 1 : 0) +
    (modeFilter ? 1 : 0);

  const openFilterDrawer = () => {
    setDraftGelombang(gelombangId);
    setDraftJalur(jalurId);
    setDraftProdi(prodiId);
    setDraftStatus(statusFilter);
    setDraftMode(modeFilter);
    setDraftSortBy(sortBy);
    setDraftSortOrder(sortOrder);
    setIsDrawerOpen(true);
  };

  const applyDrawerFilters = () => {
    setGelombangId(draftGelombang);
    setJalurId(draftJalur);
    setProdiId(draftProdi);
    setStatusFilter(draftStatus);
    setModeFilter(draftMode);
    setSortBy(draftSortBy);
    setSortOrder(draftSortOrder);
    setPage(1);
    setIsDrawerOpen(false);
  };

  const resetAllFilters = () => {
    setSearch('');
    setGelombangId('');
    setJalurId('');
    setProdiId('');
    setStatusFilter('');
    setModeFilter('');
    setSortBy('id');
    setSortOrder('desc');
    setDraftGelombang('');
    setDraftJalur('');
    setDraftProdi('');
    setDraftStatus('');
    setDraftMode('');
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
          <button
            type="button"
            onClick={() => router.push(`/spmb/cbt/kelola/${row.id}`)}
            className="text-left font-semibold text-slate-900 hover:underline"
          >
            {row.judul}
          </button>
          <p className="text-xs text-slate-500">
            {CBT_MODE_PESERTA_LABEL[row.mode_peserta] || row.mode_peserta}
          </p>
        </div>
      ),
    },
    {
      key: 'scope',
      label: 'TARGET SCOPE PENDAFTARAN',
      render: (row) => (
        <div className="space-y-0.5 text-xs text-slate-600">
          <div>
            Gelombang:{' '}
            <span className="font-medium text-slate-800">{row.gelombang?.nama || 'Semua'}</span>
          </div>
          <div>
            Jalur:{' '}
            <span className="font-medium text-slate-800">{row.jalur_masuk?.nama || 'Semua'}</span>
          </div>
          <div>
            Prodi:{' '}
            <span className="font-medium text-slate-800">{row.program_studi?.nama || 'Semua'}</span>
          </div>
        </div>
      ),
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
              {row.mode_peserta === 'terpilih'
                ? `${row.peserta_count ?? 0} undangan`
                : 'Semua eligible'}{' '}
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
            label: 'Atur Soal & Peserta',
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="w-full sm:max-w-xs">
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari judul atau kode ujian CBT..."
          />
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            style={{ borderColor: 'var(--module-primary)', color: 'var(--module-primary)' }}
            onClick={openFilterDrawer}
          >
            <Filter className="mr-1.5 h-4 w-4" />
            Filter
            {activeFilterCount > 0 && (
              <span className="ml-1.5 rounded-full bg-slate-200 px-1.5 py-0.5 text-xs font-semibold text-slate-800">
                {activeFilterCount}
              </span>
            )}
          </Button>
          {canManage && (
            <Button size="sm" onClick={() => router.push('/spmb/cbt/kelola/periode/create')}>
              <Plus className="mr-1.5 h-4 w-4" />
              Buat Periode CBT
            </Button>
          )}
        </div>
      </div>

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
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Gelombang
            </label>
            <AsyncSelect
              value={draftGelombang}
              onChange={(val) => setDraftGelombang(extractVal(val))}
              loadOptions={loadGelombangOptions}
              placeholder="Semua gelombang..."
              isClearable
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Jalur Masuk
            </label>
            <AsyncSelect
              value={draftJalur}
              onChange={(val) => setDraftJalur(extractVal(val))}
              loadOptions={loadJalurOptions}
              placeholder="Semua jalur masuk..."
              isClearable
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Program Studi
            </label>
            <AsyncSelect
              value={draftProdi}
              onChange={(val) => setDraftProdi(extractVal(val))}
              loadOptions={loadProdiOptions}
              placeholder="Semua program studi..."
              isClearable
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Status Ujian
            </label>
            <Select
              value={draftStatus}
              onChange={(e) => setDraftStatus(e.target.value)}
              options={[{ value: '', label: 'Semua Status' }, ...CBT_STATUS_UJIAN_OPTIONS]}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Mode Peserta
            </label>
            <Select
              value={draftMode}
              onChange={(e) => setDraftMode(e.target.value)}
              options={[{ value: '', label: 'Semua Mode' }, ...CBT_MODE_PESERTA_OPTIONS]}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Urutkan Berdasarkan
              </label>
              <Select
                value={draftSortBy}
                onChange={(e) => setDraftSortBy(e.target.value)}
                options={SORT_BY_OPTIONS}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Arah
              </label>
              <Select
                value={draftSortOrder}
                onChange={(e) => setDraftSortOrder(e.target.value === 'asc' ? 'asc' : 'desc')}
                options={SORT_ORDER_OPTIONS}
              />
            </div>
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
