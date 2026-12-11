'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  FileText,
  Award,
  Coins,
  BookOpen,
  TrendingUp,
  Plus,
  ArrowRight,
  PieChart,
  Megaphone,
  FileDown,
  FlaskConical,
  Wallet,
  ClipboardCheck,
  CheckCircle2,
  Calendar,
  Building2,
  Target,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { sippmService } from '@/services/sippm.service';
import { PageHeader } from '@/components/layout/PageHeader';
import { Hero } from '@/components/ui/Hero';
import { StatCard } from '@/components/ui/StatCard';
import { Select } from '@/components/ui/Select';
import { DataTable, type ColumnDef } from '@/components/ui/DataTable';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { SippmBadge } from '@/components/sippm/SippmBadge';
import {
  ProposalAnnualTrendChart,
  ProposalStatusBreakdownChart,
  ProdiProposalDistributionChart,
  PublikasiIndexingChart,
  PublikasiReputasiGauge,
  HkiAndJenisSummaryChart,
  PencairanDanaAnalyticsCard,
} from '@/components/sippm/SippmChartComponents';
import { formatDate } from '@/lib/utils';
import type {
  SippmDashboardAnalytics,
  SippmRecentProposalRow,
  SippmRecentPublikasiRow,
} from '@/types/sippm.types';

const INDEXING_LABELS: Record<string, string> = {
  scopus_q1: 'Scopus Q1',
  scopus_q2: 'Scopus Q2',
  scopus_q3: 'Scopus Q3',
  scopus_q4: 'Scopus Q4',
  wos: 'Web of Science',
  sinta_1: 'SINTA 1',
  sinta_2: 'SINTA 2',
  sinta_3: 'SINTA 3',
  sinta_4: 'SINTA 4',
  sinta_5: 'SINTA 5',
  sinta_6: 'SINTA 6',
  lainnya: 'Lainnya',
};

const formatRupiah = (amount: number): string => {
  if (!amount) return 'Rp 0';
  if (amount >= 1_000_000_000) return `Rp ${(amount / 1_000_000_000).toFixed(2)} M`;
  if (amount >= 1_000_000) return `Rp ${(amount / 1_000_000).toFixed(1)} Jt`;
  return `Rp ${amount.toLocaleString('id-ID')}`;
};

export default function SippmDashboardPage() {
  const { hasPermission, hasRole } = useAuth();
  const [selectedYear, setSelectedYear] = useState<string>('all');
  const [activeTab, setActiveTab] = useState<'proposal' | 'luaran' | 'anggaran'>('proposal');
  const [analytics, setAnalytics] = useState<SippmDashboardAnalytics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const loadAnalytics = async () => {
      setLoading(true);
      try {
        const res = await sippmService.getDashboardAnalytics({ tahun: selectedYear });
        if (active && res?.data) {
          setAnalytics(res.data);
        }
      } catch (err) {
        console.error('Failed to load SIPPM dashboard analytics:', err);
      } finally {
        if (active) setLoading(false);
      }
    };

    loadAnalytics();
    return () => {
      active = false;
    };
  }, [selectedYear]);

  const yearOptions = useMemo(() => {
    const years = analytics?.available_years || [String(new Date().getFullYear())];
    return [
      { value: 'all', label: 'Semua Tahun' },
      ...years.map((y) => ({ value: y, label: `Tahun ${y}` })),
    ];
  }, [analytics?.available_years]);

  const summary = analytics?.summary;
  const scope = analytics?.scope || 'personal';
  const isGlobalOrProdi = scope === 'global' || scope === 'prodi';
  const activePeriode = analytics?.active_periode;
  const activePengumuman = analytics?.active_pengumuman;

  const canCreateProposal = hasPermission('sippm.proposal.create');
  const canReadProposal = hasPermission('sippm.proposal.read');
  const canReadLuaran = hasPermission('sippm.luaran.read');
  const canReadKontrak = hasPermission('sippm.kontrak.read');
  const canReadPencairan = hasPermission('sippm.pencairan.read');
  const canReadReviewer = hasPermission('sippm.reviewer.read') || hasRole(['reviewer', 'kaprodi', 'admin_lppm', 'superadmin']);
  const canReadPengumuman = hasPermission('sippm.pengumuman.read');
  const canReadIku5 =
    hasPermission('sippm.iku5.read') ||
    hasPermission('sippm.reviewer.read') ||
    hasPermission('sippm.proposal.finalize');
  const iku5Overview = analytics?.iku5_overview;

  const scopeBadgeLabel =
    scope === 'global'
      ? 'PANEL ANALITIK LPPM & P3M'
      : scope === 'prodi'
        ? 'PANEL SIPPM PROGRAM STUDI'
        : 'PORTAL RISET & PKM DOSEN / TENDIK';

  const recentProposalColumns: ColumnDef<SippmRecentProposalRow>[] = [
    {
      key: 'judul',
      label: 'PROPOSAL & SKEMA',
      render: (row) => (
        <div className="space-y-0.5 max-w-md">
          <Link
            href={`/sippm/proposal/${row.id}`}
            className="text-xs font-bold text-slate-800 hover:underline line-clamp-1 block"
          >
            {row.judul}
          </Link>
          <span className="text-2xs text-slate-500 block">
            {row.kode_proposal || `ID-${row.id}`} &bull; {row.skema_nama} ({row.jenis_kegiatan === 'pengabdian' ? 'PkM' : 'Penelitian'})
          </span>
        </div>
      ),
    },
    {
      key: 'ketua_nama',
      label: 'KETUA & PRODI',
      render: (row) => (
        <div className="space-y-0.5">
          <span className="text-xs font-semibold text-slate-800 block">{row.ketua_nama}</span>
          <span className="text-2xs text-slate-500 block">{row.prodi_nama}</span>
        </div>
      ),
    },
    {
      key: 'anggaran',
      label: 'ANGGARAN',
      align: 'right',
      render: (row) => (
        <div className="font-mono">
          <span className="text-xs font-bold text-slate-800 block">
            {formatRupiah(row.anggaran_disetujui > 0 ? row.anggaran_disetujui : row.anggaran_diajukan)}
          </span>
          <span className="text-2xs text-slate-400 block">
            {row.anggaran_disetujui > 0 ? 'Disetujui' : 'Diajukan'}
          </span>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'STATUS',
      align: 'center',
      render: (row) => <SippmBadge status={row.status} type="proposal" />,
    },
  ];

  const recentPublikasiColumns: ColumnDef<SippmRecentPublikasiRow>[] = [
    {
      key: 'judul_artikel',
      label: 'ARTIKEL & JURNAL',
      render: (row) => (
        <div className="space-y-0.5 max-w-md">
          <span className="text-xs font-bold text-slate-800 line-clamp-1 block">
            {row.judul_artikel}
          </span>
          <span className="text-2xs text-slate-500 block">
            {row.nama_jurnal_prosiding || '-'} {row.volume_issue_tahun ? `• ${row.volume_issue_tahun}` : ''}
          </span>
        </div>
      ),
    },
    {
      key: 'dosen_nama',
      label: 'PENULIS / SUMBER',
      render: (row) => (
        <div className="space-y-0.5">
          <span className="text-xs font-semibold text-slate-800 block">{row.dosen_nama}</span>
          <span className="text-2xs text-slate-500 uppercase font-mono block">
            {row.sumber_sinkronisasi || 'manual'}
          </span>
        </div>
      ),
    },
    {
      key: 'indexing',
      label: 'INDEKS',
      align: 'center',
      render: (row) => (
        <Badge
          variant={
            row.indexing?.startsWith('scopus') || row.indexing === 'wos'
              ? 'success'
              : row.indexing?.startsWith('sinta')
                ? 'indigo'
                : 'secondary'
          }
          className="text-2xs font-mono"
        >
          {INDEXING_LABELS[row.indexing] || row.indexing || 'Lainnya'}
        </Badge>
      ),
    },
    {
      key: 'verified',
      label: 'VALIDASI',
      align: 'center',
      render: (row) => (
        <Badge variant={row.is_verified_lppm ? 'success' : 'warning'} className="text-2xs">
          {row.is_verified_lppm ? 'Terverifikasi' : 'Menunggu'}
        </Badge>
      ),
    },
  ];

  const pengumumanPdfUrl =
    activePengumuman?.file_signed_pdf_url || activePengumuman?.file_draft_pdf_url || null;

  return (
    <div className="animate-fade-in space-y-6">
      {/* 1. PAGE HEADER */}
      <PageHeader
        title="Dashboard Penelitian & Pengabdian (SIPPM)"
        description={
          isGlobalOrProdi
            ? 'Analitik proposal hibah, serapan anggaran, serta portofolio publikasi ilmiah & HKI terintegrasi'
            : 'Pantau rekap pengajuan proposal hibah, pencairan kontrak, dan portofolio publikasi Anda'
        }
        action={
          <div className="flex items-center gap-2 flex-wrap">
            {activePeriode && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-slate-200 text-slate-700">
                <Calendar size={14} style={{ color: 'var(--module-primary)' }} />
                {activePeriode.nama_gelombang} ({activePeriode.tahun_anggaran})
              </span>
            )}
            {canCreateProposal && (
              <Link href="/sippm/proposal" className="btn btn-primary no-underline">
                <Plus size={16} /> Ajukan Proposal
              </Link>
            )}
          </div>
        }
      />

      {/* 2. HERO BANNER (DYNAMIC MODULE COLOR) */}
      <Hero
        badge={scopeBadgeLabel}
        title={
          activePengumuman
            ? activePengumuman.hal_surat
            : 'Sistem Informasi Penelitian & Pengabdian Masyarakat'
        }
        description={
          activePengumuman ? (
            <>
              Nomor Surat: <strong>{activePengumuman.nomor_surat}</strong>
              {activePengumuman.tgl_buka_proposal && activePengumuman.tgl_tutup_proposal && (
                <>
                  {' '}&bull; Periode Pengajuan:{' '}
                  <strong>
                    {formatDate(activePengumuman.tgl_buka_proposal)} s/d{' '}
                    {formatDate(activePengumuman.tgl_tutup_proposal)}
                  </strong>
                </>
              )}
            </>
          ) : (
            'Kelola siklus penuh proposal penelitian & pengabdian masyarakat, penilaian reviewer, kontrak SPK & pencairan SIKEU, hingga sinkronisasi publikasi SISTER dan IKU 5.'
          )
        }
        actions={
          <div className="flex gap-3 flex-wrap">
            {canReadProposal && (
              <Link href="/sippm/proposal" className="btn hero-btn-glass no-underline">
                <FileText size={16} /> Daftar Proposal
              </Link>
            )}
            {canReadLuaran && (
              <Link href="/sippm/luaran/publikasi" className="btn hero-btn-glass no-underline">
                <BookOpen size={16} /> Portofolio Publikasi
              </Link>
            )}
            {pengumumanPdfUrl && canReadPengumuman && (
              <a
                href={pengumumanPdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn hero-btn-glass no-underline"
              >
                <FileDown size={16} /> Unduh Pengumuman
              </a>
            )}
          </div>
        }
      />

      {/* 3. KPI STAT CARDS (4 KOLOM) */}
      <div className="kpi-grid">
        <StatCard
          label="Total Proposal Riset & PkM"
          value={loading ? '...' : summary?.total_proposal ?? 0}
          icon={<FileText size={22} />}
          iconVariant="teal"
          footer={
            <span className="flex items-center gap-1">
              <TrendingUp size={14} />
              {summary?.proposal_penelitian ?? 0} Penelitian &bull; {summary?.proposal_pengabdian ?? 0} PkM
            </span>
          }
        />
        <StatCard
          label="Proposal Lolos & Berjalan"
          value={loading ? '...' : summary?.proposal_lolos_berjalan ?? 0}
          icon={<CheckCircle2 size={22} />}
          iconVariant="green"
          footer={`${summary?.proposal_review_revisi ?? 0} Dalam Review / Revisi`}
        />
        <StatCard
          label="Dana Hibah Disetujui"
          value={loading ? '...' : formatRupiah(summary?.total_anggaran_disetujui ?? 0)}
          icon={<Coins size={22} />}
          iconVariant="amber"
          footer={`Cair: ${formatRupiah(summary?.total_dana_cair ?? 0)} (${summary?.total_kontrak_aktif ?? 0} Kontrak)`}
        />
        <StatCard
          label="Publikasi & Luaran HKI"
          value={loading ? '...' : `${summary?.total_publikasi ?? 0} Artikel`}
          icon={<Award size={22} />}
          iconVariant="indigo"
          footer={`${summary?.publikasi_bereputasi ?? 0} Scopus/WoS • ${summary?.publikasi_sinta ?? 0} SINTA • ${summary?.total_hki_buku ?? 0} HKI/Buku`}
        />
      </div>

      {/* 3b. RINGKASAN TARGET & PROGRES IKU 5 (KHUSUS ADMIN PRODI & ADMIN LPPM) */}
      {isGlobalOrProdi && iku5Overview && iku5Overview.prodi_items.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <Target size={16} style={{ color: 'var(--module-primary)' }} />
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                  {iku5Overview.scope === 'prodi'
                    ? 'Target IKU 5 Program Studi (Ditetapkan LPPM)'
                    : 'Ringkasan Capaian Target IKU 5 Program Studi'}
                </h3>
              </div>
              <p className="text-2xs text-slate-500">
                {iku5Overview.scope === 'prodi'
                  ? 'Progres realisasi luaran dosen di prodi binaan Anda dibandingkan terhadap target yang ditetapkan LPPM.'
                  : `${iku5Overview.configured_prodi} dari ${iku5Overview.total_prodi} program studi sudah memiliki target IKU 5 (${iku5Overview.mencapai_count} mencapai target).`}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {canReadIku5 && (
                <Link href="/sippm/iku5-standards" className="no-underline">
                  <Button
                    variant="outline"
                    size="sm"
                    style={{
                      borderColor: 'var(--module-primary)',
                      color: 'var(--module-primary)',
                    }}
                  >
                    Buka Standar IKU 5
                  </Button>
                </Link>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {iku5Overview.prodi_items.slice(0, 6).map((prodiRow) => (
              <Link
                key={prodiRow.id}
                href={`/sippm/prodi/${prodiRow.id}/laporan`}
                className="block p-3.5 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors no-underline space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-bold text-slate-900 line-clamp-1">
                        {prodiRow.nama_prodi}
                      </span>
                      {prodiRow.is_own_prodi && (
                        <Badge variant="green" className="text-2xs">
                          Prodi Anda
                        </Badge>
                      )}
                    </div>
                    <div className="text-2xs text-slate-500">
                      TA {prodiRow.tahun_akademik} &bull; {prodiRow.total_dosen} Dosen
                    </div>
                  </div>
                  <Badge
                    variant={
                      prodiRow.status === 'mencapai'
                        ? 'green'
                        : prodiRow.status === 'dalam_progres'
                          ? 'yellow'
                          : prodiRow.status === 'belum_diatur'
                            ? 'gray'
                            : 'red'
                    }
                    className="text-2xs shrink-0"
                  >
                    {prodiRow.capaian_iku}%
                  </Badge>
                </div>

                <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.min(100, prodiRow.capaian_iku)}%`,
                      backgroundColor:
                        prodiRow.status === 'mencapai' ? '#10b981' : 'var(--module-primary)',
                    }}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-1 text-2xs text-slate-600">
                  <span>
                    Scopus {prodiRow.actual_scopus}/{prodiRow.target_scopus} &bull; SINTA{' '}
                    {prodiRow.actual_sinta}/{prodiRow.target_sinta} &bull; HKI {prodiRow.actual_hki}/
                    {prodiRow.target_hki}
                  </span>
                  {prodiRow.total_pending > 0 && (
                    <span className="text-amber-700 font-semibold">
                      +{prodiRow.total_pending} pending
                    </span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* 4. ANALITIK DASHBOARD (3 TAB SEGMENTASI + FILTER TAHUN) */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200">
          <div className="flex items-center gap-1 overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveTab('proposal')}
              className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold transition-all border-b-2 whitespace-nowrap cursor-pointer ${
                activeTab === 'proposal'
                  ? 'border-[var(--module-primary)] text-[var(--module-primary)] bg-[var(--module-primary-subtle)] rounded-t-lg'
                  : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
              }`}
            >
              <PieChart size={16} />
              Ringkasan &amp; Tren Hibah
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('luaran')}
              className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold transition-all border-b-2 whitespace-nowrap cursor-pointer ${
                activeTab === 'luaran'
                  ? 'border-[var(--module-primary)] text-[var(--module-primary)] bg-[var(--module-primary-subtle)] rounded-t-lg'
                  : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
              }`}
            >
              <BookOpen size={16} />
              Analitik Publikasi &amp; Indeks
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('anggaran')}
              className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold transition-all border-b-2 whitespace-nowrap cursor-pointer ${
                activeTab === 'anggaran'
                  ? 'border-[var(--module-primary)] text-[var(--module-primary)] bg-[var(--module-primary-subtle)] rounded-t-lg'
                  : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
              }`}
            >
              <Wallet size={16} />
              Kontrak &amp; Pencairan Dana
            </button>
          </div>

          <div className="flex items-center gap-2 pb-2 sm:pb-0">
            <span className="text-2xs text-slate-500 font-bold uppercase tracking-wider">
              Periode Tahun:
            </span>
            <div className="w-40">
              <Select
                value={selectedYear}
                onChange={(val) => setSelectedYear(String(val || 'all'))}
                options={yearOptions}
              />
            </div>
          </div>
        </div>

        {loading && !analytics ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center flex flex-col items-center justify-center gap-3">
            <div
              className="w-8 h-8 border-2 border-t-transparent rounded-full animate-spin"
              style={{ borderColor: 'var(--module-primary)', borderTopColor: 'transparent' }}
            />
            <span className="text-xs text-slate-500">Memuat visual analitik SIPPM...</span>
          </div>
        ) : analytics ? (
          <>
            {/* TAB 1: RINGKASAN & TREN HIBAH */}
            {activeTab === 'proposal' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <ProposalAnnualTrendChart data={analytics.proposal_by_tahun} />
                  <ProposalStatusBreakdownChart data={analytics.proposal_by_status} />
                </div>

                {isGlobalOrProdi && (
                  <ProdiProposalDistributionChart data={analytics.proposal_by_prodi} />
                )}

                <div className="card p-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div>
                      <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                        Aktivitas Proposal Terbaru
                      </h3>
                      <p className="text-2xs text-slate-400">
                        Daftar usulan penelitian dan pengabdian terkini sesuai hak akses Anda
                      </p>
                    </div>
                    {canReadProposal && (
                      <Link href="/sippm/proposal">
                        <Button variant="outline" size="sm" className="text-2xs">
                          Lihat Semua
                        </Button>
                      </Link>
                    )}
                  </div>
                  <DataTable
                    columns={recentProposalColumns}
                    data={analytics.recent_proposals}
                    emptyMessage="Belum ada proposal pada periode terpilih."
                  />
                </div>
              </div>
            )}

            {/* TAB 2: ANALITIK PUBLIKASI & INDEKS */}
            {activeTab === 'luaran' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <PublikasiIndexingChart data={analytics.publikasi_by_indexing} />
                  <PublikasiReputasiGauge
                    totalPublikasi={analytics.summary.total_publikasi}
                    bereputasi={analytics.summary.publikasi_bereputasi}
                    sinta={analytics.summary.publikasi_sinta}
                    terverifikasi={analytics.summary.publikasi_terverifikasi}
                  />
                </div>

                <HkiAndJenisSummaryChart
                  hkiData={analytics.hki_by_jenis}
                  jenisPublikasi={analytics.publikasi_by_jenis}
                />

                <div className="card p-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div>
                      <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                        Publikasi Ilmiah Terbaru
                      </h3>
                      <p className="text-2xs text-slate-400">
                        Artikel ilmiah terindeks SINTA / Scopus / WoS dan sinkronisasi SISTER
                      </p>
                    </div>
                    {canReadLuaran && (
                      <Link href="/sippm/luaran/publikasi">
                        <Button variant="outline" size="sm" className="text-2xs">
                          Kelola Publikasi
                        </Button>
                      </Link>
                    )}
                  </div>
                  <DataTable
                    columns={recentPublikasiColumns}
                    data={analytics.recent_publikasi}
                    emptyMessage="Belum ada data publikasi ilmiah tercatat."
                  />
                </div>
              </div>
            )}

            {/* TAB 3: KONTRAK & PENCAIRAN DANA */}
            {activeTab === 'anggaran' && (
              <div className="space-y-6">
                <PencairanDanaAnalyticsCard
                  anggaranDisetujui={analytics.summary.total_anggaran_disetujui}
                  pencairan={analytics.pencairan_by_termin}
                  totalKontrak={analytics.summary.total_kontrak_aktif}
                  spkApproved={analytics.summary.kontrak_spk_approved}
                />
              </div>
            )}
          </>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-slate-400">
            Data analitik dashboard SIPPM belum tersedia.
          </div>
        )}
      </div>

      {/* 5. QUICK NAVIGATION CARDS (ALA SIMPEG & SINAPRA) */}
      <div className="quick-nav-grid">
        {canReadProposal && (
          <Link href="/sippm/proposal" className="card quick-nav-card no-underline">
            <div className="flex items-center justify-between mb-4">
              <div
                className="module-card-icon-lg"
                style={{
                  backgroundColor: 'var(--module-primary-subtle)',
                  color: 'var(--module-primary)',
                }}
              >
                <FlaskConical size={22} />
              </div>
              <ArrowRight size={20} className="text-slate-400" />
            </div>
            <h3 className="text-lg font-bold mb-1">Proposal Riset &amp; PkM</h3>
            <p className="text-sm text-slate-500 leading-relaxed">
              Kelola pengajuan proposal baru, tim peneliti, logbook pelaksanaan, dan status seleksi.
            </p>
          </Link>
        )}

        {canReadLuaran && (
          <Link href="/sippm/luaran/publikasi" className="card quick-nav-card no-underline">
            <div className="flex items-center justify-between mb-4">
              <div className="module-card-icon-lg bg-indigo-50 text-indigo-600">
                <BookOpen size={22} />
              </div>
              <ArrowRight size={20} className="text-slate-400" />
            </div>
            <h3 className="text-lg font-bold mb-1">Portofolio Luaran &amp; SISTER</h3>
            <p className="text-sm text-slate-500 leading-relaxed">
              Pantau publikasi SINTA/Scopus, tarik data SISTER, serta validasi capaian HKI &amp; buku.
            </p>
          </Link>
        )}

        {(canReadKontrak || canReadPencairan) && (
          <Link
            href={canReadKontrak ? '/sippm/kontrak' : '/sippm/pencairan'}
            className="card quick-nav-card no-underline"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="module-card-icon-lg bg-amber-50 text-amber-600">
                <Wallet size={22} />
              </div>
              <ArrowRight size={20} className="text-slate-400" />
            </div>
            <h3 className="text-lg font-bold mb-1">Kontrak &amp; Pencairan Hibah</h3>
            <p className="text-sm text-slate-500 leading-relaxed">
              Monitor tanda tangan SPK kontrak hibah, laporan akhir, dan realisasi Termin I &amp; II.
            </p>
          </Link>
        )}

        {canReadReviewer && (
          <Link href="/sippm/reviewer" className="card quick-nav-card no-underline">
            <div className="flex items-center justify-between mb-4">
              <div className="module-card-icon-lg bg-emerald-50 text-emerald-600">
                <ClipboardCheck size={22} />
              </div>
              <ArrowRight size={20} className="text-slate-400" />
            </div>
            <h3 className="text-lg font-bold mb-1">Panel Penilaian Reviewer</h3>
            <p className="text-sm text-slate-500 leading-relaxed">
              Evaluasi substansi proposal hibah, input skor rubrik penilaian, dan rekomendasi pendanaan.
            </p>
          </Link>
        )}

        {canReadIku5 && (
          <Link href="/sippm/iku5-standards" className="card quick-nav-card no-underline">
            <div className="flex items-center justify-between mb-4">
              <div className="module-card-icon-lg bg-emerald-50 text-emerald-600">
                <Building2 size={22} />
              </div>
              <ArrowRight size={20} className="text-slate-400" />
            </div>
            <h3 className="text-lg font-bold mb-1">Standar &amp; Capaian IKU 5</h3>
            <p className="text-sm text-slate-500 leading-relaxed">
              Pantau target tahunan LPPM serta realisasi publikasi, HKI, buku, dan hibah tiap program studi.
            </p>
          </Link>
        )}

        {canReadPengumuman && !canReadReviewer && (
          <Link href="/sippm/pengumuman" className="card quick-nav-card no-underline">
            <div className="flex items-center justify-between mb-4">
              <div className="module-card-icon-lg bg-sky-50 text-sky-600">
                <Megaphone size={22} />
              </div>
              <ArrowRight size={20} className="text-slate-400" />
            </div>
            <h3 className="text-lg font-bold mb-1">Pengumuman Hibah Resmi</h3>
            <p className="text-sm text-slate-500 leading-relaxed">
              Lihat surat edaran penerimaan proposal, jadwal pelaksanaan, dan daftar penerima hibah.
            </p>
          </Link>
        )}
      </div>
    </div>
  );
}
