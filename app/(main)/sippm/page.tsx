'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  FileText,
  ClipboardCheck,
  FileCheck,
  CreditCard,
  BookOpen,
  ArrowRight,
  Sliders,
  CheckCircle2,
  type LucideIcon,
} from 'lucide-react';
import { SippmHero } from '@/components/sippm/SippmHero';
import { sippmService } from '@/services/sippm.service';

interface QuickAccessCard {
  href: string;
  title: string;
  description: string;
  icon: LucideIcon;
}

const QUICK_ACCESS_CARDS: QuickAccessCard[] = [
  {
    href: '/sippm/proposal',
    title: 'Proposal Usulan Hibah',
    description: 'Pengajuan proposal riset & PkM, anggota tim, serta persetujuan LPPM.',
    icon: FileText,
  },
  {
    href: '/sippm/reviewer',
    title: 'Portal Reviewer',
    description: 'Plotting Dual Reviewer LPPM & desk evaluation scoring rubrik.',
    icon: ClipboardCheck,
  },
  {
    href: '/sippm/kontrak',
    title: 'Kontrak Hibah SPK',
    description: 'Penerbitan surat perjanjian kerja legal dan alokasi nominal disetujui.',
    icon: FileCheck,
  },
  {
    href: '/sippm/pencairan',
    title: 'Pencairan Dana & LPJ',
    description: 'Disbursement Termin 1 (70%) & Termin 2 (30%) beserta LPJ keuangan.',
    icon: CreditCard,
  },
  {
    href: '/sippm/luaran/publikasi',
    title: 'Publikasi & HKI Kampus',
    description: 'Registry luaran jurnal Scopus/SINTA serta sertifikat HKI/Paten.',
    icon: BookOpen,
  },
  {
    href: '/sippm/iku5-standards',
    title: 'Standar IKU 5 per Prodi',
    description: 'Konfigurasi target luaran Scopus, Sinta, Hibah & HKI per Program Studi.',
    icon: Sliders,
  },
];

export default function SippmDashboardPage() {
  const [upmMetrics, setUpmMetrics] = useState<any>(null);

  useEffect(() => {
    const fetchMetrics = async () => {
      try {
        const res = await sippmService.getUpmMetrics();
        if (res.data) setUpmMetrics(res.data);
      } catch (err) {
        console.error('Failed to load UPM metrics', err);
      }
    };
    fetchMetrics();
  }, []);

  return (
    <div className="space-y-6 pb-12">
      {/* Hero Banner (Mengikuti Warna Modul Dinamis SSO) */}
      <SippmHero
        capaianIku={upmMetrics?.capaian_iku || 118}
        totalPublikasi={upmMetrics?.total_publikasi_verified || 18}
        totalDanaDisetujui={upmMetrics?.total_dana_approved || 350000000}
      />

      {/* Active SIPPM Hibah Announcement Banner */}
      <div className="bg-sippm-hero p-6 rounded-2xl shadow-xl relative overflow-hidden">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div className="space-y-1 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-0.5 bg-white/20 text-white text-xs font-extrabold rounded-full border border-white/25 backdrop-blur-sm">
                PERIODE HIBAH INSTITUSI AKTIF
              </span>
              <span className="text-xs text-white/80 font-medium">
                T.A. 2026 • Politeknik Indonusa Surakarta
              </span>
            </div>
            <h3 className="text-lg font-extrabold mt-1 text-white">
              Penerimaan Proposal PPM Hibah Institusi Tahun 2026 Telah Dibuka!
            </h3>
            <p className="text-xs text-white/85">
              Pengusulan proposal Penelitian &amp; Pengabdian kepada Masyarakat (PPM) Hibah Institusi telah resmi dibuka. Dosen ber-NIDN maupun Dosen Tetap Yayasan dapat mengajukan proposal secara daring.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/sippm/pengumuman"
              className="btn hero-btn-glass text-xs flex items-center gap-1.5"
            >
              <FileText size={14} /> Surat Pengumuman Hibah
            </Link>
            <Link
              href="/sippm/proposal/create"
              className="btn hero-btn-white text-xs font-extrabold shadow-lg flex items-center gap-1.5"
            >
              <CheckCircle2 size={14} /> Buat &amp; Pengajuan Proposal Sekarang →
            </Link>
          </div>
        </div>
      </div>

      {/* Main Menu Grid / Quick Access Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {QUICK_ACCESS_CARDS.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.href}
              href={card.href}
              className="card p-6 hover:shadow-lg transition-all duration-200 border-l-4 group bg-white"
              style={{ borderLeftColor: 'var(--module-primary, var(--primary-600))' }}
            >
              <div className="flex items-center justify-between mb-4">
                <div
                  className="w-12 h-12 rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform"
                  style={{
                    backgroundColor: 'var(--module-primary-subtle, var(--primary-50))',
                    color: 'var(--module-primary, var(--primary-600))',
                  }}
                >
                  <Icon size={24} />
                </div>
                <ArrowRight
                  size={20}
                  className="text-slate-400 group-hover:text-[var(--module-primary)] group-hover:translate-x-1 transition-all"
                />
              </div>
              <h3 className="text-lg font-black text-slate-900 group-hover:text-[var(--module-primary)] transition-colors">
                {card.title}
              </h3>
              <p className="text-xs text-slate-500 mt-1 font-medium">{card.description}</p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
