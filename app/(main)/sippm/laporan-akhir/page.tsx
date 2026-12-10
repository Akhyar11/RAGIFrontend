'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Filter, RotateCcw, Eye, FileText, ClipboardCheck, ShieldAlert, FileSpreadsheet } from 'lucide-react';
import toast from 'react-hot-toast';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { AsyncSelect } from '@/components/ui/AsyncSelect';
import { Drawer } from '@/components/ui/Drawer';
import { DataTable, ColumnDef } from '@/components/ui/DataTable';
import { Badge } from '@/components/ui/Badge';
import { DropdownMenu, type DropdownMenuItem } from '@/components/ui/DropdownMenu';
import { sippmService } from '@/services/sippm.service';
import { fetchAllPaginated, exportSippmExcel } from '@/lib/sippm/export';
import type { KontrakKegiatan, PeriodeHibah } from '@/types/sippm.types';
import type { PaginationMeta } from '@/types/api.types';
import { useAuth } from '@/hooks/useAuth';

const JENIS_KEGIATAN_OPTIONS = [
  { value: '', label: 'Semua Jenis Kegiatan' },
  { value: 'penelitian', label: 'Penelitian' },
  { value: 'pengabdian', label: 'Pengabdian kepada Masyarakat' },
];

const STATUS_LAPORAN_OPTIONS = [
  { value: '', label: 'Semua Status Laporan' },
  { value: 'belum_unggah', label: 'Belum Unggah Laporan Akhir' },
  { value: 'diajukan', label: 'Menunggu Verifikasi LPPM' },
  { value: 'revisi', label: 'Perlu Revisi' },
  { value: 'disetujui', label: 'Disetujui (Selesai)' },
];

interface FilterState {
  periode_id: string;
  program_studi_id: string;
  program_studi_label: string;
  jenis_kegiatan: string;
  status_verifikasi: string;
  search: string;
  sort_by: string;
  sort_dir: 'asc' | 'desc';
}

const DEFAULT_FILTER: FilterState = {
  periode_id: '',
  program_studi_id: '',
  program_studi_label: '',
  jenis_kegiatan: '',
  status_verifikasi: '',
  search: '',
  sort_by: 'created_at',
  sort_dir: 'desc',
};

function formatRupiah(val: number | string | null | undefined): string {
  if (val === null || val === undefined || isNaN(Number(val))) return '-';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(val));
}

function renderStatusLaporanBadge(kontrak: KontrakKegiatan) {
  const akhir = kontrak.laporan?.find((l) => l.jenis_laporan === 'akhir');
  if (!akhir) {
    return (
      <Badge variant="gray" className="text-2xs font-semibold">
        Belum Unggah
      </Badge>
    );
  }
  switch (akhir.status_verifikasi) {
    case 'disetujui':
      return (
        <Badge variant="green" className="text-2xs font-semibold">
          Disetujui (Selesai)
        </Badge>
      );
    case 'revisi':
      return (
        <Badge variant="yellow" className="text-2xs font-semibold">
          Perlu Revisi
        </Badge>
      );
    case 'diajukan':
      return (
        <Badge variant="blue" className="text-2xs font-semibold">
          Menunggu Verifikasi
        </Badge>
      );
    default:
      return (
        <Badge variant="gray" className="text-2xs font-semibold">
          {akhir.status_verifikasi || 'Draft'}
        </Badge>
      );
  }
}

export default function LaporanAkhirPage() {
  const router = useRouter();
  const { hasPermission } = useAuth();
  const canRead =
    hasPermission('sippm.kontrak.read') ||
    hasPermission('sippm.proposal.read');

  const [rows, setRows] = useState<KontrakKegiatan[]>([]);
  const [periodeList, setPeriodeList] = useState<PeriodeHibah[]>([]);
  const [loading, setLoading] = useState(true);

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [meta, setMeta] = useState<PaginationMeta>({
    current_page: 1,
    per_page: 10,
    total: 0,
    last_page: 1,
    from: 0,
    to: 0,
  });

  const [showFilter, setShowFilter] = useState(false);
  const [draft, setDraft] = useState<FilterState>(DEFAULT_FILTER);
  const [applied, setApplied] = useState<FilterState>(DEFAULT_FILTER);
  const [exporting, setExporting] = useState(false);

  const loadProdiOptions = useCallback(async (search: string) => {
    try {
      const res: any = await sippmService.getProgramStudiReference(search || undefined);
      const list = Array.isArray(res?.data) ? res.data : [];
      return list.map((pr: any) => ({
        value: pr.id,
        label: `${pr.kode_prodi ? `${pr.kode_prodi} - ` : ''}${pr.nama}`,
      }));
    } catch {
      return [];
    }
  }, []);

  useEffect(() => {
    sippmService
      .indexPeriode({ per_page: 100 })
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : (res.data as any)?.data || [];
        setPeriodeList(list);
      })
      .catch(() => setPeriodeList([]));
  }, []);

  const fetchData = useCallback(async () => {
    if (!canRead) return;
    try {
      setLoading(true);
      const res = await sippmService.indexLaporanAkhir({
        page,
        per_page: limit,
        periode_id: applied.periode_id || undefined,
        program_studi_id: applied.program_studi_id || undefined,
        jenis_kegiatan: applied.jenis_kegiatan || undefined,
        status_verifikasi: applied.status_verifikasi || undefined,
        search: applied.search || undefined,
        sort_by: applied.sort_by,
        sort_dir: applied.sort_dir,
      });

      const list = Array.isArray(res.data) ? res.data : (res.data as any)?.data || [];
      setRows(list);
      if (res.meta) {
        setMeta(res.meta);
      }
    } catch {
      toast.error('Gagal memuat daftar Laporan Akhir');
    } finally {
      setLoading(false);
    }
  }, [canRead, page, limit, applied]);

  const handleExportExcel = async () => {
    try {
      setExporting(true);
      const data = await fetchAllPaginated<KontrakKegiatan>(sippmService.indexLaporanAkhir, {
        periode_id: applied.periode_id || undefined,
        program_studi_id: applied.program_studi_id || undefined,
        jenis_kegiatan: applied.jenis_kegiatan || undefined,
        status_verifikasi: applied.status_verifikasi || undefined,
        search: applied.search || undefined,
        sort_by: applied.sort_by,
        sort_dir: applied.sort_dir,
      });
      if (data.length === 0) {
        toast.error('Tidak ada data Laporan Akhir untuk diekspor');
        return;
      }
      await exportSippmExcel(
        'laporan_akhir_hibah_sippm',
        'Laporan Akhir',
        data.map((k: any, idx: number) => {
          const akhir = k.laporan?.find((l: any) => l.jenis_laporan === 'akhir');
          return {
            No: idx + 1,
            'Nomor Kontrak': k.nomor_kontrak || '-',
            'Kode Proposal': k.proposal?.kode_proposal || '-',
            'Judul Proposal': k.proposal?.judul || '-',
            'Ketua Peneliti': k.proposal?.ketua_pegawai?.nama_lengkap || '-',
            'Program Studi': k.proposal?.program_studi?.nama || '-',
            'Dana Disetujui (Rp)': Number(k.dana_disetujui ?? 0),
            'Capaian (%)': Number(akhir?.persentase_capaian ?? 0),
            'Status Verifikasi': akhir?.status_verifikasi || 'belum_unggah',
            'Jml Publikasi': Array.isArray(k.proposal?.publikasi) ? k.proposal.publikasi.length : 0,
            'Jml HKI/Buku': Array.isArray(k.proposal?.hki_dan_buku) ? k.proposal.hki_dan_buku.length : 0,
          };
        })
      );
      toast.success(`Berhasil mengekspor ${data.length} baris rekap Laporan Akhir`);
    } catch {
      toast.error('Gagal mengekspor data Laporan Akhir');
    } finally {
      setExporting(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      if (applied.search !== draft.search) {
        setApplied((prev) => ({ ...prev, search: draft.search }));
        setPage(1);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [draft.search, applied.search]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleOpenKontrakPdf = async (kontrakId: number) => {
    const toastId = toast.loading('Membuka dokumen kontrak...');
    try {
      const blob = await sippmService.fetchKontrakPdfBlob(kontrakId);
      window.open(URL.createObjectURL(blob), '_blank', 'noopener,noreferrer');
      toast.dismiss(toastId);
    } catch {
      toast.dismiss(toastId);
      toast.error('Gagal membuka dokumen kontrak');
    }
  };

  const handleOpenMonevPdf = async (monevId: number) => {
    const toastId = toast.loading('Membuka dokumen Instrumen Monev...');
    try {
      const blob = await sippmService.fetchMonevPdfBlob(monevId);
      window.open(URL.createObjectURL(blob), '_blank', 'noopener,noreferrer');
      toast.dismiss(toastId);
    } catch {
      toast.dismiss(toastId);
      toast.error('Gagal membuka dokumen Monev');
    }
  };

  const periodeSelectOptions = [
    { value: '', label: 'Semua Periode Hibah' },
    ...periodeList.map((p) => ({
      value: String(p.id),
      label: `${p.nama_periode}${p.tahun_anggaran ? ` (${p.tahun_anggaran})` : ''}`,
    })),
  ];

  const columns: ColumnDef<KontrakKegiatan>[] = [
    {
      key: 'nomor_kontrak',
      label: 'No Kontrak / Kode',
      render: (row) => (
        <div className="space-y-0.5">
          <div className="font-mono text-xs font-bold text-slate-900">{row.nomor_kontrak}</div>
          <div className="text-2xs text-slate-500 capitalize">
            {row.proposal?.kode_proposal || '-'} · {row.proposal?.jenis_kegiatan || '-'}
          </div>
        </div>
      ),
    },
    {
      key: 'periode',
      label: 'Periode Hibah',
      render: (row) => (
        <div className="space-y-0.5">
          <div className="text-xs font-semibold text-slate-900">
            {row.proposal?.periode?.nama_periode || '-'}
          </div>
          <div className="text-2xs text-slate-500">
            Tahun {row.proposal?.periode?.tahun_anggaran || '-'}
          </div>
        </div>
      ),
    },
    {
      key: 'proposal',
      label: 'Judul Kegiatan & Ketua',
      render: (row) => (
        <div className="space-y-0.5 max-w-xs">
          <div className="font-semibold text-slate-900 text-xs line-clamp-2">
            {row.proposal?.judul || '-'}
          </div>
          <div className="text-2xs text-slate-500">
            {row.proposal?.ketua?.nama_lengkap || row.proposal?.ketua_pegawai?.nama_lengkap || '-'}
            {row.proposal?.program_studi?.nama ? ` · ${row.proposal.program_studi.nama}` : ''}
          </div>
        </div>
      ),
    },
    {
      key: 'dana',
      label: 'Dana & Pencairan',
      render: (row) => (
        <div className="space-y-1">
          <div className="text-xs font-bold text-emerald-700">
            {formatRupiah(row.dana_disetujui)}
          </div>
          <Badge variant="green" className="text-2xs">
            Termin 1 & 2 Cair
          </Badge>
        </div>
      ),
    },
    {
      key: 'luaran',
      label: 'Luaran & Monev',
      render: (row) => {
        const pubCount = row.proposal?.publikasi?.length || 0;
        const hkiCount = row.proposal?.hki_dan_buku?.length || 0;
        return (
          <div className="space-y-0.5">
            <div className="text-xs font-semibold text-slate-800">
              {pubCount + hkiCount > 0 ? `${pubCount} Publikasi, ${hkiCount} HKI/Buku` : 'Belum ada luaran'}
            </div>
            <div className="text-2xs text-slate-500">
              Monev: {row.monev?.persentase_capaian ?? '-'}% ({row.monev?.status_monev === 'selesai' ? 'Selesai' : 'Draft'})
            </div>
          </div>
        );
      },
    },
    {
      key: 'status_laporan',
      label: 'Status Laporan Akhir',
      render: (row) => renderStatusLaporanBadge(row),
    },
    {
      key: 'aksi',
      label: 'Aksi',
      align: 'right',
      render: (row) => {
        const items: DropdownMenuItem[] = [
          {
            label: 'Lihat Detail Lengkap & Laporan Akhir',
            icon: <Eye size={14} />,
            onClick: () => router.push(`/sippm/laporan-akhir/${row.id}`),
          },
          {
            label: 'Lihat Dokumen Kontrak (PDF)',
            icon: <FileText size={14} />,
            onClick: () => handleOpenKontrakPdf(row.id),
          },
        ];
        if (row.monev?.id) {
          items.push({
            label: 'Lihat Dokumen Monev (PDF)',
            icon: <ClipboardCheck size={14} />,
            onClick: () => handleOpenMonevPdf(row.monev!.id),
          });
        }
        return (
          <div className="flex justify-end">
            <DropdownMenu items={items} />
          </div>
        );
      },
    },
  ];

  if (!canRead) {
    return (
      <div className="animate-fade-in space-y-6 w-full">
        <PageHeader
          title="Laporan Akhir Kegiatan Hibah"
          description="Daftar laporan akhir penelitian dan pengabdian masyarakat."
        />
        <div className="card p-6 text-center">
          <ShieldAlert size={56} className="mx-auto mb-4 opacity-40 text-rose-500" />
          <h2 className="text-xl font-bold mb-2">Akses Ditolak / Dibatasi</h2>
          <p className="max-w-[500px] mx-auto opacity-70">
            Peran Anda saat ini tidak memiliki permission untuk mengakses halaman Laporan Akhir SIPPM.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full space-y-4 md:space-y-6 animate-fade-in">
      <PageHeader
        title="Laporan Akhir Kegiatan Hibah"
        description="Daftar penelitian & pengabdian yang pencairan Termin 2-nya telah selesai. Memuat informasi lengkap dari pengajuan proposal, kontrak, monev, realisasi luaran, hingga unggah & verifikasi Laporan Akhir."
        breadcrumbs={[
          { label: 'Portal SSO', href: '/dashboard' },
          { label: 'SIPPM', href: '/sippm' },
          { label: 'Laporan Akhir' },
        ]}
        action={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              icon={<Filter size={16} />}
              style={{ borderColor: 'var(--module-primary, #0d9488)', color: 'var(--module-primary, #0d9488)' }}
              onClick={() => {
                setDraft(applied);
                setShowFilter(true);
              }}
            >
              Filter
            </Button>
          </div>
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
        emptyMessage="Belum ada proposal dengan Termin 2 Sudah Dicairkan."
      />

      <Drawer
        open={showFilter}
        onClose={() => setShowFilter(false)}
        title="Filter Laporan Akhir"
        footer={
          <div className="flex justify-between gap-3">
            <Button
              variant="outline"
              icon={<RotateCcw size={16} />}
              onClick={() => {
                setDraft(DEFAULT_FILTER);
                setApplied(DEFAULT_FILTER);
                setPage(1);
                setShowFilter(false);
              }}
            >
              Reset
            </Button>
            <Button
              onClick={() => {
                setApplied(draft);
                setPage(1);
                setShowFilter(false);
              }}
            >
              Terapkan Filter
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <Input
            label="Cari Proposal / No. Kontrak / Ketua"
            placeholder="Ketik judul, kode, atau nama ketua..."
            value={draft.search}
            onChange={(e) => setDraft((prev) => ({ ...prev, search: e.target.value }))}
          />
          <Select
            label="Periode Hibah"
            value={draft.periode_id}
            onChange={(val) => setDraft((prev) => ({ ...prev, periode_id: val }))}
            options={periodeSelectOptions}
          />
          <AsyncSelect
            label="Program Studi"
            placeholder="Semua Program Studi..."
            isClearable
            value={
              draft.program_studi_id
                ? {
                    value: Number(draft.program_studi_id),
                    label: draft.program_studi_label || `Prodi #${draft.program_studi_id}`,
                  }
                : null
            }
            loadOptions={loadProdiOptions}
            onChange={(opt: any) =>
              setDraft((prev) => ({
                ...prev,
                program_studi_id: opt ? String(opt.value) : '',
                program_studi_label: opt ? opt.label : '',
              }))
            }
          />
          <Select
            label="Jenis Kegiatan"
            value={draft.jenis_kegiatan}
            onChange={(val) => setDraft((prev) => ({ ...prev, jenis_kegiatan: val }))}
            options={JENIS_KEGIATAN_OPTIONS}
          />
          <Select
            label="Status Laporan Akhir"
            value={draft.status_verifikasi}
            onChange={(val) => setDraft((prev) => ({ ...prev, status_verifikasi: val }))}
            options={STATUS_LAPORAN_OPTIONS}
          />

          <hr className="border-t border-slate-200 my-2" />

          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Urut Berdasarkan"
              value={draft.sort_by}
              onChange={(val) => setDraft((prev) => ({ ...prev, sort_by: val }))}
              options={[
                { value: 'created_at', label: 'Tanggal Kontrak' },
                { value: 'nomor_kontrak', label: 'Nomor Kontrak' },
                { value: 'dana_disetujui', label: 'Dana Disetujui' },
              ]}
            />
            <Select
              label="Arah"
              value={draft.sort_dir}
              onChange={(val) => setDraft((prev) => ({ ...prev, sort_dir: val as 'asc' | 'desc' }))}
              options={[
                { value: 'desc', label: 'Terbaru / Z - A' },
                { value: 'asc', label: 'Terlama / A - Z' },
              ]}
            />
          </div>

          <div className="pt-2 border-t border-slate-200 space-y-2">
            <Button
              variant="outline"
              className="w-full"
              icon={<FileSpreadsheet size={16} />}
              loading={exporting}
              onClick={() => {
                setShowFilter(false);
                handleExportExcel();
              }}
              style={{
                borderColor: 'var(--module-primary)',
                color: 'var(--module-primary)',
              }}
            >
              Export Excel
            </Button>
          </div>
        </div>
      </Drawer>
    </div>
  );
}
