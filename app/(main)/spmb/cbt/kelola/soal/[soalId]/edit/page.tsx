'use client';

import { useParams } from 'next/navigation';
import CbtSoalForm from '@/components/spmb/cbt/CbtSoalForm';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageHeader } from '@/components/layout/PageHeader';
import { useAuth } from '@/hooks/useAuth';
import { ShieldAlert } from 'lucide-react';

export default function SpmbCbtSoalEditPage() {
  const params = useParams<{ soalId: string }>();
  const soalId = Number(params?.soalId || 0);
  const { hasPermission, is_loading: authLoading } = useAuth();
  const canManage = hasPermission('spmb.cbt.manage') || hasPermission('spmb.manage');

  if (!authLoading && !canManage) {
    return (
      <div className="space-y-6">
        <PageHeader title="Ubah Soal CBT" backUrl="/spmb/cbt/kelola" />
        <Card className="p-4 md:p-6">
          <EmptyState
            icon={<ShieldAlert className="h-10 w-10 text-slate-400" />}
            title="Akses Ditolak"
            description="Anda tidak memiliki izin (spmb.cbt.manage) untuk mengubah soal CBT."
          />
        </Card>
      </div>
    );
  }

  return <CbtSoalForm soalId={soalId} />;
}
