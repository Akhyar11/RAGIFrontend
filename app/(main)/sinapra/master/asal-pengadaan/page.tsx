'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  Plus,
  Filter,
  Edit2,
  Trash2,
  FileSpreadsheet,
  RotateCcw,
  HandCoins,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Drawer } from '@/components/ui/Drawer';
import { Badge } from '@/components/ui/Badge';
import { DropdownMenu } from '@/components/ui/DropdownMenu';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable, type ColumnDef } from '@/components/ui/DataTable';
import { SinapraImportModal } from '@/components/sinapra/SinapraImportModal';
import { sinapraService } from '@/services/sinapra.service';
import { useAuth } from '@/hooks/useAuth';
import { extractPaginatedResponse, getApiErrorMessage } from '@/lib/utils';
import type { MasterAsalPengadaan } from '@/types/sinapra.types';
import type { PaginationMeta } from '@/types/api.types';

export default function MasterAsalPengadaanPage() {
  const router = useRouter();
  const { isSuperAdmin, isAdmin, hasPermission } = useAuth();
  const canManage =
    isSuperAdmin ||
    isAdmin ||
    hasPermission('sinapra.asal_pengadaan.create') ||
    hasPermission('sinapra.master.manage');

  const [dataList, setDataList] = useState<MasterAsalPengadaan[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);
  const [meta, setMeta] = useState<PaginationMeta | undefined>(undefined);
  const [reloadTick, setReloadTick] = useState(0);

  // Filter Drawer State
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [fSearch, setFSearch] = useState('');
  const [fStatus, setFStatus] = useState('');
  const [fSortBy, setFSortBy] = useState('urutan');
  const [fSortDir, setFSortDir] = useState<'asc' | 'desc'>('asc');

  const [applied, setApplied] = useState({
    search: '',
    is_active: '',
    sort_by: 'urutan',
    sort_order: 'asc' as 'asc' | 'desc',
  });

  const [isImportOpen, setIsImportOpen] = useState(false);
  const [deletingItem, setDeletingItem] = useState<MasterAsalPengadaan | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    const run = async () => {
      try {
        setIsLoading(true);
        const res = await sinapraService.getMasterAsalPengadaanList({
          page,
          per_page: limit,
          search: applied.search || undefined,
          is_active: applied.is_active || undefined,
          sort_by: applied.sort_by,
          sort_order: applied.sort_order,
        });
        if (!active) return;
        const { items, meta: metaData } = extractPaginatedResponse<MasterAsalPengadaan>(res, limit, page);
        setDataList(items);
        setMeta(metaData);
      } catch (err: unknown) {
        if (!active) return;
        toast.error(getApiErrorMessage(err, 'Gagal mengambil daftar master asal pengadaan.'));
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void run();
    return () => {
      active = false;
    };
  }, [page, limit, applied, reloadTick]);

  const handleApplyFilter = () => {
    setPage(1);
    setApplied({
      search: fSearch.trim(),
      is_active: fStatus,
      sort_by: fSortBy,
      sort_order: fSortDir,
    });
    setIsFilterOpen(false);
  };

  const handleResetFilter = () => {
    setFSearch('');
    setFStatus('');
    setFSortBy('urutan');
    setFSortDir('asc');
    setPage(1);
    setApplied({ search: '', is_active: '', sort_by: 'urutan', sort_order: 'asc' });
    setIsFilterOpen(false);
  };

  const handleDelete = async () => {
    if (!deletingItem) return;
    setIsDeleting(true);
    try {
      await sinapraService.deleteMasterAsalPengadaan(deletingItem.id);
      toast.success(`Asal pengadaan "${deletingItem.nama}" berhasil dihapus.`);
      setDeletingItem(null);
      setReloadTick((t) => t + 1);
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, 'Gagal menghapus master asal pengadaan.'));
    } finally {
      setIsDeleting(false);
    }
  };

  const columns: ColumnDef<MasterAsalPengadaan>[] = [
    {
      key: 'kode',
      label: 'KODE & URUTAN',
      render: (row) => (
        <div>
          <span className="font-mono font-bold text-xs block" style={{ color: 'var(--module-primary)' }}>
            {row.kode}
          </span>
          <span className="text-2xs text-slate-400 block">Urutan #{row.urutan}</span>
        </div>
      ),
    },
    {
      key: 'nama',
      label: 'NAMA ASAL PENGADAAN',
      render: (row) => (
        <div>
          <div className="font-bold text-slate-800 text-xs">{row.nama}</div>
          <div className="text-2xs text-slate-400 line-clamp-1">
            {row.keterangan || 'Tidak ada keterangan tambahan'}
          </div>
        </div>
      ),
    },
    {
      key: 'aset_count',
      label: 'TERKAIT ASET',
      render: (row) => (
        <span className="text-xs font-semibold text-slate-700 tabular-nums">
          {row.aset_count ?? 0} Aset
        </span>
      ),
    },
    {
      key: 'is_active',
      label: 'STATUS',
      render: (row) => (
        <Badge variant={row.is_active ? 'success' : 'secondary'} className="text-2xs">
          {row.is_active ? 'Aktif' : 'Non-Aktif'}
        </Badge>
      ),
    },
    {
      key: 'actions',
      label: 'AKSI',
      align: 'right',
      render: (row) => {
        if (!canManage) return <span className="text-2xs text-slate-400">-</span>;
        return (
          <div className="flex justify-end">
            <DropdownMenu
              items={[
                {
                  label: 'Ubah Asal Pengadaan',
                  icon: <Edit2 size={16} style={{ color: 'var(--module-primary)' }} />,
                  onClick: () => router.push(`/sinapra/master/asal-pengadaan/${row.id}/edit`),
                },
                {
                  label: 'Hapus Asal Pengadaan',
                  icon: <Trash2 size={16} className="text-[var(--danger)]" />,
                  variant: 'danger',
                  onClick: () => setDeletingItem(row),
                },
              ]}
            />
          </div>
        );
      },
    },
  ];

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader
        title="Master Asal Pengadaan"
        description="Kelola daftar sumber / asal pengadaan yang terhubung langsung ke form Tambah Inventaris Aset (SINAPRA)."
        action={
          <div className="flex items-center gap-2 flex-wrap">
            {canManage && (
              <Button
                variant="outline"
                icon={<FileSpreadsheet size={16} />}
                onClick={() => setIsImportOpen(true)}
              >
                Import Excel
              </Button>
            )}
            <Button
              variant="outline"
              style={{ borderColor: 'var(--module-primary)', color: 'var(--module-primary)' }}
              icon={<Filter size={16} />}
              onClick={() => setIsFilterOpen(true)}
            >
              Filter
            </Button>
            {canManage && (
              <Button
                variant="primary"
                icon={<Plus size={16} />}
                onClick={() => router.push('/sinapra/master/asal-pengadaan/create')}
              >
                Tambah Data
              </Button>
            )}
          </div>
        }
      />

      <DataTable
        columns={columns}
        data={dataList}
        isLoading={isLoading}
        meta={meta}
        onPageChange={(p) => setPage(p)}
        onLimitChange={(l) => {
          setLimit(l);
          setPage(1);
        }}
        emptyMessage={
          <div className="p-8 text-center text-slate-400">
            <HandCoins size={42} className="mx-auto mb-3 opacity-40" />
            <p className="text-xs">Belum ada data master asal pengadaan.</p>
          </div>
        }
      />

      <Drawer
        isOpen={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        title="Filter Master Asal Pengadaan"
      >
        <div className="space-y-4">
          <Input
            label="Cari Kode / Nama / Keterangan"
            placeholder="Ketik kata kunci..."
            value={fSearch}
            onChange={(e) => setFSearch(e.target.value)}
          />

          <Select
            label="Status Aktif"
            value={fStatus}
            onChange={(v) => setFStatus(String(v))}
            options={[
              { value: '', label: 'Semua Status' },
              { value: 'true', label: 'Aktif' },
              { value: 'false', label: 'Non-Aktif' },
            ]}
          />

          <Select
            label="Urutkan Berdasarkan"
            value={fSortBy}
            onChange={(v) => setFSortBy(String(v))}
            options={[
              { value: 'urutan', label: 'Urutan Tampil' },
              { value: 'kode', label: 'Kode' },
              { value: 'nama', label: 'Nama' },
              { value: 'created_at', label: 'Tanggal Dibuat' },
            ]}
          />

          <Select
            label="Arah Urutan"
            value={fSortDir}
            onChange={(v) => setFSortDir(v === 'desc' ? 'desc' : 'asc')}
            options={[
              { value: 'asc', label: 'Menaik (ASC)' },
              { value: 'desc', label: 'Menurun (DESC)' },
            ]}
          />

          <div className="flex items-center gap-2 pt-3 border-t border-slate-100">
            <Button variant="outline" className="flex-1" icon={<RotateCcw size={14} />} onClick={handleResetFilter}>
              Reset
            </Button>
            <Button variant="primary" className="flex-1" onClick={handleApplyFilter}>
              Terapkan
            </Button>
          </div>
        </div>
      </Drawer>

      <ConfirmDialog
        isOpen={!!deletingItem}
        onClose={() => setDeletingItem(null)}
        onConfirm={handleDelete}
        title="Hapus Master Asal Pengadaan?"
        message={`Apakah Anda yakin ingin menghapus "${deletingItem?.nama}"? Aset yang sudah tercatat tetap aman.`}
        confirmText="Hapus"
        variant="danger"
        isLoading={isDeleting}
      />

      <SinapraImportModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onSuccess={() => setReloadTick((t) => t + 1)}
        title="Import Master Asal Pengadaan"
        entity="asal-pengadaan"
        templateFilename="Template_Import_Master_Asal_Pengadaan.xlsx"
      />
    </div>
  );
}
