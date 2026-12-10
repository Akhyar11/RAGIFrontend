'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Filter, RotateCcw, Edit3, FileText, Eye, ShieldAlert, FileSpreadsheet } from 'lucide-react';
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
import type { MonevHibah, PeriodeHibah } from '@/types/sippm.types';
import type { PaginationMeta } from '@/types/api.types';
import { useAuth } from '@/hooks/useAuth';

const JENIS_KEGIATAN_OPTIONS = [
  { value: '', label: 'Semua Jenis Kegiatan' },
  { value: 'penelitian', label: 'Penelitian' },
  { value: 'pengabdian', label: 'Pengabdian kepada Masyarakat' },
];

const STATUS_MONEV_OPTIONS = [
  { value: '', label: 'Semua Status Monev' },
  { value: 'draft', label: 'Draft / Dalam Proses' },
  { value: 'selesai', label: 'Selesai Dievaluasi' },
];

const CAPAIAN_TAHAPAN_OPTIONS = [
  { value: '', label: 'Semua Tahapan' },
  { value: 'persiapan', label: 'Persiapan' },
  { value: 'pelaksanaan', label: 'Pelaksanaan' },
  { value: 'pengolahan_data', label: 'Pengolahan Data' },
  { value: 'penulisan_laporan', label: 'Penulisan Laporan' },
];

const KESESUAIAN_WAKTU_OPTIONS = [
  { value: '', label: 'Semua Jadwal' },
  { value: 'true', label: 'Sesuai Jadwal' },
  { value: 'false', label: 'Terlambat / Tidak Sesuai' },
];

interface FilterState {
  periode_id: string;
  program_studi_id: string;
  program_studi_label: string;
  jenis_kegiatan: string;
  status_monev: string;
  capaian_tahapan: string;
  kesesuaian_waktu: string;
  search: string;
  sort_by: string;
  sort_dir: 'asc' | 'desc';
}

const DEFAULT_FILTER: FilterState = {
  periode_id: '',
  program_studi_id: '',
  program_studi_label: '',
  jenis_kegiatan: '',
  status_monev: '',
  capaian_tahapan: '',
  kesesuaian_waktu: '',
  search: '',
  sort_by: 'id',
  sort_dir: 'desc',
};

export default function MonevHibahPage() {
  const router = useRouter();
  const { hasPermission } = useAuth();
  const canRead =
    hasPermission('sippm.monev.read') ||
    hasPermission('sippm.kontrak.read') ||
    hasPermission('sippm.proposal.read');
  const canEditMonev =
    hasPermission('sippm.monev.update') ||
    hasPermission('sippm.kontrak.update') ||
    hasPermission('sippm.kontrak.manage');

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
      const res = await sippmService.indexMonev({
        page,
        per_page: limit,
        periode_id: applied.periode_id || undefined,
        program_studi_id: applied.program_studi_id || undefined,
        jenis_kegiatan: applied.jenis_kegiatan || undefined,
        status_monev: applied.status_monev || undefined,
        capaian_tahapan: applied.capaian_tahapan || undefined,
        kesesuaian_waktu: applied.kesesuaian_waktu || undefined,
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
  }, [canRead, page, limit, applied]);

  const handleExportExcel = async () => {
    try {
      setExporting(true);
      const data = await fetchAllPaginated<MonevHibah>(sippmService.indexMonev, {
        periode_id: applied.periode_id || undefined,
        program_studi_id: applied.program_studi_id || undefined,
        jenis_kegiatan: applied.jenis_kegiatan || undefined,
        status_monev: applied.status_monev || undefined,
        capaian_tahapan: applied.capaian_tahapan || undefined,
        kesesuaian_waktu: applied.kesesuaian_waktu || undefined,
        search: applied.search || undefined,
        sort_by: applied.sort_by,
        sort_dir: applied.sort_dir,
      });
      if (data.length === 0) {
        toast.error('Tidak ada data Monev Hibah untuk diekspor');
        return;
      }
      await exportSippmExcel(
        'monev_hibah_sippm',
        'Monev Hibah',
        data.map((m: any, idx: number) => ({
          No: idx + 1,
          'Nomor Kontrak': m.kontrak?.nomor_kontrak || '-',
          'Kode Proposal': m.proposal?.kode_proposal || '-',
          'Judul Proposal': m.proposal?.judul || '-',
          'Ketua Peneliti': m.proposal?.ketua_pegawai?.nama_lengkap || '-',
          'Program Studi': m.proposal?.program_studi?.nama || '-',
          'Tahapan Capaian': m.capaian_tahapan || '-',
          'Persentase (%)': Number(m.persentase_capaian ?? 0),
          'Kesesuaian Waktu': m.kesesuaian_waktu ? 'Sesuai' : 'Tidak Sesuai',
          'Status Monev': m.status_monev || '-',
          Pemonev: m.pemonev_nama || '-',
          'Tgl Monev': m.tanggal_monev || '-',
        }))
      );
      toast.success(`Berhasil mengekspor ${data.length} baris hasil Monev`);
    } catch {
      toast.error('Gagal mengekspor data Monev Hibah');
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
      render: (row) => {
        const items: DropdownMenuItem[] = [];
        if (canEditMonev) {
          items.push({
            label: 'Isi / Edit Instrumen Monev',
            icon: <Edit3 size={14} />,
            onClick: () => router.push(`/sippm/monev/${row.id}/edit`),
          });
        }
        items.push(
          {
            label: 'Lihat Dokumen Monev (PDF)',
            icon: <FileText size={14} />,
            onClick: () => handleOpenPdf(row.id),
          },
          {
            label: 'Lihat Detail Proposal',
            icon: <Eye size={14} />,
            onClick: () => router.push(`/sippm/proposal/${row.proposal_id}`),
          }
        );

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
          title="Monev Hibah Internal"
          description="Monitoring & Evaluasi pelaksanaan penelitian dan pengabdian masyarakat."
        />
        <div className="card p-6 text-center">
          <ShieldAlert size={56} className="mx-auto mb-4 opacity-40 text-rose-500" />
          <h2 className="text-xl font-bold mb-2">Akses Ditolak / Dibatasi</h2>
          <p className="max-w-[500px] mx-auto opacity-70">
            Peran Anda saat ini tidak memiliki permission untuk mengakses halaman Monev Hibah SIPPM.
          </p>
        </div>
      </div>
    );
  }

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
        emptyMessage="Belum ada proposal dengan Termin 1 Sudah Dicairkan."
      />

      <Drawer
        open={showFilter}
        onClose={() => setShowFilter(false)}
        title="Filter Monev Hibah"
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
            placeholder="Ketik judul, kode, atau nama dosen..."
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
            label="Status Monev"
            value={draft.status_monev}
            onChange={(val) => setDraft((prev) => ({ ...prev, status_monev: val }))}
            options={STATUS_MONEV_OPTIONS}
          />
          <Select
            label="Tahapan Capaian"
            value={draft.capaian_tahapan}
            onChange={(val) => setDraft((prev) => ({ ...prev, capaian_tahapan: val }))}
            options={CAPAIAN_TAHAPAN_OPTIONS}
          />
          <Select
            label="Kesesuaian Jadwal"
            value={draft.kesesuaian_waktu}
            onChange={(val) => setDraft((prev) => ({ ...prev, kesesuaian_waktu: val }))}
            options={KESESUAIAN_WAKTU_OPTIONS}
          />

          <hr className="border-t border-slate-200 my-2" />

          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Urut Berdasarkan"
              value={draft.sort_by}
              onChange={(val) => setDraft((prev) => ({ ...prev, sort_by: val }))}
              options={[
                { value: 'id', label: 'Terbaru' },
                { value: 'tanggal_monev', label: 'Tanggal Monev' },
                { value: 'persentase_capaian', label: 'Persentase Capaian' },
                { value: 'status_monev', label: 'Status Monev' },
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
