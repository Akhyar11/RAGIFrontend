'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  Building2,
  Calendar,
  Download,
  FileText,
  Send,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';

import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { AsyncSelect } from '@/components/ui/AsyncSelect';
import { Textarea } from '@/components/ui/Textarea';
import { SignaturePad } from '@/components/ui/SignaturePad';
import {
  SifatSuratBadge,
  StatusDisposisiBadge,
  loadArsipPegawaiOptions,
} from '@/components/arsip/SuratMasukComponents';
import { arsipService } from '@/services/arsip.service';
import { useAuth } from '@/hooks/useAuth';
import { getApiErrorMessage } from '@/lib/utils';
import type { SuratMasuk } from '@/types/arsip.types';

function createDisposisiSchema(hasExistingTtd: boolean) {
  return z
    .object({
      disposisi_pegawai_ids: z
        .array(z.number().int().positive())
        .min(1, 'Silakan pilih minimal 1 dosen/pegawai penerima tugas.'),
      tanggal_acara: z.string().optional(),
      disposisi_catatan: z.string().max(2000, 'Perintah / informasi maksimal 2000 karakter.').optional(),
      disposisi_catatan_lain: z.string().max(2000, 'Catatan lain maksimal 2000 karakter.').optional(),
      disposisi_ttd_signature: z.string().nullable().optional(),
    })
    .superRefine((val, ctx) => {
      if (!val.disposisi_ttd_signature && !hasExistingTtd) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['disposisi_ttd_signature'],
          message: 'Silakan bubuhkan tanda tangan pimpinan pada kolom tanda tangan.',
        });
      }
    });
}

type DisposisiPageFormData = {
  disposisi_pegawai_ids: number[];
  tanggal_acara?: string;
  disposisi_catatan?: string;
  disposisi_catatan_lain?: string;
  disposisi_ttd_signature?: string | null;
};

export default function TunjukPegawaiDisposisiPage() {
  const params = useParams();
  const router = useRouter();
  const id = Number(params?.id);
  const { hasPermission } = useAuth();
  const canDisposisi = hasPermission('arsip.surat_masuk.disposisi');

  const [surat, setSurat] = useState<SuratMasuk | null>(null);
  const [loading, setLoading] = useState(true);

  const hasExistingTtd = Boolean(surat?.has_disposisi_ttd || surat?.disposisi_ttd_url);
  const disposisiSchema = useMemo(() => createDisposisiSchema(hasExistingTtd), [hasExistingTtd]);

  const {
    control,
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<DisposisiPageFormData>({
    resolver: zodResolver(disposisiSchema),
    defaultValues: {
      disposisi_pegawai_ids: [],
      tanggal_acara: '',
      disposisi_catatan: '',
      disposisi_catatan_lain: '',
      disposisi_ttd_signature: null,
    },
  });

  useEffect(() => {
    if (!id || isNaN(id)) return;
    let active = true;
    const loadDetail = async () => {
      try {
        setLoading(true);
        const res = await arsipService.getSuratMasukDetail(id);
        if (!active) return;
        const item = res.data || null;
        setSurat(item);
        if (item) {
          const existingIds =
            Array.isArray(item.disposisi_pegawais) && item.disposisi_pegawais.length > 0
              ? item.disposisi_pegawais.map((p) => Number(p.id))
              : Array.isArray(item.disposisi_pegawai_ids) && item.disposisi_pegawai_ids.length > 0
              ? item.disposisi_pegawai_ids.map((pid) => Number(pid))
              : item.disposisi_pegawai_id
              ? [Number(item.disposisi_pegawai_id)]
              : [];

          reset({
            disposisi_pegawai_ids: existingIds,
            tanggal_acara: item.tanggal_acara ? item.tanggal_acara.slice(0, 10) : '',
            disposisi_catatan: item.disposisi_catatan || '',
            disposisi_catatan_lain: item.disposisi_catatan_lain || '',
            disposisi_ttd_signature: null,
          });
        }
      } catch (err: unknown) {
        if (active) toast.error(getApiErrorMessage(err, 'Gagal memuat data surat masuk.'));
      } finally {
        if (active) setLoading(false);
      }
    };
    loadDetail();
    return () => {
      active = false;
    };
  }, [id, reset]);

  const existingPegawais = useMemo(() => {
    if (!surat) return [];
    if (surat.disposisi_pegawais && surat.disposisi_pegawais.length > 0) {
      return surat.disposisi_pegawais;
    }
    return surat.disposisi_pegawai ? [surat.disposisi_pegawai] : [];
  }, [surat]);

  const defaultPegawaiOptions = useMemo(() => {
    if (existingPegawais.length === 0) return true;
    return existingPegawais.map((p) => ({
      value: p.id,
      label: `${p.nama_lengkap}${
        p.nip ? ` (NIP: ${p.nip})` : p.nidn ? ` (NIDN: ${p.nidn})` : ''
      }${p.unit_kerja?.nama ? ` • ${p.unit_kerja.nama}` : ''}`,
    }));
  }, [existingPegawais]);

  const selectedIds = watch('disposisi_pegawai_ids') || [];

  const handleDownloadScan = async () => {
    if (!surat) return;
    try {
      const res = await arsipService.downloadSuratMasukFile(surat.id);
      if (res.url) {
        window.open(res.url, '_blank');
        return;
      }
      if (res.blob) {
        const url = window.URL.createObjectURL(res.blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Surat_Masuk_${surat.nomor_agenda.replace(/[\/\\]/g, '_')}.pdf`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
      }
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, 'Gagal mengunduh berkas scan surat masuk.'));
    }
  };

  const onSubmit = async (formData: DisposisiPageFormData) => {
    if (!surat) return;
    try {
      await arsipService.assignDisposisiSuratMasuk(surat.id, {
        disposisi_pegawai_ids: formData.disposisi_pegawai_ids,
        disposisi_pegawai_id: formData.disposisi_pegawai_ids[0],
        tanggal_acara: formData.tanggal_acara || null,
        disposisi_catatan: formData.disposisi_catatan || null,
        disposisi_catatan_lain: formData.disposisi_catatan_lain || null,
        ...(formData.disposisi_ttd_signature
          ? { disposisi_ttd_signature: formData.disposisi_ttd_signature }
          : {}),
      });
      toast.success('Disposisi disetujui dan Lembar Disposisi berhasil diterbitkan.');
      router.push(`/arsip/surat-masuk/${surat.id}`);
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, 'Gagal menyimpan disposisi surat masuk.'));
    }
  };

  if (!canDisposisi) {
    return (
      <div className="w-full flex flex-col items-center justify-center p-6 gap-4 bg-white border border-slate-200 rounded-xl">
        <ShieldAlert size={28} className="text-amber-500" />
        <p className="text-xs font-medium text-slate-700 text-center">
          Hanya Pimpinan yang memiliki hak akses untuk menandatangani dan menetapkan disposisi surat masuk.
        </p>
        <Link href={id ? `/arsip/surat-masuk/${id}` : '/arsip/surat-masuk'}>
          <Button
            variant="outline"
            size="md"
            className="border-[var(--module-primary)] text-[var(--module-primary)]"
          >
            <ArrowLeft size={16} className="mr-1.5" />
            Kembali
          </Button>
        </Link>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="w-full flex items-center justify-center p-6 text-xs text-slate-500">
        Memuat formulir disposisi surat masuk...
      </div>
    );
  }

  if (!surat) {
    return (
      <div className="w-full flex flex-col items-center justify-center p-6 gap-3">
        <p className="text-xs text-slate-600">Data surat masuk tidak ditemukan.</p>
        <Link href="/arsip/surat-masuk">
          <Button variant="outline" size="sm">
            Kembali ke Daftar
          </Button>
        </Link>
      </div>
    );
  }

  const hasExistingDisposisi =
    Boolean(surat.disposisi_pegawai_id) ||
    (Array.isArray(surat.disposisi_pegawai_ids) && surat.disposisi_pegawai_ids.length > 0);

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader
        title={hasExistingDisposisi ? 'Ubah Disposisi & Tanda Tangan Pimpinan' : 'Tunjuk Pegawai Disposisi Surat Masuk'}
        description="Pilih satu atau lebih pegawai/dosen penerima tugas dan bubuhkan tanda tangan pimpinan langsung untuk menerbitkan Lembar Disposisi"
        action={
          <Link href={`/arsip/surat-masuk/${surat.id}`}>
            <Button
              variant="outline"
              size="md"
              className="border-[var(--module-primary)] text-[var(--module-primary)] hover:bg-[var(--module-primary-subtle,#f0fdfa)]"
            >
              <ArrowLeft size={16} className="mr-1.5" />
              Kembali ke Detail
            </Button>
          </Link>
        }
      />

      {/* Ringkasan Surat Masuk */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 md:p-6 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-xs font-bold text-slate-900">{surat.nomor_agenda}</span>
              <SifatSuratBadge sifat={surat.sifat_surat} />
              <StatusDisposisiBadge status={surat.status_disposisi} />
            </div>
            <h2 className="text-sm font-bold text-slate-900">{surat.perihal}</h2>
          </div>

          {(surat.has_file || surat.file_surat_path) && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={<Download size={14} />}
              onClick={handleDownloadScan}
              className="border-[var(--module-primary)] text-[var(--module-primary)] hover:bg-[var(--module-primary-subtle,#f0fdfa)] self-start md:self-center"
            >
              Lihat Scan Surat
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div>
            <span className="text-2xs uppercase text-slate-400 font-semibold block">Asal Surat</span>
            <p className="font-medium text-slate-800 mt-0.5 inline-flex items-center gap-1">
              <Building2 size={13} className="text-slate-400" />
              {surat.asal_surat}
            </p>
          </div>
          <div>
            <span className="text-2xs uppercase text-slate-400 font-semibold block">Nomor Surat Asli</span>
            <p className="font-mono font-medium text-slate-800 mt-0.5 inline-flex items-center gap-1">
              <FileText size={13} className="text-slate-400" />
              {surat.nomor_surat_asal}
            </p>
          </div>
          <div>
            <span className="text-2xs uppercase text-slate-400 font-semibold block">Tanggal Terima</span>
            <p className="font-medium text-slate-800 mt-0.5 inline-flex items-center gap-1">
              <Calendar size={13} className="text-slate-400" />
              {surat.tanggal_terima}
            </p>
          </div>
        </div>
      </div>

      {/* Form Penunjukan Pegawai & TTD Pimpinan */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 md:p-6 shadow-sm">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <Controller
                name="disposisi_pegawai_ids"
                control={control}
                render={({ field }) => (
                  <AsyncSelect
                    label={`Diteruskan kepada (Dosen / Pegawai Penerima Tugas) * ${
                      selectedIds.length > 0 ? `(${selectedIds.length} dipilih)` : ''
                    }`}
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
                    hint="Anda dapat menunjuk lebih dari 1 dosen atau pegawai secara bersamaan."
                    required
                  />
                )}
              />
            </div>

            <div>
              <Input
                type="date"
                label="Hari / Tanggal Kegiatan (Opsional)"
                {...register('tanggal_acara')}
                error={errors.tanggal_acara?.message}
              />
            </div>

            <div className="md:col-span-2 lg:col-span-2">
              <Textarea
                label="Perintah / Informasi Disposisi"
                placeholder="Contoh: Mohon menghadiri kegiatan mewakili kampus dan menyampaikan ringkasan hasil..."
                rows={4}
                {...register('disposisi_catatan')}
                error={errors.disposisi_catatan?.message}
              />
            </div>

            <div>
              <Textarea
                label="Catatan Lain (Opsional)"
                placeholder="Contoh: Pengajuan WP 2 -> 15 orang..."
                rows={4}
                {...register('disposisi_catatan_lain')}
                error={errors.disposisi_catatan_lain?.message}
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200">
            <Controller
              name="disposisi_ttd_signature"
              control={control}
              render={({ field }) => (
                <SignaturePad
                  label="Tanda Tangan Direktur / Pimpinan"
                  hint="Goreskan tanda tangan langsung menggunakan stylus pen atau jari pada layar HP Anda (atau mouse di komputer)."
                  value={field.value}
                  existingImageUrl={surat.disposisi_ttd_url}
                  onChange={(dataUrl) => field.onChange(dataUrl)}
                  error={errors.disposisi_ttd_signature?.message}
                  required={!hasExistingTtd}
                  disabled={isSubmitting}
                />
              )}
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pt-4 border-t border-slate-200">
            <div className="text-2xs text-slate-500 inline-flex items-center gap-1.5">
              <UserCheck size={14} className="text-[var(--module-primary)]" />
              <span>
                Lembar Disposisi PDF akan langsung diterbitkan setelah Anda menyetujui form ini.
              </span>
            </div>

            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={() => router.push(`/arsip/surat-masuk/${surat.id}`)}
                disabled={isSubmitting}
              >
                Batal
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="md"
                icon={<Send size={15} />}
                className="bg-[var(--module-primary)] hover:opacity-90 text-white"
                isLoading={isSubmitting}
              >
                {hasExistingDisposisi ? 'Simpan & Perbarui Lembar Disposisi' : 'Setujui & Terbitkan Disposisi'}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
