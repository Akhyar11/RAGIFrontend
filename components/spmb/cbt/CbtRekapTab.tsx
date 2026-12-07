'use client';

import { useCallback, useEffect, useState } from 'react';
import { AsyncSelect } from '@/components/ui/AsyncSelect';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { DataTable, type ColumnDef } from '@/components/ui/DataTable';
import { Drawer } from '@/components/ui/Drawer';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { SORT_ORDER_OPTIONS } from '@/lib/constants';
import { downloadBlobFile } from '@/lib/download';
import { getApiErrorMessage } from '@/lib/utils';
import { spmbService } from '@/services/spmb.service';
import { spmbCbtService } from '@/services/spmbCbt.service';
import type { PaginationMeta } from '@/types/api.types';
import {
  CBT_REKOMENDASI_LABEL,
  CBT_REKOMENDASI_OPTIONS,
  type SpmbCbtAttempt,
  type SpmbCbtAttemptEvaluasi,
  type SpmbCbtJawabanEvaluasi,
  type SpmbCbtRekapSummary,
} from '@/types/spmb-cbt.types';
import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  FileDown,
  Filter,
  RotateCcw,
  Save,
  Users,
} from 'lucide-react';
import toast from 'react-hot-toast';

const STATUS_ATTEMPT_OPTIONS = [
  { value: '', label: 'Semua Status Attempt' },
  { value: 'selesai', label: 'Selesai' },
  { value: 'kadaluarsa', label: 'Waktu Habis (Kadaluarsa)' },
  { value: 'berlangsung', label: 'Sedang Berlangsung' },
];

const SORT_BY_OPTIONS = [
  { value: 'id', label: 'Terbaru' },
  { value: 'nilai_akhir', label: 'Nilai Akhir' },
  { value: 'submitted_at', label: 'Waktu Submit' },
  { value: 'rekomendasi_hasil', label: 'Rekomendasi' },
];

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
}: {
  canManage: boolean;
  canReview: boolean;
}) {
  const [rows, setRows] = useState<SpmbCbtAttempt[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [summary, setSummary] = useState<SpmbCbtRekapSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(15);
  const [ujianId, setUjianId] = useState('');
  const [gelombangId, setGelombangId] = useState('');
  const [jalurId, setJalurId] = useState('');
  const [prodiId, setProdiId] = useState('');
  const [rekomendasiFilter, setRekomendasiFilter] = useState('');
  const [statusAttemptFilter, setStatusAttemptFilter] = useState('');
  const [sortBy, setSortBy] = useState('id');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [draftUjian, setDraftUjian] = useState('');
  const [draftGelombang, setDraftGelombang] = useState('');
  const [draftJalur, setDraftJalur] = useState('');
  const [draftProdi, setDraftProdi] = useState('');
  const [draftRekomendasi, setDraftRekomendasi] = useState('');
  const [draftStatusAttempt, setDraftStatusAttempt] = useState('');
  const [draftSortBy, setDraftSortBy] = useState('id');
  const [draftSortOrder, setDraftSortOrder] = useState<'asc' | 'desc'>('desc');

  // Evaluasi Modal
  const [evalModalOpen, setEvalModalOpen] = useState(false);
  const [evalLoading, setEvalLoading] = useState(false);
  const [evalAttempt, setEvalAttempt] = useState<SpmbCbtAttemptEvaluasi | null>(null);
  const [koreksiDraft, setKoreksiDraft] = useState<
    Record<number, { skor_diperoleh: string; catatan_koreksi: string }>
  >({});
  const [rekomendasiOverride, setRekomendasiOverride] = useState('');
  const [catatanPanitia, setCatatanPanitia] = useState('');
  const [savingEval, setSavingEval] = useState(false);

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

  const fetchRekap = useCallback(async () => {
    try {
      setLoading(true);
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
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat rekap hasil ujian CBT.'));
    } finally {
      setLoading(false);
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
    void Promise.resolve().then(fetchRekap);
  }, [fetchRekap]);

  const activeFilterCount =
    (ujianId ? 1 : 0) +
    (gelombangId ? 1 : 0) +
    (jalurId ? 1 : 0) +
    (prodiId ? 1 : 0) +
    (rekomendasiFilter ? 1 : 0) +
    (statusAttemptFilter ? 1 : 0);

  const openFilterDrawer = () => {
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
    setUjianId('');
    setGelombangId('');
    setJalurId('');
    setProdiId('');
    setRekomendasiFilter('');
    setStatusAttemptFilter('');
    setSortBy('id');
    setSortOrder('desc');
    setDraftUjian('');
    setDraftGelombang('');
    setDraftJalur('');
    setDraftProdi('');
    setDraftRekomendasi('');
    setDraftStatusAttempt('');
    setDraftSortBy('id');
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

  const openEvaluasiModal = async (attemptId: number) => {
    try {
      setEvalModalOpen(true);
      setEvalLoading(true);
      const res = await spmbCbtService.getAttemptDetailPanitia(attemptId);
      const detail = res?.data;
      setEvalAttempt(detail || null);
      setRekomendasiOverride(detail?.rekomendasi_hasil || '');
      setCatatanPanitia(detail?.catatan_panitia || '');

      const map: Record<number, { skor_diperoleh: string; catatan_koreksi: string }> = {};
      if (Array.isArray(detail?.jawaban)) {
        detail.jawaban.forEach((j: SpmbCbtJawabanEvaluasi) => {
          map[j.id] = {
            skor_diperoleh:
              j.skor_diperoleh !== null && j.skor_diperoleh !== undefined
                ? String(j.skor_diperoleh)
                : '0',
            catatan_koreksi: j.catatan_koreksi || '',
          };
        });
      }
      setKoreksiDraft(map);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat detail jawaban peserta.'));
      setEvalModalOpen(false);
    } finally {
      setEvalLoading(false);
    }
  };

  const handleSaveEvaluasi = async () => {
    if (!evalAttempt?.id) return;
    try {
      setSavingEval(true);
      const koreksi = Object.entries(koreksiDraft).map(([jawabanId, val]) => ({
        jawaban_id: Number(jawabanId),
        skor_diperoleh: Number(val.skor_diperoleh) || 0,
        catatan_koreksi: val.catatan_koreksi || null,
      }));

      await spmbCbtService.saveEvaluasiAttempt(evalAttempt.id, {
        koreksi,
        rekomendasi_hasil: rekomendasiOverride || null,
        catatan_panitia: catatanPanitia || null,
      });
      toast.success('Evaluasi dan rekomendasi hasil CBT berhasil disimpan.');
      setEvalModalOpen(false);
      await fetchRekap();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal menyimpan evaluasi hasil CBT.'));
    } finally {
      setSavingEval(false);
    }
  };

  const columns: ColumnDef<SpmbCbtAttempt>[] = [
    {
      key: 'pendaftaran',
      label: 'CALON MAHASISWA',
      render: (row) => (
        <div className="space-y-0.5">
          <div className="font-mono text-xs text-slate-500">
            {row.pendaftaran?.no_pendaftaran || '-'}
          </div>
          <div className="font-semibold text-slate-900">
            {row.pendaftaran?.nama_lengkap || '-'}
          </div>
          <div className="text-xs text-slate-500">{row.pendaftaran?.asal_sekolah || '-'}</div>
        </div>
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
          <div className="text-base font-bold text-slate-900">
            {row.nilai_akhir !== null && row.nilai_akhir !== undefined ? row.nilai_akhir : '-'}
          </div>
          <div className="text-xs text-slate-500">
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
          <span className="text-xs text-slate-400">-</span>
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
              <Button variant="outline" size="sm" onClick={() => openEvaluasiModal(row.id)}>
                <ClipboardCheck className="mr-1.5 h-3.5 w-3.5" />
                {canManage ? 'Evaluasi' : 'Detail'}
              </Button>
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

      {/* Toolbar & DataTable */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="w-full sm:max-w-xs">
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari nama, no. pendaftaran, atau sekolah..."
          />
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            style={{ borderColor: 'var(--module-primary)', color: 'var(--module-primary)' }}
            onClick={openFilterDrawer}
          >
            <Filter className="mr-1.5 h-4 w-4" />
            Filter
            {activeFilterCount > 0 && (
              <span className="ml-1.5 rounded-full bg-slate-200 px-1.5 py-0.5 text-xs font-semibold text-slate-800">
                {activeFilterCount}
              </span>
            )}
          </Button>
          <Button size="sm" variant="outline" onClick={handleExport} disabled={exporting}>
            <FileDown className="mr-1.5 h-4 w-4" />
            {exporting ? 'Mengekspor...' : 'Ekspor Excel'}
          </Button>
        </div>
      </div>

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
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Periode Ujian CBT
            </label>
            <AsyncSelect
              value={draftUjian}
              onChange={(v) => setDraftUjian(extractVal(v))}
              loadOptions={loadUjianOptions}
              placeholder="Semua periode ujian CBT..."
              isClearable
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Gelombang
            </label>
            <AsyncSelect
              value={draftGelombang}
              onChange={(v) => setDraftGelombang(extractVal(v))}
              loadOptions={loadGelombangOptions}
              placeholder="Semua gelombang..."
              isClearable
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Jalur Masuk
            </label>
            <AsyncSelect
              value={draftJalur}
              onChange={(v) => setDraftJalur(extractVal(v))}
              loadOptions={loadJalurOptions}
              placeholder="Semua jalur masuk..."
              isClearable
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Program Studi
            </label>
            <AsyncSelect
              value={draftProdi}
              onChange={(v) => setDraftProdi(extractVal(v))}
              loadOptions={loadProdiOptions}
              placeholder="Semua program studi..."
              isClearable
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Rekomendasi Kelayakan
            </label>
            <Select
              value={draftRekomendasi}
              onChange={(e) => setDraftRekomendasi(e.target.value)}
              options={[{ value: '', label: 'Semua Rekomendasi' }, ...CBT_REKOMENDASI_OPTIONS]}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Status Attempt
            </label>
            <Select
              value={draftStatusAttempt}
              onChange={(e) => setDraftStatusAttempt(e.target.value)}
              options={STATUS_ATTEMPT_OPTIONS}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Urutkan
              </label>
              <Select
                value={draftSortBy}
                onChange={(e) => setDraftSortBy(e.target.value)}
                options={SORT_BY_OPTIONS}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Arah
              </label>
              <Select
                value={draftSortOrder}
                onChange={(e) => setDraftSortOrder(e.target.value === 'asc' ? 'asc' : 'desc')}
                options={SORT_ORDER_OPTIONS}
              />
            </div>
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

      {/* Modal Evaluasi & Koreksi Manual */}
      <Modal
        isOpen={evalModalOpen}
        onClose={() => setEvalModalOpen(false)}
        title="Evaluasi & Koreksi Hasil CBT Peserta"
        size="xl"
      >
        {evalLoading ? (
          <div className="py-10 text-center text-sm text-slate-500">
            Memuat detail jawaban peserta...
          </div>
        ) : evalAttempt ? (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs sm:grid-cols-3">
              <div>
                <div className="text-slate-500">Peserta</div>
                <div className="font-semibold text-slate-900">
                  {evalAttempt.pendaftaran?.no_pendaftaran} — {evalAttempt.pendaftaran?.nama_lengkap}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Periode CBT</div>
                <div className="font-semibold text-slate-900">{evalAttempt.ujian?.judul}</div>
              </div>
              <div>
                <div className="text-slate-500">Nilai Akhir Saat Ini</div>
                <div className="text-base font-bold text-slate-900">
                  {evalAttempt.nilai_akhir ?? '-'}
                </div>
              </div>
            </div>

            <div className="max-h-80 space-y-3 overflow-y-auto pr-1">
              {(evalAttempt.jawaban || []).map((j: SpmbCbtJawabanEvaluasi, idx: number) => {
                const soal = j.soal;
                const draft = koreksiDraft[j.id] || {
                  skor_diperoleh: String(j.skor_diperoleh ?? 0),
                  catatan_koreksi: j.catatan_koreksi || '',
                };
                return (
                  <div key={j.id} className="space-y-2 rounded-lg border border-slate-200 p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-800">
                        #{idx + 1} • {soal?.kategori?.nama || 'Umum'} ({soal?.tipe_soal})
                      </span>
                      <Badge variant={j.is_benar ? 'green' : j.is_benar === false ? 'red' : 'yellow'}>
                        {j.is_benar ? 'Benar' : j.is_benar === false ? 'Salah' : 'Perlu Koreksi'}
                      </Badge>
                    </div>
                    <p className="font-medium text-slate-900 whitespace-pre-wrap">
                      {soal?.pertanyaan}
                    </p>
                    <div className="rounded bg-slate-50 p-2 text-slate-700">
                      <span className="font-semibold">Jawaban Peserta:</span>{' '}
                      {j.opsi_dipilih?.teks || j.jawaban_teks || '(Tidak dijawab)'}
                    </div>
                    {canManage && (
                      <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-3">
                        <div>
                          <label className="mb-0.5 block text-2xs font-semibold text-slate-600">
                            Skor Diperoleh
                          </label>
                          <Input
                            type="number"
                            step="0.01"
                            min={0}
                            max={100}
                            value={draft.skor_diperoleh}
                            onChange={(e) =>
                              setKoreksiDraft((prev) => ({
                                ...prev,
                                [j.id]: { ...draft, skor_diperoleh: e.target.value },
                              }))
                            }
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="mb-0.5 block text-2xs font-semibold text-slate-600">
                            Catatan Koreksi
                          </label>
                          <Input
                            value={draft.catatan_koreksi}
                            onChange={(e) =>
                              setKoreksiDraft((prev) => ({
                                ...prev,
                                [j.id]: { ...draft, catatan_koreksi: e.target.value },
                              }))
                            }
                            placeholder="Opsional..."
                          />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-1 gap-4 border-t border-slate-200 pt-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Rekomendasi Kelayakan / Pengelompokan
                </label>
                <Select
                  disabled={!canManage}
                  value={rekomendasiOverride}
                  onChange={(e) => setRekomendasiOverride(e.target.value)}
                  options={CBT_REKOMENDASI_OPTIONS}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Catatan Panitia PMB
                </label>
                <Textarea
                  disabled={!canManage}
                  rows={2}
                  value={catatanPanitia}
                  onChange={(e) => setCatatanPanitia(e.target.value)}
                  placeholder="Catatan rekomendasi beasiswa / matrikulasi..."
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
              <Button variant="outline" onClick={() => setEvalModalOpen(false)}>
                Tutup
              </Button>
              {canManage && (
                <Button onClick={handleSaveEvaluasi} disabled={savingEval}>
                  <Save className="mr-1.5 h-4 w-4" />
                  {savingEval ? 'Menyimpan...' : 'Simpan Evaluasi'}
                </Button>
              )}
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
