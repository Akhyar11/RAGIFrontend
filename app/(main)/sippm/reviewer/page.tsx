'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  CheckCircle2,
  Eye,
  Filter,
  SlidersHorizontal,
  ShieldAlert,
  Building2,
  Award,
  FileText,
  Clock,
  AlertCircle,
  FileSpreadsheet,
  RotateCcw,
  Globe,
  UserPlus,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { PageHeader } from '@/components/layout/PageHeader';
import { DataTable, type ColumnDef } from '@/components/ui/DataTable';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { AsyncSelect } from '@/components/ui/AsyncSelect';
import { Textarea } from '@/components/ui/Textarea';
import { Modal } from '@/components/ui/Modal';
import { Drawer } from '@/components/ui/Drawer';
import { DropdownMenu, type DropdownMenuItem } from '@/components/ui/DropdownMenu';
import { sippmService } from '@/services/sippm.service';
import { fetchAllPaginated, exportSippmExcel } from '@/lib/sippm/export';
import { KELOMPOK_ILMU_OPTIONS } from '@/lib/sippm/constants';
import type { ProposalKegiatan, RubrikIndikator, SippmReviewerEksternalItem } from '@/types/sippm.types';
import type { PaginationMeta } from '@/types/api.types';
import { useAuth } from '@/hooks/useAuth';

type ReviewerStageTab = 'tahap1' | 'tahap2' | 'tahap3' | 'revisi' | 'final';

const plotSchema = z.object({
  kelompok_ilmu: z.enum(['sains', 'soshum'], {
    message: 'Kelompok ilmu proposal wajib dipilih',
  }),
  reviewer_eksternal_id: z.string().min(1, 'Reviewer Eksternal wajib dipilih'),
});

type PlotFormValues = z.infer<typeof plotSchema>;

interface FilterDraft {
  search: string;
  jenis_kegiatan: string;
  kelompok_ilmu: string;
  periode_id: string;
  periode_label: string;
  skema_id: string;
  skema_label: string;
  program_studi_id: string;
  program_studi_label: string;
  sort_by: string;
  sort_dir: string;
}

const DEFAULT_FILTER: FilterDraft = {
  search: '',
  jenis_kegiatan: '',
  kelompok_ilmu: '',
  periode_id: '',
  periode_label: '',
  skema_id: '',
  skema_label: '',
  program_studi_id: '',
  program_studi_label: '',
  sort_by: 'created_at',
  sort_dir: 'desc',
};

function formatRupiah(nominal: number | string | undefined): string {
  const value = Number(nominal || 0);
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(value);
}

function getStatusBadge(status: string) {
  const s = (status || '').toLowerCase();
  if (s === 'disetujui_kaprodi') {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-2xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
        Lolos Tahap 1 (Prodi)
      </span>
    );
  }
  if (s === 'lolos_administrasi') {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-2xs font-bold bg-purple-50 text-purple-700 border border-purple-200">
        Lolos Adm. (Review Tahap 3)
      </span>
    );
  }
  if (['disetujui_admin', 'lolos', 'approved'].includes(s)) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-2xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
        Disetujui / Lolos
      </span>
    );
  }
  if (['revisi', 'revision'].includes(s)) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-2xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
        Perlu Revisi
      </span>
    );
  }
  if (['ditolak', 'rejected'].includes(s)) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-2xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
        Ditolak
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-2xs font-bold bg-sky-50 text-sky-700 border border-sky-200">
      Menunggu Evaluasi Prodi
    </span>
  );
}

const STAGE_1_PASSED_STATUSES = new Set<string>(['disetujui_kaprodi', 'lolos_administrasi', 'revisi']);
const TERMINAL_REVIEW_STATUSES = new Set<string>(['ditolak', 'rejected', 'lolos', 'disetujui_admin', 'approved']);
const PASSED_REVIEW_STATUSES = new Set<string>(['lolos', 'disetujui_admin', 'approved']);

const matchesEvalStageRubrik = (tipeReviewer: string, stage: 'tahap1' | 'admin' | 'eksternal'): boolean => {
  if (stage === 'tahap1') {
    return tipeReviewer !== 'admin' && tipeReviewer !== 'eksternal';
  }
  return tipeReviewer === stage;
};

export default function ReviewerEvaluationPage() {
  const router = useRouter();
  const { user, isAdmin, isSuperAdmin, isExternalSippmOnly, hasRole, hasPermission } = useAuth();

  const canRead =
    hasPermission('sippm.reviewer.read') ||
    hasPermission('sippm.reviewer.evaluate') ||
    hasPermission('sippm.proposal.finalize');

  const canEvaluate =
    hasPermission('sippm.reviewer.evaluate') || hasPermission('sippm.proposal.finalize');

  const isExternalOnlyAuth = isExternalSippmOnly;

  const isLppmAdmin =
    isSuperAdmin || isAdmin || hasPermission('sippm.proposal.finalize') || hasRole('admin_lppm');

  const [activeTab, setActiveTab] = useState<ReviewerStageTab>(
    isExternalOnlyAuth ? 'tahap3' : 'tahap1'
  );
  const [loading, setLoading] = useState(true);
  const [proposals, setProposals] = useState<ProposalKegiatan[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    current_page: 1,
    per_page: 15,
    total: 0,
    last_page: 1,
  });
  const [stageCounts, setStageCounts] = useState({
    tahap1: 0,
    tahap2: 0,
    tahap3: 0,
    revisi: 0,
    final: 0,
  });
  const [isProdiScoped, setIsProdiScoped] = useState(false);
  const [scopedProdis, setScopedProdis] = useState<
    Array<{ id: number; kode_prodi: string; nama: string; jenjang?: string }>
  >([]);
  const [isExternalReviewer, setIsExternalReviewer] = useState(isExternalOnlyAuth);
  const [externalProfile, setExternalProfile] = useState<SippmReviewerEksternalItem | null>(null);

  const [rubrikItems, setRubrikItems] = useState<RubrikIndikator[]>([]);

  // Filter Drawer state
  const [showFilter, setShowFilter] = useState(false);
  const [appliedFilter, setAppliedFilter] = useState<FilterDraft>(DEFAULT_FILTER);
  const [draftFilter, setDraftFilter] = useState<FilterDraft>(DEFAULT_FILTER);
  const [exporting, setExporting] = useState(false);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);

  // Evaluation Modal state
  const [evalModalOpen, setEvalModalOpen] = useState(false);
  const [selectedProposal, setSelectedProposal] = useState<ProposalKegiatan | null>(null);
  const [evalStage, setEvalStage] = useState<'tahap1' | 'admin' | 'eksternal'>('tahap1');
  const [scores, setScores] = useState<Record<number, number>>({});
  const [catatanEvaluasi, setCatatanEvaluasi] = useState('');
  const [keputusanOverride, setKeputusanOverride] = useState<string>('otomatis');
  const [evalKelompokIlmu, setEvalKelompokIlmu] = useState<'sains' | 'soshum'>('sains');
  const [evalExternalReviewerId, setEvalExternalReviewerId] = useState<string>('');
  const [penilaiNama, setPenilaiNama] = useState<string>('');
  const [submittingEval, setSubmittingEval] = useState(false);

  // Plotting Reviewer Eksternal Modal + Preview Modal (khusus reviewer eksternal terisolasi)
  const [plotModalProposal, setPlotModalProposal] = useState<ProposalKegiatan | null>(null);
  const [externalOptions, setExternalOptions] = useState<SippmReviewerEksternalItem[]>([]);
  const [submittingPlot, setSubmittingPlot] = useState(false);
  const [previewProposal, setPreviewProposal] = useState<ProposalKegiatan | null>(null);

  const {
    watch: watchPlot,
    setValue: setPlotValue,
    reset: resetPlot,
    handleSubmit: handleSubmitPlotForm,
    formState: { errors: plotErrors },
  } = useForm<PlotFormValues>({
    resolver: zodResolver(plotSchema),
    defaultValues: {
      kelompok_ilmu: 'sains',
      reviewer_eksternal_id: '',
    },
  });
  const plotKelompokIlmu = watchPlot('kelompok_ilmu');
  const plotReviewerId = watchPlot('reviewer_eksternal_id');

  const fetchProposals = useCallback(async () => {
    if (!canRead) return;
    try {
      setLoading(true);
      const res = await sippmService.getReviewerProposals({
        stage: activeTab,
        page,
        per_page: limit,
        search: appliedFilter.search || undefined,
        jenis_kegiatan: appliedFilter.jenis_kegiatan || undefined,
        kelompok_ilmu: appliedFilter.kelompok_ilmu || undefined,
        periode_id: appliedFilter.periode_id || undefined,
        skema_id: appliedFilter.skema_id || undefined,
        program_studi_id: appliedFilter.program_studi_id || undefined,
        sort_by: appliedFilter.sort_by,
        sort_dir: appliedFilter.sort_dir,
      });

      setProposals(Array.isArray(res.data) ? res.data : []);
      if (res.meta) setMeta(res.meta);
      if (res.stage_counts) {
        setStageCounts({
          tahap1: res.stage_counts.tahap1 ?? 0,
          tahap2: res.stage_counts.tahap2 ?? 0,
          tahap3: res.stage_counts.tahap3 ?? 0,
          revisi: res.stage_counts.revisi ?? 0,
          final: res.stage_counts.final ?? 0,
        });
      }
      setIsProdiScoped(Boolean(res.is_prodi_scoped));
      setScopedProdis(Array.isArray(res.scoped_prodis) ? res.scoped_prodis : []);
      if (typeof res.is_external_reviewer === 'boolean') {
        setIsExternalReviewer(res.is_external_reviewer);
        if (res.is_external_reviewer && (activeTab === 'tahap1' || activeTab === 'tahap2')) {
          setActiveTab('tahap3');
        }
      }
      if (res.external_reviewer) {
        setExternalProfile(res.external_reviewer);
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal memuat daftar proposal evaluasi');
      setProposals([]);
    } finally {
      setLoading(false);
    }
  }, [canRead, activeTab, page, limit, appliedFilter]);

  const fetchRubrik = useCallback(async () => {
    try {
      const res = await sippmService.indexRubrik({ per_page: 100, is_active: true });
      const rows = Array.isArray(res.data) ? res.data : [];
      setRubrikItems(rows.filter((r) => r.is_active !== false));
    } catch {
      // Optional rubrik fallback
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (appliedFilter.search !== draftFilter.search) {
        setAppliedFilter((prev) => ({ ...prev, search: draftFilter.search }));
        setPage(1);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [draftFilter.search, appliedFilter.search]);

  useEffect(() => {
    fetchProposals();
  }, [fetchProposals]);

  useEffect(() => {
    if (canRead) {
      fetchRubrik();
    }
  }, [canRead, fetchRubrik]);

  const loadProdiOptions = useCallback(async (inputValue: string) => {
    try {
      const res = await sippmService.getProgramStudiReference(inputValue || undefined);
      return (res.data || []).map((p: any) => ({
        value: p.id,
        label: `${p.kode_prodi ? `[${p.kode_prodi}] ` : ''}${p.jenjang ? `${p.jenjang} ` : ''}${p.nama}`,
      }));
    } catch {
      return [];
    }
  }, []);

  useEffect(() => {
    if (canRead && isLppmAdmin) {
      sippmService
        .getSippmReviewerEksternalOptions()
        .then((res) => setExternalOptions(Array.isArray(res?.data) ? res.data : []))
        .catch(() => setExternalOptions([]));
    }
  }, [canRead, isLppmAdmin]);

  const openEvalModal = (proposal: ProposalKegiatan) => {
    const stage: 'tahap1' | 'admin' | 'eksternal' =
      proposal.status === 'lolos_administrasi' ||
      (proposal.status === 'revisi' && proposal.revisi_dari_stage === 'eksternal')
        ? 'eksternal'
        : proposal.status === 'disetujui_kaprodi'
        ? 'admin'
        : 'tahap1';

    setSelectedProposal(proposal);
    setEvalStage(stage);
    setCatatanEvaluasi('');
    setKeputusanOverride('otomatis');
    setEvalKelompokIlmu(proposal.kelompok_ilmu || 'sains');
    setEvalExternalReviewerId(proposal.reviewer_eksternal_id ? String(proposal.reviewer_eksternal_id) : '');
    setPenilaiNama(externalProfile?.nama_lengkap || user?.pegawai?.nama_lengkap || user?.name || '');

    const stageRubrik = rubrikItems.filter((r) => matchesEvalStageRubrik(r.tipe_reviewer, stage));
    const initialScores: Record<number, number> = {};
    stageRubrik.forEach((r) => {
      const def = Number(r.skor_minimal_default || (stage === 'eksternal' ? 5 : 80));
      initialScores[r.id] = stage === 'eksternal' && def <= 7 ? Math.max(5, def) : def;
    });
    setScores(initialScores);
    setEvalModalOpen(true);
  };

  const openPlotModal = (proposal: ProposalKegiatan) => {
    setPlotModalProposal(proposal);
    resetPlot({
      kelompok_ilmu: proposal.kelompok_ilmu || 'sains',
      reviewer_eksternal_id: proposal.reviewer_eksternal_id ? String(proposal.reviewer_eksternal_id) : '',
    });
  };

  const handleSubmitPlot = handleSubmitPlotForm(async (values) => {
    if (!plotModalProposal) return;
    try {
      setSubmittingPlot(true);
      await sippmService.assignExternalReviewer(plotModalProposal.id, {
        reviewer_eksternal_id: Number(values.reviewer_eksternal_id),
        kelompok_ilmu: values.kelompok_ilmu,
      });
      toast.success('Proposal berhasil di-plot ke Reviewer Eksternal.');
      setPlotModalProposal(null);
      fetchProposals();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal menetapkan Reviewer Eksternal');
    } finally {
      setSubmittingPlot(false);
    }
  });

  const activeStageRubrik = useMemo(
    () => rubrikItems.filter((r) => matchesEvalStageRubrik(r.tipe_reviewer, evalStage)),
    [rubrikItems, evalStage]
  );

  const isScaleSeven = useMemo(
    () =>
      (evalStage === 'eksternal' || evalStage === 'admin') &&
      activeStageRubrik.length > 0 &&
      activeStageRubrik.every((r) => Number(r.skor_minimal_default || 0) <= 7),
    [evalStage, activeStageRubrik]
  );

  const evalSummary = useMemo(() => {
    if (activeStageRubrik.length === 0) {
      return { weightedScore: isScaleSeven ? 5 : 85, passThreshold: isScaleSeven ? 4 : 80, totalNilai: 500, totalSkor: 30, isPassing: true };
    }
    let weightedSum = 0;
    let weightedPassSum = 0;
    let totalWeight = 0;
    let totalSkor = 0;
    let totalNilai = 0;

    activeStageRubrik.forEach((r) => {
      const weight = Number(r.bobot || 0);
      const val = Number(scores[r.id] ?? 0);
      const passMin = Number(r.skor_minimal_default || (isScaleSeven ? 4 : 80));
      weightedSum += val * weight;
      weightedPassSum += passMin * weight;
      totalWeight += weight;
      totalSkor += val;
      totalNilai += val * weight;
    });

    const weightedScore = totalWeight > 0 ? weightedSum / totalWeight : 0;
    const passThreshold = totalWeight > 0 ? weightedPassSum / totalWeight : (isScaleSeven ? 4 : 80);
    return {
      weightedScore: Number(weightedScore.toFixed(2)),
      passThreshold: Number(passThreshold.toFixed(2)),
      totalSkor: Number(totalSkor.toFixed(2)),
      totalNilai: Number(totalNilai.toFixed(2)),
      isPassing: weightedScore >= passThreshold,
    };
  }, [activeStageRubrik, scores, isScaleSeven]);

  const handleDownloadFormPenilaian = async (proposalId: number) => {
    try {
      const blob = await sippmService.fetchFormPenilaianPdfBlob(proposalId);
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal membuka Formulir Penilaian Usulan');
    }
  };

  const handleSubmitEvaluation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProposal) return;

    try {
      setSubmittingEval(true);
      const res = await sippmService.evaluateReviewerProposal(selectedProposal.id, {
        stage: evalStage,
        scores,
        catatan: catatanEvaluasi || undefined,
        keputusan:
          keputusanOverride === 'revisi' || keputusanOverride === 'ditolak'
            ? keputusanOverride
            : undefined,
        kelompok_ilmu: evalStage === 'admin' ? evalKelompokIlmu : undefined,
        reviewer_eksternal_id:
          evalStage === 'admin' && evalExternalReviewerId ? Number(evalExternalReviewerId) : undefined,
        penilai_nama: evalStage === 'eksternal' && penilaiNama ? penilaiNama : undefined,
      });

      const nextStatus = res.data?.next_status;
      if (nextStatus === 'revisi') {
        toast.success('Proposal dikembalikan dengan status Perlu Revisi');
      } else if (nextStatus === 'ditolak') {
        toast.success('Proposal ditolak pada tahap evaluasi');
      } else if (evalStage === 'tahap1') {
        toast.success('Proposal disetujui Tahap 1 (Prodi) & diteruskan ke Tahap 2 Administrasi LPPM');
      } else if (evalStage === 'admin') {
        toast.success('Administrasi & template lolos (Tahap 2). Proposal diteruskan ke Tahap 3 Reviewer Eksternal.');
      } else {
        toast.success('Proposal lolos Tahap 3 & Form Penilaian Usulan (PDF) berhasil dibuat');
        handleDownloadFormPenilaian(selectedProposal.id);
      }

      setEvalModalOpen(false);
      fetchProposals();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal menyimpan hasil evaluasi');
    } finally {
      setSubmittingEval(false);
    }
  };

  const handleApplyFilter = () => {
    setPage(1);
    setAppliedFilter({ ...draftFilter });
    setShowFilter(false);
  };

  const handleResetFilter = () => {
    setPage(1);
    setDraftFilter(DEFAULT_FILTER);
    setAppliedFilter(DEFAULT_FILTER);
    setShowFilter(false);
  };

  const loadPeriodeOptions = useCallback(async (search: string) => {
    try {
      const res: any = await sippmService.indexPeriode({ search: search || undefined, per_page: 50 });
      const rows = Array.isArray(res?.data) ? res.data : (res?.data?.data || []);
      return rows.map((p: any) => ({
        value: p.id,
        label: `${p.tahun_anggaran} - ${p.nama_gelombang || p.nama_periode || ''}`,
      }));
    } catch {
      return [];
    }
  }, []);

  const loadSkemaOptions = useCallback(async (search: string) => {
    try {
      const res: any = await sippmService.indexSkema({ search: search || undefined, per_page: 50 });
      const rows = Array.isArray(res?.data) ? res.data : (res?.data?.data || []);
      return rows.map((s: any) => ({
        value: s.id,
        label: `${s.kode || s.kode_skema || ''} - ${s.nama || s.nama_skema || ''}`,
      }));
    } catch {
      return [];
    }
  }, []);

  const handleExportExcel = async () => {
    try {
      setExporting(true);
      const rows = await fetchAllPaginated<ProposalKegiatan>(
        sippmService.getReviewerProposals,
        {
          stage: activeTab,
          search: appliedFilter.search || undefined,
          jenis_kegiatan: appliedFilter.jenis_kegiatan || undefined,
          periode_id: appliedFilter.periode_id || undefined,
          skema_id: appliedFilter.skema_id || undefined,
          program_studi_id: appliedFilter.program_studi_id || undefined,
          sort_by: appliedFilter.sort_by,
          sort_dir: appliedFilter.sort_dir,
        }
      );
      if (rows.length === 0) {
        toast.error('Tidak ada data evaluasi proposal untuk diekspor');
        return;
      }
      await exportSippmExcel(
        `evaluasi_reviewer_${activeTab}`,
        'Evaluasi Reviewer',
        rows.map((item: any, idx: number) => ({
          No: idx + 1,
          'Kode Proposal': item.kode_proposal || `PROP-${item.id}`,
          'Judul Proposal': item.judul,
          Jenis: item.jenis_kegiatan === 'pengabdian' ? 'Pengabdian' : 'Penelitian',
          Skema: item.skema?.nama || item.skema?.nama_skema || '-',
          Periode: `${item.periode?.tahun_anggaran || ''} ${item.periode?.nama_gelombang || ''}`.trim() || '-',
          'Ketua Pengusul': item.ketua_pegawai?.nama_lengkap || item.ketua?.nama_lengkap || '-',
          'Program Studi': item.program_studi?.nama || '-',
          'Dana Diusulkan (Rp)': Number(item.anggaran_diajukan ?? 0),
          'Dana Disetujui (Rp)': Number(item.anggaran_disetujui ?? 0),
          Status: item.status,
        }))
      );
      toast.success(`Berhasil mengekspor ${rows.length} baris evaluasi proposal`);
    } catch {
      toast.error('Gagal mengekspor data evaluasi proposal');
    } finally {
      setExporting(false);
    }
  };

  const columns: ColumnDef<ProposalKegiatan>[] = [
    {
      key: 'judul',
      label: 'Judul & Kode Proposal',
      render: (row) => (
        <div className="space-y-0.5 max-w-md">
          <div className="text-xs font-bold text-slate-900 line-clamp-2">{row.judul}</div>
          <div className="text-2xs text-slate-500 flex flex-wrap items-center gap-2">
            <span className="font-mono font-semibold text-slate-600">
              {row.kode_proposal || `PROP-${row.id}`}
            </span>
            <span>•</span>
            <span>{row.skema?.nama_skema || 'Tanpa Skema'}</span>
            {row.periode?.tahun_anggaran && (
              <>
                <span>•</span>
                <span>TA {row.periode.tahun_anggaran}</span>
              </>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'jenis_kegiatan',
      label: 'Jenis',
      render: (row) => (
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-2xs font-bold uppercase ${
            row.jenis_kegiatan === 'pengabdian'
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              : 'bg-sky-50 text-sky-700 border border-sky-200'
          }`}
        >
          {row.jenis_kegiatan === 'pengabdian' ? 'Pengabdian' : 'Penelitian'}
        </span>
      ),
    },
    {
      key: 'program_studi',
      label: 'Program Studi',
      render: (row) => (
        <div className="space-y-0.5">
          <div className="text-xs font-semibold text-slate-800">
            {row.program_studi
              ? `${row.program_studi.jenjang ? `${row.program_studi.jenjang} ` : ''}${row.program_studi.nama}`
              : 'Belum Diatur'}
          </div>
          {row.program_studi?.kode_prodi && (
            <div className="text-2xs text-slate-400 font-mono">
              Kode: {row.program_studi.kode_prodi}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'ketua',
      label: 'Ketua Pengusul',
      render: (row) => (
        <div className="space-y-0.5">
          <div className="text-xs font-semibold text-slate-800">
            {row.ketua_pegawai?.nama_lengkap || row.ketua?.nama_lengkap || '-'}
          </div>
          <div className="text-2xs text-slate-400">
            NIP/NIDN: {row.ketua_pegawai?.nip || row.ketua?.nip || '-'}
          </div>
        </div>
      ),
    },
    {
      key: 'anggaran',
      label: 'Usulan Dana',
      align: 'right',
      render: (row) => (
        <div className="text-right space-y-0.5">
          <div className="text-xs font-bold text-slate-800">
            {formatRupiah(row.anggaran_diajukan)}
          </div>
          {Number(row.anggaran_disetujui || 0) > 0 && (
            <div className="text-2xs text-emerald-600 font-semibold">
              Disetujui: {formatRupiah(row.anggaran_disetujui)}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status & Plotting Eksternal',
      render: (row) => (
        <div className="space-y-1">
          {getStatusBadge(row.status)}
          <div className="flex flex-wrap items-center gap-1.5 text-2xs text-slate-500">
            {row.kelompok_ilmu && (
              <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold uppercase">
                {row.kelompok_ilmu}
              </span>
            )}
            {row.reviewer_eksternal && (
              <span className="text-slate-600">
                Ext: <strong>{row.reviewer_eksternal.nama_lengkap}</strong>
              </span>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'aksi',
      label: 'Aksi',
      align: 'right',
      render: (row) => {
        const items: DropdownMenuItem[] = [];

        if (isExternalReviewer) {
          items.push({
            label: 'Lihat Ringkasan & Berkas Proposal',
            icon: <Eye size={14} />,
            onClick: () => setPreviewProposal(row),
          });
        } else {
          items.push({
            label: 'Lihat Detail Proposal',
            icon: <Eye size={14} />,
            onClick: () => router.push(`/sippm/proposal/${row.id}`),
          });
        }

        if (
          isLppmAdmin &&
          !isExternalReviewer &&
          STAGE_1_PASSED_STATUSES.has(row.status)
        ) {
          items.push({
            label: row.reviewer_eksternal_id ? 'Ubah Plotting Reviewer Eksternal' : 'Plot Reviewer Eksternal',
            icon: <UserPlus size={14} />,
            onClick: () => openPlotModal(row),
          });
        }

        if (canEvaluate && !TERMINAL_REVIEW_STATUSES.has(row.status)) {
          const canUserEvalRow = isExternalReviewer
            ? row.status === 'lolos_administrasi'
            : true;
          if (canUserEvalRow) {
            items.push({
              label:
                row.status === 'lolos_administrasi'
                  ? 'Evaluasi Tahap 3 (Isi Proposal)'
                  : row.status === 'disetujui_kaprodi'
                  ? 'Evaluasi Tahap 2 (Administrasi LPPM)'
                  : 'Evaluasi Tahap 1 (Prodi / Roadmap)',
              icon: <CheckCircle2 size={14} />,
              onClick: () => openEvalModal(row),
            });
          }
        }

        if (PASSED_REVIEW_STATUSES.has(row.status) || row.file_form_penilaian_url) {
          items.push({
            label: 'Unduh Form Penilaian Usulan (PDF)',
            icon: <FileText size={14} />,
            onClick: () => handleDownloadFormPenilaian(row.id),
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
          title="Evaluasi Reviewer Proposal"
          description="Evaluasi substansi & kelayakan proposal penelitian maupun pengabdian masyarakat per Program Studi."
        />
        <div className="card p-6 text-center">
          <ShieldAlert size={56} className="mx-auto mb-4 opacity-40 text-rose-500" />
          <h2 className="text-xl font-bold mb-2">Akses Ditolak / Dibatasi</h2>
          <p className="max-w-[500px] mx-auto opacity-70">
            Peran Anda saat ini tidak memiliki permission untuk mengakses halaman Evaluasi Reviewer SIPPM.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-in space-y-6 w-full pb-12">
      <PageHeader
        title="Evaluasi Reviewer Proposal"
        description="Proposal yang telah diajukan otomatis masuk ke antrean evaluasi sesuai Program Studi masing-masing."
        action={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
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
          </div>
        }
      />

      {isExternalReviewer && (
        <div
          className="rounded-xl border px-4 py-3 flex items-start gap-3"
          style={{
            borderColor: 'var(--module-primary, #0d9488)',
            backgroundColor: 'var(--module-primary-subtle, rgba(13,148,136,0.08))',
          }}
        >
          <Globe
            size={18}
            className="shrink-0 mt-0.5"
            style={{ color: 'var(--module-primary, #0d9488)' }}
          />
          <div className="space-y-0.5">
            <div className="text-xs font-bold text-slate-900">
              Mode Reviewer Eksternal — Evaluasi Isi Proposal (Tahap 3)
            </div>
            <p className="text-2xs text-slate-600">
              {externalProfile ? (
                <>
                  Terdaftar sebagai{' '}
                  <strong className="text-slate-900">{externalProfile.nama_lengkap}</strong> (
                  {externalProfile.institusi_asal}) • Kelompok Ilmu:{' '}
                  <strong className="uppercase text-slate-900">
                    {externalProfile.kelompok_ilmu}
                  </strong>
                  . Hanya proposal yang ditugaskan kepada Anda oleh Admin SIPPM yang tampil di bawah.
                </>
              ) : (
                'Akun ini hanya menampilkan daftar proposal Tahap 3 yang ditugaskan kepada Anda.'
              )}
            </p>
          </div>
        </div>
      )}

      {isProdiScoped && !isExternalReviewer && (
        <div
          className="rounded-xl border px-4 py-3 flex items-start gap-3"
          style={{
            borderColor: 'var(--module-primary, #0d9488)',
            backgroundColor: 'var(--module-primary-subtle, rgba(13,148,136,0.08))',
          }}
        >
          <Building2
            size={18}
            className="shrink-0 mt-0.5"
            style={{ color: 'var(--module-primary, #0d9488)' }}
          />
          <div className="space-y-0.5">
            <div className="text-xs font-bold text-slate-900">
              Mode Akses Admin SIPPM Program Studi
            </div>
            {scopedProdis.length > 0 ? (
              <p className="text-2xs text-slate-600">
                Akun Anda dikhususkan untuk mengevaluasi proposal pada Program Studi:{' '}
                <strong className="text-slate-900">
                  {scopedProdis
                    .map((p) => `${p.jenjang ? `${p.jenjang} ` : ''}${p.nama}`)
                    .join(', ')}
                </strong>
                . Proposal dari Program Studi lain tidak ditampilkan.
              </p>
            ) : (
              <p className="text-2xs text-amber-700 font-medium">
                Akun Admin SIPPM Prodi Anda belum di-plot ke Program Studi manapun pada menu Master Admin SIPPM Prodi, sehingga belum ada proposal yang ditampilkan.
              </p>
            )}
          </div>
        </div>
      )}

      {/* TABS */}
      <div className="border-b border-slate-200 flex items-center gap-1 overflow-x-auto">
        {(isExternalReviewer
          ? [
              {
                key: 'tahap3' as ReviewerStageTab,
                label: 'Tahap 3: Evaluasi Substansi Proposal',
                count: stageCounts.tahap3,
                icon: <Award size={14} />,
              },
              {
                key: 'revisi' as ReviewerStageTab,
                label: 'Perlu Revisi',
                count: stageCounts.revisi,
                icon: <AlertCircle size={14} />,
              },
              {
                key: 'final' as ReviewerStageTab,
                label: 'Selesai Dinilai',
                count: stageCounts.final,
                icon: <CheckCircle2 size={14} />,
              },
            ]
          : [
              {
                key: 'tahap1' as ReviewerStageTab,
                label: 'Tahap 1: Prodi (Roadmap)',
                count: stageCounts.tahap1,
                icon: <Clock size={14} />,
              },
              {
                key: 'tahap2' as ReviewerStageTab,
                label: 'Tahap 2: Admin SIPPM (Adm & Template)',
                count: stageCounts.tahap2,
                icon: <Building2 size={14} />,
              },
              {
                key: 'tahap3' as ReviewerStageTab,
                label: 'Tahap 3: Eksternal (Isi Proposal)',
                count: stageCounts.tahap3,
                icon: <Award size={14} />,
              },
              {
                key: 'revisi' as ReviewerStageTab,
                label: 'Perlu Revisi',
                count: stageCounts.revisi,
                icon: <AlertCircle size={14} />,
              },
              {
                key: 'final' as ReviewerStageTab,
                label: 'Keputusan Final',
                count: stageCounts.final,
                icon: <CheckCircle2 size={14} />,
              },
            ]
        ).map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setPage(1);
                setActiveTab(tab.key);
              }}
              className={`px-4 py-2.5 text-xs font-bold flex items-center gap-2 whitespace-nowrap transition-colors border-b-2 rounded-t-lg cursor-pointer ${
                active
                  ? 'border-[var(--module-primary,#0d9488)] text-[var(--module-primary,#0d9488)] bg-[var(--module-primary-subtle,rgba(13,148,136,0.08))]'
                  : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-2xs font-bold ${
                  active
                    ? 'bg-[var(--module-primary,#0d9488)] text-white'
                    : 'bg-slate-200 text-slate-700'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* TABLE */}
      <DataTable
        columns={columns}
        data={proposals}
        isLoading={loading}
        meta={meta}
        onPageChange={(newPage) => setPage(newPage)}
        onLimitChange={(newLimit) => {
          setLimit(newLimit);
          setPage(1);
        }}
        emptyMessage={
          isProdiScoped && scopedProdis.length === 0
            ? 'Belum ada Program Studi yang ditugaskan ke akun ini.'
            : 'Belum ada proposal pada tahap evaluasi ini.'
        }
      />

      {/* FILTER DRAWER */}
      <Drawer
        open={showFilter}
        onClose={() => setShowFilter(false)}
        title="Filter Evaluasi Proposal"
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
            label="Kata Kunci Pencarian"
            placeholder="Judul, kode proposal, nama ketua..."
            value={draftFilter.search}
            onChange={(e) => setDraftFilter((prev) => ({ ...prev, search: e.target.value }))}
          />

          {!isExternalReviewer && (
            <Select
              label="Kelompok Ilmu"
              value={draftFilter.kelompok_ilmu}
              options={[
                { value: '', label: 'Semua Kelompok Ilmu' },
                ...KELOMPOK_ILMU_OPTIONS,
              ]}
              onChange={(val: any) =>
                setDraftFilter((prev) => ({
                  ...prev,
                  kelompok_ilmu: typeof val === 'object' ? val?.value || '' : String(val || ''),
                }))
              }
            />
          )}

          <Select
            label="Jenis Kegiatan"
            value={draftFilter.jenis_kegiatan}
            options={[
              { value: '', label: 'Semua Jenis Kegiatan' },
              { value: 'penelitian', label: 'Penelitian' },
              { value: 'pengabdian', label: 'Pengabdian Masyarakat' },
            ]}
            onChange={(val: any) =>
              setDraftFilter((prev) => ({
                ...prev,
                jenis_kegiatan: typeof val === 'object' ? val?.value || '' : String(val || ''),
              }))
            }
          />

          <AsyncSelect
            label="Periode / Gelombang Hibah"
            placeholder="Semua Periode Hibah..."
            isClearable
            value={
              draftFilter.periode_id
                ? {
                    value: Number(draftFilter.periode_id),
                    label: draftFilter.periode_label || `Periode #${draftFilter.periode_id}`,
                  }
                : null
            }
            loadOptions={loadPeriodeOptions}
            onChange={(opt: any) =>
              setDraftFilter((prev) => ({
                ...prev,
                periode_id: opt ? String(opt.value) : '',
                periode_label: opt ? opt.label : '',
              }))
            }
          />

          <AsyncSelect
            label="Skema Kegiatan"
            placeholder="Semua Skema..."
            isClearable
            value={
              draftFilter.skema_id
                ? {
                    value: Number(draftFilter.skema_id),
                    label: draftFilter.skema_label || `Skema #${draftFilter.skema_id}`,
                  }
                : null
            }
            loadOptions={loadSkemaOptions}
            onChange={(opt: any) =>
              setDraftFilter((prev) => ({
                ...prev,
                skema_id: opt ? String(opt.value) : '',
                skema_label: opt ? opt.label : '',
              }))
            }
          />

          {!isProdiScoped && (
            <AsyncSelect
              label="Filter Program Studi"
              placeholder="Semua Program Studi..."
              isClearable
              value={
                draftFilter.program_studi_id
                  ? {
                      value: Number(draftFilter.program_studi_id),
                      label: draftFilter.program_studi_label || `Prodi #${draftFilter.program_studi_id}`,
                    }
                  : null
              }
              loadOptions={loadProdiOptions}
              onChange={(opt: any) =>
                setDraftFilter((prev) => ({
                  ...prev,
                  program_studi_id: opt ? String(opt.value) : '',
                  program_studi_label: opt ? opt.label : '',
                }))
              }
            />
          )}

          <hr className="border-t border-slate-200 my-2" />

          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Urutkan Berdasarkan"
              value={draftFilter.sort_by}
              options={[
                { value: 'created_at', label: 'Tanggal Pengajuan' },
                { value: 'judul', label: 'Judul Proposal' },
                { value: 'anggaran_diajukan', label: 'Nominal Anggaran' },
                { value: 'jenis_kegiatan', label: 'Jenis Kegiatan' },
                { value: 'status', label: 'Status' },
              ]}
              onChange={(val: any) =>
                setDraftFilter((prev) => ({
                  ...prev,
                  sort_by: typeof val === 'object' ? val?.value || 'created_at' : String(val || 'created_at'),
                }))
              }
            />
            <Select
              label="Arah Urutan"
              value={draftFilter.sort_dir}
              options={[
                { value: 'desc', label: 'Terbaru / Z-A' },
                { value: 'asc', label: 'Terlama / A-Z' },
              ]}
              onChange={(val: any) =>
                setDraftFilter((prev) => ({
                  ...prev,
                  sort_dir: typeof val === 'object' ? val?.value || 'desc' : String(val || 'desc'),
                }))
              }
            />
          </div>

          {!isExternalReviewer && (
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
          )}
        </div>
      </Drawer>

      {/* EVALUATION MODAL */}
      <Modal
        isOpen={evalModalOpen}
        onClose={() => !submittingEval && setEvalModalOpen(false)}
        title={
          evalStage === 'eksternal'
            ? 'Evaluasi Tahap 3 (Reviewer Eksternal — Isi Proposal)'
            : evalStage === 'admin'
            ? 'Evaluasi Tahap 2 (Admin SIPPM — Administrasi & Template)'
            : 'Evaluasi Tahap 1 (Admin Prodi — Keselarasan Roadmap)'
        }
        size="lg"
      >
        {selectedProposal && (
          <form onSubmit={handleSubmitEvaluation} className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-2xs font-bold uppercase px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-700">
                  {selectedProposal.jenis_kegiatan === 'pengabdian'
                    ? 'Pengabdian Masyarakat'
                    : 'Penelitian'}
                </span>
                {selectedProposal.file_proposal_url && (
                  <a
                    href={selectedProposal.file_proposal_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-bold underline"
                    style={{ color: 'var(--module-primary, #0d9488)' }}
                  >
                    <FileText size={14} />
                    Unduh / Lihat Berkas Proposal
                  </a>
                )}
              </div>
              <div className="text-sm font-bold text-slate-900">{selectedProposal.judul}</div>
              <div className="text-xs text-slate-600 flex flex-wrap gap-x-4 gap-y-1">
                <span>
                  Ketua: <strong>{selectedProposal.ketua_pegawai?.nama_lengkap || '-'}</strong>
                </span>
                <span>
                  Program Studi:{' '}
                  <strong>
                    {selectedProposal.program_studi?.nama || 'Belum Diatur'}
                  </strong>
                </span>
                <span>
                  Usulan Dana:{' '}
                  <strong>{formatRupiah(selectedProposal.anggaran_diajukan)}</strong>
                </span>
              </div>
            </div>

            {activeStageRubrik.length > 0 ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <SlidersHorizontal size={14} />
                    Penilaian Indikator Rubrik (
                    {evalStage === 'tahap1'
                      ? 'Tahap 1 Prodi'
                      : evalStage === 'admin'
                      ? 'Tahap 2 Administrasi LPPM'
                      : 'Tahap 3 Reviewer Eksternal'}
                    )
                  </div>
                  <div className="text-xs font-bold">
                    {isScaleSeven ? (
                      <>
                        Total Nilai:{' '}
                        <span className={evalSummary.isPassing ? 'text-emerald-600' : 'text-amber-600'}>
                          {evalSummary.totalNilai}
                        </span>{' '}
                        <span className="text-2xs text-slate-400">
                          (Skor rata-rata: {evalSummary.weightedScore} / Min: {evalSummary.passThreshold})
                        </span>
                      </>
                    ) : (
                      <>
                        Skor Akhir:{' '}
                        <span className={evalSummary.isPassing ? 'text-emerald-600' : 'text-amber-600'}>
                          {evalSummary.weightedScore}
                        </span>{' '}
                        <span className="text-2xs text-slate-400">
                          (Ambang Lolos: {evalSummary.passThreshold})
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {isScaleSeven && (
                  <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-2xs text-slate-600">
                    <strong>Keterangan Skor (1–7):</strong> 1: sangat buruk sekali; 2: buruk sekali; 3: buruk; 4: cukup; 5: baik; 6: baik sekali; 7: istimewa. Nilai = skor × bobot (%).
                  </div>
                )}

                <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                  {activeStageRubrik.map((indikator) => {
                    const currentScore = Number(scores[indikator.id] ?? 0);
                    const rowNilai = Number((currentScore * Number(indikator.bobot || 0)).toFixed(2));
                    return (
                      <div
                        key={indikator.id}
                        className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center p-3 rounded-xl border border-slate-200 bg-white"
                      >
                        <div className="md:col-span-7 space-y-0.5">
                          <div className="text-xs font-bold text-slate-800">
                            {indikator.nama_indikator}
                          </div>
                          {indikator.deskripsi && (
                            <div className="text-2xs text-slate-500">{indikator.deskripsi}</div>
                          )}
                          <div className="text-2xs text-slate-400">
                            Bobot: {indikator.bobot}% • Minimal: {indikator.skor_minimal_default}
                            {isScaleSeven && (
                              <span className="ml-2 font-semibold text-slate-700">
                                • Nilai: {rowNilai}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="md:col-span-5">
                          {isScaleSeven ? (
                            <div className="space-y-1">
                              <div className="text-2xs font-semibold text-slate-700">Skor (1–7)</div>
                              <div className="flex items-center gap-1">
                                {[1, 2, 3, 4, 5, 6, 7].map((val) => (
                                  <button
                                    key={val}
                                    type="button"
                                    onClick={() =>
                                      setScores((prev) => ({ ...prev, [indikator.id]: val }))
                                    }
                                    className={`w-7 h-7 rounded-md text-xs font-bold border transition-colors cursor-pointer ${
                                      currentScore === val
                                        ? 'bg-[var(--module-primary,#0d9488)] text-white border-[var(--module-primary,#0d9488)]'
                                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                                    }`}
                                  >
                                    {val}
                                  </button>
                                ))}
                              </div>
                            </div>
                          ) : (
                            <Input
                              label="Skor (0-100)"
                              type="number"
                              min={0}
                              max={100}
                              step="0.5"
                              value={scores[indikator.id] ?? 0}
                              onChange={(e) => {
                                const num = Math.max(0, Math.min(100, Number(e.target.value || 0)));
                                setScores((prev) => ({ ...prev, [indikator.id]: num }));
                              }}
                            />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                Belum ada rubrik aktif untuk tahap ini. Evaluasi akan menggunakan keputusan yang Anda pilih di bawah.
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Select
                label="Keputusan Evaluasi"
                value={keputusanOverride}
                options={[
                  {
                    value: 'otomatis',
                    label: `Otomatis Sesuai Skor (${
                      evalSummary.isPassing ? 'Lolos ke Tahap Berikutnya' : 'Perlu Revisi'
                    })`,
                  },
                  { value: 'revisi', label: 'Kembalikan ke Pengusul (Revisi)' },
                  { value: 'ditolak', label: 'Tolak Proposal' },
                ]}
                onChange={(val: any) =>
                  setKeputusanOverride(
                    typeof val === 'object' ? val?.value || 'otomatis' : String(val || 'otomatis')
                  )
                }
              />

              {evalStage === 'admin' && (
                <>
                  <Select
                    label="Kelompok Ilmu Proposal"
                    value={evalKelompokIlmu}
                    options={KELOMPOK_ILMU_OPTIONS}
                    onChange={(val: any) => {
                      const nextKelompok = (typeof val === 'object' ? val?.value : val) === 'soshum' ? 'soshum' : 'sains';
                      setEvalKelompokIlmu(nextKelompok);
                      setEvalExternalReviewerId('');
                    }}
                  />
                  <div className="md:col-span-2">
                    <Select
                      label="Plot ke Reviewer Eksternal (Tahap 3 — Opsional saat Tahap 2)"
                      value={evalExternalReviewerId}
                      options={[
                        { value: '', label: '-- Pilih nanti atau plot langsung --' },
                        ...externalOptions
                          .filter((ext) => ext.kelompok_ilmu === evalKelompokIlmu)
                          .map((ext) => ({
                            value: String(ext.id),
                            label: `${ext.nama_lengkap} (${ext.institusi_asal})`,
                          })),
                      ]}
                      onChange={(val: any) =>
                        setEvalExternalReviewerId(
                          typeof val === 'object' ? String(val?.value || '') : String(val || '')
                        )
                      }
                    />
                  </div>
                </>
              )}

              {evalStage === 'eksternal' && (
                <div>
                  <Input
                    label="Nama Penilai (Tercetak di Form Penilaian Usulan)"
                    placeholder="Nama Lengkap Reviewer Eksternal"
                    value={penilaiNama}
                    onChange={(e) => setPenilaiNama(e.target.value)}
                  />
                </div>
              )}
            </div>

            <Textarea
              label="Catatan / Masukan Evaluator"
              rows={3}
              placeholder="Tuliskan catatan perbaikan atau rekomendasi evaluasi untuk tim pengusul..."
              value={catatanEvaluasi}
              onChange={(e) => setCatatanEvaluasi(e.target.value)}
            />

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <Button
                type="button"
                variant="secondary"
                disabled={submittingEval}
                onClick={() => setEvalModalOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" isLoading={submittingEval} icon={<CheckCircle2 size={16} />}>
                Simpan Hasil Evaluasi
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* MODAL PLOTTING REVIEWER EKSTERNAL */}
      <Modal
        isOpen={Boolean(plotModalProposal)}
        onClose={() => !submittingPlot && setPlotModalProposal(null)}
        title="Plot / Bagi Proposal ke Reviewer Eksternal (Tahap 3)"
        size="md"
      >
        {plotModalProposal && (
          <form onSubmit={handleSubmitPlot} className="space-y-4">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-1">
              <div className="text-xs font-bold text-slate-900 line-clamp-2">
                {plotModalProposal.judul}
              </div>
              <div className="text-2xs text-slate-500">
                Pengusul: {plotModalProposal.ketua_pegawai?.nama_lengkap || '-'} • Prodi:{' '}
                {plotModalProposal.program_studi?.nama || '-'}
              </div>
            </div>

            <Select
              label="Kelompok Ilmu Proposal"
              required
              value={plotKelompokIlmu}
              options={KELOMPOK_ILMU_OPTIONS}
              onChange={(val: any) => {
                const next = (typeof val === 'object' ? val?.value : val) === 'soshum' ? 'soshum' : 'sains';
                setPlotValue('kelompok_ilmu', next, { shouldValidate: true });
                setPlotValue('reviewer_eksternal_id', '', { shouldValidate: false });
              }}
              error={plotErrors.kelompok_ilmu?.message}
            />

            <Select
              label={`Pilih Reviewer Eksternal (${plotKelompokIlmu.toUpperCase()})`}
              required
              value={plotReviewerId}
              options={[
                { value: '', label: '-- Pilih Reviewer Eksternal --' },
                ...externalOptions
                  .filter((ext) => ext.kelompok_ilmu === plotKelompokIlmu)
                  .map((ext) => ({
                    value: String(ext.id),
                    label: `${ext.nama_lengkap} — ${ext.institusi_asal}`,
                  })),
              ]}
              onChange={(val: any) => {
                const nextId = typeof val === 'object' ? String(val?.value || '') : String(val || '');
                setPlotValue('reviewer_eksternal_id', nextId, { shouldValidate: true });
              }}
              error={plotErrors.reviewer_eksternal_id?.message}
            />

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <Button
                type="button"
                variant="secondary"
                disabled={submittingPlot}
                onClick={() => setPlotModalProposal(null)}
              >
                Batal
              </Button>
              <Button type="submit" isLoading={submittingPlot} icon={<UserPlus size={16} />}>
                Simpan Plotting
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* MODAL RINGKASAN PROPOSAL (KHUSUS REVIEWER EKSTERNAL TERISOLASI) */}
      <Modal
        isOpen={Boolean(previewProposal)}
        onClose={() => setPreviewProposal(null)}
        title="Ringkasan & Berkas Proposal"
        size="lg"
      >
        {previewProposal && (
          <div className="space-y-4">
            <div className="space-y-1">
              <div className="text-2xs font-mono text-slate-500">
                {previewProposal.kode_proposal || `PROP-${previewProposal.id}`} •{' '}
                {previewProposal.jenis_kegiatan === 'pengabdian' ? 'Pengabdian Masyarakat' : 'Penelitian'}
              </div>
              <h3 className="text-sm font-bold text-slate-900">{previewProposal.judul}</h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
              <div>
                <span className="text-slate-500">Ketua Pengusul:</span>{' '}
                <strong>{previewProposal.ketua_pegawai?.nama_lengkap || '-'}</strong>
              </div>
              <div>
                <span className="text-slate-500">Program Studi:</span>{' '}
                <strong>{previewProposal.program_studi?.nama || '-'}</strong>
              </div>
              <div>
                <span className="text-slate-500">Skema:</span>{' '}
                <strong>{previewProposal.skema?.nama_skema || '-'}</strong>
              </div>
              <div>
                <span className="text-slate-500">Rumpun / Kelompok Ilmu:</span>{' '}
                <strong>
                  {previewProposal.rumpun_ilmu || '-'} ({(previewProposal.kelompok_ilmu || '-').toUpperCase()})
                </strong>
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-xs font-bold text-slate-700">Abstrak / Ringkasan</div>
              <p className="text-xs text-slate-600 whitespace-pre-line leading-relaxed max-h-60 overflow-y-auto rounded-lg border border-slate-200 p-3 bg-white">
                {previewProposal.abstrak || '-'}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
              {previewProposal.file_proposal_url ? (
                <a
                  href={previewProposal.file_proposal_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-bold underline"
                  style={{ color: 'var(--module-primary, #0d9488)' }}
                >
                  <FileText size={14} />
                  Buka / Unduh Dokumen Proposal (PDF)
                </a>
              ) : (
                <span className="text-2xs text-slate-400">Berkas PDF proposal belum diunggah.</span>
              )}
              <Button type="button" variant="secondary" onClick={() => setPreviewProposal(null)}>
                Tutup
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
