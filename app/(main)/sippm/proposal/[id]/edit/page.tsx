'use client';

import React, { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import toast from 'react-hot-toast';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { ProposalForm } from '@/components/sippm/ProposalForm';
import { sippmService } from '@/services/sippm.service';
import type { JenisKegiatan, ProposalKegiatan } from '@/types/sippm.types';
import { useAuth } from '@/hooks/useAuth';

export default function EditProposalPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const router = useRouter();
  const { hasPermission } = useAuth();

  const canEdit =
    hasPermission('sippm.proposal.update') ||
    hasPermission('sippm.proposal.create') ||
    hasPermission('sippm.proposal.manage');

  const [loading, setLoading] = useState(true);
  const [proposal, setProposal] = useState<ProposalKegiatan | null>(null);

  useEffect(() => {
    if (!canEdit) return;
    const fetchProposal = async () => {
      try {
        setLoading(true);
        const res = await sippmService.getProposalDetail(Number(resolvedParams.id));
        if (res.data) {
          setProposal(res.data);
        }
      } catch (err: any) {
        toast.error(err?.response?.data?.message || 'Gagal memuat data proposal');
      } finally {
        setLoading(false);
      }
    };
    fetchProposal();
  }, [canEdit, resolvedParams.id]);

  if (!canEdit) {
    return (
      <div className="animate-fade-in space-y-6">
        <PageHeader
          title="Edit Proposal Usulan"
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
        <div className="card p-6 text-center">
          <ShieldAlert size={56} className="mx-auto mb-4 opacity-40 text-rose-500" />
          <h2 className="text-xl font-bold mb-2">Akses Ditolak / Dibatasi</h2>
          <p className="max-w-[500px] mx-auto opacity-70">
            Peran Anda saat ini tidak memiliki permission untuk mengedit proposal SIPPM.
          </p>
        </div>
      </div>
    );
  }

  if (loading || !proposal) {
    return (
      <div className="animate-fade-in space-y-6 w-full pb-12">
        <PageHeader
          title="Edit Proposal Usulan"
          description={loading ? 'Memuat data proposal...' : 'Data proposal tidak ditemukan'}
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
        <div className="card p-12 text-center text-slate-400">
          {loading ? 'Memuat data proposal...' : 'Data proposal tidak ditemukan.'}
        </div>
      </div>
    );
  }

  const jenis: JenisKegiatan =
    proposal.jenis_kegiatan || (proposal.skema?.tipe as JenisKegiatan) || 'penelitian';

  return <ProposalForm mode="edit" jenis={jenis} initialData={proposal} />;
}
