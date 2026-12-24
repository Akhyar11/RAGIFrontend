'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { useAutosaveJawaban, type JawabanDraf } from '@/hooks/useAutosaveJawaban';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Checkbox } from '@/components/ui/Checkbox';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Input } from '@/components/ui/Input';
import { Radio } from '@/components/ui/Radio';
import { Textarea } from '@/components/ui/Textarea';
import { RichContent } from '@/components/ui/RichContent';
import { getApiErrorMessage } from '@/lib/utils';
import { richTextToPlain } from '@/lib/rich-text';
import { spmbCbtService } from '@/services/spmbCbt.service';
import {
  CBT_REKOMENDASI_LABEL,
  type SpmbCbtAttempt,
  type SpmbCbtRunnerItem,
  type SpmbCbtUjian,
} from '@/types/spmb-cbt.types';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  RefreshCw,
  Send,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { SpmbBackButton } from '@/components/spmb/SpmbBackButton';

function formatCountdown(sec: number): string {
  const s = Math.max(0, sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(rem)}` : `${pad(m)}:${pad(rem)}`;
}

export default function SpmbCbtRunnerPage() {
  const params = useParams<{ ujianId: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user, is_loading: authLoading } = useAuth();
  const ujianId = Number(params?.ujianId || 0);
  const queryAttemptId = Number(searchParams?.get('attemptId') || 0);
  const currentUserId = Number(user?.id || 0);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [attempt, setAttempt] = useState<SpmbCbtAttempt | null>(null);
  const [ujian, setUjian] = useState<SpmbCbtUjian | null>(null);
  const [items, setItems] = useState<SpmbCbtRunnerItem[]>([]);
  const [answers, setAnswers] = useState<Record<number, JawabanDraf>>({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [sisaDetik, setSisaDetik] = useState(0);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedResult, setSubmittedResult] = useState<SpmbCbtAttempt | null>(null);

  const answersRef = useRef<Record<number, JawabanDraf>>({});
  const submittingRef = useRef(false);
  const tenggatRef = useRef(0);

  const aturSisaDetik = useCallback((detik: number) => {
    tenggatRef.current = Date.now() + detik * 1000;
    setSisaDetik(detik);
  }, []);

  const {
    status: statusSimpan,
    catat,
    pulihkan,
    kirimSekarang,
    sudahDitutup,
  } = useAutosaveJawaban(
    attempt?.status === 'berlangsung' ? attempt.id : null,
    aturSisaDetik
  );

  useEffect(() => {
    let active = true;

    const loadRunner = async () => {
      if (!ujianId) return;
      if (authLoading) return;
      if (!currentUserId) {
        setErrorMsg('Sesi pengguna tidak ditemukan. Silakan masuk kembali.');
        setLoading(false);
        return;
      }

      try {
        let activeAttemptId = queryAttemptId;
        if (!activeAttemptId) {
          const startRes = await spmbCbtService.startAttempt(ujianId);
          activeAttemptId = Number(startRes?.data?.id || 0);
          if (Number(startRes?.data?.user_id) !== currentUserId) {
            setErrorMsg('Akses ditolak untuk sesi ujian CBT ini.');
            return;
          }
        }
        if (!active) return;
        setErrorMsg(null);
        if (!activeAttemptId) {
          setErrorMsg('Sesi ujian CBT tidak ditemukan.');
          return;
        }

        const soalRes = await spmbCbtService.getAttemptSoal(activeAttemptId);
        if (!active) return;
        const payload = soalRes?.data;
        if (Number(payload?.attempt?.user_id) !== currentUserId) {
          setErrorMsg('Akses ditolak untuk sesi ujian CBT ini.');
          return;
        }
        setAttempt(payload?.attempt || null);
        setUjian(payload?.ujian || null);
        aturSisaDetik(Number(payload?.sisa_detik || 0));

        const loadedItems = Array.isArray(payload?.items) ? payload.items : [];
        setItems(loadedItems);

        const initialAnswers: Record<number, JawabanDraf> = {};
        loadedItems.forEach((it) => {
          initialAnswers[it.cbt_soal_id] = {
            opsi_dipilih_id: it.jawaban?.opsi_dipilih_id ?? null,
            jawaban_teks: it.jawaban?.jawaban_teks ?? '',
            is_ragu: Boolean(it.jawaban?.is_ragu),
          };
        });
        if (payload?.attempt?.status === 'berlangsung') {
          Object.assign(initialAnswers, pulihkan(payload.attempt.id));
        }
        answersRef.current = initialAnswers;
        setAnswers(initialAnswers);

        if (payload?.attempt?.status && payload.attempt.status !== 'berlangsung') {
          setSubmittedResult(payload.attempt);
        }
      } catch (err) {
        if (active) setErrorMsg(getApiErrorMessage(err, 'Gagal memuat sesi ujian CBT.'));
      } finally {
        if (active) setLoading(false);
      }
    };

    void Promise.resolve().then(loadRunner);
    return () => {
      active = false;
    };
  }, [authLoading, currentUserId, ujianId, queryAttemptId, aturSisaDetik, pulihkan]);

  const currentAttemptId = attempt?.id;
  const waktuHabis = sisaDetik <= 0;

  const handleSubmit = useCallback(async () => {
    if (!currentAttemptId || submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const terkirim = await kirimSekarang();
      // Jangan menutup sesi selama jawaban belum sampai, kecuali server sudah menutupnya.
      if (!terkirim && !sudahDitutup()) {
        toast.error('Jawaban belum terkirim, ujian belum dikumpulkan. Periksa koneksi Anda.', {
          id: 'cbt-submit',
        });
        return;
      }
      const res = await spmbCbtService.submitAttempt(currentAttemptId);
      setSubmittedResult(res?.data || null);
      setAttempt(res?.data || null);
      setConfirmOpen(false);
      if (terkirim) toast.success('Ujian CBT berhasil dikumpulkan.');
      else toast.error('Sesi sudah ditutup. Jawaban terakhir tidak diterima, hubungi panitia.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal mengumpulkan ujian CBT.'), { id: 'cbt-submit' });
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }, [currentAttemptId, kirimSekarang, sudahDitutup]);

  const berlangsung = attempt?.status === 'berlangsung' && !submittedResult;

  // Hitung mundur dari tenggat, bukan dikurangi per tick, agar tab di latar belakang tidak meleset.
  useEffect(() => {
    if (!berlangsung) return;
    const timer = setInterval(() => {
      setSisaDetik(Math.max(0, Math.ceil((tenggatRef.current - Date.now()) / 1000)));
    }, 1000);
    return () => clearInterval(timer);
  }, [berlangsung]);

  // Kumpulkan otomatis saat waktu habis, diulang selama masa tenggang bila koneksi gagal.
  useEffect(() => {
    if (!berlangsung || !waktuHabis) return;
    const pertama = setTimeout(handleSubmit, 0);
    const ulang = setInterval(handleSubmit, 3000);
    return () => {
      clearTimeout(pertama);
      clearInterval(ulang);
    };
  }, [berlangsung, waktuHabis, handleSubmit]);

  const updateAnswer = (soalId: number, patch: Partial<JawabanDraf>) => {
    if (waktuHabis || submittingRef.current) return;
    const prev = answersRef.current[soalId];
    const jawaban: JawabanDraf = {
      opsi_dipilih_id: prev?.opsi_dipilih_id ?? null,
      jawaban_teks: prev?.jawaban_teks ?? '',
      is_ragu: prev?.is_ragu ?? false,
      ...patch,
    };
    answersRef.current = { ...answersRef.current, [soalId]: jawaban };
    setAnswers(answersRef.current);
    catat(soalId, jawaban);
  };

  const stats = useMemo(() => {
    let terjawab = 0;
    let ragu = 0;
    items.forEach((it) => {
      const ans = answers[it.cbt_soal_id];
      const hasVal = Boolean(ans?.opsi_dipilih_id) || Boolean(ans?.jawaban_teks?.trim());
      if (hasVal) terjawab++;
      if (ans?.is_ragu) ragu++;
    });
    return { total: items.length, terjawab, ragu };
  }, [items, answers]);

  const currentItem = items[currentIdx];

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Memuat Ujian CBT..." action={<SpmbBackButton href="/spmb/cbt" />} />
        <Card className="p-4 text-center text-sm text-slate-500 md:p-6">
          Menyiapkan lembar soal ujian CBT...
        </Card>
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div className="space-y-6">
        <PageHeader title="Ujian CBT" action={<SpmbBackButton href="/spmb/cbt" />} />
        <Card className="space-y-4 p-4 text-center md:p-6">
          <AlertCircle className="mx-auto h-10 w-10 text-rose-500" />
          <div className="text-base font-semibold text-slate-900">Tidak Dapat Memuat Ujian</div>
          <p className="text-sm text-slate-600">{errorMsg}</p>
          <div>
            <Button onClick={() => router.push('/spmb/cbt')}>Kembali ke Daftar CBT</Button>
          </div>
        </Card>
      </div>
    );
  }

  if (submittedResult) {
    return (
      <div className="space-y-6">
        <PageHeader
          title={ujian?.judul || 'Ujian CBT Selesai'}
          breadcrumbs={[
            { label: 'SPMB', href: '/spmb' },
            { label: 'Ujian CBT', href: '/spmb/cbt' },
            { label: 'Selesai' },
          ]}
          action={<SpmbBackButton href="/spmb/cbt" />}
        />
        <Card className="mx-auto max-w-2xl space-y-5 p-4 text-center md:p-6">
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
          <div className="space-y-1">
            <h2 className="text-xl font-bold text-slate-900">Ujian CBT Telah Dikumpulkan</h2>
            <p className="text-sm text-slate-600">
              Terima kasih telah menyelesaikan ujian CBT {ujian?.judul}.
            </p>
          </div>

          {ujian?.tampilkan_hasil_ke_peserta ? (
            <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-5 text-left">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs text-slate-500">Nilai Akhir Anda</div>
                  <div className="text-3xl font-bold text-slate-900">
                    {submittedResult.nilai_akhir ?? '-'}
                  </div>
                </div>
                {submittedResult.rekomendasi_hasil && (
                  <Badge variant="blue">
                    {CBT_REKOMENDASI_LABEL[submittedResult.rekomendasi_hasil] ||
                      submittedResult.rekomendasi_hasil}
                  </Badge>
                )}
              </div>

              {Array.isArray(submittedResult.skor_per_kategori) &&
                submittedResult.skor_per_kategori.length > 0 && (
                  <div className="space-y-2 border-t border-slate-200 pt-3">
                    <div className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Ringkasan Skor per Kategori
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {submittedResult.skor_per_kategori.map((k, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                        >
                          <span className="font-medium text-slate-700">{k.kategori_nama}</span>
                          <span className="font-bold text-slate-900">{k.persentase}%</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
            </div>
          ) : (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
              Jawaban Anda telah tersimpan dan akan direkap oleh Panitia PMB.
            </div>
          )}

          <div>
            <Button onClick={() => router.push('/spmb/cbt')}>Kembali ke Portal CBT</Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={ujian?.judul || 'Lembar Ujian CBT'}
        description={`${stats.terjawab} dari ${stats.total} soal terjawab`}
        breadcrumbs={[
          { label: 'SPMB', href: '/spmb' },
          { label: 'Ujian CBT', href: '/spmb/cbt' },
          { label: ujian?.kode_ujian || 'Runner' },
        ]}
        action={
          <div className="flex items-center gap-3">
            <div
              className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-bold ${
                sisaDetik <= 300
                  ? 'border-rose-300 bg-rose-50 text-rose-700'
                  : 'border-slate-200 bg-white text-slate-900'
              }`}
            >
              <Clock className="h-4 w-4" />
              <span>{formatCountdown(sisaDetik)}</span>
            </div>
            <span role="status">
              <Badge
                variant={
                  statusSimpan === 'tersimpan'
                    ? 'green'
                    : statusSimpan === 'menyimpan'
                      ? 'gray'
                      : 'red'
                }
              >
                {
                  {
                    tersimpan: 'Tersimpan',
                    menyimpan: 'Menyimpan...',
                    gagal: 'Belum terkirim',
                    ditutup: 'Sesi ditutup',
                  }[statusSimpan]
                }
              </Badge>
            </span>
            {statusSimpan === 'gagal' && (
              <Button variant="outline" size="sm" onClick={() => void kirimSekarang()}>
                <RefreshCw className="mr-1.5 h-4 w-4" />
                Coba Lagi
              </Button>
            )}
            <Button size="sm" onClick={() => setConfirmOpen(true)}>
              <Send className="mr-1.5 h-4 w-4" />
              Selesai & Kumpulkan
            </Button>
          </div>
        }
      />

      {statusSimpan === 'gagal' && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm text-rose-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Jawaban belum terkirim ke server. Jawaban dicadangkan di browser ini dan dikirim ulang
            otomatis. Periksa koneksi Anda dan jangan hapus data browser.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
        {/* Soal Aktif */}
        <div className="lg:col-span-3">
          {currentItem ? (
            <Card className="space-y-5 p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <span
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-sm font-bold text-white"
                    style={{ backgroundColor: 'var(--module-primary, var(--primary-600))' }}
                  >
                    {currentItem.nomor}
                  </span>
                  <span className="text-sm font-semibold text-slate-800">
                    Soal No. {currentItem.nomor} dari {items.length}
                  </span>
                  {currentItem.soal.kategori && (
                    <Badge variant="gray">{currentItem.soal.kategori.nama}</Badge>
                  )}
                </div>

                <Checkbox
                  label="Tandai Ragu-ragu"
                  checked={Boolean(answers[currentItem.cbt_soal_id]?.is_ragu)}
                  onChange={(e) =>
                    updateAnswer(currentItem.cbt_soal_id, { is_ragu: e.target.checked })
                  }
                />
              </div>

              <RichContent
                value={currentItem.soal.pertanyaan}
                className="text-base leading-relaxed text-slate-900"
              />
              {currentItem.soal.gambar_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={currentItem.soal.gambar_url}
                  alt={`Gambar soal nomor ${currentItem.nomor}`}
                  className="max-h-80 max-w-full rounded-lg border border-slate-200 object-contain"
                />
              )}

              {currentItem.soal.tipe_soal === 'pilihan_ganda' && (
                <div
                  role="radiogroup"
                  aria-label={`Opsi jawaban soal nomor ${currentItem.nomor}`}
                  className="space-y-4"
                >
                  {(currentItem.soal.opsi || []).map((opsi, idx) => {
                    const selected =
                      answers[currentItem.cbt_soal_id]?.opsi_dipilih_id === opsi.id;
                    return (
                      <label
                        key={opsi.id}
                        className={`flex w-full cursor-pointer items-start gap-3 rounded-xl border p-3 text-left text-xs transition focus-within:ring-2 focus-within:ring-[var(--module-primary)] ${
                          selected
                            ? 'font-semibold shadow-sm'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                        style={
                          selected
                            ? {
                                borderColor: 'var(--module-primary)',
                                backgroundColor: 'var(--module-primary-subtle)',
                                color: 'var(--module-primary)',
                              }
                            : undefined
                        }
                      >
                        <Radio
                          name={`cbt-answer-${currentItem.cbt_soal_id}`}
                          className="sr-only"
                          aria-label={`${String.fromCharCode(65 + idx)}. ${richTextToPlain(opsi.teks) || 'gambar'}`}
                          checked={selected}
                          onChange={() =>
                            updateAnswer(currentItem.cbt_soal_id, { opsi_dipilih_id: opsi.id })
                          }
                        />
                        <span
                          className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
                            selected
                              ? 'border-transparent text-white'
                              : 'border-slate-300 text-slate-600'
                          }`}
                          style={
                            selected
                              ? { backgroundColor: 'var(--module-primary, var(--primary-600))' }
                              : undefined
                          }
                        >
                          {String.fromCharCode(65 + idx)}
                        </span>
                        <span className="flex flex-1 flex-col gap-2">
                          {opsi.teks && <RichContent value={opsi.teks} />}
                          {opsi.gambar_url && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={opsi.gambar_url}
                              alt={`Gambar opsi ${String.fromCharCode(65 + idx)}`}
                              className="max-h-48 max-w-full rounded-md border border-slate-200 object-contain"
                            />
                          )}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}

              {currentItem.soal.tipe_soal === 'isian_singkat' && (
                <Input
                  label="Jawaban Singkat Anda"
                  value={answers[currentItem.cbt_soal_id]?.jawaban_teks || ''}
                  onChange={(e) =>
                    updateAnswer(currentItem.cbt_soal_id, { jawaban_teks: e.target.value })
                  }
                  placeholder="Ketik jawaban singkat Anda di sini..."
                />
              )}

              {currentItem.soal.tipe_soal === 'uraian' && (
                <Textarea
                  label="Jawaban Uraian / Esai"
                  rows={6}
                  value={answers[currentItem.cbt_soal_id]?.jawaban_teks || ''}
                  onChange={(e) =>
                    updateAnswer(currentItem.cbt_soal_id, { jawaban_teks: e.target.value })
                  }
                  placeholder="Tuliskan jawaban uraian Anda secara lengkap..."
                />
              )}

              <div className="flex items-center justify-between border-t border-slate-100 pt-4">
                <Button
                  variant="outline"
                  disabled={currentIdx === 0}
                  onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                >
                  <ChevronLeft className="mr-1 h-4 w-4" />
                  Sebelumnya
                </Button>
                {currentIdx < items.length - 1 ? (
                  <Button onClick={() => setCurrentIdx((i) => Math.min(items.length - 1, i + 1))}>
                    Berikutnya
                    <ChevronRight className="ml-1 h-4 w-4" />
                  </Button>
                ) : (
                  <Button onClick={() => setConfirmOpen(true)}>
                    <Send className="mr-1.5 h-4 w-4" />
                    Kumpulkan Ujian
                  </Button>
                )}
              </div>
            </Card>
          ) : (
            <Card className="p-4 text-center text-sm text-slate-500 md:p-6">
              Tidak ada soal pada sesi ujian ini.
            </Card>
          )}
        </div>

        {/* Navigator Nomor Soal */}
        <div className="space-y-4">
          <Card className="space-y-4 p-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-slate-900">Navigasi Soal</h4>
              <span className="text-xs text-slate-500">
                {stats.terjawab}/{stats.total}
              </span>
            </div>

            <div className="grid grid-cols-5 gap-2">
              {items.map((it, idx) => {
                const ans = answers[it.cbt_soal_id];
                const isCurrent = idx === currentIdx;
                const isRagu = Boolean(ans?.is_ragu);
                const isAnswered =
                  Boolean(ans?.opsi_dipilih_id) || Boolean(ans?.jawaban_teks?.trim());

                let cls = 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50';
                if (isRagu) {
                  cls = 'border-amber-400 bg-amber-100 text-amber-900 font-semibold';
                } else if (isAnswered) {
                  cls = 'border-emerald-400 bg-emerald-100 text-emerald-900 font-semibold';
                }

                return (
                  <button
                    key={it.cbt_soal_id}
                    type="button"
                    onClick={() => setCurrentIdx(idx)}
                    className={`flex h-9 items-center justify-center rounded-lg border text-xs transition ${cls}`}
                    style={
                      isCurrent
                        ? { outline: '2px solid var(--module-primary)', outlineOffset: '2px' }
                        : undefined
                    }
                  >
                    {it.nomor}
                  </button>
                );
              })}
            </div>

            <div className="space-y-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded border border-emerald-400 bg-emerald-100" />
                <span>Sudah Dijawab ({stats.terjawab})</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded border border-amber-400 bg-amber-100" />
                <span className="inline-flex items-center gap-1">
                  <Flag className="h-3 w-3 text-amber-600" /> Ragu-ragu ({stats.ragu})
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded border border-slate-200 bg-white" />
                <span>Belum Dijawab ({stats.total - stats.terjawab})</span>
              </div>
            </div>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleSubmit}
        title="Kumpulkan Ujian CBT"
        message={`Anda telah menjawab ${stats.terjawab} dari ${stats.total} soal${
          stats.ragu > 0 ? ` (${stats.ragu} soal masih ditandai ragu-ragu)` : ''
        }. Setelah dikumpulkan, jawaban tidak dapat diubah lagi. Lanjutkan?`}
        confirmText="Ya, Kumpulkan"
        isLoading={submitting}
      />
    </div>
  );
}
