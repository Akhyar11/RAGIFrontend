'use client';

import { useParams } from 'next/navigation';
import CbtPeriodeForm from '@/components/spmb/cbt/CbtPeriodeForm';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageHeader } from '@/components/layout/PageHeader';
import { useAuth } from '@/hooks/useAuth';
import { ShieldAlert } from 'lucide-react';
import { SpmbBackButton } from '@/components/spmb/SpmbBackButton';

export default function SpmbCbtPeriodeEditPage() {
  const params = useParams<{ ujianId: string }>();
  const ujianId = Number(params?.ujianId || 0);
  const { hasPermission, is_loading: authLoading } = useAuth();
  const canManage = hasPermission('spmb.cbt.manage') || hasPermission('spmb.manage');

  if (!authLoading && !canManage) {
    return (
      <div className="space-y-6">
        <PageHeader title="Edit Periode Ujian CBT" action={<SpmbBackButton href="/spmb/cbt/kelola" />} />
        <Card className="p-4 md:p-6">
          <EmptyState
            icon={<ShieldAlert className="h-10 w-10 text-slate-400" />}
            title="Akses Ditolak"
            description="Anda tidak memiliki izin (spmb.cbt.manage) untuk mengubah periode ujian CBT."
          />
        </Card>
      </div>
    );
  }

  return <CbtPeriodeForm ujianId={ujianId} />;
}
