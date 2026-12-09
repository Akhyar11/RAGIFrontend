'use client';

import { useParams } from 'next/navigation';
import CbtBatchForm from '@/components/spmb/cbt/CbtBatchForm';

export default function SpmbCbtBatchEditPage() {
  const params = useParams<{ batchId: string }>();
  return <CbtBatchForm batchId={Number(params?.batchId)} />;
}
