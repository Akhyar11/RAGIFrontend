'use client';

import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Input } from '@/components/ui/Input';
import { useRouter } from 'next/navigation';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { useAuth } from '@/hooks/useAuth';
import { getApiErrorMessage } from '@/lib/utils';
import { spmbCbtService } from '@/services/spmbCbt.service';
import {
  CBT_REKOMENDASI_LABEL,
  type SpmbCbtPendaftaranSummary,
  type SpmbCbtPortalUjian,
} from '@/types/spmb-cbt.types';
import {
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock,
  Play,
  Settings,
  Timer,
} from 'lucide-react';
import toast from 'react-hot-toast';

const kodeSchema = z.object({
  kode_akses: z.string().trim().min(1, 'Kode ujian wajib diisi.').max(12, 'Kode terlalu panjang.'),
});

type KodeValues = z.infer<typeof kodeSchema>;

function formatDateTime(iso?: string | null): string {
  if (!iso) return 'Fleksibel';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function rekomendasiBadgeVariant(rek?: string | null): 'green' | 'blue' | 'yellow' | 'gray' {
  if (rek === 'layak_beasiswa') return 'green';
  if (rek === 'memenuhi_standar') return 'blue';
  if (rek === 'perlu_matrikulasi') return 'yellow';
  return 'gray';
}

export default function SpmbCbtPortalPage() {
  const router = useRouter();
  const { hasPermission } = useAuth();
  const canManageAdmin =
    hasPermission('spmb.cbt.read') ||
    hasPermission('spmb.cbt.manage') ||
    hasPermission('spmb.manage');

  const [loading, setLoading] = useState(true);
  const [pendaftaran, setPendaftaran] = useState<SpmbCbtPendaftaranSummary | null>(null);
  const [ujianList, setUjianList] = useState<SpmbCbtPortalUjian[]>([]);
  const [startingId, setStartingId] = useState<number | null>(null);

  const kodeForm = useForm<KodeValues>({
    resolver: zodResolver(kodeSchema),
    defaultValues: { kode_akses: '' },
  });

  const muatUjian = useCallback(async () => {
    try {
      const res = await spmbCbtService.listUjianSaya();
      setPendaftaran(res?.data?.pendaftaran || null);
      setUjianList(Array.isArray(res?.data?.ujian_list) ? res.data.ujian_list : []);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat daftar ujian CBT Anda.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(muatUjian);
  }, [muatUjian]);

  const handleGabung = async ({ kode_akses }: KodeValues) => {
    try {
      const res = await spmbCbtService.gabungUjian(kode_akses);
      toast.success(res?.message || 'Ujian berhasil ditambahkan.');
      kodeForm.reset();
      await muatUjian();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Kode ujian tidak dapat digunakan.'));
    }
  };

  const handleMulai = async (ujianId: number) => {
    try {
      setStartingId(ujianId);
      const res = await spmbCbtService.startAttempt(ujianId);
      const attemptId = res?.data?.id;
      router.push(attemptId ? `/spmb/cbt/${ujianId}?attemptId=${attemptId}` : `/spmb/cbt/${ujianId}`);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memulai sesi ujian CBT.'));
    } finally {
      setStartingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PageHeader
        title="Ujian CBT"
        description="Ujian seleksi dan pemetaan calon mahasiswa."
        action={
          canManageAdmin ? (
            <Button as="a" href="/spmb/cbt/kelola" variant="outline" size="sm" icon={<Settings size={16} />}>
              Kelola
            </Button>
          ) : undefined
        }
      />

      {loading ? (
        <Card className="p-4 text-center text-sm text-slate-500">Memuat...</Card>
      ) : !pendaftaran ? (
        <Card className="p-4">
          <EmptyState
            icon={<ClipboardList className="h-10 w-10 text-slate-400" />}
            title="Belum Terdaftar Sebagai Calon Mahasiswa"
            description="Lengkapi pendaftaran SPMB terlebih dahulu."
          />
        </Card>
      ) : (
        <>
          <Card
            className="border-l-4 p-4"
            style={{ borderLeftColor: 'var(--module-primary, var(--primary-600))' }}
          >
            <p className="break-words text-base font-bold text-slate-900">{pendaftaran.nama_lengkap}</p>
            <p className="break-all font-mono text-xs text-slate-500">{pendaftaran.no_pendaftaran}</p>
            <p className="mt-2 break-words text-sm text-slate-700">{pendaftaran.program_studi?.nama || '-'}</p>
            <p className="break-words text-xs text-slate-500">
              {pendaftaran.gelombang_penerimaan?.nama || '-'} • {pendaftaran.jalur_masuk?.nama || '-'}
            </p>
          </Card>

          <Card className="p-4">
          <label htmlFor="kode-ujian" className="mb-2 block text-sm font-semibold text-slate-900">
            Punya kode ujian?
          </label>
          <form className="flex items-start gap-2" onSubmit={kodeForm.handleSubmit(handleGabung)}>
            <div className="min-w-0 flex-1">
              <Input
                id="kode-ujian"
                placeholder="Kode dari panitia"
                autoComplete="off"
                autoCapitalize="characters"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="go"
                maxLength={12}
                className="min-h-11 text-base uppercase placeholder:normal-case"
                {...kodeForm.register('kode_akses')}
                error={kodeForm.formState.errors.kode_akses?.message}
              />
            </div>
            <Button type="submit" className="min-h-11 shrink-0" disabled={kodeForm.formState.isSubmitting}>
              {kodeForm.formState.isSubmitting ? 'Memeriksa...' : 'Masuk'}
            </Button>
          </form>
          </Card>

          {ujianList.length === 0 ? (
            <Card className="p-4">
              <EmptyState
                icon={<CalendarClock className="h-10 w-10 text-slate-400" />}
                title="Belum Ada Ujian"
                description="Masukkan kode ujian dari panitia."
              />
            </Card>
          ) : (
            ujianList.map((ujian) => {
              const attempts = ujian.my_attempts || [];
              const activeAttempt = attempts.find((a) => a.status === 'berlangsung');
              const finishedAttempts = attempts.filter((a) => a.status !== 'berlangsung');
              const latestFinished = finishedAttempts[finishedAttempts.length - 1];
              const belumDibuka = !!ujian.dibuka_at && new Date(ujian.dibuka_at) > new Date();

              return (
                <Card key={ujian.id} className="space-y-4 p-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs text-slate-500">{ujian.kode_ujian}</span>
                      {activeAttempt ? (
                        <Badge variant="warning">Sedang Berlangsung</Badge>
                      ) : latestFinished ? (
                        <Badge variant="green">Selesai</Badge>
                      ) : ujian.eligible ? (
                        <Badge variant="blue">Tersedia</Badge>
                      ) : (
                        <Badge variant="gray">Belum Tersedia</Badge>
                      )}
                    </div>
                    <h3 className="mt-2 break-words text-base font-bold text-slate-900">{ujian.judul}</h3>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-xs text-slate-600">
                      <span className="flex items-center gap-2">
                        <Timer className="h-4 w-4 text-slate-400" />
                        {ujian.durasi_menit} menit
                      </span>
                      <span className="flex items-center gap-2">
                        <ClipboardList className="h-4 w-4 text-slate-400" />
                        {ujian.soal_count ?? 0} soal
                      </span>
                      <span className="flex items-center gap-2">
                        <Clock className="h-4 w-4 text-slate-400" />
                        {belumDibuka
                          ? `Dibuka ${formatDateTime(ujian.dibuka_at)}`
                          : ujian.ditutup_at
                            ? `Sampai ${formatDateTime(ujian.ditutup_at)}`
                            : 'Waktu fleksibel'}
                      </span>
                    </div>
                    {ujian.maks_percobaan > 1 && (
                      <p className="mt-1 text-xs text-slate-500">
                        Percobaan {attempts.length} dari {ujian.maks_percobaan}
                      </p>
                    )}
                  </div>

                  {latestFinished &&
                    (ujian.tampilkan_hasil_ke_peserta ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2">
                        <span className="text-sm text-slate-600">
                          Nilai <strong className="text-lg text-slate-900">{latestFinished.nilai_akhir ?? '-'}</strong>
                        </span>
                        {latestFinished.rekomendasi_hasil && (
                          <Badge variant={rekomendasiBadgeVariant(latestFinished.rekomendasi_hasil)}>
                            {CBT_REKOMENDASI_LABEL[latestFinished.rekomendasi_hasil] ||
                              latestFinished.rekomendasi_hasil}
                          </Badge>
                        )}
                        {!!latestFinished.skor_per_kategori?.length && (
                          <div className="w-full space-y-4 text-xs text-slate-600">
                            {latestFinished.skor_per_kategori.map((kat, idx) => (
                              <div key={idx}>
                                <div className="flex justify-between gap-3">
                                  <span>{kat.kategori_nama}</span>
                                  <span className="font-semibold">{kat.persentase}%</span>
                                </div>
                                <div className="mt-1 h-1 rounded-full bg-slate-200">
                                  <div
                                    className="h-1 rounded-full"
                                    style={{
                                      width: `${Math.min(100, Number(kat.persentase) || 0)}%`,
                                      backgroundColor: 'var(--module-primary, var(--primary-600))',
                                    }}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ) : (
                      <p className="flex items-center gap-2 text-xs text-slate-600">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                        Sudah dikerjakan. Hasil dievaluasi panitia.
                      </p>
                    ))}

                  {activeAttempt ? (
                    <Button
                      className="min-h-11 w-full"
                      icon={<Play size={16} />}
                      onClick={() => router.push(`/spmb/cbt/${ujian.id}?attemptId=${activeAttempt.id}`)}
                    >
                      Lanjutkan Ujian
                    </Button>
                  ) : ujian.eligible ? (
                    <Button
                      className="min-h-11 w-full"
                      icon={<Play size={16} />}
                      disabled={startingId === ujian.id}
                      onClick={() => handleMulai(ujian.id)}
                    >
                      {startingId === ujian.id ? 'Memulai...' : 'Mulai Ujian'}
                    </Button>
                  ) : !latestFinished ? (
                    <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
                      {ujian.reason || 'Belum memenuhi syarat.'}
                    </p>
                  ) : null}
                </Card>
              );
            })
          )}
        </>
      )}
    </div>
  );
}
