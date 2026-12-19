'use client';

import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { AsyncSelect } from '@/components/ui/AsyncSelect';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { DataTable, type ColumnDef } from '@/components/ui/DataTable';
import { Drawer } from '@/components/ui/Drawer';
import { DropdownMenu } from '@/components/ui/DropdownMenu';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { SORT_ORDER_OPTIONS } from '@/lib/constants';
import { downloadBlobFile } from '@/lib/download';
import { getApiErrorMessage } from '@/lib/utils';
import { spmbService } from '@/services/spmb.service';
import { spmbCbtService } from '@/services/spmbCbt.service';
import { useRealtimeCbtRekap } from './useRealtimeCbtRekap';
import type { PaginationMeta } from '@/types/api.types';
import {
  CBT_REKOMENDASI_LABEL,
  CBT_REKOMENDASI_OPTIONS,
  CBT_REKAP_SORT_BY_OPTIONS,
  CBT_STATUS_ATTEMPT_OPTIONS,
  type SpmbCbtAttempt,
  type SpmbCbtRekapSummary,
} from '@/types/spmb-cbt.types';
import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  FileDown,
  Radio,
  Filter,
  RotateCcw,
  Users,
} from 'lucide-react';
import toast from 'react-hot-toast';

function extractVal(val: unknown): string {
  if (val === null || val === undefined || val === '') return '';
  if (typeof val === 'object' && val !== null && 'value' in (val as Record<string, unknown>)) {
    const v = (val as { value: unknown }).value;
    return v === null || v === undefined ? '' : String(v);
  }
  return String(val);
}

function rekomendasiBadgeVariant(rek?: string | null): 'green' | 'blue' | 'yellow' | 'gray' {
  if (rek === 'layak_beasiswa') return 'green';
  if (rek === 'memenuhi_standar') return 'blue';
  if (rek === 'perlu_matrikulasi') return 'yellow';
  return 'gray';
}

export default function CbtRekapTab({
  canManage,
  canReview,
  actionSlot,
}: {
  canManage: boolean;
  canReview: boolean;
  actionSlot: HTMLElement | null;
}) {
  const router = useRouter();
  const [rows, setRows] = useState<SpmbCbtAttempt[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [summary, setSummary] = useState<SpmbCbtRekapSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const [search, setSearch] = useState('');
  const [draftSearch, setDraftSearch] = useState('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(15);
  const [ujianId, setUjianId] = useState('');
  const [gelombangId, setGelombangId] = useState('');
  const [jalurId, setJalurId] = useState('');
  const [prodiId, setProdiId] = useState('');
  const [rekomendasiFilter, setRekomendasiFilter] = useState('');
  const [statusAttemptFilter, setStatusAttemptFilter] = useState('');
  const [realtime, setRealtime] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [sortBy, setSortBy] = useState('submitted_at');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [draftUjian, setDraftUjian] = useState('');
  const [draftGelombang, setDraftGelombang] = useState('');
  const [draftJalur, setDraftJalur] = useState('');
  const [draftProdi, setDraftProdi] = useState('');
  const [draftRekomendasi, setDraftRekomendasi] = useState('');
  const [draftStatusAttempt, setDraftStatusAttempt] = useState('');
  const [draftSortBy, setDraftSortBy] = useState('submitted_at');
  const [draftSortOrder, setDraftSortOrder] = useState<'asc' | 'desc'>('desc');

  const loadUjianOptions = useCallback(async (q: string) => {
    const res = await spmbCbtService.getUjianList({ search: q, per_page: 50 });
    const list = Array.isArray(res?.data) ? res.data : [];
    return list.map((u) => ({ value: String(u.id), label: `${u.kode_ujian} — ${u.judul}` }));
  }, []);

  const loadGelombangOptions = useCallback(async (q: string) => {
    const res = await spmbService.getGelombang({ nama: q, per_page: 30 });
    const list = Array.isArray(res?.data) ? res.data : [];
    return list.map((r: { id: number; nama: string }) => ({ value: String(r.id), label: r.nama }));
  }, []);

  const loadJalurOptions = useCallback(async (q: string) => {
    const res = await spmbService.getJalurMasuk({ name: q, limit: 30 });
    const list = Array.isArray(res?.data) ? res.data : [];
    return list.map((r: { id: number; kode?: string; nama: string }) => ({
      value: String(r.id),
      label: r.kode ? `${r.kode} — ${r.nama}` : r.nama,
    }));
  }, []);

  const loadProdiOptions = useCallback(async (q: string) => {
    const res = await spmbService.getProgramStudi({ search: q, limit: 30 });
    const list = Array.isArray(res?.data) ? res.data : [];
    return list.map((r: { id: number; kode_prodi?: string; nama: string }) => ({
      value: String(r.id),
      label: r.kode_prodi ? `${r.kode_prodi} — ${r.nama}` : r.nama,
    }));
  }, []);

  const fetchRekap = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const res = (await spmbCbtService.getRekapHasil({
        page,
        per_page: perPage,
        search: search || undefined,
        cbt_ujian_id: ujianId || undefined,
        gelombang_id: gelombangId || undefined,
        jalur_masuk_id: jalurId || undefined,
        program_studi_id: prodiId || undefined,
        rekomendasi_hasil: rekomendasiFilter || undefined,
        status_attempt: statusAttemptFilter || undefined,
        sort_by: sortBy,
        sort_order: sortOrder,
      }));
      setRows(Array.isArray(res?.data) ? res.data : []);
      setMeta((res?.meta as PaginationMeta) || null);
      setSummary(res?.summary || null);
      setLastUpdated(new Date());
    } catch (err) {
      // Pembaruan otomatis yang gagal tidak mengganggu pengguna; data terakhir tetap tampil.
      if (!silent) toast.error(getApiErrorMessage(err, 'Gagal memuat rekap hasil ujian CBT.'));
    } finally {
      if (!silent) setLoading(false);
    }
  }, [
    page,
    perPage,
    search,
    ujianId,
    gelombangId,
    jalurId,
    prodiId,
    rekomendasiFilter,
    statusAttemptFilter,
    sortBy,
    sortOrder,
  ]);

  useEffect(() => {
    void Promise.resolve().then(() => fetchRekap());
  }, [fetchRekap]);

  // Real-time lewat WebSocket: server menyiarkan sinyal saat attempt berubah, lalu rekap dimuat ulang diam-diam.
  const statusRealtime = useRealtimeCbtRekap(realtime, () => void fetchRekap(true));

  const openFilterDrawer = () => {
    setDraftSearch(search);
    setDraftUjian(ujianId);
    setDraftGelombang(gelombangId);
    setDraftJalur(jalurId);
    setDraftProdi(prodiId);
    setDraftRekomendasi(rekomendasiFilter);
    setDraftStatusAttempt(statusAttemptFilter);
    setDraftSortBy(sortBy);
    setDraftSortOrder(sortOrder);
    setIsDrawerOpen(true);
  };

  const applyDrawerFilters = () => {
    setSearch(draftSearch);
    setUjianId(draftUjian);
    setGelombangId(draftGelombang);
    setJalurId(draftJalur);
    setProdiId(draftProdi);
    setRekomendasiFilter(draftRekomendasi);
    setStatusAttemptFilter(draftStatusAttempt);
    setSortBy(draftSortBy);
    setSortOrder(draftSortOrder);
    setPage(1);
    setIsDrawerOpen(false);
  };

  const resetAllFilters = () => {
    setSearch('');
    setDraftSearch('');
    setUjianId('');
    setGelombangId('');
    setJalurId('');
    setProdiId('');
    setRekomendasiFilter('');
    setStatusAttemptFilter('');
    setSortBy('submitted_at');
    setSortOrder('desc');
    setDraftUjian('');
    setDraftGelombang('');
    setDraftJalur('');
    setDraftProdi('');
    setDraftRekomendasi('');
    setDraftStatusAttempt('');
    setDraftSortBy('submitted_at');
    setDraftSortOrder('desc');
    setPage(1);
    setIsDrawerOpen(false);
  };

  const handleExport = async () => {
    try {
      setExporting(true);
      const blob = await spmbCbtService.exportRekapBlob({
        search: search || undefined,
        cbt_ujian_id: ujianId || undefined,
        gelombang_id: gelombangId || undefined,
        jalur_masuk_id: jalurId || undefined,
        program_studi_id: prodiId || undefined,
        rekomendasi_hasil: rekomendasiFilter || undefined,
        status_attempt: statusAttemptFilter || undefined,
        format: 'xlsx',
      });
      downloadBlobFile(blob, `rekap-cbt-spmb-${new Date().toISOString().slice(0, 10)}.xlsx`);
      toast.success('Rekap hasil CBT berhasil diunduh.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal mengekspor rekap hasil CBT.'));
    } finally {
      setExporting(false);
    }
  };

  const columns: ColumnDef<SpmbCbtAttempt>[] = [
    {
      key: 'pendaftaran',
      label: 'CALON MAHASISWA',
      render: (row) => (
        <div className="space-y-0.5">
          <div className="font-mono text-2xs text-slate-500">
            {row.pendaftaran?.no_pendaftaran || '-'}
          </div>
          <div className="text-xs font-semibold text-slate-900">
            {row.pendaftaran?.nama_lengkap || '-'}
          </div>
          <div className="text-2xs text-slate-500">{row.pendaftaran?.asal_sekolah || '-'}</div>
        </div>
      ),
    },
    {
      key: 'jalur_penerimaan',
      label: 'JALUR PENERIMAAN',
      render: (row) => (
        <span className="text-xs font-semibold text-slate-800">
          {row.pendaftaran?.jalur_masuk?.nama || '-'}
        </span>
      ),
    },
    {
      key: 'ujian',
      label: 'PERIODE & PRODI',
      render: (row) => (
        <div className="space-y-0.5 text-xs">
          <div className="font-semibold text-slate-800">{row.ujian?.judul || '-'}</div>
          <div className="text-slate-600">{row.pendaftaran?.program_studi?.nama || '-'}</div>
          <div className="text-slate-400">
            {row.pendaftaran?.gelombang_penerimaan?.nama || '-'}
          </div>
        </div>
      ),
    },
    {
      key: 'nilai_akhir',
      label: 'NILAI AKHIR',
      align: 'center',
      render: (row) => (
        <div className="space-y-0.5">
          <div className="text-xs font-bold text-slate-900">
            {row.nilai_akhir !== null && row.nilai_akhir !== undefined ? row.nilai_akhir : '-'}
          </div>
          <div className="text-2xs text-slate-500">
            {row.jumlah_benar}B / {row.jumlah_salah}S
          </div>
        </div>
      ),
    },
    {
      key: 'kategori',
      label: 'SKOR PER KATEGORI',
      render: (row) =>
        Array.isArray(row.skor_per_kategori) && row.skor_per_kategori.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {row.skor_per_kategori.map((k, idx) => (
              <span
                key={idx}
                className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-700"
              >
                {k.kategori_nama}: <strong>{k.persentase}%</strong>
              </span>
            ))}
          </div>
        ) : (
          <span className="text-2xs text-slate-400">-</span>
        ),
    },
    {
      key: 'rekomendasi_hasil',
      label: 'REKOMENDASI',
      align: 'center',
      render: (row) => (
        <div className="space-y-1">
          <Badge variant={rekomendasiBadgeVariant(row.rekomendasi_hasil)}>
            {row.rekomendasi_hasil
              ? CBT_REKOMENDASI_LABEL[row.rekomendasi_hasil] || row.rekomendasi_hasil
              : row.status}
          </Badge>
          {row.butuh_penilaian_manual && (
            <div className="text-2xs font-medium text-amber-700">Perlu Koreksi Uraian</div>
          )}
        </div>
      ),
    },
    ...(canReview
      ? [
          {
            key: 'aksi',
            label: 'AKSI',
            align: 'right' as const,
            render: (row: SpmbCbtAttempt) => (
              <DropdownMenu
                items={[
                  {
                    label: canManage ? 'Evaluasi' : 'Detail',
                    icon: <ClipboardCheck size={15} />,
                    onClick: () => router.push(`/spmb/cbt/kelola/rekap/${row.id}`),
                  },
                ]}
              />
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-5">
      {/* Statistik Ringkas Periode */}
      {summary && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          <Card className="p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <Users className="h-4 w-4" />
              <span>Total Peserta Ujian</span>
            </div>
            <div className="mt-1 text-2xl font-bold text-slate-900">{summary.total_attempt}</div>
            <div className="text-xs text-slate-500">{summary.total_selesai} selesai</div>
          </Card>
          <Card className="p-4">
            <div className="text-xs font-medium text-slate-500">Rata-rata / Rentang Nilai</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">
              {summary.rata_rata_nilai ?? '-'}
            </div>
            <div className="text-xs text-slate-500">
              Min {summary.nilai_terendah ?? '-'} • Maks {summary.nilai_tertinggi ?? '-'}
            </div>
          </Card>
          <Card className="p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-emerald-700">
              <Award className="h-4 w-4" />
              <span>Layak Beasiswa</span>
            </div>
            <div className="mt-1 text-2xl font-bold text-emerald-700">
              {summary.distribusi_rekomendasi?.layak_beasiswa ?? 0}
            </div>
            <div className="text-xs text-slate-500">Calon prioritas</div>
          </Card>
          <Card className="p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-blue-700">
              <CheckCircle2 className="h-4 w-4" />
              <span>Memenuhi Standar</span>
            </div>
            <div className="mt-1 text-2xl font-bold text-blue-700">
              {summary.distribusi_rekomendasi?.memenuhi_standar ?? 0}
            </div>
            <div className="text-xs text-slate-500">Reguler</div>
          </Card>
          <Card className="p-4">
            <div className="text-xs font-medium text-amber-700">Matrikulasi / Evaluasi</div>
            <div className="mt-1 text-2xl font-bold text-amber-700">
              {(summary.distribusi_rekomendasi?.perlu_matrikulasi ?? 0) +
                (summary.distribusi_rekomendasi?.menunggu_evaluasi ?? 0)}
            </div>
            <div className="text-xs text-slate-500">
              {summary.menunggu_evaluasi} menunggu koreksi
            </div>
          </Card>
        </div>
      )}

      {/* Rata-rata per Kategori */}
      {summary && summary.ringkasan_kategori.length > 0 && (
        <Card className="p-4">
          <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-600">
            Rata-rata Penguasaan per Kategori Soal (Filter Aktif)
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {summary.ringkasan_kategori.map((kat, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
              >
                <span className="font-medium text-slate-700">{kat.kategori_nama}</span>
                <span className="font-bold text-slate-900">{kat.rata_rata_persentase}%</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {actionSlot &&
        createPortal(
          <>
          <Button
            variant="outline"
            icon={<Radio size={16} />}
            onClick={() => setRealtime((v) => !v)}
            aria-pressed={realtime}
            title={lastUpdated ? `Diperbarui ${lastUpdated.toLocaleTimeString('id-ID')}` : undefined}
          >
            {!realtime
              ? 'Real-time: Mati'
              : statusRealtime === 'tersambung'
                ? 'Real-time: Tersambung'
                : statusRealtime === 'tidak_tersedia'
                  ? 'Real-time: Tidak tersedia'
                  : statusRealtime === 'terputus'
                    ? 'Real-time: Terputus'
                    : 'Real-time: Menyambung...'}
          </Button>
          <Button variant="outline" icon={<FileDown size={16} />} onClick={handleExport} disabled={exporting}>
            {exporting ? 'Mengekspor...' : 'Ekspor Excel'}
          </Button>
          <Button
            variant="outline"
            icon={<Filter size={16} />}
            style={{ borderColor: 'var(--module-primary)', color: 'var(--module-primary)' }}
            onClick={openFilterDrawer}
          >
            Filter
          </Button>
          </>,
          actionSlot
        )}

      <DataTable
        data={rows}
        columns={columns}
        isLoading={loading}
        meta={meta ?? undefined}
        onPageChange={(p) => setPage(p)}
        onLimitChange={(n) => {
          setPerPage(n);
          setPage(1);
        }}
        emptyMessage="Belum ada data hasil ujian CBT yang sesuai dengan filter periode saat ini."
      />

      {/* Drawer Filter */}
      <Drawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        title="Filter Rekap Hasil CBT"
      >
        <div className="space-y-4">
          <Input
            label="Pencarian"
            placeholder="Nama, no. pendaftaran, atau sekolah..."
            value={draftSearch}
            onChange={(e) => setDraftSearch(e.target.value)}
          />
          <AsyncSelect
 label="Periode Ujian CBT"
              value={draftUjian}
              onChange={(v) => setDraftUjian(extractVal(v))}
              loadOptions={loadUjianOptions}
              placeholder="Semua periode ujian CBT..."
              isClearable
            />
          <AsyncSelect
 label="Gelombang"
              value={draftGelombang}
              onChange={(v) => setDraftGelombang(extractVal(v))}
              loadOptions={loadGelombangOptions}
              placeholder="Semua gelombang..."
              isClearable
            />
          <AsyncSelect
 label="Jalur Penerimaan"
              value={draftJalur}
              onChange={(v) => setDraftJalur(extractVal(v))}
              loadOptions={loadJalurOptions}
              placeholder="Semua jalur penerimaan..."
              isClearable
            />
          <AsyncSelect
 label="Program Studi"
              value={draftProdi}
              onChange={(v) => setDraftProdi(extractVal(v))}
              loadOptions={loadProdiOptions}
              placeholder="Semua program studi..."
              isClearable
            />
          <Select
 label="Rekomendasi Kelayakan"
              value={draftRekomendasi}
              onChange={(v) => setDraftRekomendasi(String(v))}
              options={[{ value: '', label: 'Semua Rekomendasi' }, ...CBT_REKOMENDASI_OPTIONS]}
            />
          <Select
 label="Status Attempt"
              value={draftStatusAttempt}
              onChange={(v) => setDraftStatusAttempt(String(v))}
              options={CBT_STATUS_ATTEMPT_OPTIONS}
            />
          <div className="grid grid-cols-2 gap-3">
            <Select
 label="Urutkan"
                value={draftSortBy}
                onChange={(v) => setDraftSortBy(String(v))}
                options={CBT_REKAP_SORT_BY_OPTIONS}
              />
            <Select
 label="Arah"
                value={draftSortOrder}
                onChange={(v) => setDraftSortOrder(v === 'asc' ? 'asc' : 'desc')}
                options={SORT_ORDER_OPTIONS}
              />
          </div>

          <div className="flex items-center justify-between border-t border-slate-200 pt-4">
            <Button variant="outline" size="sm" onClick={resetAllFilters}>
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
              Reset Filter
            </Button>
            <Button size="sm" onClick={applyDrawerFilters}>
              Terapkan Filter
            </Button>
          </div>
        </div>
      </Drawer>

    </div>
  );
}
