'use client';

import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { Textarea } from '@/components/ui/Textarea';
import { RichContent } from '@/components/ui/RichContent';
import { getApiErrorMessage } from '@/lib/utils';
import { spmbCbtService } from '@/services/spmbCbt.service';
import type { SpmbCbtUjianSoal } from '@/types/spmb-cbt.types';

const anulirSchema = z.object({
  alasan: z.string().trim().min(1, 'Alasan anulir wajib diisi.').max(500, 'Maksimal 500 karakter.'),
});

type AnulirValues = z.infer<typeof anulirSchema>;

export default function CbtAnulirSoal({ ujianId, canManage }: { ujianId: number; canManage: boolean }) {
  const [items, setItems] = useState<SpmbCbtUjianSoal[]>([]);
  const [target, setTarget] = useState<SpmbCbtUjianSoal | null>(null);
  const form = useForm<AnulirValues>({
    resolver: zodResolver(anulirSchema),
    defaultValues: { alasan: '' },
  });

  const muat = useCallback(async () => {
    try {
      const res = await spmbCbtService.getUjianSoal(ujianId);
      setItems((res?.data || []).filter((item) => item.is_active));
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat soal periode.'));
    }
  }, [ujianId]);

  useEffect(() => {
    void Promise.resolve().then(muat);
  }, [muat]);

  const tutup = () => {
    setTarget(null);
    form.reset();
  };

  const anulir = async ({ alasan }: AnulirValues) => {
    if (!target) return;
    try {
      const res = await spmbCbtService.anulirSoal(ujianId, target.id, alasan);
      toast.success(res?.message || 'Soal dianulir.');
      tutup();
      await muat();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal menganulir soal.'));
    }
  };

  return (
    <div className="space-y-3">
      <h2 className="text-sm font-semibold text-slate-900">Soal Periode ({items.length})</h2>
      {items.map((item, index) => (
        <Card key={item.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-col gap-2 text-xs">
            <div className="flex gap-2 font-semibold text-slate-900">
              <span>{index + 1}.</span>
              <RichContent value={item.soal?.pertanyaan} />
            </div>
            {item.dianulir_at && <p className="text-slate-500">Alasan: {item.alasan_anulir}</p>}
          </div>
          {item.dianulir_at ? (
            <Badge variant="amber">Dianulir</Badge>
          ) : (
            canManage && (
              <Button variant="outline" size="sm" onClick={() => setTarget(item)}>
                Anulir
              </Button>
            )
          )}
        </Card>
      ))}

      <Modal isOpen={Boolean(target)} onClose={tutup} title="Anulir Soal" size="md">
        <form className="space-y-4" onSubmit={form.handleSubmit(anulir)}>
          <p className="text-sm text-slate-600">
            Semua peserta periode ini mendapat nilai penuh untuk soal ini, dan hasil yang sudah masuk
            dinilai ulang. Tindakan ini <strong>tidak dapat dibatalkan</strong>.
          </p>
          <RichContent value={target?.soal?.pertanyaan} className="text-sm font-semibold text-slate-900" />
          <Textarea
            label="Alasan"
            rows={3}
            {...form.register('alasan')}
            error={form.formState.errors.alasan?.message}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={tutup}>
              Batal
            </Button>
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? 'Memproses...' : 'Anulir Soal'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
