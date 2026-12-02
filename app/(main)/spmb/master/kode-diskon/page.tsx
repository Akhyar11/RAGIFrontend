'use client';

import { useCallback, useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Edit, Eye, Filter, Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable, type ColumnDef } from '@/components/ui/DataTable';
import { Drawer } from '@/components/ui/Drawer';
import { DropdownMenu } from '@/components/ui/DropdownMenu';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { spmbService } from '@/services/spmb.service';
import type { PaginationMeta } from '@/types/api.types';
import type { SpmbKodeDiskon } from '@/types/spmb.types';
import { SPMB_DISCOUNT_TYPE_OPTIONS, formatAturanDiskon } from '@/lib/spmb/discount-options';

export default function MasterKodeDiskonPage() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const page = Number(searchParams.get('page')) || 1;
  const perPage = Number(searchParams.get('per_page')) || 10;
  const searchQ = searchParams.get('search') || '';
  const tipeQ = searchParams.get('tipe_diskon') || '';
  const statusQ = searchParams.get('is_active') || '';
  const berlakuMulaiQ = searchParams.get('berlaku_mulai') || '';
  const berlakuSampaiQ = searchParams.get('berlaku_sampai') || '';
  const komponenQ = searchParams.get('komponen_biaya_id') || '';
  const kuotaStatusQ = searchParams.get('kuota_status') || '';
  const sortByQ = searchParams.get('sort_by') || 'kode';
  const sortOrderQ = searchParams.get('sort_order') || 'asc';

  const [data, setData] = useState<SpmbKodeDiskon[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({ current_page: 1, last_page: 1, total: 0, per_page: 10 });
  const [loading, setLoading] = useState(false);
  const [showFilter, setShowFilter] = useState(false);
  const [filterSearch, setFilterSearch] = useState(searchQ);
  const [filterTipe, setFilterTipe] = useState(tipeQ);
  const [filterStatus, setFilterStatus] = useState(statusQ);
  const [filterBerlakuMulai, setFilterBerlakuMulai] = useState(berlakuMulaiQ);
  const [filterBerlakuSampai, setFilterBerlakuSampai] = useState(berlakuSampaiQ);
  const [filterKomponen, setFilterKomponen] = useState(komponenQ);
  const [komponenList, setKomponenList] = useState<Array<{ id: number; kode: string; nama: string }>>([]);
  const [filterKuotaStatus, setFilterKuotaStatus] = useState(kuotaStatusQ);
  const [filterSortBy, setFilterSortBy] = useState(sortByQ);
  const [filterSortOrder, setFilterSortOrder] = useState(sortOrderQ);
  const [deleteItem, setDeleteItem] = useState<SpmbKodeDiskon | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const updateURLParams = (paramsToUpdate: Record<string, string | number>) => {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(paramsToUpdate).forEach(([key, value]) => {
      if (value !== '' && value !== undefined && value !== null) params.set(key, String(value));
      else params.delete(key);
    });
    router.push(`${pathname}?${params.toString()}`);
  };

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const response = await spmbService.getKodeDiskonList({
        page,
        per_page: perPage,
        search: searchQ || undefined,
        tipe_diskon: tipeQ || undefined,
        is_active: statusQ || undefined,
        berlaku_mulai: berlakuMulaiQ || undefined,
        berlaku_sampai: berlakuSampaiQ || undefined,
        komponen_biaya_id: komponenQ || undefined,
        kuota_status: kuotaStatusQ || undefined,
        sort_by: sortByQ,
        sort_order: sortOrderQ,
      });
      setData(response.data || []);
      if (response.meta) setMeta(response.meta);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Gagal memuat daftar kode diskon.');
    } finally {
      setLoading(false);
    }
  }, [page, perPage, searchQ, tipeQ, statusQ, berlakuMulaiQ, berlakuSampaiQ, komponenQ, kuotaStatusQ, sortByQ, sortOrderQ]);

  useEffect(() => { fetchData(); }, [fetchData]);
  useEffect(() => {
    setFilterSearch(searchQ);
    setFilterTipe(tipeQ);
    setFilterStatus(statusQ);
    setFilterBerlakuMulai(berlakuMulaiQ);
    setFilterBerlakuSampai(berlakuSampaiQ);
    setFilterKomponen(komponenQ);
    setFilterKuotaStatus(kuotaStatusQ);
    setFilterSortBy(sortByQ);
    setFilterSortOrder(sortOrderQ);
  }, [searchQ, tipeQ, statusQ, berlakuMulaiQ, berlakuSampaiQ, komponenQ, kuotaStatusQ, sortByQ, sortOrderQ]);

  useEffect(() => {
    spmbService.getKomponenBiayaList({ limit: 100 })
      .then((res) => setKomponenList(Array.isArray(res?.data) ? res.data : []))
      .catch(() => toast.error('Gagal memuat komponen biaya.'));
  }, []);

  const handleApplyFilter = () => {
    updateURLParams({ page: 1, search: filterSearch.trim(), tipe_diskon: filterTipe, is_active: filterStatus, berlaku_mulai: filterBerlakuMulai, berlaku_sampai: filterBerlakuSampai, komponen_biaya_id: filterKomponen, kuota_status: filterKuotaStatus, sort_by: filterSortBy, sort_order: filterSortOrder });
    setShowFilter(false);
  };

  const handleResetFilter = () => {
    setFilterSearch('');
    setFilterTipe('');
    setFilterStatus('');
    setFilterBerlakuMulai('');
    setFilterBerlakuSampai('');
    setFilterKomponen('');
    setFilterKuotaStatus('');
    setFilterSortBy('kode');
    setFilterSortOrder('asc');
    updateURLParams({ page: 1, search: '', tipe_diskon: '', is_active: '', berlaku_mulai: '', berlaku_sampai: '', komponen_biaya_id: '', kuota_status: '', sort_by: 'kode', sort_order: 'asc' });
    setShowFilter(false);
  };

  const handleDelete = async () => {
    if (!deleteItem) return;
    try {
      setDeleteLoading(true);
      await spmbService.deleteKodeDiskon(deleteItem.id);
      toast.success(`Kode diskon ${deleteItem.kode} berhasil dinonaktifkan.`);
      setDeleteItem(null);
      await fetchData();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Gagal menghapus kode diskon.');
    } finally {
      setDeleteLoading(false);
    }
  };

  const columns: ColumnDef<SpmbKodeDiskon>[] = [
    {
      key: 'kode', label: 'Kode Diskon', sortable: true,
      render: (row) => <div><div className="font-mono text-xs font-bold text-slate-900">{row.kode}</div><div className="text-2xs text-slate-500">{row.nama}</div></div>,
    },
    {
      key: 'items', label: 'Diskon per Komponen',
      render: (row) => (
        <div className="space-y-0.5 text-xs text-slate-800">
          {(row.items || []).length === 0 && <span className="text-slate-500">Belum diatur</span>}
          {(row.items || []).map((item) => (
            <div key={item.komponen_biaya_id}>{item.komponen_biaya?.nama}: <strong>{formatAturanDiskon(item)}</strong></div>
          ))}
        </div>
      ),
    },
    {
      key: 'penggunaan_count', label: 'Klaim',
      render: (row) => {
        const claims = Number(row.penggunaan_count || 0);
        const limit = row.batas_penggunaan;
        const quotaFull = limit !== null && claims >= limit;
        return (
          <div className="text-xs text-slate-700">
            <span>{claims}{limit !== null ? ` / ${limit} klaim` : ' klaim'}</span>
            {quotaFull && <div className="text-2xs font-semibold text-rose-600">Kuota penuh</div>}
          </div>
        );
      },
    },
    {
      key: 'berlaku_sampai', label: 'Masa Berlaku', sortable: true,
      render: (row) => <div className="text-xs text-slate-700">{row.berlaku_mulai?.slice(0, 10) || 'Tanpa awal'}<div className="text-2xs text-slate-500">s.d. {row.berlaku_sampai?.slice(0, 10) || 'Tanpa akhir'}</div></div>,
    },
    {
      key: 'is_active', label: 'Status',
      render: (row) => row.is_active ? <Badge variant="green" className="text-2xs">Aktif</Badge> : <Badge variant="gray" className="text-2xs">Nonaktif</Badge>,
    },
    {
      key: 'actions', label: 'Aksi', align: 'right',
      render: (row) => <div className="flex justify-end"><DropdownMenu items={[
        { label: 'Detail', icon: <Eye size={16} />, onClick: () => router.push(`/spmb/master/kode-diskon/${row.id}`) },
        { label: 'Edit Data', icon: <Edit size={16} />, onClick: () => router.push(`/spmb/master/kode-diskon/${row.id}/edit`) },
        { label: 'Hapus', icon: <Trash2 size={16} />, variant: 'danger', onClick: () => setDeleteItem(row) },
      ]} /></div>,
    },
  ];

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader
        title="Master Kode Diskon SPMB"
        description="Kelola kode diskon yang mengurangi komponen biaya tertentu pada pendaftaran maupun daftar ulang."
        action={<div className="flex gap-2">
          <Button variant="outline" icon={<Filter size={16} />} onClick={() => setShowFilter(true)} style={{ borderColor: 'var(--module-primary)', color: 'var(--module-primary)' }}>Filter</Button>
          <Button icon={<Plus size={16} />} onClick={() => router.push('/spmb/master/kode-diskon/create')} style={{ backgroundColor: 'var(--module-primary)', borderColor: 'var(--module-primary)' }}>Tambah Kode</Button>
        </div>}
      />

      <DataTable
        data={data}
        meta={meta}
        isLoading={loading}
        columns={columns}
        onPageChange={(nextPage) => updateURLParams({ page: nextPage })}
        onLimitChange={(nextLimit) => updateURLParams({ page: 1, per_page: nextLimit })}
        emptyMessage="Belum ada kode diskon. Tambahkan kode baru untuk mulai mengelola potongan pendaftaran."
      />

      <Drawer open={showFilter} onClose={() => setShowFilter(false)} title="Filter Kode Diskon" footer={<div className="flex gap-2"><Button variant="outline" className="flex-1" onClick={handleResetFilter}>Reset</Button><Button className="flex-1" onClick={handleApplyFilter}>Terapkan</Button></div>}>
        <div className="space-y-4">
          <Input label="Cari Kode atau Nama" value={filterSearch} onChange={(event) => setFilterSearch(event.target.value)} placeholder="Ketik kode atau nama diskon" />
          <Select label="Jenis Diskon" value={filterTipe} onChange={setFilterTipe} options={[{ value: '', label: 'Semua Jenis' }, ...SPMB_DISCOUNT_TYPE_OPTIONS]} />
          <Select label="Status" value={filterStatus} onChange={setFilterStatus} options={[{ value: '', label: 'Semua Status' }, { value: '1', label: 'Aktif' }, { value: '0', label: 'Nonaktif' }]} />
          <Select label="Komponen Biaya" value={filterKomponen} onChange={setFilterKomponen} options={[{ value: '', label: 'Semua Komponen' }, ...komponenList.map((k) => ({ value: String(k.id), label: `${k.kode} - ${k.nama}` }))]} />
          <Select label="Status Kuota Klaim" value={filterKuotaStatus} onChange={setFilterKuotaStatus} options={[{ value: '', label: 'Semua Status Kuota' }, { value: 'tersedia', label: 'Kuota tersedia' }, { value: 'penuh', label: 'Kuota penuh' }, { value: 'tanpa_batas', label: 'Tanpa batas klaim' }]} />
          <Input type="date" label="Berlaku Mulai" value={filterBerlakuMulai} onChange={(event) => setFilterBerlakuMulai(event.target.value)} />
          <Input type="date" label="Berlaku Sampai" value={filterBerlakuSampai} onChange={(event) => setFilterBerlakuSampai(event.target.value)} />
          <div className="grid grid-cols-2 gap-4">
            <Select label="Urutkan Berdasarkan" value={filterSortBy} onChange={setFilterSortBy} options={[{ value: 'kode', label: 'Kode' }, { value: 'nama', label: 'Nama' }, { value: 'berlaku_sampai', label: 'Masa berlaku' }, { value: 'created_at', label: 'Tanggal dibuat' }]} />
            <Select label="Arah Urutan" value={filterSortOrder} onChange={setFilterSortOrder} options={[{ value: 'asc', label: 'Menaik (A-Z)' }, { value: 'desc', label: 'Menurun (Z-A)' }]} />
          </div>
        </div>
      </Drawer>

      <ConfirmDialog
        isOpen={Boolean(deleteItem)}
        onClose={() => !deleteLoading && setDeleteItem(null)}
        onConfirm={handleDelete}
        isLoading={deleteLoading}
        title="Nonaktifkan Kode Diskon"
        message={deleteItem ? `Kode ${deleteItem.kode} akan dihapus dari daftar aktif. Riwayat penggunaannya tetap tersimpan.` : undefined}
        confirmText="Ya, Hapus"
      />
    </div>
  );
}
