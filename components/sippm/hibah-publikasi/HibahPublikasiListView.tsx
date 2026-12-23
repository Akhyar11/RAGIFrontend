'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Eye,
  Filter,
  Info,
  Plus,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import toast from 'react-hot-toast';

import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Drawer } from '@/components/ui/Drawer';
import { DataTable, type ColumnDef } from '@/components/ui/DataTable';
import { DropdownMenu } from '@/components/ui/DropdownMenu';
import { sippmService } from '@/services/sippm.service';
import { useAuth } from '@/hooks/useAuth';
import { formatDate, formatRupiah, getApiErrorMessage } from '@/lib/utils';
import type { PaginationMeta } from '@/types/api.types';
import type { HibahPublikasi, HibahPublikasiEligibility } from '@/types/sippm.types';
import {
  HIBAH_PUBLIKASI_INDEXING_LABELS,
  HIBAH_PUBLIKASI_SCHEMES,
  HIBAH_PUBLIKASI_SORT_BY_OPTIONS,
  HIBAH_PUBLIKASI_SORT_DIR_OPTIONS,
  STATUS_HIBAH_PUBLIKASI_BADGE,
  STATUS_HIBAH_PUBLIKASI_FILTER_OPTIONS,
  type HibahPublikasiSlug,
} from './HibahPublikasiConfig';

export function HibahPublikasiListView({ slug }: { slug: HibahPublikasiSlug }) {
  const router = useRouter();
  const scheme = HIBAH_PUBLIKASI_SCHEMES[slug];
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('sippm.hibah_publikasi.create');
  const canVerify = hasPermission('sippm.hibah_publikasi.verify');

  const [data, setData] = useState<HibahPublikasi[]>([]);
  const [eligibility, setEligibility] = useState<HibahPublikasiEligibility | null>(null);
  const [accessError, setAccessError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);

  // Filter Drawer State
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterIndexing, setFilterIndexing] = useState('');
  const [sortBy, setSortBy] = useState('created_at');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [applied, setApplied] = useState({
    search: '',
    status: '',
    indexing: '',
    sort_by: 'created_at',
    sort_order: 'desc' as 'asc' | 'desc',
  });

  useEffect(() => {
    let active = true;
    const run = async () => {
      try {
        setLoading(true);
        setAccessError(null);
        const res = await sippmService.getHibahPublikasiList(slug, {
          page,
          per_page: limit,
          search: applied.search || undefined,
          status: applied.status || undefined,
          indexing: applied.indexing || undefined,
          sort_by: applied.sort_by,
          sort_order: applied.sort_order,
        });
        if (!active) return;
        setData(Array.isArray(res.data) ? res.data : []);
        setMeta(res.meta);
        if (res.eligibility) {
          setEligibility(res.eligibility);
        }
      } catch (err: unknown) {
        if (!active) return;
        const msg = getApiErrorMessage(err, 'Gagal memuat daftar pengajuan hibah publikasi.');
        setAccessError(msg);
      } finally {
        if (active) setLoading(false);
      }
    };
    void run();
    return () => {
      active = false;
    };
  }, [slug, page, limit, applied]);

  const handleApplyFilter = () => {
    setPage(1);
    setApplied({
      search,
      status: filterStatus,
      indexing: filterIndexing,
      sort_by: sortBy,
      sort_order: sortDir,
    });
    setDrawerOpen(false);
  };

  const handleResetFilter = () => {
    setSearch('');
    setFilterStatus('');
    setFilterIndexing('');
    setSortBy('created_at');
    setSortDir('desc');
    setPage(1);
    setApplied({
      search: '',
      status: '',
      indexing: '',
      sort_by: 'created_at',
      sort_order: 'desc',
    });
    setDrawerOpen(false);
  };

  const handleDownloadDokumen = async (row: HibahPublikasi) => {
    try {
      const res = await sippmService.downloadHibahPublikasiDokumen(row.id);
      if (res.download_url) {
        window.open(res.download_url, '_blank', 'noopener,noreferrer');
      }
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, 'Gagal mengunduh dokumen pendukung.'));
    }
  };

  const columns: ColumnDef<HibahPublikasi>[] = [
    {
      key: 'no',
      label: 'NO',
      align: 'center',
      render: (_row, idx) => (
        <span className="text-xs font-semibold text-slate-500">{(page - 1) * limit + idx + 1}</span>
      ),
    },
    {
      key: 'kode_pengajuan',
      label: 'KODE & PENGAJU',
      render: (row) => (
        <div className="flex flex-col max-w-xs">
          <span className="font-mono font-bold text-xs text-slate-900">{row.kode_pengajuan}</span>
          <span className="text-2xs text-slate-500 truncate">
            {row.pegawai?.nama_lengkap || '-'} • {row.jabatan_fungsional_snapshot}
          </span>
        </div>
      ),
    },
    {
      key: 'judul_publikasi_snapshot',
      label: 'PUBLIKASI & INDEKS',
      render: (row) => (
        <div className="flex flex-col max-w-md gap-1">
          <span className="text-xs font-semibold text-slate-800 line-clamp-2">
            {row.judul_publikasi_snapshot}
          </span>
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant="info" className="text-2xs font-semibold uppercase">
              {HIBAH_PUBLIKASI_INDEXING_LABELS[row.indexing_snapshot] || row.indexing_snapshot}
            </Badge>
            {row.publikasi?.nama_jurnal_prosiding && (
              <span className="text-2xs text-slate-400 truncate max-w-[220px]">
                {row.publikasi.nama_jurnal_prosiding}
              </span>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'nominal_disetujui',
      label: 'NOMINAL DISETUJUI',
      render: (row) => (
        <div className="flex flex-col">
          <span className="text-xs font-bold tabular-nums text-slate-900">
            {row.nominal_disetujui ? formatRupiah(Number(row.nominal_disetujui)) : '-'}
          </span>
          {row.sikeu_pengajuan?.nomor_pengajuan && (
            <span className="text-2xs text-slate-400 font-mono">
              SIKEU: {row.sikeu_pengajuan.nomor_pengajuan}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      label: 'STATUS',
      align: 'center',
      render: (row) => {
        const cfg = STATUS_HIBAH_PUBLIKASI_BADGE[row.status] || {
          label: row.status,
          variant: 'info' as const,
        };
        return (
          <div className="flex flex-col items-center gap-1">
            <Badge variant={cfg.variant} className="text-2xs font-semibold">
              {cfg.label}
            </Badge>
            <span className="text-2xs text-slate-400">{formatDate(row.created_at)}</span>
          </div>
        );
      },
    },
    {
      key: 'aksi',
      label: 'AKSI',
      align: 'center',
      render: (row) => (
        <div className="flex justify-center">
          <DropdownMenu
            items={[
              {
                label: 'Lihat Detail',
                icon: <Eye size={14} />,
                onClick: () => router.push(`/sippm/hibah-publikasi/${slug}/${row.id}`),
              },
              ...(canVerify && row.status === 'menunggu_verifikasi'
                ? [
                    {
                      label: 'Verifikasi Pengajuan',
                      icon: <ClipboardCheck size={14} className="text-[var(--module-primary)]" />,
                      onClick: () => router.push(`/sippm/hibah-publikasi/${slug}/${row.id}/verifikasi`),
                    },
                  ]
                : []),
              ...(row.has_dokumen_pendukung || row.dokumen_pendukung_path
                ? [
                    {
                      label: 'Unduh Dokumen Pendukung',
                      icon: <Download size={14} className="text-emerald-600" />,
                      onClick: () => handleDownloadDokumen(row),
                    },
                  ]
                : []),
            ]}
          />
        </div>
      ),
    },
  ];

  if (!loading && accessError && data.length === 0) {
    return (
      <div className="w-full space-y-6 animate-fade-in">
        <PageHeader title={scheme.title} description={scheme.description} />
        <div className="bg-white border border-amber-200 rounded-xl p-6 flex flex-col items-center text-center gap-3">
          <ShieldAlert size={30} className="text-amber-500" />
          <h2 className="text-sm font-bold text-slate-900">Akses Tidak Tersedia</h2>
          <p className="text-xs text-slate-600 max-w-lg">{accessError}</p>
          <Link href="/sippm">
            <Button
              variant="outline"
              size="md"
              className="border-[var(--module-primary)] text-[var(--module-primary)]"
            >
              Kembali ke Dashboard SIPPM
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const canShowCreateButton = canCreate && Boolean(eligibility?.can_submit);

  return (
    <div className="w-full space-y-6 animate-fade-in">
      <PageHeader
        title={scheme.title}
        description={scheme.description}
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
            {canShowCreateButton && (
              <Link href={`/sippm/hibah-publikasi/${slug}/create`}>
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  icon={<Plus size={16} />}
                  className="bg-[var(--module-primary)] hover:opacity-90 text-white shadow-sm"
                >
                  Ajukan Hibah
                </Button>
              </Link>
            )}
          </div>
        }
      />

      {/* Info Ketentuan & Status Kelayakan */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 md:p-5 shadow-sm space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div>
            <span className="text-2xs uppercase text-slate-400 font-semibold block">Syarat Jabatan</span>
            <p className="font-semibold text-slate-800 mt-0.5">{scheme.eligibleRankLabel}</p>
          </div>
          <div>
            <span className="text-2xs uppercase text-slate-400 font-semibold block">Syarat Indeks Publikasi</span>
            <p className="font-semibold text-slate-800 mt-0.5">{scheme.allowedIndexLabel}</p>
          </div>
          <div>
            <span className="text-2xs uppercase text-slate-400 font-semibold block">Ketentuan Pengajuan</span>
            <p className="font-semibold text-slate-800 mt-0.5">{scheme.frequencyLabel}</p>
          </div>
        </div>

        {eligibility && !eligibility.is_verifier && eligibility.reason && !eligibility.can_submit && (
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg flex items-start gap-2 text-xs text-amber-800">
            <AlertCircle size={16} className="shrink-0 mt-0.5" />
            <span>{eligibility.reason}</span>
          </div>
        )}

        {eligibility && !eligibility.is_verifier && eligibility.can_submit && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg flex items-start gap-2 text-xs text-emerald-800">
            <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
            <span>
              Jabatan fungsional Anda (<strong>{eligibility.jabatan_fungsional}</strong>) memenuhi syarat untuk mengajukan{' '}
              <strong>{scheme.title}</strong>.
            </span>
          </div>
        )}

        {eligibility?.is_verifier && (
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-start gap-2 text-xs text-slate-700">
            <Info size={16} className="shrink-0 mt-0.5 text-[var(--module-primary)]" />
            <span>
              Anda masuk sebagai <strong>Verifikator UPPM</strong>. Klik aksi titik 3 pada baris berstatus{' '}
              <em>Menunggu Verifikasi</em> untuk membuka halaman verifikasi dokumen &amp; penetapan nominal.
            </span>
          </div>
        )}
      </div>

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
        emptyMessage={`Belum ada pengajuan ${scheme.title} yang tercatat.`}
      />

      {/* Filter Drawer Slide Right-to-Left */}
      <Drawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={`Filter ${scheme.title}`}
        width="400px"
        footer={
          <div className="flex items-center justify-between gap-2">
            <Button type="button" variant="outline" size="md" icon={<RotateCcw size={14} />} onClick={handleResetFilter}>
              Reset
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              className="bg-[var(--module-primary)] hover:opacity-90 text-white"
              onClick={handleApplyFilter}
            >
              Terapkan
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <Input
            label="Pencarian Bebas"
            placeholder="Cari kode pengajuan, judul artikel, nama/NIP dosen..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <Select
            label="Status Pengajuan"
            value={filterStatus}
            onChange={(val) => setFilterStatus(val || '')}
            options={STATUS_HIBAH_PUBLIKASI_FILTER_OPTIONS}
          />

          <Select
            label="Indeks Publikasi"
            value={filterIndexing}
            onChange={(val) => setFilterIndexing(val || '')}
            options={scheme.indexingOptions}
          />

          <hr className="border-t border-slate-200 my-1" />

          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Urutkan Berdasarkan"
              value={sortBy}
              onChange={(val) => setSortBy(val || 'created_at')}
              options={HIBAH_PUBLIKASI_SORT_BY_OPTIONS}
            />
            <Select
              label="Arah Urutan"
              value={sortDir}
              onChange={(val) => setSortDir((val as 'asc' | 'desc') || 'desc')}
              options={HIBAH_PUBLIKASI_SORT_DIR_OPTIONS}
            />
          </div>
        </div>
      </Drawer>
    </div>
  );
}
