'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import toast from 'react-hot-toast';
import { ArrowLeft, BookOpen, ShieldAlert, Upload, Wallet } from 'lucide-react';

import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { AsyncSelect } from '@/components/ui/AsyncSelect';
import { Textarea } from '@/components/ui/Textarea';
import { sippmService } from '@/services/sippm.service';
import { getApiErrorMessage } from '@/lib/utils';
import type { HibahPublikasiEligibility, PublikasiIlmiah } from '@/types/sippm.types';
import {
  HIBAH_PUBLIKASI_INDEXING_LABELS,
  HIBAH_PUBLIKASI_SCHEMES,
  type HibahPublikasiSlug,
} from './HibahPublikasiConfig';

const createHibahSchema = z.object({
  publikasi_id: z
    .number({ message: 'Silakan pilih publikasi ilmiah yang terverifikasi UPPM.' })
    .int()
    .positive('Silakan pilih publikasi ilmiah yang terverifikasi UPPM.'),
  dokumen_pendukung: z
    .custom<File | null>((val) => val instanceof File, {
      message: 'Dokumen pendukung wajib diunggah.',
    })
    .refine((file) => !file || file.size <= 10 * 1024 * 1024, {
      message: 'Ukuran dokumen pendukung maksimal 10 MB.',
    }),
  catatan_pengusul: z.string().max(2000, 'Catatan pengusul maksimal 2000 karakter.').optional(),
});

type CreateHibahFormData = z.infer<typeof createHibahSchema>;

export function HibahPublikasiCreateView({ slug }: { slug: HibahPublikasiSlug }) {
  const router = useRouter();
  const scheme = HIBAH_PUBLIKASI_SCHEMES[slug];

  const [eligibility, setEligibility] = useState<HibahPublikasiEligibility | null>(null);
  const [loadingEligibility, setLoadingEligibility] = useState(true);
  const [publikasiMap, setPublikasiMap] = useState<Record<number, PublikasiIlmiah>>({});
  const [submitting, setSubmitting] = useState(false);

  const {
    control,
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<CreateHibahFormData>({
    resolver: zodResolver(createHibahSchema),
    defaultValues: {
      publikasi_id: undefined,
      dokumen_pendukung: null,
      catatan_pengusul: '',
    },
  });

  useEffect(() => {
    let active = true;
    const loadEligibility = async () => {
      try {
        setLoadingEligibility(true);
        const res = await sippmService.getHibahPublikasiEligibility(slug);
        if (active) setEligibility(res.data || null);
      } catch (err: unknown) {
        if (active) toast.error(getApiErrorMessage(err, 'Gagal memeriksa kelayakan pengajuan.'));
      } finally {
        if (active) setLoadingEligibility(false);
      }
    };
    loadEligibility();
    return () => {
      active = false;
    };
  }, [slug]);

  const loadEligiblePublikasiOptions = useCallback(
    async (query: string) => {
      const res = await sippmService.getEligiblePublikasiForHibah(slug, query);
      const items = Array.isArray(res.data) ? res.data : [];
      setPublikasiMap((prev) => {
        const next = { ...prev };
        for (const item of items) {
          next[item.id] = item;
        }
        return next;
      });

      return items.map((pub) => {
        const idxLabel = HIBAH_PUBLIKASI_INDEXING_LABELS[pub.indexing || ''] || pub.indexing || '-';
        return {
          value: pub.id,
          label: `[${idxLabel}] ${pub.judul_artikel}`,
        };
      });
    },
    [slug]
  );

  const selectedPublikasiId = watch('publikasi_id');
  const selectedPublikasi = selectedPublikasiId ? publikasiMap[selectedPublikasiId] : undefined;

  const onSubmit = async (formData: CreateHibahFormData) => {
    if (!formData.dokumen_pendukung) return;
    try {
      setSubmitting(true);
      const res = await sippmService.createHibahPublikasi(slug, {
        publikasi_id: formData.publikasi_id,
        dokumen_pendukung: formData.dokumen_pendukung,
        catatan_pengusul: formData.catatan_pengusul || null,
      });
      toast.success(res.message || 'Pengajuan hibah publikasi berhasil dikirim.');
      if (res.data?.id) {
        router.push(`/sippm/hibah-publikasi/${slug}/${res.data.id}`);
      } else {
        router.push(`/sippm/hibah-publikasi/${slug}`);
      }
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, 'Gagal mengirim pengajuan hibah publikasi.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingEligibility) {
    return (
      <div className="w-full flex items-center justify-center p-6 text-xs text-slate-500">
        Memeriksa kelayakan pengajuan hibah publikasi...
      </div>
    );
  }

  if (!eligibility || !eligibility.can_submit) {
    return (
      <div className="w-full space-y-6 animate-fade-in">
        <PageHeader
          title={`Ajukan ${scheme.title}`}
          description={scheme.description}
          action={
            <Link href={`/sippm/hibah-publikasi/${slug}`}>
              <Button
                variant="outline"
                size="md"
                className="border-[var(--module-primary)] text-[var(--module-primary)]"
              >
                <ArrowLeft size={16} className="mr-1.5" />
                Kembali
              </Button>
            </Link>
          }
        />

        <div className="bg-white border border-amber-200 rounded-xl p-6 flex flex-col items-center text-center gap-3">
          <ShieldAlert size={30} className="text-amber-500" />
          <h2 className="text-sm font-bold text-slate-900">Belum Dapat Mengajukan</h2>
          <p className="text-xs text-slate-600 max-w-lg">
            {eligibility?.reason || 'Anda belum memenuhi syarat untuk mengajukan skema hibah publikasi ini.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full space-y-6 animate-fade-in">
      <PageHeader
        title={`Ajukan ${scheme.title}`}
        description={`Pilih publikasi ilmiah terverifikasi UPPM (${scheme.allowedIndexLabel}) dan unggah dokumen pendukung`}
        action={
          <Link href={`/sippm/hibah-publikasi/${slug}`}>
            <Button
              variant="outline"
              size="md"
              className="border-[var(--module-primary)] text-[var(--module-primary)] hover:bg-[var(--module-primary-subtle,#f0fdfa)]"
            >
              <ArrowLeft size={16} className="mr-1.5" />
              Kembali
            </Button>
          </Link>
        }
      />

      {/* Info Pengusul & Rekening Pencairan */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 md:p-5 shadow-sm grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
        <div>
          <span className="text-2xs uppercase text-slate-400 font-semibold block">Nama Dosen Pengusul</span>
          <p className="font-bold text-slate-900 mt-0.5">{eligibility.nama_lengkap}</p>
        </div>
        <div>
          <span className="text-2xs uppercase text-slate-400 font-semibold block">Jabatan Fungsional</span>
          <p className="font-semibold text-slate-800 mt-0.5">{eligibility.jabatan_fungsional || '-'}</p>
        </div>
        <div>
          <span className="text-2xs uppercase text-slate-400 font-semibold block">Rekening Penerima (SIMPEG)</span>
          <p className="font-medium text-slate-800 mt-0.5 inline-flex items-center gap-1.5">
            <Wallet size={13} className="text-[var(--module-primary)]" />
            {eligibility.bank_info.nomor_rekening
              ? `${eligibility.bank_info.nama_bank || 'Bank'} • ${eligibility.bank_info.nomor_rekening}`
              : 'Belum terisi di profil SIMPEG'}
          </p>
        </div>
      </div>

      {/* Form Pengajuan */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 md:p-6 shadow-sm">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <div className="grid grid-cols-1 gap-4">
            <Controller
              name="publikasi_id"
              control={control}
              render={({ field }) => (
                <AsyncSelect
                  label="Publikasi Ilmiah Terverifikasi UPPM *"
                  placeholder="Cari dan pilih judul publikasi Anda yang memenuhi syarat indeks..."
                  loadOptions={loadEligiblePublikasiOptions}
                  defaultOptions
                  value={field.value || ''}
                  onChange={(opt: { value?: string | number } | null) =>
                    field.onChange(opt?.value ? Number(opt.value) : (undefined as unknown as number))
                  }
                  error={errors.publikasi_id?.message}
                  hint={`Hanya menampilkan publikasi milik Anda yang sudah diverifikasi UPPM dengan indeks ${scheme.allowedIndexLabel}, dan judulnya belum pernah diterima.`}
                  required
                />
              )}
            />

            {selectedPublikasi && (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-bold text-slate-800 inline-flex items-center gap-1.5">
                    <BookOpen size={14} className="text-[var(--module-primary)]" />
                    Pratinjau Publikasi Terpilih
                  </span>
                  <Badge variant="info" className="text-2xs font-semibold uppercase">
                    {HIBAH_PUBLIKASI_INDEXING_LABELS[selectedPublikasi.indexing || ''] || selectedPublikasi.indexing}
                  </Badge>
                </div>
                <p className="font-semibold text-slate-900">{selectedPublikasi.judul_artikel}</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-2xs text-slate-600">
                  <div>
                    <span className="text-slate-400">Jurnal / Prosiding:</span>{' '}
                    <span className="font-medium">{selectedPublikasi.nama_jurnal_prosiding || '-'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">Volume / Tahun:</span>{' '}
                    <span className="font-medium">{selectedPublikasi.volume_issue_tahun || '-'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">DOI:</span>{' '}
                    <span className="font-mono">{selectedPublikasi.doi || '-'}</span>
                  </div>
                </div>
              </div>
            )}

            <Controller
              name="dokumen_pendukung"
              control={control}
              render={({ field, fieldState: { error } }) => (
                <div>
                  <Input
                    type="file"
                    label="Unggah Dokumen Pendukung (PDF / JPG / PNG / DOC / DOCX, Maks 10 MB) *"
                    accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                    error={error?.message}
                    onChange={(e) => {
                      const file = e.target.files?.[0] || null;
                      field.onChange(file);
                    }}
                    className="text-xs text-slate-600 cursor-pointer"
                  />
                  {field.value instanceof File && (
                    <span className="text-2xs text-emerald-600 font-medium block mt-1">
                      ✓ Berkas siap diunggah: {field.value.name} ({(field.value.size / 1024).toFixed(0)} KB)
                    </span>
                  )}
                </div>
              )}
            />

            <Textarea
              label="Catatan Pengusul (Opsional)"
              placeholder="Tuliskan keterangan tambahan untuk Admin UPPM terkait publikasi atau dokumen pendukung..."
              rows={3}
              {...register('catatan_pengusul')}
              error={errors.catatan_pengusul?.message}
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-200">
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => router.push(`/sippm/hibah-publikasi/${slug}`)}
              disabled={submitting}
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="md"
              icon={<Upload size={16} />}
              className="bg-[var(--module-primary)] hover:opacity-90 text-white"
              isLoading={submitting}
            >
              Kirim Pengajuan Hibah
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
