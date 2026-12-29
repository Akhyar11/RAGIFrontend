'use client';

import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';

interface BulkDeleteBannerProps {
  count: number;
  entityLabel: string;
  actionLabel?: string;
  onClear: () => void;
  onConfirm: () => void;
}

/**
 * Bar aksi seleksi massal standar modul SIKEU (seragam dengan halaman Tagihan Mahasiswa).
 */
export function BulkDeleteBanner({
  count,
  entityLabel,
  actionLabel,
  onClear,
  onConfirm,
}: BulkDeleteBannerProps) {
  if (count <= 0) return null;

  return (
    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-3.5 bg-rose-50/80 border border-rose-200/80 rounded-2xl animate-fade-in shadow-2xs">
      <div className="flex items-center gap-2.5">
        <span className="w-7 h-7 rounded-xl bg-rose-600 text-white flex items-center justify-center font-bold text-xs shadow-xs">
          {count}
        </span>
        <span className="text-xs font-bold text-rose-900">
          {count} {entityLabel} dipilih dari daftar
        </span>
      </div>
      <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onClear}
          className="text-xs bg-white text-slate-700 hover:bg-slate-50 min-h-[34px]"
        >
          Batal Pilih
        </Button>
        <Button
          type="button"
          variant="danger"
          size="sm"
          icon={<Trash2 size={14} />}
          onClick={onConfirm}
          className="text-xs font-bold shadow-xs min-h-[34px]"
        >
          {actionLabel || `Hapus ${count} ${entityLabel}`}
        </Button>
      </div>
    </div>
  );
}
