'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  FileText,
  Upload,
  Eye,
  Filter,
  CheckCircle2,
  Clock,
  ShieldAlert,
  FileSearch,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';
import { Drawer } from '@/components/ui/Drawer';
import { DataTable, ColumnDef } from '@/components/ui/DataTable';
import { Badge } from '@/components/ui/Badge';
import { DropdownMenu, type DropdownMenuItem } from '@/components/ui/DropdownMenu';
import { sippmService } from '@/services/sippm.service';
import type { KontrakKegiatan } from '@/types/sippm.types';
import type { PaginationMeta } from '@/types/api.types';
import { useAuth } from '@/hooks/useAuth';

interface FilterDraft {
  search: string;
  jenis_kegiatan: string;
  status_spk: string;
  sort_by: string;
  sort_order: string;
}

const DEFAULT_FILTER: FilterDraft = {
  search: '',
  jenis_kegiatan: '',
  status_spk: '',
  sort_by: 'created_at',
  sort_order: 'desc',
};

function formatRupiah(val: number | string | undefined | null): string {
  if (val === null || val === undefined || isNaN(Number(val))) return '-';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(val));
}

export default function KontrakPage() {
  const router = useRouter();
  const { hasPermission } = useAuth();

  const canRead =
    hasPermission('sippm.kontrak.read') || hasPermission('sippm.kontrak.manage');

  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<KontrakKegiatan[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    current_page: 1,
    per_page: 15,
    total: 0,
    last_page: 1,
  });

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);

  const [showFilter, setShowFilter] = useState(false);
  const [appliedFilter, setAppliedFilter] = useState<FilterDraft>(DEFAULT_FILTER);
  const [draftFilter, setDraftFilter] = useState<FilterDraft>(DEFAULT_FILTER);

  // Upload Scan Kontrak Modal state
  const [uploadTarget, setUploadTarget] = useState<KontrakKegiatan | null>(null);
  const [scanFile, setScanFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const fetchKontrak = useCallback(async () => {
    if (!canRead) return;
    try {
      setLoading(true);
      const res: any = await sippmService.indexKontrak({
        page,
        per_page: limit,
        search: appliedFilter.search || undefined,
        jenis_kegiatan: appliedFilter.jenis_kegiatan || undefined,
        status_spk: appliedFilter.status_spk || undefined,
        sort_by: appliedFilter.sort_by,
        sort_order: appliedFilter.sort_order,
      });

      const list = Array.isArray(res?.data) ? res.data : (res?.data as any)?.items || [];
      setRows(list);
      if (res?.meta) setMeta(res.meta);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal memuat daftar kontrak penelitian & pengabdian');
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [canRead, page, limit, appliedFilter]);

  useEffect(() => {
    fetchKontrak();
  }, [fetchKontrak]);

  const handleOpenKontrakPdf = async (kontrakId: number) => {
    try {
      const blob = await sippmService.fetchKontrakPdfBlob(kontrakId);
      window.open(URL.createObjectURL(blob), '_blank');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal membuka dokumen Surat Perjanjian Kontrak');
    }
  };

  const handleOpenScanKontrak = async (kontrakId: number) => {
    try {
      const blob = await sippmService.fetchKontrakScanBlob(kontrakId);
      window.open(URL.createObjectURL(blob), '_blank');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal membuka dokumen scan kontrak');
    }
  };

  const handleUploadScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadTarget || !scanFile) {
      toast.error('Pilih file scan kontrak bertanda tangan terlebih dahulu');
      return;
    }

    try {
      setUploading(true);
      await sippmService.uploadSpkTtdBasah(uploadTarget.id, scanFile);
      toast.success('Scan kontrak berhasil diunggah! Status diperbarui menjadi Sudah Upload Scan.');
      setUploadTarget(null);
      setScanFile(null);
      fetchKontrak();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal mengunggah scan kontrak');
    } finally {
      setUploading(false);
    }
  };

  const columns: ColumnDef<KontrakKegiatan>[] = [
    {
      key: 'nomor_kontrak',
      label: 'Nomor Kontrak',
      render: (row) => (
        <div className="space-y-0.5">
          <div className="font-mono text-xs font-bold text-slate-900">{row.nomor_kontrak}</div>
          <div className="text-2xs text-slate-500">
            Tgl Kontrak: {(row.tgl_kontrak || row.created_at || '-').split('T')[0]}
          </div>
        </div>
      ),
    },
    {
      key: 'proposal',
      label: 'Judul Proposal & Jenis',
      render: (row) => (
        <div className="space-y-0.5 max-w-md">
          <div className="text-xs font-bold text-slate-900 line-clamp-2">
            {row.proposal?.judul || '-'}
          </div>
          <div className="text-2xs text-slate-500 flex items-center gap-2">
            <span className="uppercase font-semibold">
              {row.proposal?.jenis_kegiatan === 'pengabdian' ? 'Pengabdian' : 'Penelitian'}
            </span>
            <span>•</span>
            <span>{row.proposal?.skema?.nama_skema || '-'}</span>
          </div>
        </div>
      ),
    },
    {
      key: 'ketua',
      label: 'Ketua Pelaksana & Prodi',
      render: (row) => (
        <div className="space-y-0.5">
          <div className="text-xs font-semibold text-slate-800">
            {row.proposal?.ketua_pegawai?.nama_lengkap || row.proposal?.ketua?.nama_lengkap || '-'}
          </div>
          <div className="text-2xs text-slate-500">
            {row.proposal?.program_studi?.nama || '-'}
          </div>
        </div>
      ),
    },
    {
      key: 'jangka_waktu',
      label: 'Jangka Waktu',
      render: (row) => (
        <div className="text-xs font-mono text-slate-600">
          {row.tgl_mulai} s.d {row.tgl_selesai}
        </div>
      ),
    },
    {
      key: 'dana_disetujui',
      label: 'Nilai Kontrak',
      align: 'right',
      render: (row) => (
        <span className="text-xs font-bold text-emerald-700">
          {formatRupiah(row.dana_disetujui)}
        </span>
      ),
    },
    {
      key: 'status_scan',
      label: 'Status Scan',
      render: (row) => {
        const hasScan = Boolean(row.file_spk_ttd) || row.is_signed;
        if (hasScan) {
          return (
            <div className="space-y-0.5">
              <Badge variant="success" className="text-2xs font-bold inline-flex items-center gap-1">
                <CheckCircle2 size={12} /> Sudah Upload Scan
              </Badge>
              {row.tgl_upload_scan && (
                <div className="text-2xs text-slate-400">
                  {row.tgl_upload_scan.split(' ')[0]}
                </div>
              )}
            </div>
          );
        }

        return (
          <Badge variant="warning" className="text-2xs font-bold inline-flex items-center gap-1">
            <Clock size={12} /> Belum Upload Scan
          </Badge>
        );
      },
    },
    {
      key: 'aksi',
      label: 'Aksi',
      align: 'right',
      render: (row) => {
        const hasScan = Boolean(row.file_spk_ttd) || row.is_signed;
        const items: DropdownMenuItem[] = [
          {
            label: 'Lihat Kontrak',
            icon: <FileText size={14} />,
            onClick: () => handleOpenKontrakPdf(row.id),
          },
          {
            label: 'Upload Scan Kontrak',
            icon: <Upload size={14} />,
            onClick: () => {
              setUploadTarget(row);
              setScanFile(null);
            },
          },
        ];

        if (hasScan) {
          items.push({
            label: 'Lihat Scan Kontrak',
            icon: <Eye size={14} />,
            onClick: () => handleOpenScanKontrak(row.id),
          });
        }

        if (row.proposal_id) {
          items.push({
            label: 'Lihat Detail Proposal',
            icon: <Eye size={14} />,
            onClick: () => router.push(`/sippm/proposal/${row.proposal_id}`),
          });
        }

        return <DropdownMenu items={items} align="right" />;
      },
    },
  ];

  if (!canRead) {
    return (
      <div className="animate-fade-in space-y-6 w-full">
        <PageHeader
          title="Kontrak Penelitian & Pengabdian"
          description="Daftar surat perjanjian kontrak otomatis untuk proposal lolos serta unggah scan kontrak bertanda tangan."
        />
        <div className="card p-6 text-center">
          <ShieldAlert size={56} className="mx-auto mb-4 opacity-40 text-rose-500" />
          <h2 className="text-xl font-bold mb-2">Akses Ditolak / Dibatasi</h2>
          <p className="max-w-[500px] mx-auto opacity-70">
            Peran Anda saat ini tidak memiliki permission untuk mengakses halaman Kontrak Penelitian SIPPM.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-in space-y-6 w-full pb-12">
      <PageHeader
        title="Kontrak Penelitian & Pengabdian"
        description="Proposal yang telah lolos evaluasi LPPM otomatis masuk ke halaman ini beserta dokumen Surat Perjanjian Kontrak."
        action={
          <Button
            variant="outline"
            size="sm"
            icon={<Filter size={16} />}
            style={{
              borderColor: 'var(--module-primary, #0d9488)',
              color: 'var(--module-primary, #0d9488)',
            }}
            onClick={() => {
              setDraftFilter(appliedFilter);
              setShowFilter(true);
            }}
          >
            Filter
          </Button>
        }
      />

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
        emptyMessage={
          <div className="py-8 text-center opacity-70">
            <FileSearch size={44} className="mx-auto mb-3 opacity-40" />
            <p className="text-xs">
              Belum ada proposal yang lolos evaluasi untuk diterbitkan kontraknya.
            </p>
          </div>
        }
      />

      {/* Filter Drawer */}
      <Drawer
        isOpen={showFilter}
        onClose={() => setShowFilter(false)}
        title="Filter Kontrak"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button
              variant="secondary"
              size="sm"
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
              size="sm"
              onClick={() => {
                setPage(1);
                setAppliedFilter({ ...draftFilter });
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
            label="Kata Kunci"
            placeholder="Nomor kontrak, judul proposal, ketua..."
            value={draftFilter.search}
            onChange={(e) => setDraftFilter((prev) => ({ ...prev, search: e.target.value }))}
          />

          <Select
            label="Jenis Kegiatan"
            value={draftFilter.jenis_kegiatan}
            options={[
              { value: '', label: 'Semua Jenis' },
              { value: 'pengabdian', label: 'Pengabdian Masyarakat' },
              { value: 'penelitian', label: 'Penelitian' },
            ]}
            onChange={(val: any) =>
              setDraftFilter((prev) => ({
                ...prev,
                jenis_kegiatan: typeof val === 'object' ? val?.value || '' : String(val || ''),
              }))
            }
          />

          <Select
            label="Status Upload Scan"
            value={draftFilter.status_spk}
            options={[
              { value: '', label: 'Semua Status' },
              { value: 'pending', label: 'Belum Upload Scan' },
              { value: 'uploaded', label: 'Sudah Upload Scan' },
            ]}
            onChange={(val: any) =>
              setDraftFilter((prev) => ({
                ...prev,
                status_spk: typeof val === 'object' ? val?.value || '' : String(val || ''),
              }))
            }
          />

          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
            <Select
              label="Urutkan"
              value={draftFilter.sort_by}
              options={[
                { value: 'created_at', label: 'Tanggal Kontrak' },
                { value: 'nomor_kontrak', label: 'Nomor Kontrak' },
                { value: 'dana_disetujui', label: 'Nilai Kontrak' },
              ]}
              onChange={(val: any) =>
                setDraftFilter((prev) => ({
                  ...prev,
                  sort_by:
                    typeof val === 'object'
                      ? val?.value || 'created_at'
                      : String(val || 'created_at'),
                }))
              }
            />
            <Select
              label="Arah"
              value={draftFilter.sort_order}
              options={[
                { value: 'desc', label: 'Terbaru / Z-A' },
                { value: 'asc', label: 'Terlama / A-Z' },
              ]}
              onChange={(val: any) =>
                setDraftFilter((prev) => ({
                  ...prev,
                  sort_order: typeof val === 'object' ? val?.value || 'desc' : String(val || 'desc'),
                }))
              }
            />
          </div>
        </div>
      </Drawer>

      {/* Modal Upload Scan Kontrak */}
      <Modal
        isOpen={Boolean(uploadTarget)}
        onClose={() => !uploading && setUploadTarget(null)}
        title="Upload Scan Kontrak Bertanda Tangan"
        size="md"
      >
        {uploadTarget && (
          <form onSubmit={handleUploadScan} className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
              <div className="font-mono text-xs font-bold text-slate-900">
                {uploadTarget.nomor_kontrak}
              </div>
              <div className="text-xs text-slate-700">{uploadTarget.proposal?.judul || '-'}</div>
            </div>

            <Input
              type="file"
              label="Pilih File Scan Kontrak (.pdf, .jpg, .png - maks 10MB)"
              required
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={(e) => setScanFile(e.target.files?.[0] || null)}
            />

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <Button
                type="button"
                variant="secondary"
                disabled={uploading}
                onClick={() => setUploadTarget(null)}
              >
                Batal
              </Button>
              <Button
                type="submit"
                isLoading={uploading}
                disabled={!scanFile}
                icon={<Upload size={16} />}
              >
                Unggah Scan Kontrak
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
