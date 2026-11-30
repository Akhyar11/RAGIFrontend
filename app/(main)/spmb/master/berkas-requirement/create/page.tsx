'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm, Controller, useFieldArray, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Save, ArrowLeft, Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';

import { spmbService } from '@/services/spmb.service';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { AsyncSelect } from '@/components/ui/AsyncSelect';
import { Checkbox } from '@/components/ui/Checkbox';

const schema = z.object({
  jalur_masuk_ids: z.array(z.number()).min(1, 'Pilih minimal satu Jalur Masuk'),
  items: z
    .array(
      z.object({
        label: z.string().trim().min(3, 'Label minimal 3 karakter').max(255),
        wajib: z.boolean(),
      })
    )
    .min(1, 'Minimal satu label dokumen'),
  is_active: z.boolean(),
});

type FormData = z.infer<typeof schema>;

const ALASAN_LABEL: Record<string, string> = {
  sudah_ada: 'sudah ada',
  terhapus: 'pernah dihapus',
  duplikat_input: 'label kembar',
};

export default function CreateBerkasRequirementPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      jalur_masuk_ids: [],
      items: [{ label: '', wajib: true }],
      is_active: true,
    },
  });

  const { fields, append, remove } = useFieldArray({ control, name: 'items' });
  const jalurCount = (useWatch({ control, name: 'jalur_masuk_ids' }) ?? []).length;
  const labelCount = (useWatch({ control, name: 'items' }) ?? []).filter((i) => i.label?.trim()).length;

  const onSubmit = async (data: FormData) => {
    try {
      setLoading(true);
      const res = await spmbService.createBerkasRequirementBulk({
        jalur_masuk_ids: data.jalur_masuk_ids,
        items: data.items.map((i) => ({ label: i.label.trim(), wajib: i.wajib })),
        is_active: data.is_active,
      });
      const { dibuat, dilewati } = res.data.ringkasan;
      toast.success(
        dilewati > 0
          ? `${dibuat} syarat berkas dibuat, ${dilewati} dilewati (sudah ada/kembar)`
          : `${dibuat} syarat berkas berhasil ditambahkan`
      );
      router.push('/spmb/master/berkas-requirement');
    } catch (error: any) {
      const skipped = error?.response?.data?.errors?.dilewati as
        | { label: string; alasan: string }[]
        | undefined;
      if (skipped?.length) {
        const daftar = Array.from(new Set(skipped.map((s) => `${s.label} (${ALASAN_LABEL[s.alasan] ?? s.alasan})`)));
        toast.error(`Tidak ada yang dibuat: ${daftar.slice(0, 5).join(', ')}${daftar.length > 5 ? ', ...' : ''}`);
      } else {
        toast.error(error.message || 'Gagal menambahkan data');
      }
    } finally {
      setLoading(false);
    }
  };

  const loadJalurOptions = async () => {
    const res = await spmbService.getJalurMasuk();
    return res.data
      .filter((j: any) => j.is_active)
      .map((j: any) => ({
        value: j.id,
        label: j.nama,
      }));
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Tambah Syarat Berkas"
        description="Tambahkan satu atau lebih persyaratan dokumen untuk satu atau lebih jalur masuk"
        action={
          <Button
            variant="outline"
            onClick={() => router.back()}
            style={{ borderColor: 'var(--module-primary)', color: 'var(--module-primary)' }}
            icon={<ArrowLeft size={16} />}
          >
            Kembali
          </Button>
        }
      />

      <div className="card">
        <div className="card-body">
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">
            {/* 1. JALUR MASUK & STATUS */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <Controller
                  name="jalur_masuk_ids"
                  control={control}
                  render={({ field }) => (
                    <AsyncSelect
                      label="Jalur Masuk *"
                      isMulti
                      loadOptions={loadJalurOptions}
                      defaultOptions
                      placeholder="Pilih satu atau lebih Jalur Masuk..."
                      value={field.value}
                      onChange={(opts: Array<{ value: number }> | null) =>
                        field.onChange((opts || []).map((o) => Number(o.value)))
                      }
                      error={errors.jalur_masuk_ids?.message}
                      hint="Setiap label dibuat untuk semua jalur terpilih."
                    />
                  )}
                />
              </div>

              <Controller
                name="is_active"
                control={control}
                render={({ field }) => (
                  <div className="form-group">
                    <label className="form-label">Status</label>
                    <Checkbox
                      label="Aktif (Tampil di Form)"
                      checked={field.value}
                      onChange={(e) => field.onChange(e.target.checked)}
                    />
                  </div>
                )}
              />
            </div>

            {/* 2. DAFTAR LABEL (SATU INPUT PER BARIS) */}
            <div className="border-t border-slate-100 pt-4 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-800 uppercase tracking-wider">
                  Daftar Dokumen
                </h3>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  style={{ borderColor: 'var(--module-primary)', color: 'var(--module-primary)' }}
                  icon={<Plus size={16} />}
                  onClick={() => append({ label: '', wajib: true })}
                >
                  Tambah Label
                </Button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {fields.map((item, index) => (
                  <div key={item.id} className="flex flex-col gap-2">
                    <Controller
                      name={`items.${index}.label`}
                      control={control}
                      render={({ field }) => (
                        <Input
                          label={`Label Dokumen ${index + 1} *`}
                          placeholder="Contoh: Ijazah SMA/SMK"
                          error={errors.items?.[index]?.label?.message}
                          {...field}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              if (index === fields.length - 1) append({ label: '', wajib: true });
                            }
                          }}
                        />
                      )}
                    />
                    <div className="flex items-center justify-between gap-2">
                      <Controller
                        name={`items.${index}.wajib`}
                        control={control}
                        render={({ field }) => (
                          <Checkbox
                            label="Wajib Diunggah"
                            checked={field.value}
                            onChange={(e) => field.onChange(e.target.checked)}
                          />
                        )}
                      />
                      <Button
                        type="button"
                        variant="outline-danger"
                        size="sm"
                        icon={<Trash2 size={16} />}
                        disabled={fields.length === 1}
                        onClick={() => remove(index)}
                      >
                        Hapus
                      </Button>
                    </div>
                  </div>
                ))}
              </div>

              {typeof errors.items?.message === 'string' && (
                <span className="form-error">{errors.items.message}</span>
              )}

              {jalurCount > 0 && labelCount > 0 && (
                <p className="text-xs text-slate-500">
                  Akan dibuat <strong>{jalurCount * labelCount}</strong> baris ({jalurCount} jalur × {labelCount} label).
                  Kombinasi yang sudah ada dilewati.
                </p>
              )}
            </div>

            {/* ACTION BUTTONS */}
            <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
              <Button type="button" variant="secondary" onClick={() => router.back()}>
                Batal
              </Button>
              <Button type="submit" icon={<Save size={16} />} loading={loading} disabled={loading}>
                Simpan Syarat Berkas
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
