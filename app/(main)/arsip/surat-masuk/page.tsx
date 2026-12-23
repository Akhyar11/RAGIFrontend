'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Filter,
  Plus,
  Eye,
  Edit2,
  Trash2,
  UserCheck,
  Download,
  FileCheck2,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import toast from 'react-hot-toast';

import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { AsyncSelect } from '@/components/ui/AsyncSelect';
import { Drawer } from '@/components/ui/Drawer';
import { DataTable, type ColumnDef } from '@/components/ui/DataTable';
import { DropdownMenu } from '@/components/ui/DropdownMenu';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import {
  SifatSuratBadge,
  StatusDisposisiBadge,
  loadArsipPegawaiOptions,
  openPdfBlobInNewTab,
} from '@/components/arsip/SuratMasukComponents';
import { arsipService } from '@/services/arsip.service';
import { useAuth } from '@/hooks/useAuth';
import { getApiErrorMessage } from '@/lib/utils';
import {
  FILTER_SIFAT_SURAT_MASUK_OPTIONS,
  FILTER_STATUS_DISPOSISI_OPTIONS,
  SORT_DIR_OPTIONS,
  STATUS_FILE_SURAT_OPTIONS,
  type SuratMasuk,
} from '@/types/arsip.types';
import type { PaginationMeta } from '@/types/api.types';

export default function ArsipSuratMasukListPage() {
  const router = useRouter();
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('arsip.surat_masuk.create');
  const canUpdate = hasPermission('arsip.surat_masuk.update');
  const canDelete = hasPermission('arsip.surat_masuk.delete');
  const canDisposisi = hasPermission('arsip.surat_masuk.disposisi');

  const [data, setData] = useState<SuratMasuk[]>([]);
  const [loading, setLoading] = useState(true);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);

  // Filter Drawer State
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [filterPegawaiId, setFilterPegawaiId] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterSifat, setFilterSifat] = useState('');
  const [filterHasFile, setFilterHasFile] = useState('');
  const [filterTanggalDari, setFilterTanggalDari] = useState('');
  const [filterTanggalSampai, setFilterTanggalSampai] = useState('');
  const [sortBy, setSortBy] = useState('tanggal_terima');
  const [sortDir, setSortDir] = useState('desc');

  // Delete ConfirmDialog State
  const [deleteDialog, setDeleteDialog] = useState<{
    isOpen: boolean;
    item: SuratMasuk | null;
    isLoading: boolean;
  }>({ isOpen: false, item: null, isLoading: false });

  const [reloadKey, setReloadKey] = useState(0);
  const triggerReload = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    let active = true;
    const loadList = async () => {
      try {
        setLoading(true);
        const params: Record<string, string | number> = {
          page,
          per_page: limit,
          sort_by: sortBy,
          sort_order: sortDir,
        };
        if (search) params.search = search;
        if (filterPegawaiId) params.disposisi_pegawai_id = filterPegawaiId;
        if (filterStatus) params.status_disposisi = filterStatus;
        if (filterSifat) params.sifat_surat = filterSifat;
        if (filterHasFile !== '') params.has_file = filterHasFile;
        if (filterTanggalDari) params.tanggal_dari = filterTanggalDari;
        if (filterTanggalSampai) params.tanggal_sampai = filterTanggalSampai;

        const res = await arsipService.getSuratMasukList(params);
        if (!active) return;
        const rawData = res.data as SuratMasuk[] | { items?: SuratMasuk[]; meta?: PaginationMeta } | undefined;
        const items: SuratMasuk[] = Array.isArray(rawData) ? rawData : rawData?.items || [];
        const paginationMeta: PaginationMeta | undefined =
          res.meta || (!Array.isArray(rawData) ? rawData?.meta : undefined);
        setData(items);
        setMeta(paginationMeta);
      } catch (err: unknown) {
        if (active) toast.error(getApiErrorMessage(err, 'Gagal memuat daftar surat masuk.'));
      } finally {
        if (active) setLoading(false);
      }
    };
    loadList();
    return () => {
      active = false;
    };
  }, [
    page,
    limit,
    search,
    filterStatus,
    filterSifat,
    filterHasFile,
    filterPegawaiId,
    filterTanggalDari,
    filterTanggalSampai,
    sortBy,
    sortDir,
    reloadKey,
  ]);

  const handleApplyFilter = () => {
    setPage(1);
    setDrawerOpen(false);
    triggerReload();
  };

  const handleResetFilter = () => {
    setSearch('');
    setFilterPegawaiId('');
    setFilterStatus('');
    setFilterSifat('');
    setFilterHasFile('');
    setFilterTanggalDari('');
    setFilterTanggalSampai('');
    setSortBy('tanggal_terima');
    setSortDir('desc');
    setPage(1);
    setDrawerOpen(false);
    triggerReload();
  };

  const handleDownloadFile = async (row: SuratMasuk) => {
    try {
      const res = await arsipService.downloadSuratMasukFile(row.id);
      if (res.url) {
        window.open(res.url, '_blank');
        return;
      }
      if (res.blob) {
        const url = window.URL.createObjectURL(res.blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Surat_Masuk_${row.nomor_agenda.replace(/[\/\\]/g, '_')}.pdf`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
      }
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, 'Gagal mengunduh berkas surat masuk.'));
    }
  };

  const handleDownloadLembarDisposisi = async (row: SuratMasuk) => {
    try {
      const blob = await arsipService.downloadLembarDisposisi(row.id);
      openPdfBlobInNewTab(
        blob,
        `Lembar_Disposisi_${row.nomor_agenda.replace(/[\/\\]/g, '_')}.pdf`
      );
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, 'Gagal mengunduh dokumen Lembar Disposisi.'));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteDialog.item) return;
    try {
      setDeleteDialog((prev) => ({ ...prev, isLoading: true }));
      await arsipService.deleteSuratMasuk(deleteDialog.item.id);
      toast.success('Data surat masuk berhasil dihapus.');
      setDeleteDialog({ isOpen: false, item: null, isLoading: false });
      triggerReload();
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, 'Gagal menghapus surat masuk.'));
      setDeleteDialog((prev) => ({ ...prev, isLoading: false }));
    }
  };

  const columns: ColumnDef<SuratMasuk>[] = [
    {
      key: 'no',
      label: 'NO',
      align: 'center',
      render: (_row: SuratMasuk, idx: number) => (
        <span className="text-xs font-semibold text-slate-500">
          {(page - 1) * limit + idx + 1}
        </span>
      ),
    },
    {
      key: 'nomor_agenda',
      label: 'AGENDA & ASAL SURAT',
      render: (row: SuratMasuk) => (
        <div className="flex flex-col max-w-xs">
          <span className="font-mono font-bold text-xs text-slate-900">{row.nomor_agenda}</span>
          <span className="text-2xs text-slate-500 truncate">
            {row.asal_surat} • No: {row.nomor_surat_asal}
          </span>
        </div>
      ),
    },
    {
      key: 'perihal',
      label: 'PERIHAL & SIFAT',
      render: (row: SuratMasuk) => (
        <div className="flex flex-col max-w-sm gap-1">
          <span className="text-xs font-semibold text-slate-800 line-clamp-1">{row.perihal}</span>
          <div className="flex items-center gap-1.5">
            <SifatSuratBadge sifat={row.sifat_surat} />
            {row.isi_ringkas && (
              <span className="text-2xs text-slate-400 truncate max-w-[200px]">{row.isi_ringkas}</span>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'tanggal_terima',
      label: 'TANGGAL',
      render: (row: SuratMasuk) => (
        <div className="flex flex-col">
          <span className="text-xs font-medium text-slate-800">Terima: {row.tanggal_terima}</span>
          <span className="text-2xs text-slate-400">Surat: {row.tanggal_surat}</span>
        </div>
      ),
    },
    {
      key: 'disposisi_pegawai',
      label: 'DISPOSISI PEGAWAI',
      render: (row: SuratMasuk) => {
        const recipients =
          row.disposisi_pegawais && row.disposisi_pegawais.length > 0
            ? row.disposisi_pegawais
            : row.disposisi_pegawai
            ? [row.disposisi_pegawai]
            : [];
        const namesSummary = recipients.map((p) => p.nama_lengkap).join(', ');
        return (
          <div className="flex flex-col max-w-xs">
            {recipients.length > 0 ? (
              <>
                <span className="text-xs font-semibold text-slate-800 truncate" title={namesSummary}>
                  {recipients.length > 1
                    ? `${recipients[0].nama_lengkap} (+${recipients.length - 1} lainnya)`
                    : recipients[0].nama_lengkap}
                </span>
                <span className="text-2xs text-slate-400 truncate" title={row.disposisi_catatan || namesSummary}>
                  {row.disposisi_catatan ||
                    (recipients.length > 1
                      ? `${recipients.length} pegawai ditugaskan`
                      : recipients[0].unit_kerja?.nama || 'Ditunjuk menerima disposisi')}
                </span>
              </>
            ) : (
              <>
                <span className="text-xs text-slate-400 italic">Menunggu Disposisi</span>
                <span className="text-2xs text-slate-400">
                  {canDisposisi ? 'Klik aksi untuk disposisi pegawai' : 'Menunggu penunjukan oleh Pimpinan'}
                </span>
              </>
            )}
          </div>
        );
      },
    },
    {
      key: 'status_disposisi',
      label: 'STATUS & BERKAS',
      align: 'center',
      render: (row: SuratMasuk) => (
        <div className="flex flex-col items-center gap-1">
          <StatusDisposisiBadge status={row.status_disposisi} />
          {row.has_file || row.file_surat_path ? (
            <span className="text-2xs text-emerald-600 font-medium inline-flex items-center gap-0.5">
              <CheckCircle2 size={10} />
              Scan Ada
            </span>
          ) : (
            <span className="text-2xs text-slate-400 inline-flex items-center gap-0.5">
              <Clock size={10} />
              Tanpa Scan
            </span>
          )}
          {(row.has_lembar_disposisi || row.status_disposisi !== 'belum_disposisi') && (
            <span className="text-2xs text-[var(--module-primary)] font-medium inline-flex items-center gap-0.5">
              <FileCheck2 size={10} />
              Lembar Disposisi
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'aksi',
      label: 'AKSI',
      align: 'center',
      render: (row: SuratMasuk) => (
        <div className="flex justify-center">
          <DropdownMenu
            items={[
              {
                label: 'Lihat Detail',
                icon: <Eye size={14} />,
                onClick: () => router.push(`/arsip/surat-masuk/${row.id}`),
              },
              ...(canDisposisi
                ? [
                    {
                      label:
                        row.disposisi_pegawai_id || (row.disposisi_pegawai_ids?.length ?? 0) > 0
                          ? 'Ubah Disposisi Pegawai'
                          : 'Tunjuk Pegawai Disposisi',
                      icon: <UserCheck size={14} className="text-[var(--module-primary)]" />,
                      onClick: () => router.push(`/arsip/surat-masuk/${row.id}/disposisi`),
                    },
                  ]
                : []),
              ...(canUpdate
                ? [
                    {
                      label: 'Edit Data Surat',
                      icon: <Edit2 size={14} />,
                      onClick: () => router.push(`/arsip/surat-masuk/${row.id}/edit`),
                    },
                  ]
                : []),
              ...(row.has_lembar_disposisi || row.status_disposisi !== 'belum_disposisi'
                ? [
                    {
                      label: 'Unduh Lembar Disposisi',
                      icon: <FileCheck2 size={14} className="text-[var(--module-primary)]" />,
                      onClick: () => handleDownloadLembarDisposisi(row),
                    },
                  ]
                : []),
              ...(row.has_file || row.file_surat_path
                ? [
                    {
                      label: 'Unduh Berkas Scan',
                      icon: <Download size={14} className="text-emerald-600" />,
                      onClick: () => handleDownloadFile(row),
                    },
                  ]
                : []),
              ...(canDelete
                ? [
                    {
                      label: 'Hapus',
                      icon: <Trash2 size={14} />,
                      variant: 'danger' as const,
                      onClick: () => setDeleteDialog({ isOpen: true, item: row, isLoading: false }),
                    },
                  ]
                : []),
            ]}
          />
        </div>
      ),
    },
  ];

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader
        title="Surat Masuk Eksternal"
        description="Agenda pencatatan surat masuk dari instansi eksternal kampus Indonusa dan penunjukan disposisi tugas ke pegawai"
        action={
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => setDrawerOpen(true)}
              className="border-[var(--module-primary)] text-[var(--module-primary)] hover:bg-[var(--module-primary-subtle,#f0fdfa)]"
            >
              <Filter size={16} className="mr-1.5" />
              Filter
            </Button>
            {canCreate && (
              <Link href="/arsip/surat-masuk/create">
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  icon={<Plus size={16} />}
                  className="bg-[var(--module-primary)] hover:opacity-90 text-white shadow-sm"
                >
                  Tambah Surat Masuk
                </Button>
              </Link>
            )}
          </div>
        }
      />

      <DataTable
        columns={columns}
        data={data}
        isLoading={loading}
        meta={meta}
        onPageChange={(p) => setPage(p)}
        onLimitChange={(l) => {
          setLimit(l);
          setPage(1);
        }}
        emptyMessage="Belum ada data surat masuk yang tercatat."
      />

      {/* Filter Drawer Slide Right-to-Left */}
      <Drawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Filter Surat Masuk"
        width="400px"
      >
        <div className="flex flex-col gap-4 p-4">
          <Input
            label="Pencarian Bebas"
            placeholder="Cari no. agenda, no. surat, pengirim, perihal..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <AsyncSelect
            label="Pegawai Penerima Disposisi"
            placeholder="Filter pegawai penerima disposisi..."
            loadOptions={loadArsipPegawaiOptions}
            value={filterPegawaiId ? Number(filterPegawaiId) : ''}
            onChange={(opt: { value?: string | number } | null) =>
              setFilterPegawaiId(opt?.value ? String(opt.value) : '')
            }
            isClearable
          />

          <Select
            label="Status Disposisi"
            value={filterStatus}
            onChange={(val) => setFilterStatus(val || '')}
            options={FILTER_STATUS_DISPOSISI_OPTIONS}
          />

          <Select
            label="Sifat Surat"
            value={filterSifat}
            onChange={(val) => setFilterSifat(val || '')}
            options={FILTER_SIFAT_SURAT_MASUK_OPTIONS}
          />

          <Select
            label="Status Berkas Scan"
            value={filterHasFile}
            onChange={(val) => setFilterHasFile(val || '')}
            options={STATUS_FILE_SURAT_OPTIONS}
          />

          <div className="grid grid-cols-2 gap-3">
            <Input
              type="date"
              label="Terima Dari"
              value={filterTanggalDari}
              onChange={(e) => setFilterTanggalDari(e.target.value)}
            />
            <Input
              type="date"
              label="Terima Sampai"
              value={filterTanggalSampai}
              onChange={(e) => setFilterTanggalSampai(e.target.value)}
            />
          </div>

          <hr className="border-t border-slate-200 my-1" />

          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Urutkan Berdasarkan"
              value={sortBy}
              onChange={(val) => setSortBy(val || 'tanggal_terima')}
              options={[
                { value: 'tanggal_terima', label: 'Tanggal Terima' },
                { value: 'tanggal_surat', label: 'Tanggal Surat' },
                { value: 'nomor_agenda', label: 'Nomor Agenda' },
                { value: 'asal_surat', label: 'Asal Surat' },
                { value: 'perihal', label: 'Perihal' },
                { value: 'sifat_surat', label: 'Sifat Surat' },
                { value: 'status_disposisi', label: 'Status Disposisi' },
                { value: 'created_at', label: 'Waktu Input' },
              ]}
            />
            <Select
              label="Arah Urutan"
              value={sortDir}
              onChange={(val) => setSortDir(val || 'desc')}
              options={SORT_DIR_OPTIONS}
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-200 mt-2">
            <Button variant="outline" size="md" onClick={handleResetFilter}>
              Reset
            </Button>
            <Button
              variant="primary"
              size="md"
              className="bg-[var(--module-primary)] hover:opacity-90 text-white"
              onClick={handleApplyFilter}
            >
              Terapkan
            </Button>
          </div>
        </div>
      </Drawer>

      {/* Confirm Delete */}
      <ConfirmDialog
        isOpen={deleteDialog.isOpen}
        onClose={() => setDeleteDialog({ isOpen: false, item: null, isLoading: false })}
        onConfirm={handleConfirmDelete}
        isLoading={deleteDialog.isLoading}
        title="Hapus Surat Masuk"
        message={
          <span>
            Apakah Anda yakin ingin menghapus surat masuk{' '}
            <strong>{deleteDialog.item?.nomor_agenda}</strong> ({deleteDialog.item?.perihal})?
          </span>
        }
        confirmText="Hapus"
        cancelText="Batal"
        variant="danger"
      />
    </div>
  );
}
