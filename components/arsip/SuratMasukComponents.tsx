'use client';

import React, { useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import toast from 'react-hot-toast';
import { Send } from 'lucide-react';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { AsyncSelect } from '@/components/ui/AsyncSelect';
import { Textarea } from '@/components/ui/Textarea';
import { arsipService } from '@/services/arsip.service';
import { getApiErrorMessage } from '@/lib/utils';
import type { SuratMasuk } from '@/types/arsip.types';

export function SifatSuratBadge({ sifat }: { sifat?: string | null }) {
  const normalized = (sifat || 'biasa').toLowerCase();
  const map: Record<string, { label: string; variant: 'gray' | 'info' | 'warning' | 'danger' }> = {
    biasa: { label: 'Biasa', variant: 'gray' },
    penting: { label: 'Penting', variant: 'info' },
    segera: { label: 'Segera', variant: 'warning' },
    rahasia: { label: 'Rahasia', variant: 'danger' },
  };
  const cfg = map[normalized] || { label: sifat || 'Biasa', variant: 'gray' };
  return (
    <Badge variant={cfg.variant} className="text-2xs font-semibold uppercase">
      {cfg.label}
    </Badge>
  );
}

export function StatusDisposisiBadge({ status }: { status?: string | null }) {
  const normalized = (status || 'belum_disposisi').toLowerCase();
  const map: Record<string, { label: string; variant: 'gray' | 'info' | 'warning' | 'success' }> = {
    belum_disposisi: { label: 'Belum Disposisi', variant: 'gray' },
    didisposisikan: { label: 'Didisposisikan', variant: 'info' },
    diproses: { label: 'Diproses', variant: 'warning' },
    selesai: { label: 'Selesai', variant: 'success' },
  };
  const cfg = map[normalized] || { label: status || '-', variant: 'gray' };
  return (
    <Badge variant={cfg.variant} className="text-2xs font-semibold">
      {cfg.label}
    </Badge>
  );
}

export async function loadArsipPegawaiOptions(query: string) {
  const res = await arsipService.getSuratMasukPegawaiOptions({ search: query, limit: 25 });
  const items = Array.isArray(res.data) ? res.data : [];
  return items.map((p) => {
    const idLabel = p.nip ? `NIP: ${p.nip}` : p.nidn ? `NIDN: ${p.nidn}` : '';
    const unitLabel = p.unit_kerja ? ` • ${p.unit_kerja}` : '';
    return {
      value: p.id,
      label: `${p.nama_lengkap}${idLabel ? ` (${idLabel})` : ''}${unitLabel}`,
    };
  });
}

const disposisiSchema = z.object({
  disposisi_pegawai_ids: z
    .array(z.number().int().positive())
    .min(1, 'Silakan pilih minimal 1 dosen/pegawai penerima tugas.'),
  disposisi_catatan: z.string().max(2000, 'Catatan disposisi maksimal 2000 karakter.').optional(),
});

type DisposisiFormData = z.infer<typeof disposisiSchema>;

interface DisposisiSuratMasukModalProps {
  isOpen: boolean;
  onClose: () => void;
  surat: SuratMasuk | null;
  onSuccess: () => void;
}

export function DisposisiSuratMasukModal({
  isOpen,
  onClose,
  surat,
  onSuccess,
}: DisposisiSuratMasukModalProps) {
  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<DisposisiFormData>({
    resolver: zodResolver(disposisiSchema),
    defaultValues: {
      disposisi_pegawai_ids: [],
      disposisi_catatan: '',
    },
  });

  useEffect(() => {
    if (isOpen && surat) {
      const existingIds =
        Array.isArray(surat.disposisi_pegawais) && surat.disposisi_pegawais.length > 0
          ? surat.disposisi_pegawais.map((p) => Number(p.id))
          : Array.isArray(surat.disposisi_pegawai_ids) && surat.disposisi_pegawai_ids.length > 0
          ? surat.disposisi_pegawai_ids.map((id) => Number(id))
          : surat.disposisi_pegawai_id
          ? [Number(surat.disposisi_pegawai_id)]
          : [];

      reset({
        disposisi_pegawai_ids: existingIds,
        disposisi_catatan: surat.disposisi_catatan || '',
      });
    }
  }, [isOpen, surat, reset]);

  const existingPegawais =
    surat?.disposisi_pegawais && surat.disposisi_pegawais.length > 0
      ? surat.disposisi_pegawais
      : surat?.disposisi_pegawai
      ? [surat.disposisi_pegawai]
      : [];

  const defaultPegawaiOptions =
    existingPegawais.length > 0
      ? existingPegawais.map((p) => ({
          value: p.id,
          label: `${p.nama_lengkap}${
            p.nip ? ` (NIP: ${p.nip})` : p.nidn ? ` (NIDN: ${p.nidn})` : ''
          }${p.unit_kerja?.nama ? ` • ${p.unit_kerja.nama}` : ''}`,
        }))
      : true;

  const onSubmit = async (formData: DisposisiFormData) => {
    if (!surat) return;
    try {
      await arsipService.assignDisposisiSuratMasuk(surat.id, {
        disposisi_pegawai_ids: formData.disposisi_pegawai_ids,
        disposisi_pegawai_id: formData.disposisi_pegawai_ids[0],
        disposisi_catatan: formData.disposisi_catatan || null,
      });
      toast.success('Disposisi surat masuk berhasil dikirim ke Admin Arsip dan pegawai bersangkutan.');
      onClose();
      onSuccess();
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, 'Gagal menyimpan disposisi surat masuk.'));
    }
  };

  const hasExistingDisposisi =
    Boolean(surat?.disposisi_pegawai_id) ||
    (Array.isArray(surat?.disposisi_pegawai_ids) && surat.disposisi_pegawai_ids.length > 0);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={hasExistingDisposisi ? 'Ubah Disposisi / Penunjukan Pegawai' : 'Tunjuk Pegawai Disposisi Surat Masuk'}
      size="md"
    >
      <div className="flex flex-col gap-4">
        {surat && (
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-bold text-slate-900">{surat.nomor_agenda}</span>
              <SifatSuratBadge sifat={surat.sifat_surat} />
            </div>
            <p className="text-xs font-semibold text-slate-800">{surat.perihal}</p>
            <p className="text-2xs text-slate-500">
              Asal: {surat.asal_surat} ({surat.nomor_surat_asal})
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
          <Controller
            name="disposisi_pegawai_ids"
            control={control}
            render={({ field }) => (
              <AsyncSelect
                label="Dosen / Pegawai Penerima Tugas *"
                placeholder="Cari dan pilih 1 atau lebih nama dosen/pegawai, NIP, atau NIDN..."
                loadOptions={loadArsipPegawaiOptions}
                defaultOptions={defaultPegawaiOptions}
                value={field.value || []}
                onChange={(choices: { value?: string | number }[] | null) =>
                  field.onChange(
                    (choices ?? [])
                      .map((opt) => Number(opt?.value))
                      .filter((val) => !Number.isNaN(val) && val > 0)
                  )
                }
                isMulti
                isClearable
                error={errors.disposisi_pegawai_ids?.message}
                hint="Anda dapat memilih lebih dari 1 dosen atau pegawai sekaligus."
                required
              />
            )}
          />

          <Textarea
            label="Catatan Disposisi / Instruksi Penugasan"
            placeholder="Contoh: Mohon menghadiri kegiatan mewakili kampus dan menyampaikan ringkasan hasil..."
            rows={3}
            {...register('disposisi_catatan')}
            error={errors.disposisi_catatan?.message}
          />

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-200">
            <Button type="button" variant="outline" size="md" onClick={onClose} disabled={isSubmitting}>
              Batal
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="md"
              icon={<Send size={14} />}
              className="bg-[var(--module-primary)] hover:opacity-90 text-white"
              isLoading={isSubmitting}
            >
              Simpan Disposisi
            </Button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
