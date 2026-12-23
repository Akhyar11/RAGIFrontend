'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  Eye,
  FileCheck2,
  Send,
  RotateCcw,
} from 'lucide-react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import toast from 'react-hot-toast';

import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { Modal } from '@/components/ui/Modal';
import { Drawer } from '@/components/ui/Drawer';
import { DataTable, type ColumnDef } from '@/components/ui/DataTable';
import { DropdownMenu } from '@/components/ui/DropdownMenu';
import {
  SifatSuratBadge,
  StatusDisposisiBadge,
  openPdfBlobInNewTab,
} from '@/components/arsip/SuratMasukComponents';
import { simpegService } from '@/services/simpeg.service';
import { getApiErrorMessage } from '@/lib/utils';
import {
  FILTER_SIFAT_SURAT_MASUK_OPTIONS,
  SORT_DIR_OPTIONS,
  STATUS_FILE_SURAT_OPTIONS,
  TINDAK_LANJUT_STATUS_OPTIONS,
  type SuratMasuk,
} from '@/types/arsip.types';
import type { PaginationMeta } from '@/types/api.types';

const SIMPEG_STATUS_DISPOSISI_OPTIONS = [
  { value: '', label: 'Semua Status Disposisi' },
  { value: 'didisposisikan', label: 'Menunggu Tindak Lanjut (Didisposisikan)' },
  { value: 'diproses', label: 'Sedang Diproses' },
  { value: 'selesai', label: 'Selesai' },
];

const tindakLanjutSchema = z.object({
  status_disposisi: z.enum(['diproses', 'selesai'], {
    message: 'Pilih status tindak lanjut terlebih dahulu.',
  }),
  catatan_tindak_lanjut: z
    .string()
    .max(2000, 'Catatan tindak lanjut maksimal 2000 karakter.')
    .optional(),
});

type TindakLanjutFormData = z.infer<typeof tindakLanjutSchema>;

interface TindakLanjutModalProps {
  isOpen: boolean;
  onClose: () => void;
  surat: SuratMasuk | null;
  onSuccess: () => void;
}

export function TindakLanjutDisposisiModal({
  isOpen,
  onClose,
  surat,
  onSuccess,
}: TindakLanjutModalProps) {
  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<TindakLanjutFormData>({
    resolver: zodResolver(tindakLanjutSchema),
    defaultValues: {
      status_disposisi: 'diproses',
      catatan_tindak_lanjut: '',
    },
  });

  useEffect(() => {
    if (isOpen && surat) {
      const nextStatus = surat.status_disposisi === 'selesai' ? 'selesai' : 'diproses';
      reset({
        status_disposisi: nextStatus,
        catatan_tindak_lanjut: surat.catatan_tindak_lanjut || '',
      });
    }
  }, [isOpen, surat, reset]);

  const onSubmit = async (formData: TindakLanjutFormData) => {
    if (!surat) return;
    try {
      await simpegService.tindakLanjutSuratMasuk(surat.id, {
        status_disposisi: formData.status_disposisi,
        catatan_tindak_lanjut: formData.catatan_tindak_lanjut || null,
      });
      toast.success('Tindak lanjut disposisi surat masuk berhasil disimpan.');
      onClose();
      onSuccess();
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, 'Gagal memperbarui tindak lanjut disposisi.'));
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Tindak Lanjut Disposisi Surat Masuk"
      size="md"
    >
      <div className="flex flex-col gap-4">
        {surat && (
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-bold text-slate-900">{surat.nomor_agenda}</span>
              <SifatSuratBadge sifat={surat.sifat_surat} />
            </div>
            <p className="text-xs font-semibold text-slate-800">{surat.perihal}</p>
            {surat.disposisi_catatan && (
              <p className="text-2xs text-slate-600">
                Instruksi Arsip: {surat.disposisi_catatan}
              </p>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
          <Controller
            name="status_disposisi"
            control={control}
            render={({ field }) => (
              <Select
                label="Status Tindak Lanjut *"
                value={field.value}
                onChange={(val) => field.onChange(val || 'diproses')}
                options={TINDAK_LANJUT_STATUS_OPTIONS}
                error={errors.status_disposisi?.message}
              />
            )}
          />

          <Textarea
            label="Catatan Hasil / Tindak Lanjut"
            placeholder="Tuliskan keterangan pelaksanaan atau hasil tindak lanjut..."
            rows={3}
            {...register('catatan_tindak_lanjut')}
            error={errors.catatan_tindak_lanjut?.message}
          />

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-200">
            <Button type="button" variant="outline" size="md" onClick={onClose} disabled={isSubmitting}>
              Batal
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="md"
              icon={<Send size={14} />}
              className="bg-[var(--module-primary)] hover:opacity-90 text-white"
              isLoading={isSubmitting}
            >
              Simpan Tindak Lanjut
            </Button>
          </div>
        </form>
      </div>
    </Modal>
  );
}

interface SimpegSuratMasukTabProps {
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  onTotalChange?: (total: number) => void;
}

export function SimpegSuratMasukTab({
  drawerOpen,
  setDrawerOpen,
  onTotalChange,
}: SimpegSuratMasukTabProps) {
  const router = useRouter();
  const [data, setData] = useState<SuratMasuk[]>([]);
  const [loading, setLoading] = useState(true);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);

  // Filter Drawer State
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterSifat, setFilterSifat] = useState('');
  const [filterHasFile, setFilterHasFile] = useState('');
  const [filterTanggalDari, setFilterTanggalDari] = useState('');
  const [filterTanggalSampai, setFilterTanggalSampai] = useState('');
  const [sortBy, setSortBy] = useState('tanggal_terima');
  const [sortDir, setSortDir] = useState('desc');

  // Modal Tindak Lanjut
  const [tindakLanjutModal, setTindakLanjutModal] = useState<{
    isOpen: boolean;
    surat: SuratMasuk | null;
  }>({ isOpen: false, surat: null });

  const [reloadKey, setReloadKey] = useState(0);
  const triggerReload = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    let active = true;
    const loadSuratMasuk = async () => {
      try {
        setLoading(true);
        const params: Record<string, string | number> = {
          page,
          per_page: limit,
          sort_by: sortBy,
          sort_order: sortDir,
        };
        if (search) params.search = search;
        if (filterStatus) params.status_disposisi = filterStatus;
        if (filterSifat) params.sifat_surat = filterSifat;
        if (filterHasFile !== '') params.has_file = filterHasFile;
        if (filterTanggalDari) params.tanggal_dari = filterTanggalDari;
        if (filterTanggalSampai) params.tanggal_sampai = filterTanggalSampai;

        const res = await simpegService.getMySuratMasukList(params);
        if (!active) return;
        const rawData = res.data as SuratMasuk[] | { items?: SuratMasuk[]; meta?: PaginationMeta } | undefined;
        const items: SuratMasuk[] = Array.isArray(rawData) ? rawData : rawData?.items || [];
        const paginationMeta: PaginationMeta | undefined =
          res.meta || (!Array.isArray(rawData) ? rawData?.meta : undefined);
        setData(items);
        setMeta(paginationMeta);
        if (onTotalChange && typeof paginationMeta?.total === 'number') {
          onTotalChange(paginationMeta.total);
        }
      } catch (err: unknown) {
        if (active) toast.error(getApiErrorMessage(err, 'Gagal memuat disposisi surat masuk.'));
      } finally {
        if (active) setLoading(false);
      }
    };
    loadSuratMasuk();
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
    filterTanggalDari,
    filterTanggalSampai,
    sortBy,
    sortDir,
    reloadKey,
    onTotalChange,
  ]);

  const handleApplyFilter = () => {
    setPage(1);
    setDrawerOpen(false);
    triggerReload();
  };

  const handleResetFilter = () => {
    setSearch('');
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
      const res = await simpegService.downloadMySuratMasukFile(row.id);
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
      const blob = await simpegService.downloadMyLembarDisposisi(row.id);
      openPdfBlobInNewTab(
        blob,
        `Lembar_Disposisi_${row.nomor_agenda.replace(/[\/\\]/g, '_')}.pdf`
      );
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, 'Gagal mengunduh dokumen Lembar Disposisi.'));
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
              <span className="text-2xs text-slate-400 truncate max-w-[180px]">{row.isi_ringkas}</span>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'disposisi_catatan',
      label: 'DISPOSISI / PENUGASAN',
      render: (row: SuratMasuk) => (
        <div className="flex flex-col max-w-xs">
          <span className="text-xs font-medium text-slate-800 line-clamp-2">
            {row.disposisi_catatan || 'Silakan tinjau surat masuk terlampir.'}
          </span>
          <span className="text-2xs text-slate-400 mt-0.5">
            Terima: {row.tanggal_terima}
            {row.disposisi_at ? ` • Disposisi: ${new Date(row.disposisi_at).toLocaleDateString('id-ID')}` : ''}
          </span>
        </div>
      ),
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
                label: 'Detail Surat & Disposisi',
                icon: <Eye size={14} />,
                onClick: () => router.push(`/simpeg/nomor-surat/surat-masuk/${row.id}`),
              },
              {
                label: 'Update Tindak Lanjut',
                icon: <ClipboardCheck size={14} className="text-[var(--module-primary)]" />,
                onClick: () => setTindakLanjutModal({ isOpen: true, surat: row }),
              },
              {
                label: 'Unduh Lembar Disposisi',
                icon: <FileCheck2 size={14} className="text-[var(--module-primary)]" />,
                onClick: () => handleDownloadLembarDisposisi(row),
              },
              ...(row.has_file || row.file_surat_path
                ? [
                    {
                      label: 'Unduh Berkas Surat',
                      icon: <Download size={14} className="text-emerald-600" />,
                      onClick: () => handleDownloadFile(row),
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
    <div className="space-y-4">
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
        emptyMessage="Belum ada surat masuk atau disposisi tugas dari Admin Arsip untuk Anda."
      />

      {/* Filter Drawer Slide Right-to-Left */}
      <Drawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Filter Surat Masuk Disposisi"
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
          <Input
            label="Pencarian Bebas"
            placeholder="Cari no. agenda, no. surat, pengirim, perihal..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />

          <Select
            label="Status Disposisi"
            value={filterStatus}
            onChange={(val) => setFilterStatus(val || '')}
            options={SIMPEG_STATUS_DISPOSISI_OPTIONS}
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

          <div className="grid grid-cols-2 gap-4">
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

          <hr className="border-t border-slate-200 my-2" />

          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Urutkan Berdasarkan"
              value={sortBy}
              onChange={(val) => setSortBy(val || 'tanggal_terima')}
              options={[
                { value: 'tanggal_terima', label: 'Tanggal Terima' },
                { value: 'disposisi_at', label: 'Tanggal Disposisi' },
                { value: 'nomor_agenda', label: 'Nomor Agenda' },
                { value: 'asal_surat', label: 'Asal Surat' },
                { value: 'perihal', label: 'Perihal' },
                { value: 'sifat_surat', label: 'Sifat Surat' },
                { value: 'status_disposisi', label: 'Status Disposisi' },
              ]}
            />
            <Select
              label="Arah Urutan"
              value={sortDir}
              onChange={(val) => setSortDir(val || 'desc')}
              options={SORT_DIR_OPTIONS}
            />
          </div>
        </div>
      </Drawer>

      {/* Modal Tindak Lanjut Disposisi */}
      <TindakLanjutDisposisiModal
        isOpen={tindakLanjutModal.isOpen}
        onClose={() => setTindakLanjutModal({ isOpen: false, surat: null })}
        surat={tindakLanjutModal.surat}
        onSuccess={triggerReload}
      />
    </div>
  );
}
