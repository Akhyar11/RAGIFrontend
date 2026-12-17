'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  Send,
  FileText,
  Filter,
  Eye,
  RotateCcw,
  ShieldAlert,
  FileSpreadsheet,
  Download,
} from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { AsyncSelect } from '@/components/ui/AsyncSelect';
import { Drawer } from '@/components/ui/Drawer';
import { DataTable, ColumnDef } from '@/components/ui/DataTable';
import { Badge } from '@/components/ui/Badge';
import { DropdownMenu, type DropdownMenuItem } from '@/components/ui/DropdownMenu';
import {
  BuktiPembayaranActions,
  BuktiPembayaranPreviewModal,
  downloadBuktiPembayaran,
  hasBuktiPembayaran,
  type BuktiPembayaranTarget,
} from '@/components/sippm/BuktiPembayaranPreviewModal';
import { sippmService } from '@/services/sippm.service';
import { fetchAllPaginated, exportSippmExcel } from '@/lib/sippm/export';
import type { KontrakKegiatan, PencairanDanaHibah, PeriodeHibah } from '@/types/sippm.types';
import type { PaginationMeta } from '@/types/api.types';
import { useAuth } from '@/hooks/useAuth';
import toast from 'react-hot-toast';

const JENIS_KEGIATAN_OPTIONS = [
  { value: '', label: 'Semua Jenis Kegiatan' },
  { value: 'penelitian', label: 'Penelitian' },
  { value: 'pengabdian', label: 'Pengabdian kepada Masyarakat' },
];

const STATUS_PENCAIRAN_OPTIONS = [
  { value: '', label: 'Semua Status Pencairan' },
  { value: 'siap_dicairkan', label: 'Siap Dicairkan' },
  { value: 'belum_diajukan', label: 'Belum Diajukan ke SIKEU' },
  { value: 'menunggu_sikeu', label: 'Menunggu Pencairan SIKEU' },
  { value: 'sudah_dicairkan', label: 'Sudah Dicairkan' },
];

const TERMIN_OPTIONS = [
  { value: '', label: 'Semua Termin' },
  { value: '1', label: 'Termin 1 (70%)' },
  { value: '2', label: 'Termin 2 (30%)' },
];

interface FilterState {
  periode_id: string;
  program_studi_id: string;
  program_studi_label: string;
  jenis_kegiatan: string;
  status_pencairan: string;
  termin_ke: string;
  search: string;
  sort_by: string;
  sort_dir: 'asc' | 'desc';
}

const DEFAULT_FILTER: FilterState = {
  periode_id: '',
  program_studi_id: '',
  program_studi_label: '',
  jenis_kegiatan: '',
  status_pencairan: '',
  termin_ke: '',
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

function renderTerminStatus(
  terminData: PencairanDanaHibah | undefined,
  terminKe: number,
  kontrak?: KontrakKegiatan
) {
  if (!terminData) {
    if (terminKe === 2) {
      const t1 = kontrak?.pencairan_dana?.find((p) => p.termin_ke === 1);
      const t1Cair = Boolean(t1 && (t1.status === 'cair' || t1.status_termin === 'already_disburse'));
      if (kontrak?.monev?.status_monev === 'selesai') {
        return (
          <Badge variant="green" className="text-2xs font-semibold">
            Siap Dicairkan
          </Badge>
        );
      }
      return (
        <Badge variant="gray" className="text-2xs font-semibold">
          {t1Cair ? 'Menunggu Monev' : 'Menunggu Termin 1'}
        </Badge>
      );
    }
    return (
      <Badge variant="gray" className="text-2xs font-semibold">
        Belum Diajukan
      </Badge>
    );
  }
  if (terminData.status === 'cair' || terminData.status_termin === 'already_disburse') {
    return (
      <Badge variant="green" className="text-2xs font-semibold">
        Sudah Dicairkan
      </Badge>
    );
  }
  if (terminData.sikeu_pengajuan_id) {
    return (
      <Badge variant="blue" className="text-2xs font-semibold">
        Menunggu Pencairan SIKEU
      </Badge>
    );
  }
  if (terminData.status_termin === 'waiting_disburse') {
    return (
      <Badge variant="green" className="text-2xs font-semibold">
        Siap Dicairkan
      </Badge>
    );
  }
  return (
    <Badge variant="gray" className="text-2xs font-semibold">
      Menunggu Verifikasi SPK
    </Badge>
  );
}

export default function PencairanPage() {
  const router = useRouter();
  const { hasPermission } = useAuth();
  const canRead =
    hasPermission('sippm.pencairan.read') ||
    hasPermission('sippm.kontrak.read') ||
    hasPermission('sippm.proposal.read') ||
    hasPermission('sippm.pencairan.verify');
  const canCreateBundle =
    hasPermission('sippm.pencairan.verify') ||
    hasPermission('sippm.kontrak.update') ||
    hasPermission('sippm.proposal.finalize');

  const [kontrakList, setKontrakList] = useState<KontrakKegiatan[]>([]);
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
  const [previewBukti, setPreviewBukti] = useState<BuktiPembayaranTarget | null>(null);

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
      .catch(() => {
        setPeriodeList([]);
      });
  }, []);

  const fetchData = useCallback(async () => {
    if (!canRead) return;
    try {
      setLoading(true);
      const res = await sippmService.indexPencairan({
        page,
        per_page: limit,
        periode_id: applied.periode_id || undefined,
        program_studi_id: applied.program_studi_id || undefined,
        jenis_kegiatan: applied.jenis_kegiatan || undefined,
        status_pencairan: applied.status_pencairan || undefined,
        termin_ke: applied.termin_ke || undefined,
        search: applied.search || undefined,
        sort_by: applied.sort_by,
        sort_dir: applied.sort_dir,
      });

      const list = Array.isArray(res.data) ? res.data : (res.data as any)?.data || [];
      setKontrakList(list);
      if (res.meta) {
        setMeta(res.meta);
      }
    } catch {
      toast.error('Gagal memuat daftar pencairan dana hibah');
    } finally {
      setLoading(false);
    }
  }, [canRead, page, limit, applied]);

  const handleExportExcel = async () => {
    try {
      setExporting(true);
      const rows = await fetchAllPaginated<KontrakKegiatan>(sippmService.indexPencairan, {
        periode_id: applied.periode_id || undefined,
        program_studi_id: applied.program_studi_id || undefined,
        jenis_kegiatan: applied.jenis_kegiatan || undefined,
        status_pencairan: applied.status_pencairan || undefined,
        termin_ke: applied.termin_ke || undefined,
        search: applied.search || undefined,
        sort_by: applied.sort_by,
        sort_dir: applied.sort_dir,
      });
      if (rows.length === 0) {
        toast.error('Tidak ada data pencairan dana untuk diekspor');
        return;
      }
      await exportSippmExcel(
        'pencairan_dana_hibah_sippm',
        'Pencairan Dana',
        rows.map((k: any, idx: number) => {
          const t1 = k.pencairan_dana?.find((p: any) => p.termin_ke === 1);
          const t2 = k.pencairan_dana?.find((p: any) => p.termin_ke === 2);
          return {
            No: idx + 1,
            'Nomor Kontrak': k.nomor_kontrak || '-',
            'Kode Proposal': k.proposal?.kode_proposal || '-',
            'Judul Proposal': k.proposal?.judul || '-',
            'Ketua Peneliti': k.proposal?.ketua_pegawai?.nama_lengkap || '-',
            'Program Studi': k.proposal?.program_studi?.nama || '-',
            'Total Dana (Rp)': Number(k.dana_disetujui ?? 0),
            'Nominal Termin 1 (Rp)': Number(t1?.nominal ?? 0),
            'Status Termin 1': t1?.status_termin || t1?.status || 'belum_diajukan',
            'Tgl Cair T1': t1?.tgl_cair || '-',
            'Nominal Termin 2 (Rp)': Number(t2?.nominal ?? 0),
            'Status Termin 2': t2?.status_termin || t2?.status || 'menunggu',
            'Tgl Cair T2': t2?.tgl_cair || '-',
          };
        })
      );
      toast.success(`Berhasil mengekspor ${rows.length} baris rekap pencairan dana`);
    } catch {
      toast.error('Gagal mengekspor data pencairan dana');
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

  const handleApplyFilter = () => {
    setApplied(draft);
    setPage(1);
    setShowFilter(false);
  };

  const handleResetFilter = () => {
    setDraft(DEFAULT_FILTER);
    setApplied(DEFAULT_FILTER);
    setPage(1);
    setShowFilter(false);
  };

  const handleGoToPengajuanBundle = () => {
    const params = new URLSearchParams();
    if (applied.periode_id) params.set('periode_id', applied.periode_id);
    if (applied.jenis_kegiatan) params.set('jenis_kegiatan', applied.jenis_kegiatan);
    if (applied.status_pencairan) params.set('status_pencairan', applied.status_pencairan);
    if (applied.search) params.set('search', applied.search);
    if (applied.sort_by) params.set('sort_by', applied.sort_by);
    if (applied.sort_dir) params.set('sort_dir', applied.sort_dir);

    const qs = params.toString();
    router.push(qs ? `/sippm/pencairan/pengajuan?${qs}` : '/sippm/pencairan/pengajuan');
  };

  const handleOpenKontrakPdf = async (kontrakId: number) => {
    const toastId = toast.loading('Membuka dokumen kontrak...');
    try {
      const blob = await sippmService.fetchKontrakPdfBlob(kontrakId);
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener,noreferrer');
      toast.dismiss(toastId);
    } catch {
      toast.dismiss(toastId);
      toast.error('Gagal membuka file dokumen kontrak PDF');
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
      label: 'No Kontrak SPK',
      render: (row) => (
        <div className="space-y-0.5">
          <div className="font-mono text-xs font-bold text-slate-900">{row.nomor_kontrak}</div>
          <div className="text-2xs text-slate-500 capitalize">
            {row.proposal?.jenis_kegiatan || '-'}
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
      label: 'Proposal & Ketua Dosen',
      render: (row) => (
        <div className="space-y-0.5 max-w-xs">
          <div className="font-semibold text-slate-900 text-xs line-clamp-2">
            {row.proposal?.judul || 'Proposal Usulan'}
          </div>
          <div className="text-2xs text-slate-500">
            {row.proposal?.ketua?.nama_lengkap || row.proposal?.ketua_pegawai?.nama_lengkap || '-'}
            {row.proposal?.program_studi?.nama ? ` · ${row.proposal.program_studi.nama}` : ''}
          </div>
        </div>
      ),
    },
    {
      key: 'dana_disetujui',
      label: 'Dana Disetujui',
      render: (row) => {
        const totalDana = Number(row.dana_disetujui || row.nominal_dana || 0);
        return <span className="font-bold text-emerald-700 text-xs">{formatRupiah(totalDana)}</span>;
      },
    },
    {
      key: 'termin1',
      label: 'Termin 1 (70%)',
      render: (row) => {
        const t1 = row.pencairan_dana?.find((p) => p.termin_ke === 1);
        const totalDana = Number(row.dana_disetujui || row.nominal_dana || 0);
        const nominal = t1 ? Number(t1.nominal) : Math.round(totalDana * 0.7);
        return (
          <div className="space-y-1">
            <div className="text-xs font-semibold text-slate-800">{formatRupiah(nominal)}</div>
            {renderTerminStatus(t1, 1, row)}
            <BuktiPembayaranActions
              pencairan={t1}
              terminLabel="Termin 1 (70%)"
              nomorKontrak={row.nomor_kontrak}
              onPreview={setPreviewBukti}
            />
          </div>
        );
      },
    },
    {
      key: 'termin2',
      label: 'Termin 2 (30%)',
      render: (row) => {
        const t2 = row.pencairan_dana?.find((p) => p.termin_ke === 2);
        const totalDana = Number(row.dana_disetujui || row.nominal_dana || 0);
        const nominal = t2 ? Number(t2.nominal) : Math.round(totalDana * 0.3);
        return (
          <div className="space-y-1">
            <div className="text-xs font-semibold text-slate-800">{formatRupiah(nominal)}</div>
            {renderTerminStatus(t2, 2, row)}
            <BuktiPembayaranActions
              pencairan={t2}
              terminLabel="Termin 2 (30%)"
              nomorKontrak={row.nomor_kontrak}
              onPreview={setPreviewBukti}
            />
          </div>
        );
      },
    },
    {
      key: 'aksi',
      label: 'Aksi',
      align: 'right',
      render: (row) => {
        const t1 = row.pencairan_dana?.find((p) => p.termin_ke === 1);
        const t2 = row.pencairan_dana?.find((p) => p.termin_ke === 2);
        const items: DropdownMenuItem[] = [
          {
            label: 'Lihat Dokumen Kontrak (PDF)',
            icon: <FileText size={14} />,
            onClick: () => handleOpenKontrakPdf(row.id),
          },
          {
            label: 'Lihat Detail Proposal',
            icon: <Eye size={14} />,
            onClick: () => router.push(`/sippm/proposal/${row.proposal?.id || row.proposal_id}`),
          },
        ];

        if (hasBuktiPembayaran(t1) && t1) {
          items.push(
            {
              label: 'Lihat Bukti Bayar Termin 1',
              icon: <Eye size={14} />,
              onClick: () =>
                setPreviewBukti({
                  pencairanId: t1.id,
                  terminLabel: 'Termin 1 (70%)',
                  nomorKontrak: row.nomor_kontrak,
                  tglCair: t1.tgl_cair,
                }),
            },
            {
              label: 'Download Bukti Bayar Termin 1',
              icon: <Download size={14} />,
              onClick: () => downloadBuktiPembayaran(t1.id, 'Termin 1 (70%)'),
            }
          );
        }

        if (hasBuktiPembayaran(t2) && t2) {
          items.push(
            {
              label: 'Lihat Bukti Bayar Termin 2',
              icon: <Eye size={14} />,
              onClick: () =>
                setPreviewBukti({
                  pencairanId: t2.id,
                  terminLabel: 'Termin 2 (30%)',
                  nomorKontrak: row.nomor_kontrak,
                  tglCair: t2.tgl_cair,
                }),
            },
            {
              label: 'Download Bukti Bayar Termin 2',
              icon: <Download size={14} />,
              onClick: () => downloadBuktiPembayaran(t2.id, 'Termin 2 (30%)'),
            }
          );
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
          title="Pencairan Dana Hibah"
          description="Pantau status pencairan dana Termin 1 (70%) & Termin 2 (30%) per kontrak hibah."
        />
        <div className="card p-6 text-center">
          <ShieldAlert size={56} className="mx-auto mb-4 opacity-40 text-rose-500" />
          <h2 className="text-xl font-bold mb-2">Akses Ditolak / Dibatasi</h2>
          <p className="max-w-[500px] mx-auto opacity-70">
            Peran Anda saat ini tidak memiliki permission untuk melihat halaman Pencairan Dana SIPPM.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full space-y-4 md:space-y-6 animate-fade-in">
      <PageHeader
        title="Pencairan Dana Hibah"
        description="Kelola jadwal pencairan Termin 1 (70%) & Termin 2 (30%) berdasarkan Periode Hibah dan ajukan bundle ke SIKEU."
        breadcrumbs={[
          { label: 'Portal SSO', href: '/dashboard' },
          { label: 'SIPPM', href: '/sippm' },
          { label: 'Pencairan Dana' },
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
            {canCreateBundle && (
              <Button
                variant="primary"
                icon={<Send size={16} />}
                onClick={handleGoToPengajuanBundle}
              >
                Pengajuan Pencairan Dana
              </Button>
            )}
          </div>
        }
      />

      <DataTable
        columns={columns}
        data={kontrakList}
        isLoading={loading}
        meta={meta}
        onPageChange={(newPage) => setPage(newPage)}
        onLimitChange={(newLimit) => {
          setLimit(newLimit);
          setPage(1);
        }}
        emptyMessage="Belum ada data kontrak proposal pada filter ini."
      />

      <Drawer
        open={showFilter}
        onClose={() => setShowFilter(false)}
        title="Filter Pencairan Dana"
        footer={
          <div className="flex justify-between gap-3">
            <Button variant="outline" icon={<RotateCcw size={16} />} onClick={handleResetFilter}>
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
            label="Cari Proposal / No. Kontrak / Ketua"
            placeholder="Ketik judul, kode, nomor kontrak, atau nama ketua..."
            value={draft.search}
            onChange={(e) => setDraft((prev) => ({ ...prev, search: e.target.value }))}
          />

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
            label="Termin Pencairan"
            value={draft.termin_ke}
            onChange={(val) => setDraft((prev) => ({ ...prev, termin_ke: val }))}
            options={TERMIN_OPTIONS}
          />

          <Select
            label="Status Pencairan"
            value={draft.status_pencairan}
            onChange={(val) => setDraft((prev) => ({ ...prev, status_pencairan: val }))}
            options={STATUS_PENCAIRAN_OPTIONS}
          />

          <hr className="border-t border-slate-200 my-2" />

          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Urut Berdasarkan"
              value={draft.sort_by}
              onChange={(val) => setDraft((prev) => ({ ...prev, sort_by: val }))}
              options={[
                { value: 'created_at', label: 'Tanggal Kontrak' },
                { value: 'nomor_kontrak', label: 'Nomor SPK' },
                { value: 'dana_disetujui', label: 'Dana Disetujui' },
                { value: 'id', label: 'ID Kontrak' },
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

      <BuktiPembayaranPreviewModal target={previewBukti} onClose={() => setPreviewBukti(null)} />
    </div>
  );
}
