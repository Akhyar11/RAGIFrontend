'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { ArrowLeft, HandCoins, Save } from 'lucide-react';
import toast from 'react-hot-toast';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Select } from '@/components/ui/Select';
import { sinapraService } from '@/services/sinapra.service';
import { getApiErrorMessage } from '@/lib/utils';
import type { MasterAsalPengadaan } from '@/types/sinapra.types';

const asalPengadaanSchema = z.object({
  kode: z
    .string()
    .trim()
    .min(1, 'Kode asal pengadaan minimal 1 karakter')
    .max(50, 'Kode maksimal 50 karakter'),
  nama: z
    .string()
    .trim()
    .min(2, 'Nama asal pengadaan minimal 2 karakter')
    .max(150, 'Nama maksimal 150 karakter'),
  keterangan: z.string().optional(),
  urutan: z.number().int().min(1, 'Urutan minimal 1'),
  is_active: z.boolean(),
});

type AsalPengadaanFormData = z.infer<typeof asalPengadaanSchema>;

interface MasterAsalPengadaanFormProps {
  mode: 'create' | 'edit';
  initialData?: MasterAsalPengadaan | null;
}

export function MasterAsalPengadaanForm({ mode, initialData }: MasterAsalPengadaanFormProps) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<AsalPengadaanFormData>({
    resolver: zodResolver(asalPengadaanSchema),
    defaultValues: {
      kode: initialData?.kode || '',
      nama: initialData?.nama || '',
      keterangan: initialData?.keterangan || '',
      urutan: initialData?.urutan || 1,
      is_active: initialData ? initialData.is_active : true,
    },
  });

  const onSubmit = async (data: AsalPengadaanFormData) => {
    setSubmitting(true);
    try {
      const payload = {
        kode: data.kode.toUpperCase(),
        nama: data.nama,
        keterangan: data.keterangan || undefined,
        urutan: data.urutan,
        is_active: data.is_active,
      };

      if (mode === 'edit' && initialData?.id) {
        await sinapraService.updateMasterAsalPengadaan(initialData.id, payload);
        toast.success('Master asal pengadaan berhasil diperbarui.');
      } else {
        await sinapraService.createMasterAsalPengadaan(payload);
        toast.success('Master asal pengadaan baru berhasil ditambahkan.');
      }

      router.push('/sinapra/master/asal-pengadaan');
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, 'Gagal menyimpan master asal pengadaan.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader
        title={mode === 'edit' ? `Edit Asal Pengadaan — ${initialData?.nama || ''}` : 'Tambah Master Asal Pengadaan'}
        description="Kelola daftar asal atau sumber pengadaan inventaris aset (Modul SINAPRA)"
        action={
          <Button
            type="button"
            variant="outline"
            icon={<ArrowLeft size={16} />}
            onClick={() => router.push('/sinapra/master/asal-pengadaan')}
            style={{ borderColor: 'var(--module-primary)', color: 'var(--module-primary)' }}
          >
            Kembali
          </Button>
        }
      />

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-5 max-w-3xl"
      >
        <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
          <HandCoins size={18} style={{ color: 'var(--module-primary)' }} />
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
            Informasi Asal Pengadaan Inventaris
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Kode Asal Pengadaan *"
            placeholder="Contoh: YAYASAN, APBN, HIBAH"
            {...register('kode')}
            error={errors.kode?.message}
          />

          <Input
            label="Urutan Tampil *"
            type="number"
            min={1}
            {...register('urutan', { valueAsNumber: true })}
            error={errors.urutan?.message}
          />

          <div className="sm:col-span-2">
            <Input
              label="Nama Asal / Sumber Pengadaan *"
              placeholder="Contoh: Dana Investasi Sarpras Yayasan"
              {...register('nama')}
              error={errors.nama?.message}
            />
          </div>

          <div className="sm:col-span-2">
            <Textarea
              label="Keterangan (Opsional)"
              rows={3}
              placeholder="Catatan penjelasan penggunaan atau cakupan asal pengadaan ini..."
              {...register('keterangan')}
              error={errors.keterangan?.message}
            />
          </div>

          <Controller
            name="is_active"
            control={control}
            render={({ field }) => (
              <Select
                label="Status Aktif *"
                options={[
                  { value: 'true', label: 'Aktif (Muncul di Pilihan Tambah Inventaris)' },
                  { value: 'false', label: 'Non-Aktif' },
                ]}
                value={field.value ? 'true' : 'false'}
                onChange={(val) => field.onChange(val === 'true')}
              />
            )}
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push('/sinapra/master/asal-pengadaan')}
            disabled={submitting}
          >
            Batal
          </Button>
          <Button
            type="submit"
            variant="primary"
            icon={<Save size={16} />}
            isLoading={submitting}
          >
            {mode === 'edit' ? 'Simpan Perubahan' : 'Simpan Asal Pengadaan'}
          </Button>
        </div>
      </form>
    </div>
  );
}
