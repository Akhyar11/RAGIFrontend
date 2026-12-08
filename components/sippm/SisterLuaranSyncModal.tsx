'use client';

import { useCallback, useEffect, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertCircle, CheckCircle2, CloudDownload, User, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { AsyncSelect } from '@/components/ui/AsyncSelect';
import { Badge } from '@/components/ui/Badge';
import { sippmService } from '@/services/sippm.service';
import type {
  SisterLuaranProgress,
  SisterLuaranSyncResult,
} from '@/types/sippm.types';

const sisterSyncSchema = z
  .object({
    mode: z.enum(['single', 'all'], {
      message: 'Pilih metode penarikan data SISTER',
    }),
    pegawai_id: z.string().nullable().optional(),
  })
  .superRefine((values, ctx) => {
    if (values.mode === 'single' && !values.pegawai_id) {
      ctx.addIssue({
        code: 'custom',
        path: ['pegawai_id'],
        message: 'Pilih salah satu dosen bertaut SISTER terlebih dahulu.',
      });
    }
  });

type SisterSyncFormValues = z.infer<typeof sisterSyncSchema>;

interface SisterLuaranSyncModalProps {
  open: boolean;
  onClose: () => void;
  type: 'publikasi' | 'hki';
  onSuccess: () => void;
  canSyncAll?: boolean;
}

export function SisterLuaranSyncModal({
  open,
  onClose,
  type,
  onSuccess,
  canSyncAll = true,
}: SisterLuaranSyncModalProps) {
  const [isSyncing, setIsSyncing] = useState(false);
  const [activeProgressId, setActiveProgressId] = useState<string | null>(null);
  const [syncProgress, setSyncProgress] = useState<SisterLuaranProgress | null>(null);
  const [syncResult, setSyncResult] = useState<SisterLuaranSyncResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedDosenOption, setSelectedDosenOption] = useState<{ value: string; label: string } | null>(null);

  const label = type === 'publikasi' ? 'Publikasi Ilmiah' : 'HKI & Paten';

  const {
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<SisterSyncFormValues>({
    resolver: zodResolver(sisterSyncSchema),
    defaultValues: {
      mode: 'single',
      pegawai_id: '',
    },
  });

  const selectedMode = useWatch({ control, name: 'mode' });

  useEffect(() => {
    if (!open || !activeProgressId) {
      return;
    }

    let cancelled = false;
    let timerId: number | undefined;

    const pollOnce = async () => {
      try {
        const progressRes = await sippmService.getSisterLuaranProgress(activeProgressId);
        if (cancelled) return;
        const next = progressRes.data;
        if (!next) {
          throw new Error('Progres sinkronisasi tidak tersedia.');
        }
        setSyncProgress(next);

        if (next.status === 'completed') {
          setSyncResult(next.result ?? null);
          setActiveProgressId(null);
          setIsSyncing(false);
          toast.success(`Sinkronisasi ${label} SISTER selesai`);
          onSuccess();
          return;
        }

        if (next.status === 'failed') {
          throw new Error(next.message || `Sinkronisasi ${label} SISTER gagal.`);
        }

        timerId = window.setTimeout(pollOnce, 1500);
      } catch (err: unknown) {
        if (cancelled) return;
        const msg =
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          (err instanceof Error ? err.message : `Gagal memantau progres sinkronisasi ${label} SISTER`);
        setErrorMessage(msg);
        setActiveProgressId(null);
        setIsSyncing(false);
        toast.error(msg);
      }
    };

    pollOnce();

    return () => {
      cancelled = true;
      if (timerId !== undefined) {
        window.clearTimeout(timerId);
      }
    };
  }, [open, activeProgressId, label, onSuccess]);

  const loadSisterDosenOptions = useCallback(async (search: string) => {
    try {
      const res = await sippmService.getSisterDosenOptions(search);
      const list = Array.isArray(res.data) ? res.data : [];
      return list.map((d) => ({
        value: String(d.id),
        label: `${d.nama_lengkap}${d.nidn ? ` · NIDN ${d.nidn}` : d.nuptk ? ` · NUPTK ${d.nuptk}` : ''}`,
      }));
    } catch {
      return [];
    }
  }, []);

  const handleCloseModal = () => {
    if (isSyncing) return;
    setActiveProgressId(null);
    setSyncProgress(null);
    setSyncResult(null);
    setErrorMessage(null);
    setSelectedDosenOption(null);
    reset({ mode: 'single', pegawai_id: '' });
    onClose();
  };

  const handleTriggerSync = async (values: SisterSyncFormValues) => {
    setIsSyncing(true);
    setSyncResult(null);
    setSyncProgress(null);
    setErrorMessage(null);

    try {
      const response = await sippmService.syncSisterLuaran({
        type,
        mode: values.mode,
        pegawai_id: values.mode === 'single' ? Number(values.pegawai_id) : undefined,
      });

      const payload = response.data;
      if (!payload) {
        throw new Error('Respons server kosong.');
      }

      if ('progress_id' in payload) {
        setActiveProgressId(payload.progress_id);
      } else {
        setSyncResult(payload);
        setIsSyncing(false);
        toast.success(response.message || `Tarik data ${label} SISTER berhasil`);
        onSuccess();
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        (err instanceof Error ? err.message : `Gagal menarik data ${label} dari SISTER`);
      setErrorMessage(msg);
      setIsSyncing(false);
      toast.error(msg);
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleCloseModal}
      closeOnOverlay={!isSyncing}
      title={`Tarik Data ${label} dari SISTER`}
      size="lg"
    >
      <form onSubmit={handleSubmit(handleTriggerSync)} className="space-y-4">
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 leading-relaxed">
          Data diambil langsung dari Web Service SISTER menggunakan <code className="font-mono font-semibold">sister_id_sdm</code> dosen di SIMPEG. Penarikan bersifat <strong>idempoten</strong> (tidak menduplikasi data yang sudah pernah ditarik dan mempertahankan status verifikasi LPPM).
        </div>

        <div className="space-y-2">
          <span className="block text-xs font-semibold text-slate-700">
            Pilih Cakupan Penarikan
          </span>
          <Controller
            control={control}
            name="mode"
            render={({ field }) => (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={isSyncing}
                  onClick={() => {
                    field.onChange('single');
                    setErrorMessage(null);
                  }}
                  className={`flex items-start gap-3 rounded-lg border p-3 text-left transition-colors ${
                    field.value === 'single'
                      ? 'border-[var(--module-primary,#0f766e)] bg-[var(--module-primary-subtle,#f0fdf4)]'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <User size={18} className="mt-0.5 shrink-0 text-slate-700" />
                  <div>
                    <div className="text-xs font-bold text-slate-900">Per Dosen</div>
                    <div className="text-2xs text-slate-600 mt-0.5">
                      Tarik cepat untuk 1 dosen pilihan secara langsung.
                    </div>
                  </div>
                </button>

                {canSyncAll && (
                <button
                  type="button"
                  disabled={isSyncing}
                  onClick={() => {
                    field.onChange('all');
                    setValue('pegawai_id', '');
                    setSelectedDosenOption(null);
                    setErrorMessage(null);
                  }}
                  className={`flex items-start gap-3 rounded-lg border p-3 text-left transition-colors ${
                    field.value === 'all'
                      ? 'border-[var(--module-primary,#0f766e)] bg-[var(--module-primary-subtle,#f0fdf4)]'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <Users size={18} className="mt-0.5 shrink-0 text-slate-700" />
                  <div>
                    <div className="text-xs font-bold text-slate-900">Semua Dosen</div>
                    <div className="text-2xs text-slate-600 mt-0.5">
                      Tarik massal seluruh dosen bertaut SISTER via antrean background.
                    </div>
                  </div>
                </button>
                )}
              </div>
            )}
          />
          {errors.mode?.message && (
            <p className="text-2xs text-rose-600">{errors.mode.message}</p>
          )}
        </div>

        {selectedMode === 'single' && (
          <div>
            <Controller
              control={control}
              name="pegawai_id"
              render={({ field }) => (
                <AsyncSelect
                  label="Pilih Dosen (Bertaut SISTER) *"
                  placeholder="Cari nama dosen atau NIDN..."
                  value={selectedDosenOption}
                  loadOptions={loadSisterDosenOptions}
                  isDisabled={isSyncing}
                  isClearable
                  onChange={(opt) => {
                    const nextOpt = opt ? { value: String(opt.value), label: String(opt.label) } : null;
                    setSelectedDosenOption(nextOpt);
                    field.onChange(nextOpt?.value ?? '');
                  }}
                  error={errors.pegawai_id?.message}
                />
              )}
            />
          </div>
        )}

        {syncProgress && (
          <div className="space-y-2 rounded-lg border border-sky-200 bg-sky-50 p-3 text-xs text-sky-950">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold">{syncProgress.message}</span>
              <Badge variant={syncProgress.status === 'completed' ? 'green' : syncProgress.status === 'failed' ? 'rose' : 'purple'}>
                {syncProgress.status === 'queued'
                  ? 'Antrean'
                  : syncProgress.status === 'completed'
                    ? 'Selesai'
                    : syncProgress.status === 'failed'
                      ? 'Gagal'
                      : `${syncProgress.progress}%`}
              </Badge>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-sky-100">
              <div
                className="h-full rounded-full bg-sky-600 transition-[width] duration-300"
                style={{ width: `${Math.min(100, Math.max(4, syncProgress.progress))}%` }}
              />
            </div>
            <div className="text-2xs text-sky-800">
              Progres dosen: {syncProgress.processed} / {syncProgress.total}
            </div>
          </div>
        )}

        {errorMessage && (
          <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {syncResult && (
          <div className="space-y-3 rounded-lg border border-emerald-200 bg-emerald-50/50 p-3">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
              <CheckCircle2 size={16} className="text-emerald-700" />
              Ringkasan Penarikan SISTER ({syncResult.dosen_processed} / {syncResult.dosen_total} Dosen)
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {[
                { label: 'Dibaca', value: syncResult.source_total },
                { label: 'Dibuat Baru', value: syncResult.created },
                { label: 'Diperbarui', value: syncResult.updated },
                { label: 'Dilewati', value: syncResult.skipped },
                { label: 'Gagal', value: syncResult.failed },
              ].map((stat) => (
                <div key={stat.label} className="rounded border border-slate-200 bg-white p-2 text-center">
                  <div className="text-sm font-bold text-slate-900">{stat.value}</div>
                  <div className="text-2xs text-slate-600">{stat.label}</div>
                </div>
              ))}
            </div>

            {(syncResult.skipped_items?.length ?? 0) > 0 && (
              <div className="max-h-40 space-y-1.5 overflow-y-auto rounded border border-slate-200 bg-white p-2.5 text-2xs">
                <div className="font-bold text-slate-800">Rincian Item Dilewati / Catatan</div>
                {syncResult.skipped_items?.map((item, idx) => (
                  <div key={`${item.source_id ?? idx}-${idx}`} className="border-b border-slate-100 pb-1 last:border-0">
                    <span className="font-semibold text-slate-800">{item.item_ref || item.source_id || 'Item'}</span>
                    <span className="text-slate-600"> — {item.reason}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
          <Button type="button" variant="outline" onClick={handleCloseModal} disabled={isSyncing}>
            {syncResult ? 'Tutup' : 'Batal'}
          </Button>
          <Button
            type="submit"
            variant="primary"
            icon={<CloudDownload size={16} />}
            isLoading={isSyncing}
          >
            {selectedMode === 'all' ? 'Tarik Semua Dosen' : 'Tarik Dosen Terpilih'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
