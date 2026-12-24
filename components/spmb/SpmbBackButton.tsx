'use client';

import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/Button';

/** Tombol "Kembali" standar untuk prop `action` pada PageHeader halaman SPMB. */
export function SpmbBackButton({ href }: { href: string }) {
  const router = useRouter();

  return (
    <Button
      type="button"
      variant="outline"
      icon={<ArrowLeft size={16} />}
      onClick={() => router.push(href)}
      style={{ borderColor: 'var(--module-primary)', color: 'var(--module-primary)' }}
    >
      Kembali
    </Button>
  );
}
