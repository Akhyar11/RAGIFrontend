'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import CbtBankSoalTab from '@/components/spmb/cbt/CbtBankSoalTab';
import CbtPeriodeTab from '@/components/spmb/cbt/CbtPeriodeTab';
import CbtRekapTab from '@/components/spmb/cbt/CbtRekapTab';
import { useAuth } from '@/hooks/useAuth';
import { BarChart3, BookOpen, CalendarClock, ShieldAlert, Tags } from 'lucide-react';

type TabKey = 'periode' | 'bank-soal' | 'rekap';

function SpmbCbtKelolaContent() {
  const { hasPermission, is_loading: authLoading } = useAuth();
  const router = useRouter();
  const requestedTab = useSearchParams().get('tab');
  const [activeTab, setActiveTab] = useState<TabKey>(
    requestedTab === 'rekap' || requestedTab === 'bank-soal' ? requestedTab : 'periode'
  );
  const [actionSlot, setActionSlot] = useState<HTMLDivElement | null>(null);

  const canReadBankSoal =
    hasPermission('spmb.cbt.read') ||
    hasPermission('spmb.cbt.manage') ||
    hasPermission('spmb.manage');
  const canReadRekap = canReadBankSoal || hasPermission('spmb.laporan.read');
  const canRead = canReadBankSoal || canReadRekap;
  const canManage = hasPermission('spmb.cbt.manage') || hasPermission('spmb.manage');

  const tabs: Array<{ key: TabKey; label: string; icon: typeof CalendarClock }> = [
    ...(canReadBankSoal
      ? [
          { key: 'periode' as const, label: 'Periode Ujian CBT', icon: CalendarClock },
          { key: 'bank-soal' as const, label: 'Bank Soal', icon: BookOpen },
        ]
      : []),
    ...(canReadRekap
      ? [{ key: 'rekap' as const, label: 'Rekap Hasil Periode', icon: BarChart3 }]
      : []),
  ];
  const visibleActiveTab = tabs.some((tab) => tab.key === activeTab) ? activeTab : tabs[0]?.key;

  if (!authLoading && !canRead) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Manajemen Ujian CBT & Rekap"
          description="Kelola bank soal, periode ujian CBT, dan rekap hasil evaluasi calon mahasiswa."
          breadcrumbs={[
            { label: 'SPMB', href: '/spmb' },
            { label: 'Manajemen CBT' },
          ]}
        />
        <Card className="p-4 md:p-6">
          <EmptyState
            icon={<ShieldAlert className="h-10 w-10 text-slate-400" />}
            title="Akses Ditolak"
            description="Anda tidak memiliki hak akses (spmb.cbt.read) untuk membuka halaman pengelolaan Ujian CBT SPMB."
          />
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Manajemen Ujian CBT & Rekap"
        description="Kelola bank soal, tentukan soal aktif per periode pendaftaran, dan rekap hasil kelayakan beasiswa/matrikulasi calon mahasiswa."
        breadcrumbs={[
          { label: 'SPMB', href: '/spmb' },
          { label: 'Manajemen CBT' },
        ]}
        action={
          <>
            {canReadBankSoal && (
              <Button
                variant="outline"
                icon={<Tags size={16} />}
                onClick={() => router.push('/spmb/cbt/kelola/kategori')}
              >
                Kategori Soal
              </Button>
            )}
            {/* Tombol Filter/Tambah milik tab aktif dipasang di sini. */}
            <div ref={setActionSlot} className="flex flex-wrap items-center gap-2" />
          </>
        }
      />

      <div className="flex gap-1 overflow-x-auto border-b border-slate-200">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = visibleActiveTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-2 rounded-t-lg border-b-2 whitespace-nowrap px-4 py-2.5 text-xs font-semibold transition ${
                active
                  ? 'border-[var(--module-primary)] bg-[var(--module-primary-subtle)] text-[var(--module-primary)]'
                  : 'border-transparent text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {visibleActiveTab === 'bank-soal' && <CbtBankSoalTab canManage={canManage} actionSlot={actionSlot} />}
      {visibleActiveTab === 'periode' && <CbtPeriodeTab canManage={canManage} actionSlot={actionSlot} />}
      {visibleActiveTab === 'rekap' && <CbtRekapTab canManage={canManage} canReview={canReadBankSoal} actionSlot={actionSlot} />}
    </div>
  );
}

export default function SpmbCbtKelolaPage() {
  return (
    <Suspense fallback={null}>
      <SpmbCbtKelolaContent />
    </Suspense>
  );
}
