'use client';

import React, { Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, ArrowRight, FlaskConical, HeartHandshake } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { ProposalForm } from '@/components/sippm/ProposalForm';

function CreateProposalChooserInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const jenisParam = searchParams.get('jenis');

  if (jenisParam === 'penelitian' || jenisParam === 'pengabdian') {
    return <ProposalForm mode="create" jenis={jenisParam} />;
  }

  return (
    <div className="animate-fade-in space-y-6 w-full pb-12">
      <PageHeader
        title="Pilih Jenis Proposal Usulan"
        description="Pilih kategori kegiatan Penelitian atau Pengabdian Masyarakat untuk melanjutkan pengisian formulir."
        action={
          <Button
            variant="outline"
            size="sm"
            icon={<ArrowLeft size={16} />}
            style={{ borderColor: 'var(--module-primary, #0d9488)', color: 'var(--module-primary, #0d9488)' }}
            onClick={() => router.back()}
          >
            Kembali
          </Button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <button
          type="button"
          onClick={() => router.push('/sippm/proposal/create/penelitian')}
          className="group p-6 rounded-2xl border-2 border-slate-200 bg-white hover:border-[var(--module-primary,#0d9488)] hover:bg-[var(--module-primary-subtle,rgba(13,148,136,0.06))] transition-all text-left flex flex-col gap-4 cursor-pointer"
        >
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center"
            style={{
              backgroundColor: 'var(--module-primary-subtle, rgba(13,148,136,0.12))',
              color: 'var(--module-primary, #0d9488)',
            }}
          >
            <FlaskConical size={32} />
          </div>
          <div>
            <div className="font-bold text-base text-slate-900 flex items-center justify-between">
              Proposal Penelitian
              <ArrowRight size={18} className="opacity-40 group-hover:opacity-100 transition-opacity" />
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Formulir pengajuan proposal riset lengkap dengan skema penelitian, rumpun ilmu, TKT, tim, target luaran, dan integrasi mata kuliah.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => router.push('/sippm/proposal/create/pengabdian')}
          className="group p-6 rounded-2xl border-2 border-slate-200 bg-white hover:border-[var(--module-primary,#0d9488)] hover:bg-[var(--module-primary-subtle,rgba(13,148,136,0.06))] transition-all text-left flex flex-col gap-4 cursor-pointer"
        >
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center"
            style={{
              backgroundColor: 'var(--module-primary-subtle, rgba(13,148,136,0.12))',
              color: 'var(--module-primary, #0d9488)',
            }}
          >
            <HeartHandshake size={32} />
          </div>
          <div>
            <div className="font-bold text-base text-slate-900 flex items-center justify-between">
              Proposal Pengabdian
              <ArrowRight size={18} className="opacity-40 group-hover:opacity-100 transition-opacity" />
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Formulir pengajuan Pengabdian kepada Masyarakat (PkM) lengkap dengan lokasi administratif, mitra sasaran, tim, dan target luaran.
            </p>
          </div>
        </button>
      </div>
    </div>
  );
}

export default function CreateProposalPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-xs text-slate-400">Memuat halaman...</div>}>
      <CreateProposalChooserInner />
    </Suspense>
  );
}
