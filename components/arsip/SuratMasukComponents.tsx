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
import { Input } from '@/components/ui/Input';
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
  disposisi_pegawai_id: z
    .number({ message: 'Silakan pilih 1 pegawai/dosen penerima disposisi.' })
    .int()
    .positive('Silakan pilih 1 pegawai/dosen penerima disposisi.'),
  nama_acara: z.string().max(255, 'Nama acara maksimal 255 karakter.').optional(),
  tanggal_acara: z.string().optional(),
  jam_mulai_acara: z.string().optional(),
  jam_selesai_acara: z.string().optional(),
  lokasi_acara: z.string().max(255, 'Lokasi acara maksimal 255 karakter.').optional(),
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
      disposisi_pegawai_id: undefined,
      nama_acara: '',
      tanggal_acara: '',
      jam_mulai_acara: '',
      jam_selesai_acara: '',
      lokasi_acara: '',
      disposisi_catatan: '',
    },
  });

  useEffect(() => {
    if (isOpen && surat) {
      reset({
        disposisi_pegawai_id: surat.disposisi_pegawai_id ? Number(surat.disposisi_pegawai_id) : undefined,
        nama_acara: surat.nama_acara || surat.perihal || '',
        tanggal_acara: surat.tanggal_acara ? surat.tanggal_acara.slice(0, 10) : '',
        jam_mulai_acara: surat.jam_mulai_acara ? surat.jam_mulai_acara.slice(0, 5) : '',
        jam_selesai_acara: surat.jam_selesai_acara ? surat.jam_selesai_acara.slice(0, 5) : '',
        lokasi_acara: surat.lokasi_acara || '',
        disposisi_catatan: surat.disposisi_catatan || '',
      });
    }
  }, [isOpen, surat, reset]);

  const defaultPegawaiOption =
    surat?.disposisi_pegawai && surat.disposisi_pegawai_id
      ? [
          {
            value: surat.disposisi_pegawai.id,
            label: `${surat.disposisi_pegawai.nama_lengkap}${
              surat.disposisi_pegawai.nip
                ? ` (NIP: ${surat.disposisi_pegawai.nip})`
                : surat.disposisi_pegawai.nidn
                ? ` (NIDN: ${surat.disposisi_pegawai.nidn})`
                : ''
            }`,
          },
        ]
      : true;

  const onSubmit = async (formData: DisposisiFormData) => {
    if (!surat) return;
    try {
      await arsipService.assignDisposisiSuratMasuk(surat.id, {
        disposisi_pegawai_id: formData.disposisi_pegawai_id,
        disposisi_catatan: formData.disposisi_catatan || null,
        nama_acara: formData.nama_acara || null,
        tanggal_acara: formData.tanggal_acara || null,
        jam_mulai_acara: formData.jam_mulai_acara || null,
        jam_selesai_acara: formData.jam_selesai_acara || null,
        lokasi_acara: formData.lokasi_acara || null,
      });
      toast.success('Disposisi surat masuk berhasil dikirim ke pegawai bersangkutan.');
      onClose();
      onSuccess();
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, 'Gagal menyimpan disposisi surat masuk.'));
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={surat?.disposisi_pegawai_id ? 'Ubah Disposisi / Penunjukan Pegawai' : 'Tunjuk Pegawai Disposisi Surat Masuk'}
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
            name="disposisi_pegawai_id"
            control={control}
            render={({ field }) => (
              <AsyncSelect
                label="Tunjuk 1 Pegawai / Dosen Penerima Tugas *"
                placeholder="Cari nama pegawai, NIP, atau NIDN..."
                loadOptions={loadArsipPegawaiOptions}
                defaultOptions={defaultPegawaiOption}
                value={field.value ? Number(field.value) : ''}
                onChange={(opt: { value?: string | number } | null) =>
                  field.onChange(opt?.value ? Number(opt.value) : (undefined as unknown as number))
                }
                error={errors.disposisi_pegawai_id?.message}
                required
              />
            )}
          />

          <Input
            label="Nama Kegiatan / Acara"
            placeholder="Contoh: Rapat Koordinasi LLDIKTI Wilayah VI"
            {...register('nama_acara')}
            error={errors.nama_acara?.message}
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              type="date"
              label="Tanggal Acara"
              {...register('tanggal_acara')}
              error={errors.tanggal_acara?.message}
            />
            <Input
              type="time"
              label="Jam Mulai"
              {...register('jam_mulai_acara')}
              error={errors.jam_mulai_acara?.message}
            />
            <Input
              type="time"
              label="Jam Selesai"
              {...register('jam_selesai_acara')}
              error={errors.jam_selesai_acara?.message}
            />
          </div>

          <Input
            label="Lokasi Acara"
            placeholder="Contoh: Aula Gedung A / Hotel ..."
            {...register('lokasi_acara')}
            error={errors.lokasi_acara?.message}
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
