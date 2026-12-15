'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  Plus,
  Filter,
  Eye,
  Edit2,
  Trash2,
  FileSpreadsheet,
  RotateCcw,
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
import { referensiService } from '@/services/referensi.service';
import { extractPaginatedResponse } from '@/lib/utils';
import type { MasterVendor } from '@/types/sinapra.types';
import type { PaginationMeta } from '@/types/api.types';

export default function MasterVendorPage() {
  const router = useRouter();
  const [dataList, setDataList] = useState<MasterVendor[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);
  const [meta, setMeta] = useState<PaginationMeta | undefined>(undefined);

  // Filter States (Paritas 1:1 Kolom Informasi Tabel)
  const [kodeFilter, setKodeFilter] = useState('');
  const [namaFilter, setNamaFilter] = useState('');
  const [jenisRekananFilter, setJenisRekananFilter] = useState('');
  const [picFilter, setPicFilter] = useState('');
  const [teleponFilter, setTeleponFilter] = useState('');
  const [urutanFilter, setUrutanFilter] = useState('');
  const [activeFilter, setActiveFilter] = useState('');
  const [sortBy, setSortBy] = useState('urutan');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [isFilterOpen, setIsFilterOpen] = useState(false);

  const [deletingItem, setDeletingItem] = useState<MasterVendor | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [jenisRekananOptions, setJenisRekananOptions] = useState<{ value: string; label: string }[]>([
    { value: '', label: 'Semua Jenis Rekanan' },
  ]);

  useEffect(() => {
    const loadJenisRekanan = async () => {
      try {
        const res = await referensiService.getAll({ modul: 'sinapra', tipe: 'jenis_rekanan' });
        if (Array.isArray(res) && res.length > 0) {
          setJenisRekananOptions([
            { value: '', label: 'Semua Jenis Rekanan' },
            ...res.map((item) => ({
              value: item.kode || String(item.id),
              label: item.nama,
            })),
          ]);
        }
      } catch {
        // Fallback silently
      }
    };
    loadJenisRekanan();
  }, []);

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const activeSearch = kodeFilter || namaFilter || picFilter || teleponFilter || urutanFilter || undefined;
      const res: any = await sinapraService.getMasterVendorList({
        page,
        per_page: limit,
        search: activeSearch,
        jenis_rekanan: jenisRekananFilter || undefined,
        is_active: activeFilter || undefined,
        sort_by: sortBy,
        sort_order: sortDir,
      });

      const { items, meta: metaData } = extractPaginatedResponse<MasterVendor>(res, limit, page);
      setDataList(items);
      setMeta(metaData);
    } catch {
      toast.error('Gagal mengambil daftar master vendor / rekanan');
    } finally {
      setIsLoading(false);
    }
  }, [page, limit, kodeFilter, namaFilter, jenisRekananFilter, picFilter, teleponFilter, urutanFilter, activeFilter, sortBy, sortDir]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleDelete = async () => {
    if (!deletingItem) return;
    setIsDeleting(true);
    try {
      await sinapraService.deleteMasterVendor(deletingItem.id);
      toast.success('Vendor berhasil dihapus');
      setDeletingItem(null);
      fetchData();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal menghapus data vendor');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleResetFilter = () => {
    setKodeFilter('');
    setNamaFilter('');
    setJenisRekananFilter('');
    setPicFilter('');
    setTeleponFilter('');
    setUrutanFilter('');
    setActiveFilter('');
    setSortBy('urutan');
    setSortDir('asc');
    setPage(1);
    setIsFilterOpen(false);
  };

  const handleApplyFilter = () => {
    setPage(1);
    setIsFilterOpen(false);
  };

  const getJenisRekananBadge = (jenis: string) => {
    switch (jenis) {
      case 'laboratorium_kalibrasi':
        return <Badge variant="info" className="text-2xs">Lab Kalibrasi</Badge>;
      case 'penyedia_barang':
        return <Badge variant="success" className="text-2xs">Penyedia Barang</Badge>;
      case 'jasa_maintenance':
        return <Badge variant="warning" className="text-2xs">Maintenance</Badge>;
      case 'kontraktor':
        return <Badge variant="secondary" className="text-2xs">Kontraktor</Badge>;
      default:
        return <Badge variant="secondary" className="text-2xs">Umum</Badge>;
    }
  };

  const columns: ColumnDef<MasterVendor>[] = [
    {
      key: 'kode',
      label: 'KODE & IDENTITAS',
      render: (item: MasterVendor) => (
        <div>
          <span className="font-mono font-bold text-[var(--module-primary)] block text-xs uppercase">
            {item.kode}
          </span>
          <span className="text-2xs text-slate-400 font-mono block">
            ID #{item.id}
          </span>
        </div>
      ),
    },
    {
      key: 'nama',
      label: 'NAMA REKANAN & ALAMAT',
      render: (item: MasterVendor) => (
        <div>
          <div className="font-bold text-slate-800 dark:text-slate-100 text-xs">
            {item.nama}
          </div>
          <div className="text-2xs text-slate-400 line-clamp-1">
            {item.alamat || 'Alamat belum diisi'}
          </div>
        </div>
      ),
    },
    {
      key: 'jenis_rekanan',
      label: 'JENIS REKANAN',
      render: (item: MasterVendor) => getJenisRekananBadge(item.jenis_rekanan),
    },
    {
      key: 'pic',
      label: 'PIC / KONTAK',
      render: (item: MasterVendor) => (
        <div>
          <span className="text-xs font-medium text-slate-800 block">{item.pic_nama || '-'}</span>
          {item.pic_kontak && (
            <span className="text-2xs text-slate-400 block">{item.pic_kontak}</span>
          )}
        </div>
      ),
    },
    {
      key: 'telepon',
      label: 'TELEPON & EMAIL',
      render: (item: MasterVendor) => (
        <div>
          <span className="text-xs text-slate-700 block">{item.telepon || '-'}</span>
          {item.email && (
            <span className="text-2xs text-slate-400 block">{item.email}</span>
          )}
        </div>
      ),
    },
    {
      key: 'urutan',
      label: 'URUTAN',
      render: (item: MasterVendor) => (
        <span className="text-xs font-semibold text-slate-700">{item.urutan}</span>
      ),
    },
    {
      key: 'status',
      label: 'STATUS',
      render: (item: MasterVendor) => (
        <Badge variant={item.is_active ? 'success' : 'secondary'} className="text-2xs">
          {item.is_active ? 'Aktif' : 'Non-aktif'}
        </Badge>
      ),
    },
    {
      key: 'aksi',
      label: 'AKSI',
      align: 'right',
      render: (item: MasterVendor) => (
        <div className="flex justify-end">
          <DropdownMenu
            items={[
              {
                label: 'Lihat Detail',
                icon: <Eye size={14} />,
                onClick: () => router.push(`/sinapra/master/vendor/${item.id}`),
              },
              {
                label: 'Edit Vendor',
                icon: <Edit2 size={14} />,
                onClick: () => router.push(`/sinapra/master/vendor/${item.id}/edit`),
              },
              {
                label: 'Hapus Vendor',
                icon: <Trash2 size={14} className="text-rose-500" />,
                variant: 'danger',
                onClick: () => setDeletingItem(item),
              },
            ]}
          />
        </div>
      ),
    },
  ];

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader
        title="Master Vendor / Rekanan (SINAPRA)"
        description="Pengelolaan mitra rekanan vendor pengadaan sarana, jasa pemeliharaan, dan laboratorium kalibrasi."
        action={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              style={{ borderColor: 'var(--module-primary)', color: 'var(--module-primary)' }}
              icon={<Filter size={16} />}
              onClick={() => setIsFilterOpen(true)}
            >
              Filter
            </Button>
            <Button
              variant="primary"
              icon={<Plus size={16} />}
              onClick={() => router.push('/sinapra/master/vendor/create')}
            >
              Tambah Data
            </Button>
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
      />

      {/* FILTER DRAWER — Paritas 1:1 Seluruh Kolom Informasi Tabel */}
      <Drawer
        isOpen={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        title="Filter Master Vendor / Rekanan"
        footer={
          <div className="flex justify-between gap-3">
            <Button
              variant="outline"
              icon={<RotateCcw size={16} />}
              onClick={handleResetFilter}
            >
              Reset
            </Button>
            <Button onClick={handleApplyFilter}>
              Terapkan Filter
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Kode Vendor"
              placeholder="Cari kode..."
              value={kodeFilter}
              onChange={(e) => {
                setKodeFilter(e.target.value);
                setPage(1);
              }}
            />

            <Input
              label="Nama Vendor"
              placeholder="Cari nama..."
              value={namaFilter}
              onChange={(e) => {
                setNamaFilter(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <Select
            label="Jenis Rekanan"
            value={jenisRekananFilter}
            onChange={(val) => {
              setJenisRekananFilter(String(val));
              setPage(1);
            }}
            options={jenisRekananOptions}
          />

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="PIC / Kontak"
              placeholder="Cari nama PIC..."
              value={picFilter}
              onChange={(e) => {
                setPicFilter(e.target.value);
                setPage(1);
              }}
            />

            <Input
              label="Telepon & Email"
              placeholder="Cari telepon/email..."
              value={teleponFilter}
              onChange={(e) => {
                setTeleponFilter(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Urutan"
              type="number"
              placeholder="Nomor urutan..."
              value={urutanFilter}
              onChange={(e) => {
                setUrutanFilter(e.target.value);
                setPage(1);
              }}
            />

            <Select
              label="Status Keaktifan"
              value={activeFilter}
              onChange={(val) => {
                setActiveFilter(String(val));
                setPage(1);
              }}
              options={[
                { value: '', label: 'Semua Status' },
                { value: 'true', label: 'Aktif Saja' },
                { value: 'false', label: 'Non-aktif Saja' },
              ]}
            />
          </div>

          <hr className="border-t border-slate-200 my-2" />

          {/* Grid 2 Kolom Sorting Komprehensif Seluruh Kolom */}
          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Urut Berdasarkan"
              value={sortBy}
              onChange={(val) => setSortBy(String(val))}
              options={[
                { value: 'urutan', label: 'Urutan' },
                { value: 'kode', label: 'Kode Vendor' },
                { value: 'nama', label: 'Nama Vendor' },
                { value: 'jenis_rekanan', label: 'Jenis Rekanan' },
                { value: 'pic', label: 'Nama PIC' },
                { value: 'telepon', label: 'Telepon' },
                { value: 'status', label: 'Status' },
              ]}
            />

            <Select
              label="Arah"
              value={sortDir}
              onChange={(val) => setSortDir(val as 'asc' | 'desc')}
              options={[
                { value: 'asc', label: 'A-Z / Naik' },
                { value: 'desc', label: 'Z-A / Turun' },
              ]}
            />
          </div>

          <div className="pt-2 border-t border-slate-200 space-y-2">
            <Button
              variant="outline"
              className="w-full"
              icon={<FileSpreadsheet size={16} />}
              onClick={() => {
                setIsFilterOpen(false);
                setIsImportOpen(true);
              }}
            >
              Import Excel
            </Button>
          </div>
        </div>
      </Drawer>

      {/* CONFIRM DIALOG HAPUS */}
      <ConfirmDialog
        isOpen={Boolean(deletingItem)}
        onClose={() => setDeletingItem(null)}
        title="Hapus Master Vendor / Rekanan?"
        message={`Apakah Anda yakin ingin menghapus data rekanan "${deletingItem?.nama}"? Tindakan ini menggunakan mekanisme soft-delete.`}
        confirmText="Hapus"
        cancelText="Batal"
        variant="danger"
        isLoading={isDeleting}
        onConfirm={handleDelete}
      />

      {/* MODAL IMPORT EXCEL */}
      <SinapraImportModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onSuccess={fetchData}
        title="Import Master Vendor / Rekanan"
        entity="vendor"
        templateFilename="Template_Import_Vendor.xlsx"
      />
    </div>
  );
}
