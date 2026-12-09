'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import toast from 'react-hot-toast';
import { ArrowLeft, Save, Upload, UserCheck } from 'lucide-react';

import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { AsyncSelect } from '@/components/ui/AsyncSelect';
import { Textarea } from '@/components/ui/Textarea';
import { loadArsipPegawaiOptions } from '@/components/arsip/SuratMasukComponents';
import { arsipService } from '@/services/arsip.service';
import { getApiErrorMessage } from '@/lib/utils';
import { SIFAT_SURAT_MASUK_OPTIONS, type SifatSuratMasuk, type SuratMasuk } from '@/types/arsip.types';

const suratMasukSchema = z.object({
  nomor_surat_asal: z.string().min(1, 'Nomor surat asli wajib diisi').max(150, 'Maksimal 150 karakter'),
  asal_surat: z.string().min(2, 'Asal instansi/pengirim wajib diisi').max(200, 'Maksimal 200 karakter'),
  tanggal_surat: z.string().min(1, 'Tanggal surat wajib diisi'),
  tanggal_terima: z.string().min(1, 'Tanggal terima wajib diisi'),
  perihal: z.string().min(3, 'Perihal surat minimal 3 karakter').max(255, 'Maksimal 255 karakter'),
  sifat_surat: z.enum(['biasa', 'penting', 'segera', 'rahasia']),
  isi_ringkas: z.string().optional(),
  disposisi_pegawai_id: z.number().nullable().optional(),
  disposisi_catatan: z.string().optional(),
  file_surat: z
    .custom<File | null>()
    .optional()
    .nullable()
    .refine((file) => !file || file.size <= 10 * 1024 * 1024, {
      message: 'Ukuran berkas maksimal 10 MB',
    }),
});

type SuratMasukFormData = z.infer<typeof suratMasukSchema>;

interface SuratMasukFormProps {
  mode: 'create' | 'edit';
  initialData?: SuratMasuk | null;
}

export function SuratMasukForm({ mode, initialData }: SuratMasukFormProps) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const todayStr = new Date().toISOString().split('T')[0];

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<SuratMasukFormData>({
    resolver: zodResolver(suratMasukSchema),
    defaultValues: {
      nomor_surat_asal: initialData?.nomor_surat_asal || '',
      asal_surat: initialData?.asal_surat || '',
      tanggal_surat: initialData?.tanggal_surat || todayStr,
      tanggal_terima: initialData?.tanggal_terima || todayStr,
      perihal: initialData?.perihal || '',
      sifat_surat: ((initialData?.sifat_surat as SifatSuratMasuk) || 'biasa'),
      isi_ringkas: initialData?.isi_ringkas || '',
      disposisi_pegawai_id: initialData?.disposisi_pegawai_id ? Number(initialData.disposisi_pegawai_id) : null,
      disposisi_catatan: initialData?.disposisi_catatan || '',
      file_surat: null,
    },
  });

  const defaultPegawaiOption =
    initialData?.disposisi_pegawai && initialData.disposisi_pegawai_id
      ? [
          {
            value: initialData.disposisi_pegawai.id,
            label: `${initialData.disposisi_pegawai.nama_lengkap}${
              initialData.disposisi_pegawai.nip
                ? ` (NIP: ${initialData.disposisi_pegawai.nip})`
                : initialData.disposisi_pegawai.nidn
                ? ` (NIDN: ${initialData.disposisi_pegawai.nidn})`
                : ''
            }`,
          },
        ]
      : true;

  const onSubmit = async (data: SuratMasukFormData) => {
    try {
      setSubmitting(true);
      const payload = {
        nomor_surat_asal: data.nomor_surat_asal,
        asal_surat: data.asal_surat,
        tanggal_surat: data.tanggal_surat,
        tanggal_terima: data.tanggal_terima,
        perihal: data.perihal,
        sifat_surat: data.sifat_surat,
        isi_ringkas: data.isi_ringkas || null,
        disposisi_pegawai_id: data.disposisi_pegawai_id || null,
        disposisi_catatan: data.disposisi_catatan || null,
        file_surat: data.file_surat || undefined,
      };

      if (mode === 'edit' && initialData) {
        const res = await arsipService.updateSuratMasuk(initialData.id, payload);
        toast.success(res.message || 'Data surat masuk berhasil diperbarui.');
        router.push(`/arsip/surat-masuk/${initialData.id}`);
      } else {
        const res = await arsipService.createSuratMasuk(payload);
        toast.success(res.message || 'Surat masuk berhasil dicatat.');
        if (res.data?.id) {
          router.push(`/arsip/surat-masuk/${res.data.id}`);
        } else {
          router.push('/arsip/surat-masuk');
        }
      }
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, 'Gagal menyimpan data surat masuk.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader
        title={mode === 'edit' ? 'Ubah Data Surat Masuk' : 'Tambah Surat Masuk Eksternal'}
        description={
          mode === 'edit'
            ? `Memperbarui data agenda ${initialData?.nomor_agenda || ''}`
            : 'Catat surat dari instansi eksternal yang masuk ke kampus dan tunjuk pegawai penerima disposisi bila sudah ditetapkan'
        }
        action={
          <Link href={mode === 'edit' && initialData ? `/arsip/surat-masuk/${initialData.id}` : '/arsip/surat-masuk'}>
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

      <div className="bg-white border border-slate-200 rounded-xl p-5 md:p-6 shadow-sm">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <Input
              label="Nomor Surat Asli Pengirim *"
              placeholder="Contoh: 0412/LL6/KL.01/2026"
              {...register('nomor_surat_asal')}
              error={errors.nomor_surat_asal?.message}
            />

            <Input
              label="Asal Instansi / Pengirim *"
              placeholder="Contoh: LLDIKTI Wilayah VI Jawa Tengah"
              {...register('asal_surat')}
              error={errors.asal_surat?.message}
            />

            <Controller
              name="sifat_surat"
              control={control}
              render={({ field }) => (
                <Select
                  label="Sifat Surat *"
                  value={field.value}
                  onChange={(val) => field.onChange(val || 'biasa')}
                  options={SIFAT_SURAT_MASUK_OPTIONS}
                  error={errors.sifat_surat?.message}
                />
              )}
            />

            <Input
              type="date"
              label="Tanggal pada Surat *"
              {...register('tanggal_surat')}
              error={errors.tanggal_surat?.message}
            />

            <Input
              type="date"
              label="Tanggal Diterima Kampus *"
              {...register('tanggal_terima')}
              error={errors.tanggal_terima?.message}
            />

            <div className="md:col-span-2 lg:col-span-3">
              <Input
                label="Perihal Surat *"
                placeholder="Contoh: Undangan Sosialisasi Kebijakan Akreditasi Program Studi"
                {...register('perihal')}
                error={errors.perihal?.message}
              />
            </div>

            <div className="md:col-span-2 lg:col-span-3">
              <Textarea
                label="Isi Ringkas / Keterangan Surat (Opsional)"
                placeholder="Ringkasan pokok isi surat masuk..."
                rows={3}
                {...register('isi_ringkas')}
                error={errors.isi_ringkas?.message}
              />
            </div>

            <div className="md:col-span-2 lg:col-span-3">
              <Controller
                name="file_surat"
                control={control}
                render={({ field, fieldState: { error } }) => (
                  <div>
                    <Input
                      type="file"
                      label={
                        mode === 'edit' && initialData?.has_file
                          ? 'Ganti Berkas Scan Surat Masuk (PDF/JPG/PNG - Opsional)'
                          : 'Unggah Berkas Scan Surat Masuk (PDF/JPG/PNG - Opsional)'
                      }
                      accept=".pdf,.jpg,.jpeg,.png"
                      error={error?.message}
                      onChange={(e) => {
                        const file = e.target.files?.[0] || null;
                        field.onChange(file);
                      }}
                      className="text-xs text-slate-600 cursor-pointer"
                    />
                    {field.value && (
                      <span className="text-2xs text-emerald-600 font-medium block mt-1">
                        ✓ Berkas siap diunggah: {field.value.name} ({(field.value.size / 1024).toFixed(0)} KB)
                      </span>
                    )}
                    {mode === 'edit' && initialData?.has_file && !field.value && (
                      <span className="text-2xs text-slate-500 block mt-1">
                        Berkas sebelumnya sudah tersimpan. Biarkan kosong jika tidak ingin mengganti berkas.
                      </span>
                    )}
                  </div>
                )}
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 space-y-4">
            <div className="flex items-center gap-2">
              <UserCheck size={16} className="text-[var(--module-primary)]" />
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                  Disposisi / Penunjukan Pegawai (Opsional)
                </h3>
                <p className="text-2xs text-slate-500">
                  Anda dapat langsung menunjuk 1 pegawai/dosen di sini atau menunjuknya nanti setelah surat disimpan.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Controller
                name="disposisi_pegawai_id"
                control={control}
                render={({ field }) => (
                  <AsyncSelect
                    label="Pegawai / Dosen Penerima Disposisi"
                    placeholder="Cari nama pegawai, NIP, atau NIDN..."
                    loadOptions={loadArsipPegawaiOptions}
                    defaultOptions={defaultPegawaiOption}
                    value={field.value ? Number(field.value) : ''}
                    onChange={(opt: { value?: string | number } | null) =>
                      field.onChange(opt?.value ? Number(opt.value) : null)
                    }
                    isClearable
                  />
                )}
              />

              <Textarea
                label="Catatan Disposisi / Instruksi Tugas"
                placeholder="Instruksi atau arahan untuk pegawai yang ditunjuk..."
                rows={2}
                {...register('disposisi_catatan')}
                error={errors.disposisi_catatan?.message}
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-200">
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => router.back()}
              disabled={submitting}
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="md"
              icon={mode === 'edit' ? <Save size={16} /> : <Upload size={16} />}
              className="bg-[var(--module-primary)] hover:opacity-90 text-white"
              isLoading={submitting}
            >
              {mode === 'edit' ? 'Simpan Perubahan' : 'Simpan Surat Masuk'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
