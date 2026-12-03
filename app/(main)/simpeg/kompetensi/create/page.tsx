'use client';

import { Suspense, useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, Award, FileCheck, GraduationCap } from 'lucide-react';

import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { KompetensiFormView, type KompetensiTabType } from '@/components/simpeg/KompetensiFormView';

function resolveTab(param: string | null): KompetensiTabType {
  if (param === 'tes') return 'tes';
  if (param === 'pelatihan') return 'pelatihan';
  return 'sertifikasi';
}

function CreateKompetensiContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<KompetensiTabType>(() => resolveTab(searchParams.get('tab')));

  useEffect(() => {
    setActiveTab(resolveTab(searchParams.get('tab')));
  }, [searchParams]);

  const handleTabChange = (nextTab: KompetensiTabType) => {
    setActiveTab(nextTab);
    router.replace(`/simpeg/kompetensi/create?tab=${nextTab}`, { scroll: false });
  };

  const titleByTab: Record<KompetensiTabType, string> = {
    sertifikasi: 'Tambah Sertifikasi Dosen',
    tes: 'Tambah Riwayat Tes Kemampuan',
    pelatihan: 'Tambah Riwayat Pelatihan & Workshop',
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title={titleByTab[activeTab]}
        description="Formulir pencatatan kompetensi dosen dan pegawai pada halaman khusus."
        action={
          <Button
            variant="outline"
            onClick={() => router.push(`/simpeg/kompetensi?tab=${activeTab}`)}
            style={{ borderColor: 'var(--module-primary)', color: 'var(--module-primary)' }}
          >
            <ArrowLeft size={16} className="mr-2" /> Kembali
          </Button>
        }
      />

      {/* Tab Navigasi Horizontal Standar */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 gap-2 overflow-x-auto">
        <Button
          type="button"
          variant="tab"
          onClick={() => handleTabChange('sertifikasi')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-t-lg transition-all border-b-2 cursor-pointer whitespace-nowrap ${
            activeTab === 'sertifikasi'
              ? 'border-[var(--module-primary)] text-[var(--module-primary)] bg-[var(--module-primary-subtle)]'
              : 'border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
          }`}
        >
          <Award size={16} /> Sertifikasi Dosen
        </Button>

        <Button
          type="button"
          variant="tab"
          onClick={() => handleTabChange('tes')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-t-lg transition-all border-b-2 cursor-pointer whitespace-nowrap ${
            activeTab === 'tes'
              ? 'border-[var(--module-primary)] text-[var(--module-primary)] bg-[var(--module-primary-subtle)]'
              : 'border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
          }`}
        >
          <FileCheck size={16} /> Riwayat Tes
        </Button>

        <Button
          type="button"
          variant="tab"
          onClick={() => handleTabChange('pelatihan')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-t-lg transition-all border-b-2 cursor-pointer whitespace-nowrap ${
            activeTab === 'pelatihan'
              ? 'border-[var(--module-primary)] text-[var(--module-primary)] bg-[var(--module-primary-subtle)]'
              : 'border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
          }`}
        >
          <GraduationCap size={16} /> Pelatihan & Workshop
        </Button>
      </div>

      <KompetensiFormView key={activeTab} tab={activeTab} mode="create" />
    </div>
  );
}

export default function CreateKompetensiPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6 animate-fade-in">
          <div className="h-16 bg-slate-100 rounded-xl animate-pulse" />
          <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
        </div>
      }
    >
      <CreateKompetensiContent />
    </Suspense>
  );
}
