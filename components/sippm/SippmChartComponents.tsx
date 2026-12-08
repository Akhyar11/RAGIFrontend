'use client';

import React, { useState } from 'react';
import {
  TrendingUp,
  PieChart,
  Award,
  BookOpen,
  Building2,
  Coins,
  CheckCircle2,
  Layers,
} from 'lucide-react';
import type {
  SippmProposalStatusBucket,
  SippmProposalYearlyPoint,
  SippmProdiProposalPoint,
  SippmPublikasiIndexBucket,
  SippmPublikasiJenisBucket,
  SippmHkiJenisBucket,
} from '@/types/sippm.types';

const formatRupiahShort = (amount: number): string => {
  if (!amount) return 'Rp 0';
  if (amount >= 1_000_000_000) return `Rp ${(amount / 1_000_000_000).toFixed(2)} M`;
  if (amount >= 1_000_000) return `Rp ${(amount / 1_000_000).toFixed(1)} Jt`;
  return `Rp ${amount.toLocaleString('id-ID')}`;
};

// ============================================================================
// 1. TREN PROPOSAL PENELITIAN & PENGABDIAN PER TAHUN
// ============================================================================

export function ProposalAnnualTrendChart({ data }: { data: SippmProposalYearlyPoint[] }) {
  const [hoveredYear, setHoveredYear] = useState<SippmProposalYearlyPoint | null>(null);

  const maxVal = Math.max(1, ...data.map((d) => Math.max(d.total, d.penelitian + d.pengabdian)));

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex flex-col justify-between h-full">
      <div className="pb-3 border-b border-slate-100 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <TrendingUp size={18} style={{ color: 'var(--module-primary)' }} className="shrink-0" />
              <span>Tren Proposal Penelitian &amp; Pengabdian</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Perbandingan jumlah pengajuan tahunan &amp; tingkat kelulusan hibah
            </p>
          </div>
          {hoveredYear && (
            <div className="text-2xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 font-mono text-slate-700 shrink-0">
              <strong>{hoveredYear.tahun}:</strong> {hoveredYear.total} proposal ({hoveredYear.lolos} lolos)
            </div>
          )}
        </div>

        <div className="flex items-center gap-4 text-xs pt-1 flex-wrap">
          <span className="flex items-center gap-1.5 text-slate-700 font-medium">
            <span
              className="w-2.5 h-2.5 rounded-full inline-block shrink-0"
              style={{ backgroundColor: 'var(--module-primary)' }}
            />
            Penelitian
          </span>
          <span className="flex items-center gap-1.5 text-slate-700 font-medium">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block shrink-0" />
            Pengabdian (PkM)
          </span>
          <span className="flex items-center gap-1.5 text-slate-700 font-medium">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block shrink-0" />
            Lolos / Berjalan
          </span>
        </div>
      </div>

      <div className="pt-6 pb-2">
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3 h-48 items-end border-b border-slate-200 px-2">
          {data.map((item) => {
            const pHeight = item.penelitian > 0 ? Math.max(8, (item.penelitian / maxVal) * 100) : 0;
            const pkmHeight = item.pengabdian > 0 ? Math.max(8, (item.pengabdian / maxVal) * 100) : 0;
            const lolosHeight = item.lolos > 0 ? Math.max(8, (item.lolos / maxVal) * 100) : 0;
            const isHovered = hoveredYear?.tahun === item.tahun;

            return (
              <div
                key={item.tahun}
                onMouseEnter={() => setHoveredYear(item)}
                onMouseLeave={() => setHoveredYear(null)}
                className={`flex flex-col items-center justify-end h-full rounded-t-lg transition-colors px-1 cursor-pointer ${
                  isHovered ? 'bg-slate-50' : ''
                }`}
              >
                <span className="text-2xs font-mono font-bold text-slate-700 mb-1.5">
                  {item.total}
                </span>
                <div className="flex items-end justify-center gap-1 w-full h-36">
                  <div
                    className="w-3.5 sm:w-4 rounded-t-sm transition-all duration-300"
                    style={{
                      height: `${Math.max(4, pHeight)}%`,
                      backgroundColor: item.penelitian > 0 ? 'var(--module-primary)' : '#e2e8f0',
                    }}
                    title={`Penelitian: ${item.penelitian}`}
                  />
                  <div
                    className={`w-3.5 sm:w-4 rounded-t-sm transition-all duration-300 ${
                      item.pengabdian > 0 ? 'bg-amber-400' : 'bg-slate-200'
                    }`}
                    style={{ height: `${Math.max(4, pkmHeight)}%` }}
                    title={`Pengabdian: ${item.pengabdian}`}
                  />
                  <div
                    className={`w-3.5 sm:w-4 rounded-t-sm transition-all duration-300 ${
                      item.lolos > 0 ? 'bg-emerald-500' : 'bg-slate-200'
                    }`}
                    style={{ height: `${Math.max(4, lolosHeight)}%` }}
                    title={`Lolos: ${item.lolos}`}
                  />
                </div>
                <span className="text-xs font-bold text-slate-700 mt-2">{item.tahun}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 2. DISTRIBUSI STATUS PROPOSAL HIBAH
// ============================================================================

export function ProposalStatusBreakdownChart({ data }: { data: SippmProposalStatusBucket[] }) {
  const totalCount = data.reduce((sum, item) => sum + item.count, 0);

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex flex-col justify-between h-full">
      <div className="pb-3 border-b border-slate-100 flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
            <PieChart size={18} style={{ color: 'var(--module-primary)' }} className="shrink-0" />
            <span>Status Tahapan Proposal</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Sebaran proposal dari pengajuan hingga penyelesaian luaran
          </p>
        </div>
        <span className="text-2xs font-mono font-bold px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 shrink-0">
          {totalCount} Total
        </span>
      </div>

      <div className="pt-4 space-y-3.5 my-auto">
        {data.map((item) => {
          const width = item.count === 0 ? 0 : Math.max(4, Math.min(100, item.percentage));

          return (
            <div key={item.status} className="space-y-1.5">
              <div className="flex justify-between items-center text-xs">
                <span className="font-semibold text-slate-700 flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: item.count > 0 ? item.color : '#cbd5e1' }}
                  />
                  {item.label}
                </span>
                <span className="font-mono text-xs text-slate-600">
                  <strong className="text-slate-900">{item.count}</strong>{' '}
                  <span className="text-2xs text-slate-400">({item.percentage}%)</span>
                </span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                {width > 0 && (
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${width}%`, backgroundColor: item.color }}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================================
// 3. DISTRIBUSI PROPOSAL & ANGGARAN PER PROGRAM STUDI
// ============================================================================

export function ProdiProposalDistributionChart({ data }: { data: SippmProdiProposalPoint[] }) {
  const maxTotal = Math.max(1, ...data.map((d) => d.total));

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
      <div className="pb-3 border-b border-slate-100 flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
            <Building2 size={18} style={{ color: 'var(--module-primary)' }} className="shrink-0" />
            <span>Distribusi Proposal &amp; Pendanaan per Program Studi</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Kontribusi penelitian dan pengabdian masyarakat antar unit program studi
          </p>
        </div>
      </div>

      {data.length === 0 ? (
        <div className="py-8 text-center text-xs text-slate-400">
          Belum ada data proposal pada periode terpilih.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data.map((prodi) => {
            const penWidth = prodi.total > 0 ? (prodi.penelitian / maxTotal) * 100 : 0;
            const pkmWidth = prodi.total > 0 ? (prodi.pengabdian / maxTotal) * 100 : 0;

            return (
              <div key={`${prodi.prodi_id}-${prodi.kode_prodi}`} className="p-3.5 rounded-xl bg-slate-50/70 border border-slate-200/80 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-slate-800">{prodi.nama_prodi}</div>
                    <div className="text-2xs text-slate-500 font-mono">
                      P: {prodi.penelitian} &bull; PkM: {prodi.pengabdian} &bull; Dana: {formatRupiahShort(prodi.dana_disetujui)}
                    </div>
                  </div>
                  <span
                    className="text-2xs font-mono font-bold px-2 py-0.5 rounded-md shrink-0"
                    style={{
                      backgroundColor: 'var(--module-primary-subtle)',
                      color: 'var(--module-primary)',
                    }}
                  >
                    {prodi.total} Proposal
                  </span>
                </div>
                <div className="w-full bg-slate-200/70 rounded-full h-2 overflow-hidden flex">
                  {penWidth > 0 && (
                    <div
                      className="h-full transition-all duration-500"
                      style={{ width: `${penWidth}%`, backgroundColor: 'var(--module-primary)' }}
                      title={`Penelitian: ${prodi.penelitian}`}
                    />
                  )}
                  {pkmWidth > 0 && (
                    <div
                      className="h-full bg-amber-400 transition-all duration-500"
                      style={{ width: `${pkmWidth}%` }}
                      title={`Pengabdian: ${prodi.pengabdian}`}
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 4. ANALITIK INDEKS PUBLIKASI ILMIAH (SCOPUS Q1-Q4, WOS, SINTA 1-6)
// ============================================================================

export function PublikasiIndexingChart({ data }: { data: SippmPublikasiIndexBucket[] }) {
  const maxCount = Math.max(1, ...data.map((d) => d.count));

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex flex-col justify-between h-full">
      <div className="pb-3 border-b border-slate-100 space-y-1">
        <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
          <BookOpen size={18} style={{ color: 'var(--module-primary)' }} className="shrink-0" />
          <span>Sebaran Indeks Publikasi (Scopus, WoS &amp; SINTA 1–6)</span>
        </h3>
        <p className="text-xs text-slate-500">
          Klasifikasi peringkat jurnal ilmiah terindeks nasional dan internasional
        </p>
      </div>

      <div className="pt-5 space-y-2.5">
        {data.map((bucket) => {
          const barWidth = bucket.count === 0 ? 0 : Math.max(3, (bucket.count / maxCount) * 100);

          return (
            <div key={bucket.key} className="grid grid-cols-12 items-center gap-2 text-xs">
              <div className="col-span-4 sm:col-span-3 flex items-center gap-1.5 font-semibold text-slate-700 truncate">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: bucket.count > 0 ? bucket.color : '#cbd5e1' }}
                />
                <span className="truncate">{bucket.label}</span>
              </div>
              <div className="col-span-5 sm:col-span-6">
                <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                  {barWidth > 0 && (
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${barWidth}%`, backgroundColor: bucket.color }}
                    />
                  )}
                </div>
              </div>
              <div className="col-span-3 text-right font-mono text-xs text-slate-700">
                <strong>{bucket.count}</strong>{' '}
                <span className="text-2xs text-slate-400">({bucket.percentage}%)</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================================
// 5. GAUGE RASIO PUBLIKASI TERINDEKS & VERIFIKASI LPPM
// ============================================================================

export function PublikasiReputasiGauge({
  totalPublikasi,
  bereputasi,
  sinta,
  terverifikasi,
}: {
  totalPublikasi: number;
  bereputasi: number;
  sinta: number;
  terverifikasi: number;
}) {
  const indexedTotal = bereputasi + sinta;
  const lainnya = Math.max(0, totalPublikasi - indexedTotal);
  const indexedPct = totalPublikasi > 0 ? Math.round((indexedTotal / totalPublikasi) * 100) : 0;
  const reputasiDeg = totalPublikasi > 0 ? (bereputasi / totalPublikasi) * 360 : 0;
  const sintaDeg = totalPublikasi > 0 ? (sinta / totalPublikasi) * 360 : 0;

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex flex-col justify-between h-full">
      <div className="pb-3 border-b border-slate-100 space-y-1">
        <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
          <Award size={18} className="text-emerald-600 shrink-0" />
          <span>Rasio Publikasi Terindeks &amp; Validasi</span>
        </h3>
        <p className="text-xs text-slate-500">
          Proporsi luaran terindeks Scopus/WoS &amp; SINTA terhadap total publikasi
        </p>
      </div>

      <div className="flex-1 flex flex-col sm:flex-row items-center justify-around gap-6 py-6 my-auto">
        <div
          className="relative w-44 h-44 rounded-full flex items-center justify-center shrink-0 shadow-inner"
          style={{
            background:
              totalPublikasi > 0
                ? `conic-gradient(#10b981 0deg ${reputasiDeg}deg, #6366f1 ${reputasiDeg}deg ${reputasiDeg + sintaDeg}deg, #cbd5e1 ${reputasiDeg + sintaDeg}deg 360deg)`
                : '#e2e8f0',
          }}
        >
          <div className="w-32 h-32 rounded-full bg-white flex flex-col items-center justify-center text-center shadow-xs p-2">
            <span className="text-3xl font-black text-slate-800 font-mono leading-none">
              {indexedPct}%
            </span>
            <span className="text-2xs font-semibold text-slate-500 mt-1">
              Terindeks
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-2.5 w-full sm:max-w-60">
          <div className="p-2.5 rounded-lg bg-emerald-50/80 border border-emerald-200/70 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
              <span className="text-xs font-semibold text-emerald-950">Scopus &amp; WoS</span>
            </div>
            <span className="font-mono font-bold text-xs text-emerald-800">{bereputasi} Artikel</span>
          </div>

          <div className="p-2.5 rounded-lg bg-indigo-50/80 border border-indigo-200/70 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 shrink-0" />
              <span className="text-xs font-semibold text-indigo-950">SINTA 1 – 6</span>
            </div>
            <span className="font-mono font-bold text-xs text-indigo-800">{sinta} Artikel</span>
          </div>

          <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-400 shrink-0" />
              <span className="text-xs font-semibold text-slate-700">Lainnya</span>
            </div>
            <span className="font-mono font-bold text-xs text-slate-700">{lainnya} Artikel</span>
          </div>

          <div className="text-xs text-slate-500 px-1 pt-2 flex justify-between border-t border-slate-100">
            <span>Terverifikasi LPPM:</span>
            <span className="font-mono font-bold text-xs text-slate-800">
              {terverifikasi} / {totalPublikasi}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 6. HKI, PATEN & BUKU LUARAN + JENIS PUBLIKASI
// ============================================================================

export function HkiAndJenisSummaryChart({
  hkiData,
  jenisPublikasi,
}: {
  hkiData: SippmHkiJenisBucket[];
  jenisPublikasi: SippmPublikasiJenisBucket[];
}) {
  const maxHki = Math.max(1, ...hkiData.map((d) => d.count));
  const maxJenis = Math.max(1, ...jenisPublikasi.map((d) => d.count));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
        <div className="pb-3 border-b border-slate-100">
          <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
            <Layers size={18} style={{ color: 'var(--module-primary)' }} className="shrink-0" />
            <span>Klasifikasi Jenis Publikasi</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Komposisi artikel berdasarkan kategori jurnal &amp; prosiding
          </p>
        </div>
        <div className="space-y-3">
          {jenisPublikasi.map((item) => {
            const width = item.count === 0 ? 0 : Math.max(4, (item.count / maxJenis) * 100);
            return (
              <div key={item.jenis} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-slate-700">{item.label}</span>
                  <strong className="font-mono text-slate-900">{item.count}</strong>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                  {width > 0 && (
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${width}%`, backgroundColor: 'var(--module-primary)' }}
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
        <div className="pb-3 border-b border-slate-100">
          <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
            <CheckCircle2 size={18} className="text-indigo-600 shrink-0" />
            <span>Portofolio HKI, Paten &amp; Buku</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Capaian kekayaan intelektual dan penerbitan buku dosen
          </p>
        </div>
        <div className="space-y-3">
          {hkiData.map((item) => {
            const width = item.count === 0 ? 0 : Math.max(4, (item.count / maxHki) * 100);
            return (
              <div key={item.jenis} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-slate-700">{item.label}</span>
                  <span className="font-mono text-slate-700">
                    <strong className="text-slate-900">{item.count}</strong>{' '}
                    <span className="text-2xs text-emerald-600">({item.verified} verified)</span>
                  </span>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                  {width > 0 && (
                    <div
                      className="h-full rounded-full bg-indigo-500 transition-all duration-500"
                      style={{ width: `${width}%` }}
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 7. REALISASI ANGGARAN HIBAH & PENCAIRAN TERMIN (SIKEU)
// ============================================================================

export function PencairanDanaAnalyticsCard({
  anggaranDisetujui,
  pencairan,
  totalKontrak,
  spkApproved,
}: {
  anggaranDisetujui: number;
  pencairan: {
    termin_1_cair: number;
    termin_1_pending: number;
    termin_2_cair: number;
    termin_2_pending: number;
    nominal_cair: number;
    nominal_pending: number;
  };
  totalKontrak: number;
  spkApproved: number;
}) {
  const realisasiPct =
    anggaranDisetujui > 0 ? Math.min(100, Math.round((pencairan.nominal_cair / anggaranDisetujui) * 100)) : 0;
  const spkPct = totalKontrak > 0 ? Math.min(100, Math.round((spkApproved / totalKontrak) * 100)) : 0;
  const t1Total = Math.max(1, pencairan.termin_1_cair + pencairan.termin_1_pending);
  const t2Total = Math.max(1, pencairan.termin_2_cair + pencairan.termin_2_pending);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
        <div className="pb-3 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <Coins size={18} style={{ color: 'var(--module-primary)' }} className="shrink-0" />
              <span>Realisasi Anggaran &amp; SPK Kontrak</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Rasio pencairan hibah terhadap pagu kontrak disetujui (Integrasi SIKEU)
            </p>
          </div>
          <span className="text-2xs font-mono font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700">
            {realisasiPct}% Cair
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80">
            <span className="text-2xs text-slate-500 uppercase font-bold block">Anggaran Disetujui</span>
            <span className="text-sm font-bold font-mono text-slate-900 mt-1 block">
              {formatRupiahShort(anggaranDisetujui)}
            </span>
          </div>
          <div className="p-3 rounded-lg bg-emerald-50/70 border border-emerald-200/70">
            <span className="text-2xs text-emerald-700 uppercase font-bold block">Sudah Dicairkan</span>
            <span className="text-sm font-bold font-mono text-emerald-800 mt-1 block">
              {formatRupiahShort(pencairan.nominal_cair)}
            </span>
          </div>
          <div className="p-3 rounded-lg bg-amber-50/70 border border-amber-200/70">
            <span className="text-2xs text-amber-700 uppercase font-bold block">Menunggu Proses</span>
            <span className="text-sm font-bold font-mono text-amber-800 mt-1 block">
              {formatRupiahShort(pencairan.nominal_pending)}
            </span>
          </div>
        </div>

        <div className="space-y-3 pt-1 text-xs">
          <div className="space-y-1">
            <div className="flex justify-between">
              <span className="font-medium text-slate-600">Serapan Anggaran Dicairkan</span>
              <strong className="font-mono text-slate-800">{realisasiPct}%</strong>
            </div>
            <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${realisasiPct}%`, backgroundColor: 'var(--module-primary)' }}
              />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between">
              <span className="font-medium text-slate-600">Kelengkapan SPK Bertanda Tangan</span>
              <strong className="font-mono text-slate-800">
                {spkApproved} / {totalKontrak} ({spkPct}%)
              </strong>
            </div>
            <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                style={{ width: `${spkPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
        <div className="pb-3 border-b border-slate-100">
          <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
            <CheckCircle2 size={18} className="text-amber-500 shrink-0" />
            <span>Status Pencairan per Termin</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Progres penyaluran Termin I (70% awal) &amp; Termin II (30% luaran)
          </p>
        </div>

        <div className="space-y-4 pt-2 text-xs">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
            <div className="flex justify-between items-center">
              <span className="font-bold text-slate-800">Termin I (Tahap Awal / 70%)</span>
              <span className="font-mono text-2xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                {pencairan.termin_1_cair} Cair &bull; {pencairan.termin_1_pending} Pending
              </span>
            </div>
            <div className="w-full bg-slate-200 rounded-full h-2.5 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                style={{
                  width: `${
                    pencairan.termin_1_cair + pencairan.termin_1_pending > 0
                      ? Math.round((pencairan.termin_1_cair / t1Total) * 100)
                      : 0
                  }%`,
                }}
              />
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
            <div className="flex justify-between items-center">
              <span className="font-bold text-slate-800">Termin II (Tahap Akhir / 30%)</span>
              <span className="font-mono text-2xs font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
                {pencairan.termin_2_cair} Cair &bull; {pencairan.termin_2_pending} Pending
              </span>
            </div>
            <div className="w-full bg-slate-200 rounded-full h-2.5 overflow-hidden">
              <div
                className="h-full rounded-full bg-indigo-500 transition-all duration-500"
                style={{
                  width: `${
                    pencairan.termin_2_cair + pencairan.termin_2_pending > 0
                      ? Math.round((pencairan.termin_2_cair / t2Total) * 100)
                      : 0
                  }%`,
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
