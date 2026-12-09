'use client';

import { Copy } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';

export default function CbtKodeAkses({ kode }: { kode: string }) {
  const salin = async () => {
    try {
      await navigator.clipboard.writeText(kode);
      toast.success('Kode ujian disalin.');
    } catch {
      toast.error('Gagal menyalin. Salin kode secara manual.');
    }
  };

  return (
    <div className="flex items-center gap-2">
      <span className="font-mono text-base font-bold tracking-widest text-slate-900">{kode}</span>
      <Button type="button" variant="outline" size="sm" aria-label={`Salin kode ujian ${kode}`} onClick={salin}>
        <Copy className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}
