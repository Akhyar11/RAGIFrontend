'use client';

import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Input } from '@/components/ui/Input';
import Link from 'next/link';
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
  Award,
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
    <div className="space-y-6">
      <PageHeader
        title="Ujian CBT Seleksi & Pemetaan"
        description="Ikuti ujian Computer-Based Test (CBT) dengan kode ujian dari panitia."
        breadcrumbs={[
          { label: 'SPMB', href: '/spmb' },
          { label: 'Ujian CBT' },
        ]}
        action={
          canManageAdmin ? (
            <Link href="/spmb/cbt/kelola">
              <Button variant="outline" size="sm">
                <Settings className="mr-1.5 h-4 w-4" />
                Kelola Soal & Rekap (Admin)
              </Button>
            </Link>
          ) : undefined
        }
      />

      {canManageAdmin && (
        <Card className="border-slate-200 bg-slate-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm text-slate-700">
              Anda masuk dengan hak akses pengelolaan PMB. Halaman ini menampilkan tampilan portal peserta CBT calon mahasiswa.
            </div>
            <Link href="/spmb/cbt/kelola">
              <Button size="sm">Buka Halaman Kelola CBT</Button>
            </Link>
          </div>
        </Card>
      )}

      {loading ? (
        <Card className="p-4 text-center text-sm text-slate-500 md:p-6">
          Memuat informasi ujian CBT...
        </Card>
      ) : !pendaftaran ? (
        <Card className="p-4 md:p-6">
          <EmptyState
            icon={<ClipboardList className="h-10 w-10 text-slate-400" />}
            title="Belum Terdaftar Sebagai Calon Mahasiswa"
            description="Ujian CBT hanya tersedia untuk akun yang memiliki pendaftaran SPMB aktif. Silakan lengkapi pendaftaran terlebih dahulu."
          />
        </Card>
      ) : (
        <>
          <Card className="p-5">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
              <div>
                <div className="text-xs text-slate-500">No. Pendaftaran</div>
                <div className="mt-0.5 font-mono text-sm font-semibold text-slate-900">
                  {pendaftaran.no_pendaftaran}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Nama Calon Mahasiswa</div>
                <div className="mt-0.5 text-sm font-semibold text-slate-900">
                  {pendaftaran.nama_lengkap}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Gelombang / Jalur</div>
                <div className="mt-0.5 text-sm font-medium text-slate-800">
                  {pendaftaran.gelombang_penerimaan?.nama || '-'} •{' '}
                  {pendaftaran.jalur_masuk?.nama || '-'}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Program Studi Pilihan</div>
                <div className="mt-0.5 text-sm font-medium text-slate-800">
                  {pendaftaran.program_studi?.nama || '-'}
                </div>
              </div>
            </div>
          </Card>

          <Card className="p-5">
            <form
              className="flex flex-col gap-3 sm:flex-row sm:items-end"
              onSubmit={kodeForm.handleSubmit(handleGabung)}
            >
              <div className="flex-1">
                <Input
                  label="Kode Ujian"
                  placeholder="Masukkan kode dari panitia"
                  autoComplete="off"
                  className="uppercase"
                  {...kodeForm.register('kode_akses')}
                  error={kodeForm.formState.errors.kode_akses?.message}
                />
              </div>
              <Button type="submit" disabled={kodeForm.formState.isSubmitting}>
                {kodeForm.formState.isSubmitting ? 'Memeriksa...' : 'Masuk Ujian'}
              </Button>
            </form>
          </Card>

          {ujianList.length === 0 ? (
            <Card className="p-4 md:p-6">
              <EmptyState
                icon={<CalendarClock className="h-10 w-10 text-slate-400" />}
                title="Belum Ada Ujian"
                description="Masukkan kode ujian dari panitia untuk menampilkan ujian Anda."
              />
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {ujianList.map((ujian) => {
                const attempts = ujian.my_attempts || [];
                const activeAttempt = attempts.find((a) => a.status === 'berlangsung');
                const finishedAttempts = attempts.filter((a) => a.status !== 'berlangsung');
                const latestFinished = finishedAttempts[finishedAttempts.length - 1];

                return (
                  <Card key={ujian.id} className="flex flex-col justify-between space-y-4 p-5">
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-700">
                            {ujian.kode_ujian}
                          </span>
                          <h3 className="mt-1.5 text-lg font-bold text-slate-900">{ujian.judul}</h3>
                        </div>
                        {activeAttempt ? (
                          <Badge variant="warning">Sedang Berlangsung</Badge>
                        ) : latestFinished ? (
                          <Badge variant="green">Sudah Dikerjakan</Badge>
                        ) : ujian.eligible ? (
                          <Badge variant="blue">Tersedia</Badge>
                        ) : (
                          <Badge variant="gray">Belum Memenuhi Syarat</Badge>
                        )}
                      </div>

                      {ujian.deskripsi && (
                        <p className="text-sm text-slate-600">{ujian.deskripsi}</p>
                      )}

                      <div className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
                        <div className="flex items-center gap-2">
                          <Timer className="h-4 w-4 text-slate-400" />
                          <span>Durasi: {ujian.durasi_menit} menit</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <ClipboardList className="h-4 w-4 text-slate-400" />
                          <span>{ujian.soal_count ?? 0} soal</span>
                        </div>
                        <div className="col-span-2 flex items-center gap-2">
                          <Clock className="h-4 w-4 text-slate-400" />
                          <span>
                            {formatDateTime(ujian.dibuka_at)} – {formatDateTime(ujian.ditutup_at)}
                          </span>
                        </div>
                      </div>

                      {!ujian.eligible && !activeAttempt && ujian.reason && (
                        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                          {ujian.reason}
                        </div>
                      )}

                      {latestFinished && ujian.tampilkan_hasil_ke_peserta && (
                        <div className="space-y-2 rounded-lg border border-emerald-200 bg-emerald-50/60 p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                              <Award className="h-4 w-4 text-emerald-600" />
                              <span>Nilai Akhir: {latestFinished.nilai_akhir ?? '-'}</span>
                            </div>
                            {latestFinished.rekomendasi_hasil && (
                              <Badge variant={rekomendasiBadgeVariant(latestFinished.rekomendasi_hasil)}>
                                {CBT_REKOMENDASI_LABEL[latestFinished.rekomendasi_hasil] ||
                                  latestFinished.rekomendasi_hasil}
                              </Badge>
                            )}
                          </div>
                          {Array.isArray(latestFinished.skor_per_kategori) &&
                            latestFinished.skor_per_kategori.length > 0 && (
                              <div className="grid grid-cols-1 gap-2 pt-2 sm:grid-cols-2">
                                {latestFinished.skor_per_kategori.map((kat, idx) => (
                                  <div
                                    key={idx}
                                    className="flex items-center justify-between rounded bg-white px-2.5 py-1 text-xs text-slate-700"
                                  >
                                    <span className="truncate">{kat.kategori_nama}</span>
                                    <span className="font-semibold">{kat.persentase}%</span>
                                  </div>
                                ))}
                              </div>
                            )}
                        </div>
                      )}

                      {latestFinished && !ujian.tampilkan_hasil_ke_peserta && (
                        <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                          <span>
                            Anda telah menyelesaikan ujian ini pada{' '}
                            {formatDateTime(latestFinished.submitted_at)}. Hasil dievaluasi oleh Panitia PMB.
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                      <span className="text-xs text-slate-500">
                        Percobaan: {attempts.length} / {ujian.maks_percobaan}
                      </span>
                      {activeAttempt ? (
                        <Button
                          size="sm"
                          onClick={() =>
                            router.push(`/spmb/cbt/${ujian.id}?attemptId=${activeAttempt.id}`)
                          }
                        >
                          <Play className="mr-1.5 h-4 w-4" />
                          Lanjutkan Ujian
                        </Button>
                      ) : ujian.eligible ? (
                        <Button
                          size="sm"
                          disabled={startingId === ujian.id}
                          onClick={() => handleMulai(ujian.id)}
                        >
                          <Play className="mr-1.5 h-4 w-4" />
                          {startingId === ujian.id ? 'Memulai...' : 'Mulai Ujian CBT'}
                        </Button>
                      ) : (
                        <Button size="sm" variant="outline" disabled>
                          Tidak Tersedia
                        </Button>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
