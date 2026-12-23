'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import toast from 'react-hot-toast';
import { ArrowLeft, BookOpen, CheckCircle2, Download, ShieldAlert } from 'lucide-react';

import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Select, type SelectOption } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { sippmService } from '@/services/sippm.service';
import { useAuth } from '@/hooks/useAuth';
import { formatRupiah, getApiErrorMessage } from '@/lib/utils';
import type { HibahPublikasi } from '@/types/sippm.types';
import {
  HIBAH_PUBLIKASI_INDEXING_LABELS,
  HIBAH_PUBLIKASI_SCHEMES,
  type HibahPublikasiSlug,
} from './HibahPublikasiConfig';

const VERIFY_DECISION_OPTIONS: SelectOption[] = [
  { value: 'setujui', label: 'Setujui & Kirim ke SIKEU (Tab Hibah Internal)' },
  { value: 'tolak', label: 'Tolak Pengajuan' },
];

const verifySchema = z
  .object({
    action: z.enum(['setujui', 'tolak']),
    nominal_disetujui: z.string().optional(),
    catatan_verifikasi: z.string().max(2000, 'Catatan verifikasi maksimal 2000 karakter.').optional(),
  })
  .superRefine((val, ctx) => {
    if (val.action === 'setujui') {
      const num = Number(val.nominal_disetujui);
      if (!val.nominal_disetujui || Number.isNaN(num) || num <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['nominal_disetujui'],
          message: 'Nominal yang disetujui wajib diisi lebih besar dari Rp 0.',
        });
      }
    }
    if (val.action === 'tolak' && (!val.catatan_verifikasi || val.catatan_verifikasi.trim().length === 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['catatan_verifikasi'],
        message: 'Alasan penolakan wajib diisi.',
      });
    }
  });

type VerifyFormData = z.infer<typeof verifySchema>;

export function HibahPublikasiVerifyView({ slug }: { slug: HibahPublikasiSlug }) {
  const params = useParams();
  const router = useRouter();
  const id = Number(params?.id);
  const scheme = HIBAH_PUBLIKASI_SCHEMES[slug];
  const { hasPermission } = useAuth();
  const canVerify = hasPermission('sippm.hibah_publikasi.verify');

  const [item, setItem] = useState<HibahPublikasi | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const {
    control,
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<VerifyFormData>({
    resolver: zodResolver(verifySchema),
    defaultValues: {
      action: 'setujui',
      nominal_disetujui: '',
      catatan_verifikasi: '',
    },
  });

  const action = watch('action');
  const nominalInput = watch('nominal_disetujui');

  useEffect(() => {
    if (!id || isNaN(id)) return;
    let active = true;
    const loadDetail = async () => {
      try {
        setLoading(true);
        const res = await sippmService.getHibahPublikasiDetail(id);
        if (active) setItem(res.data || null);
      } catch (err: unknown) {
        if (active) toast.error(getApiErrorMessage(err, 'Gagal memuat pengajuan untuk verifikasi.'));
      } finally {
        if (active) setLoading(false);
      }
    };
    loadDetail();
    return () => {
      active = false;
    };
  }, [id]);

  const handleDownloadDokumen = async () => {
    if (!item) return;
    try {
      const res = await sippmService.downloadHibahPublikasiDokumen(item.id);
      if (res.download_url) {
        window.open(res.download_url, '_blank', 'noopener,noreferrer');
      }
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, 'Gagal mengunduh dokumen pendukung.'));
    }
  };

  const onSubmit = async (formData: VerifyFormData) => {
    if (!item) return;
    try {
      setSubmitting(true);
      const res = await sippmService.verifyHibahPublikasi(item.id, {
        action: formData.action,
        nominal_disetujui: formData.action === 'setujui' ? Number(formData.nominal_disetujui) : undefined,
        catatan_verifikasi: formData.catatan_verifikasi || null,
      });
      toast.success(res.message || 'Verifikasi pengajuan hibah publikasi berhasil disimpan.');
      router.push(`/sippm/hibah-publikasi/${slug}/${item.id}`);
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, 'Gagal menyimpan hasil verifikasi.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (!canVerify) {
    return (
      <div className="w-full flex flex-col items-center justify-center p-6 gap-4 bg-white border border-slate-200 rounded-xl">
        <ShieldAlert size={28} className="text-amber-500" />
        <p className="text-xs font-medium text-slate-700 text-center">
          Hanya Admin UPPM yang memiliki hak akses untuk memverifikasi pengajuan hibah publikasi.
        </p>
        <Link href={`/sippm/hibah-publikasi/${slug}/${id}`}>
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
        Memuat data verifikasi pengajuan...
      </div>
    );
  }

  if (!item) {
    return (
      <div className="w-full flex flex-col items-center justify-center p-6 gap-3">
        <p className="text-xs text-slate-600">Data pengajuan tidak ditemukan.</p>
        <Link href={`/sippm/hibah-publikasi/${slug}`}>
          <Button variant="outline" size="sm">
            Kembali ke Daftar
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="w-full space-y-6 animate-fade-in">
      <PageHeader
        title={`Verifikasi ${scheme.title}`}
        description={`Periksa dokumen pendukung pengajuan ${item.kode_pengajuan} dan tentukan keputusan serta nominal hibah yang disetujui`}
        action={
          <Link href={`/sippm/hibah-publikasi/${slug}/${item.id}`}>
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

      {/* Ringkasan Pengajuan */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 md:p-6 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-xs font-bold text-slate-900">{item.kode_pengajuan}</span>
              <Badge variant="info" className="text-2xs font-semibold uppercase">
                {HIBAH_PUBLIKASI_INDEXING_LABELS[item.indexing_snapshot] || item.indexing_snapshot}
              </Badge>
            </div>
            <h2 className="text-sm font-bold text-slate-900 inline-flex items-center gap-1.5">
              <BookOpen size={15} className="text-[var(--module-primary)]" />
              <span>{item.judul_publikasi_snapshot}</span>
            </h2>
          </div>

          {(item.has_dokumen_pendukung || item.dokumen_pendukung_path) && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={<Download size={14} />}
              onClick={handleDownloadDokumen}
              className="border-[var(--module-primary)] text-[var(--module-primary)] hover:bg-[var(--module-primary-subtle,#f0fdfa)] self-start md:self-center"
            >
              Unduh Dokumen Pendukung
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div>
            <span className="text-2xs uppercase text-slate-400 font-semibold block">Dosen Pengusul</span>
            <p className="font-semibold text-slate-800 mt-0.5">{item.pegawai?.nama_lengkap || '-'}</p>
          </div>
          <div>
            <span className="text-2xs uppercase text-slate-400 font-semibold block">Jabatan Fungsional</span>
            <p className="font-semibold text-slate-800 mt-0.5">{item.jabatan_fungsional_snapshot}</p>
          </div>
          <div>
            <span className="text-2xs uppercase text-slate-400 font-semibold block">Catatan Pengusul</span>
            <p className="text-slate-700 mt-0.5">{item.catatan_pengusul || '-'}</p>
          </div>
        </div>
      </div>

      {/* Form Verifikasi Admin UPPM */}
      {item.status !== 'menunggu_verifikasi' ? (
        <div className="bg-white border border-slate-200 rounded-xl p-6 text-center space-y-2">
          <p className="text-xs font-semibold text-slate-700">
            Pengajuan ini sudah diverifikasi sebelumnya dengan status <strong>{item.status}</strong>.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl p-4 md:p-6 shadow-sm">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Controller
                name="action"
                control={control}
                render={({ field }) => (
                  <Select
                    label="Keputusan Verifikasi UPPM *"
                    value={field.value}
                    onChange={(val) => field.onChange(val || 'setujui')}
                    options={VERIFY_DECISION_OPTIONS}
                    error={errors.action?.message}
                  />
                )}
              />

              {action === 'setujui' && (
                <div>
                  <Input
                    type="number"
                    min={1}
                    step="1000"
                    label="Nominal Hibah yang Disetujui (Rp) *"
                    placeholder="Contoh: 7500000"
                    {...register('nominal_disetujui')}
                    error={errors.nominal_disetujui?.message}
                  />
                  {Number(nominalInput) > 0 && (
                    <span className="text-2xs font-semibold text-emerald-700 block mt-1">
                      Terbilang: {formatRupiah(Number(nominalInput))} (otomatis masuk ke SIKEU Tab Hibah Internal)
                    </span>
                  )}
                </div>
              )}

              <div className="md:col-span-2">
                <Textarea
                  label={action === 'tolak' ? 'Alasan Penolakan *' : 'Catatan Verifikasi (Opsional)'}
                  placeholder={
                    action === 'tolak'
                      ? 'Tuliskan alasan penolakan agar dosen dapat memperbaiki dokumen dan mengajukan ulang...'
                      : 'Catatan tambahan hasil verifikasi dokumen...'
                  }
                  rows={3}
                  {...register('catatan_verifikasi')}
                  error={errors.catatan_verifikasi?.message}
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={() => router.push(`/sippm/hibah-publikasi/${slug}/${item.id}`)}
                disabled={submitting}
              >
                Batal
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="md"
                icon={<CheckCircle2 size={16} />}
                className="bg-[var(--module-primary)] hover:opacity-90 text-white"
                isLoading={submitting}
              >
                {action === 'setujui' ? 'Setujui & Kirim ke SIKEU' : 'Simpan Penolakan'}
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
