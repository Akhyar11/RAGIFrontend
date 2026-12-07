'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Filter, RotateCcw, Edit3, FileText, Eye } from 'lucide-react';
import toast from 'react-hot-toast';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Drawer } from '@/components/ui/Drawer';
import { DataTable, ColumnDef } from '@/components/ui/DataTable';
import { Badge } from '@/components/ui/Badge';
import { DropdownMenu } from '@/components/ui/DropdownMenu';
import { sippmService } from '@/services/sippm.service';
import type { MonevHibah, PeriodeHibah } from '@/types/sippm.types';
import type { PaginationMeta } from '@/types/api.types';

const JENIS_KEGIATAN_OPTIONS = [
  { value: '', label: 'Semua Jenis Kegiatan' },
  { value: 'penelitian', label: 'Penelitian' },
  { value: 'pengabdian', label: 'Pengabdian kepada Masyarakat' },
];

interface FilterState {
  periode_id: string;
  jenis_kegiatan: string;
  search: string;
  sort_by: string;
  sort_dir: 'asc' | 'desc';
}

const DEFAULT_FILTER: FilterState = {
  periode_id: '',
  jenis_kegiatan: '',
  search: '',
  sort_by: 'id',
  sort_dir: 'desc',
};

export default function MonevHibahPage() {
  const router = useRouter();
  const [rows, setRows] = useState<MonevHibah[]>([]);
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
    try {
      setLoading(true);
      const res = await sippmService.indexMonev({
        page,
        per_page: limit,
        periode_id: applied.periode_id || undefined,
        jenis_kegiatan: applied.jenis_kegiatan || undefined,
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
      toast.error('Gagal memuat daftar Monev Hibah');
    } finally {
      setLoading(false);
    }
  }, [page, limit, applied]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleOpenPdf = async (monevId: number) => {
    const toastId = toast.loading('Membuka dokumen Instrumen Monev...');
    try {
      const blob = await sippmService.fetchMonevPdfBlob(monevId);
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener,noreferrer');
      toast.dismiss(toastId);
    } catch {
      toast.dismiss(toastId);
      toast.error('Gagal mengunduh dokumen Instrumen Monev PDF');
    }
  };

  const periodeSelectOptions = [
    { value: '', label: 'Semua Periode Hibah' },
    ...periodeList.map((p) => ({
      value: String(p.id),
      label: `${p.nama_periode}${p.tahun_anggaran ? ` (${p.tahun_anggaran})` : ''}`,
    })),
  ];

  const columns: ColumnDef<MonevHibah>[] = [
    {
      key: 'kontrak',
      label: 'No Kontrak / Kode',
      render: (row) => (
        <div className="space-y-0.5">
          <div className="font-mono text-xs font-bold text-slate-900">
            {row.kontrak?.nomor_kontrak || '-'}
          </div>
          <div className="text-2xs text-slate-500">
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
      label: 'Proposal & Ketua Pelaksana',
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
      key: 'capaian',
      label: 'Capaian & Status Monev',
      render: (row) => (
        <div className="space-y-1">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold text-slate-900">{row.persentase_capaian}%</span>
            <Badge variant={row.status_monev === 'selesai' ? 'green' : 'yellow'} className="text-2xs">
              {row.status_monev === 'selesai' ? 'Sudah Monev' : 'Belum Monev'}
            </Badge>
          </div>
          <div className="text-2xs text-slate-500">
            {row.kesesuaian_waktu ? 'Sesuai Jadwal' : 'Tidak Sesuai Jadwal'}
          </div>
        </div>
      ),
    },
    {
      key: 'pemonev',
      label: 'Pemonev & Tanggal',
      render: (row) => (
        <div className="space-y-0.5">
          <div className="text-xs font-medium text-slate-800">{row.pemonev_nama || '-'}</div>
          <div className="text-2xs text-slate-500">{row.tanggal_monev || '-'}</div>
        </div>
      ),
    },
    {
      key: 'aksi',
      label: 'Aksi',
      align: 'right',
      render: (row) => (
        <div className="flex justify-end">
          <DropdownMenu
            items={[
              {
                label: 'Isi / Edit Instrumen Monev',
                icon: <Edit3 size={14} />,
                onClick: () => router.push(`/sippm/monev/${row.id}/edit`),
              },
              {
                label: 'Lihat Dokumen Monev (PDF)',
                icon: <FileText size={14} />,
                onClick: () => handleOpenPdf(row.id),
              },
              {
                label: 'Lihat Detail Proposal',
                icon: <Eye size={14} />,
                onClick: () => router.push(`/sippm/proposal/${row.proposal_id}`),
              },
            ]}
          />
        </div>
      ),
    },
  ];

  return (
    <div className="w-full space-y-4 md:space-y-6 animate-fade-in">
      <PageHeader
        title="Monev Hibah Internal"
        description="Proposal yang telah dicairkan pada Termin 1 otomatis masuk ke halaman Monitoring & Evaluasi dan menghasilkan dokumen Instrumen Monev resmi UPPM."
        breadcrumbs={[
          { label: 'Portal SSO', href: '/dashboard' },
          { label: 'SIPPM', href: '/sippm' },
          { label: 'Monev Hibah' },
        ]}
        action={
          <Button
            variant="outline"
            icon={<Filter size={16} />}
            onClick={() => setShowFilter(true)}
            style={{ borderColor: 'var(--module-primary)', color: 'var(--module-primary)' }}
            className="font-semibold"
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
        emptyMessage="Belum ada proposal dengan Termin 1 Sudah Dicairkan."
      />

      <Drawer
        isOpen={showFilter}
        onClose={() => setShowFilter(false)}
        title="Filter Monev Hibah"
        width="380px"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button
              variant="outline"
              icon={<RotateCcw size={14} />}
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
              variant="primary"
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
        <div className="space-y-4">
          <Select
            label="Periode Hibah"
            value={draft.periode_id}
            onChange={(val) => setDraft((prev) => ({ ...prev, periode_id: val }))}
            options={periodeSelectOptions}
          />
          <Select
            label="Jenis Kegiatan"
            value={draft.jenis_kegiatan}
            onChange={(val) => setDraft((prev) => ({ ...prev, jenis_kegiatan: val }))}
            options={JENIS_KEGIATAN_OPTIONS}
          />
          <Input
            label="Cari Proposal / No. Kontrak / Ketua"
            placeholder="Ketik judul, kode, atau nama dosen..."
            value={draft.search}
            onChange={(e) => setDraft((prev) => ({ ...prev, search: e.target.value }))}
          />
          <div className="grid grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            <Select
              label="Urut Berdasarkan"
              value={draft.sort_by}
              onChange={(val) => setDraft((prev) => ({ ...prev, sort_by: val }))}
              options={[
                { value: 'id', label: 'Terbaru' },
                { value: 'tanggal_monev', label: 'Tanggal Monev' },
                { value: 'persentase_capaian', label: 'Persentase Capaian' },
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
        </div>
      </Drawer>
    </div>
  );
}
