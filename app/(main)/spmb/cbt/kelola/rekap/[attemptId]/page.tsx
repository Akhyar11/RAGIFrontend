'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { RichContent } from '@/components/ui/RichContent';
import { useAuth } from '@/hooks/useAuth';
import { getApiErrorMessage } from '@/lib/utils';
import { spmbCbtService } from '@/services/spmbCbt.service';
import { CBT_REKOMENDASI_OPTIONS, type SpmbCbtAttemptEvaluasi } from '@/types/spmb-cbt.types';
import { ArrowLeft, Save } from 'lucide-react';
import toast from 'react-hot-toast';

const evaluasiSchema = z.object({
  koreksi: z.array(
    z.object({
      jawaban_id: z.number(),
      skor_diperoleh: z
        .string()
        .trim()
        .min(1, 'Skor wajib diisi.')
        .refine((v) => Number(v) >= 0 && Number(v) <= 100, 'Skor harus 0 sampai 100.'),
      catatan_koreksi: z.string().max(1000, 'Maksimal 1000 karakter.'),
    })
  ),
  rekomendasi_hasil: z.string(),
  catatan_panitia: z.string().max(2000, 'Maksimal 2000 karakter.'),
});

type EvaluasiFormValues = z.infer<typeof evaluasiSchema>;

const BACK_URL = '/spmb/cbt/kelola?tab=rekap';

export default function SpmbCbtEvaluasiPage() {
  const router = useRouter();
  const attemptId = Number(useParams<{ attemptId: string }>()?.attemptId || 0);
  const { hasPermission } = useAuth();
  const canManage = hasPermission('spmb.cbt.manage') || hasPermission('spmb.manage');

  const [attempt, setAttempt] = useState<SpmbCbtAttemptEvaluasi | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const form = useForm<EvaluasiFormValues>({
    resolver: zodResolver(evaluasiSchema),
    defaultValues: { koreksi: [], rekomendasi_hasil: '', catatan_panitia: '' },
  });
  const { reset } = form;

  useEffect(() => {
    let active = true;
    spmbCbtService
      .getAttemptDetailPanitia(attemptId)
      .then((res) => {
        const detail = res?.data as SpmbCbtAttemptEvaluasi | undefined;
        if (!active || !detail) return;
        setAttempt(detail);
        reset({
          koreksi: (detail.jawaban || []).map((j) => ({
            jawaban_id: j.id,
            skor_diperoleh: String(j.skor_diperoleh ?? 0),
            catatan_koreksi: j.catatan_koreksi || '',
          })),
          rekomendasi_hasil: detail.rekomendasi_hasil || '',
          catatan_panitia: detail.catatan_panitia || '',
        });
      })
      .catch((err) => {
        if (active) setErrorMsg(getApiErrorMessage(err, 'Gagal memuat detail jawaban peserta.'));
      });
    return () => {
      active = false;
    };
  }, [attemptId, reset]);

  const onSave = async (values: EvaluasiFormValues) => {
    try {
      await spmbCbtService.saveEvaluasiAttempt(attemptId, {
        koreksi: values.koreksi.map((k) => ({
          jawaban_id: k.jawaban_id,
          skor_diperoleh: Number(k.skor_diperoleh),
          catatan_koreksi: k.catatan_koreksi || null,
        })),
        // Dikirim hanya bila diubah panitia, agar rekomendasi hasil hitung ulang tidak tertimpa nilai lama.
        rekomendasi_hasil: form.formState.dirtyFields.rekomendasi_hasil ? values.rekomendasi_hasil : null,
        catatan_panitia: values.catatan_panitia || null,
      });
      toast.success('Evaluasi hasil CBT berhasil disimpan.');
      router.push(BACK_URL);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal menyimpan evaluasi hasil CBT.'));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Evaluasi Hasil CBT Peserta"
        breadcrumbs={[
          { label: 'SPMB', href: '/spmb' },
          { label: 'Manajemen CBT', href: BACK_URL },
          { label: 'Evaluasi' },
        ]}
        action={
          <Button
            variant="outline"
            icon={<ArrowLeft size={16} />}
            style={{ borderColor: 'var(--module-primary)', color: 'var(--module-primary)' }}
            onClick={() => router.push(BACK_URL)}
          >
            Kembali
          </Button>
        }
      />

      {!attempt ? (
        <Card className="p-4 text-center text-xs text-slate-500 md:p-6">
          {errorMsg || 'Memuat detail jawaban peserta...'}
        </Card>
      ) : (
        <form onSubmit={form.handleSubmit(onSave)} className="space-y-4">
          <Card className="grid grid-cols-1 gap-4 p-4 text-xs sm:grid-cols-3">
            <div>
              <div className="text-2xs text-slate-500">Peserta</div>
              <div className="font-semibold text-slate-900">
                {attempt.pendaftaran?.no_pendaftaran} — {attempt.pendaftaran?.nama_lengkap}
              </div>
            </div>
            <div>
              <div className="text-2xs text-slate-500">Jalur Penerimaan</div>
              <div className="font-semibold text-slate-900">{attempt.pendaftaran?.jalur_masuk?.nama || '-'}</div>
            </div>
            <div>
              <div className="text-2xs text-slate-500">Periode CBT</div>
              <div className="font-semibold text-slate-900">{attempt.ujian?.judul}</div>
            </div>
            <div>
              <div className="text-2xs text-slate-500">Nilai Akhir Saat Ini</div>
              <div className="font-bold text-slate-900">{attempt.nilai_akhir ?? '-'}</div>
            </div>
          </Card>

          {(attempt.jawaban || []).map((j, idx) => (
            <Card key={j.id} className="space-y-2 p-4 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-800">
                  #{idx + 1} • {j.soal?.kategori?.nama || 'Umum'} ({j.soal?.tipe_soal})
                </span>
                <Badge variant={j.is_benar ? 'green' : j.is_benar === false ? 'red' : 'yellow'}>
                  {j.is_benar ? 'Benar' : j.is_benar === false ? 'Salah' : 'Perlu Koreksi'}
                </Badge>
              </div>
              <RichContent value={j.soal?.pertanyaan} className="font-medium text-slate-900" />
              <div className="rounded bg-slate-50 p-2 text-slate-700">
                <span className="font-semibold">Jawaban Peserta:</span>{' '}
                {j.opsi_dipilih?.teks ? <RichContent value={j.opsi_dipilih.teks} className="inline" /> : j.jawaban_teks || '(Tidak dijawab)'}
              </div>
              {canManage && (
                <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-3">
                  <Input
                    label="Skor Diperoleh"
                    type="number"
                    step="0.01"
                    error={form.formState.errors.koreksi?.[idx]?.skor_diperoleh?.message}
                    {...form.register(`koreksi.${idx}.skor_diperoleh`)}
                  />
                  <div className="sm:col-span-2">
                    <Input
                      label="Catatan Koreksi (Opsional)"
                      error={form.formState.errors.koreksi?.[idx]?.catatan_koreksi?.message}
                      {...form.register(`koreksi.${idx}.catatan_koreksi`)}
                    />
                  </div>
                </div>
              )}
            </Card>
          ))}

          <Card className="space-y-4 p-4">
            <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
              <Controller
                control={form.control}
                name="rekomendasi_hasil"
                render={({ field }) => (
                  <Select
                    label="Rekomendasi Kelayakan"
                    options={CBT_REKOMENDASI_OPTIONS}
                    value={field.value}
                    disabled={!canManage}
                    onChange={(v) => field.onChange(String(v))}
                  />
                )}
              />
              <Textarea
                label="Catatan Panitia PMB"
                rows={2}
                disabled={!canManage}
                error={form.formState.errors.catatan_panitia?.message}
                {...form.register('catatan_panitia')}
              />
            </div>
            {canManage && (
              <div className="flex justify-end">
                <Button
                  type="submit"
                  icon={<Save size={16} />}
                  loading={form.formState.isSubmitting}
                  disabled={form.formState.isSubmitting}
                >
                  Simpan Evaluasi
                </Button>
              </div>
            )}
          </Card>
        </form>
      )}
    </div>
  );
}
