'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { Checkbox } from '@/components/ui/Checkbox';
import { Input } from '@/components/ui/Input';
import { getApiErrorMessage } from '@/lib/utils';
import { spmbCbtService } from '@/services/spmbCbt.service';
import type { SpmbCbtBatch } from '@/types/spmb-cbt.types';
import toast from 'react-hot-toast';

export default function CbtBatchPicker({
  value,
  onChange,
  disabled = false,
}: {
  value: number[];
  onChange: (ids: number[]) => void;
  disabled?: boolean;
}) {
  const [rows, setRows] = useState<SpmbCbtBatch[]>([]);
  const [search, setSearch] = useState('');

  useEffect(() => {
    let active = true;
    spmbCbtService
      .getBatchList({ search: search || undefined, per_page: 100 })
      .then((res) => {
        if (active) setRows(res.data || []);
      })
      .catch((err) => toast.error(getApiErrorMessage(err, 'Gagal memuat daftar batch soal.')));
    return () => {
      active = false;
    };
  }, [search]);

  const visible = rows.filter((b) => b.is_active || value.includes(b.id));

  return (
    <Card className="space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-bold text-slate-900">Pilih Batch Soal</h3>
        <Badge variant={value.length > 0 ? 'green' : 'gray'}>{value.length} batch dipilih</Badge>
      </div>
      <Input
        aria-label="Cari batch soal"
        placeholder="Cari judul batch..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      {visible.length === 0 ? (
        <p className="text-xs text-slate-500">
          Belum ada batch soal.{' '}
          <Link href="/spmb/cbt/kelola/batch/create" className="font-semibold text-[var(--module-primary)]">
            Buat batch
          </Link>
        </p>
      ) : (
        <div className="max-h-72 space-y-2 overflow-y-auto">
          {visible.map((batch) => (
            <div key={batch.id} className="rounded-lg border border-slate-200 px-3 py-2">
              <Checkbox
                id={`batch-${batch.id}`}
                label={`${batch.judul} — ${batch.soal_count ?? 0} soal, total bobot ${Number(batch.total_bobot ?? 0)}`}
                checked={value.includes(batch.id)}
                disabled={disabled}
                onChange={(e) =>
                  onChange(e.target.checked ? [...value, batch.id] : value.filter((id) => id !== batch.id))
                }
              />
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
