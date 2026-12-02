'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Controller, useFieldArray, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertCircle, ArrowLeft, Info, Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { AxiosError } from 'axios';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { AsyncSelect } from '@/components/ui/AsyncSelect';
import { Checkbox } from '@/components/ui/Checkbox';
import { Badge } from '@/components/ui/Badge';
import { spmbService } from '@/services/spmb.service';
import { SPMB_DISCOUNT_TYPE_OPTIONS } from '@/lib/spmb/discount-options';
import type { SpmbKodeDiskon, SpmbKodeDiskonPayload, MasterKomponenBiaya } from '@/types/spmb.types';

const itemSchema = z.object({
  komponen_biaya_id: z.number(),
  nama: z.string(),
  kode: z.string(),
  tipe_diskon: z.enum(['persen', 'nominal', 'total_tetap'], { message: 'Jenis diskon tidak valid.' }),
  nilai: z.string(),
  maksimum_potongan: z.string(),
}).superRefine((item, ctx) => {
  const nilai = Number(item.nilai);
  const minimumOk = item.tipe_diskon === 'total_tetap' ? nilai >= 0 : nilai > 0;
  if (item.nilai === '' || !Number.isFinite(nilai) || !minimumOk) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['nilai'], message: 'Isi nilai diskon yang valid.' });
  } else if (item.tipe_diskon === 'persen' && nilai > 100) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['nilai'], message: 'Diskon persentase maksimal 100%.' });
  }
  if (item.maksimum_potongan !== '' && !(Number(item.maksimum_potongan) > 0)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['maksimum_potongan'], message: 'Harus lebih besar dari 0.' });
  }
});

const schema = z.object({
  kode: z.string().min(1, 'Kode diskon wajib diisi.').max(50, 'Kode maksimal 50 karakter.')
    .regex(/^[A-Za-z0-9_-]+$/, 'Kode hanya boleh berisi huruf, angka, tanda hubung, dan garis bawah.'),
  nama: z.string().min(1, 'Nama diskon wajib diisi.').max(150, 'Nama maksimal 150 karakter.'),
  items: z.array(itemSchema).min(1, 'Tambahkan minimal satu komponen biaya.'),
  batas_penggunaan: z.string().refine(
    (value) => value === '' || (/^\d+$/.test(value) && Number(value) > 0),
    'Maksimal klaim harus berupa bilangan bulat lebih besar dari 0.',
  ),
  berlaku_mulai: z.string(),
  berlaku_sampai: z.string(),
  is_active: z.boolean(),
  jalur_masuk_ids: z.array(z.string()),
  program_studi_ids: z.array(z.string()),
}).superRefine((values, ctx) => {
  if (values.berlaku_mulai && values.berlaku_sampai && values.berlaku_sampai < values.berlaku_mulai) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['berlaku_sampai'], message: 'Tanggal akhir harus sama atau setelah tanggal mulai.' });
  }
});

type FormValues = z.infer<typeof schema>;

interface KodeDiskonFormProps {
  mode: 'create' | 'edit';
  initial?: SpmbKodeDiskon | null;
}

export function KodeDiskonForm({ mode, initial }: KodeDiskonFormProps) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const { register, handleSubmit, reset, control, setValue, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      kode: '', nama: '', items: [],
      batas_penggunaan: '', berlaku_mulai: '', berlaku_sampai: '', is_active: true,
      jalur_masuk_ids: [],
      program_studi_ids: [],
    },
  });

  const { fields, append, remove } = useFieldArray({ control, name: 'items' });
  const watchedItems = useWatch({ control, name: 'items' }) || [];
  const [komponenList, setKomponenList] = useState<MasterKomponenBiaya[]>([]);

  useEffect(() => {
    spmbService.getKomponenBiayaList({ is_active: true, limit: 100 })
      .then((res) => setKomponenList(Array.isArray(res?.data) ? res.data : []))
      .catch(() => toast.error('Gagal memuat komponen biaya.'));
  }, []);

  const komponenOptions = komponenList
    .filter((k) => !watchedItems.some((item) => item.komponen_biaya_id === k.id))
    .map((k) => ({ value: String(k.id), label: `${k.nama}${k.kode ? ` (${k.kode})` : ''}` }));

  const addKomponen = (value: string) => {
    const komponen = komponenList.find((k) => String(k.id) === value);
    if (!komponen) return;
    append({ komponen_biaya_id: komponen.id, nama: komponen.nama, kode: komponen.kode, tipe_diskon: 'nominal', nilai: '', maksimum_potongan: '' });
  };

  useEffect(() => {
    if (!initial) return;
    reset({
      kode: initial.kode || '',
      nama: initial.nama || '',
      items: (initial.items || []).map((item) => ({
        komponen_biaya_id: item.komponen_biaya_id,
        nama: item.komponen_biaya?.nama || `Komponen #${item.komponen_biaya_id}`,
        kode: item.komponen_biaya?.kode || '-',
        tipe_diskon: item.tipe_diskon,
        nilai: String(Number(item.nilai)),
        maksimum_potongan: item.maksimum_potongan === null ? '' : String(Number(item.maksimum_potongan)),
      })),
      batas_penggunaan: initial.batas_penggunaan === null ? '' : String(initial.batas_penggunaan),
      berlaku_mulai: initial.berlaku_mulai?.slice(0, 10) || '',
      berlaku_sampai: initial.berlaku_sampai?.slice(0, 10) || '',
      is_active: Boolean(initial.is_active),
      jalur_masuk_ids: (initial.jalur_masuk || []).map((item) => String(item.id)),
      program_studi_ids: (initial.program_studi || []).map((item) => String(item.id)),
    });
  }, [initial, reset]);

  const onSubmit = async (values: FormValues) => {
    const payload: SpmbKodeDiskonPayload = {
      kode: values.kode.trim().toUpperCase(),
      nama: values.nama.trim(),
      items: values.items.map((item) => ({
        komponen_biaya_id: item.komponen_biaya_id,
        tipe_diskon: item.tipe_diskon,
        nilai: Number(item.nilai),
        maksimum_potongan: item.tipe_diskon === 'total_tetap' || !item.maksimum_potongan ? null : Number(item.maksimum_potongan),
      })),
      batas_penggunaan: values.batas_penggunaan ? Number(values.batas_penggunaan) : null,
      berlaku_mulai: values.berlaku_mulai || null,
      berlaku_sampai: values.berlaku_sampai || null,
      is_active: values.is_active,
      jalur_masuk_ids: values.jalur_masuk_ids.map(Number),
      program_studi_ids: values.program_studi_ids.map(Number),
    };

    try {
      setSubmitting(true);
      if (mode === 'edit' && initial) {
        await spmbService.updateKodeDiskon(initial.id, payload);
        toast.success('Kode diskon berhasil diperbarui.');
      } else {
        await spmbService.createKodeDiskon(payload);
        toast.success('Kode diskon berhasil dibuat.');
      }
      router.push('/spmb/master/kode-diskon');
    } catch (error: unknown) {
      const axiosError = error as AxiosError<{ message?: string; errors?: Record<string, string[]> }>;
      const firstFieldError = Object.values(axiosError.response?.data?.errors || {})[0]?.[0];
      toast.error(firstFieldError || axiosError.response?.data?.message || 'Gagal menyimpan kode diskon.');
    } finally {
      setSubmitting(false);
    }
  };

  const loadJalurOptions = async (search: string) => {
    const response = await spmbService.getJalurMasuk({ name: search || undefined, limit: 100 });
    return (response?.data || []).map((item: { id: number; kode: string; nama: string }) => ({
      value: String(item.id),
      label: `${item.kode} - ${item.nama}`,
    }));
  };

  const loadProdiOptions = async (search: string) => {
    const response = await spmbService.getProgramStudi({ search: search || undefined, limit: 100 });
    return (response?.data || []).map((item: { id: number; nama: string; jenjang?: string }) => ({
      value: String(item.id),
      label: `${item.nama}${item.jenjang ? ` (${item.jenjang})` : ''}`,
    }));
  };

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader
        title={mode === 'edit' ? 'Edit Kode Diskon' : 'Tambah Kode Diskon'}
        description="Atur diskon per komponen biaya, masa berlaku, kuota klaim, dan status kode diskon pendaftaran."
        action={(
          <Button variant="outline" icon={<ArrowLeft size={16} />} onClick={() => router.push('/spmb/master/kode-diskon')} style={{ borderColor: 'var(--module-primary)', color: 'var(--module-primary)' }}>
            Kembali
          </Button>
        )}
      />

      <div className="card">
        <div className="card-body">
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              <Input label="Kode Diskon" required placeholder="Contoh: SPMBHEMAT" hint="Kode dinormalisasi menjadi huruf kapital." error={errors.kode?.message} {...register('kode')} />
              <Input label="Nama Diskon" required placeholder="Contoh: Diskon Pendaftaran Gelombang 1" error={errors.nama?.message} {...register('nama')} />
              <Input type="number" min="1" step="1" label="Maksimal Klaim (Opsional)" hint="Kuota total pemakaian kode. Misalnya 10 berarti hanya 10 pendaftar pertama; kosongkan untuk tanpa batas." error={errors.batas_penggunaan?.message} {...register('batas_penggunaan')} />
              <Input type="date" label="Berlaku Mulai" error={errors.berlaku_mulai?.message} {...register('berlaku_mulai')} />
              <Input type="date" label="Berlaku Sampai" error={errors.berlaku_sampai?.message} {...register('berlaku_sampai')} />
              <Controller
                name="jalur_masuk_ids"
                control={control}
                render={({ field }) => (
                  <AsyncSelect
                    id="spmb-kode-diskon-jalur"
                    label="Jalur Masuk (Opsional)"
                    hint="Kosong berarti kode berlaku untuk semua jalur."
                    isMulti
                    isClearable
                    defaultOptions={(initial?.jalur_masuk || []).map((item) => ({ value: String(item.id), label: `${item.kode} - ${item.nama}` }))}
                    loadOptions={loadJalurOptions}
                    value={field.value}
                    onChange={(options: Array<{ value: string }> | null) => field.onChange((options || []).map((option) => option.value))}
                  />
                )}
              />
              <Controller
                name="program_studi_ids"
                control={control}
                render={({ field }) => (
                  <AsyncSelect
                    id="spmb-kode-diskon-prodi"
                    label="Program Studi (Opsional)"
                    hint="Kosong berarti kode berlaku untuk semua program studi."
                    isMulti
                    isClearable
                    defaultOptions={initial?.program_studi?.length
                      ? initial.program_studi.map((item) => ({ value: String(item.id), label: `${item.nama}${item.jenjang ? ` (${item.jenjang})` : ''}` }))
                      : true}
                    loadOptions={loadProdiOptions}
                    value={field.value}
                    onChange={(options: Array<{ value: string }> | null) => field.onChange((options || []).map((option) => option.value))}
                  />
                )}
              />
            </div>

            <div className="border-t border-slate-100 pt-4">
              <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                <div>
                  <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-800">Rincian Komponen Diskon</h3>
                  <p className="mt-2 text-xs text-slate-500">Tentukan jenis dan nilai diskon untuk masing-masing komponen biaya.</p>
                  <div className="mt-2 flex items-start gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-2xs text-slate-500">
                    <Info size={13} className="mt-0.5 shrink-0 text-slate-400" />
                    <span><strong>Target Biaya</strong> membuat komponen menjadi senilai itu atau lebih rendah.</span>
                  </div>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                  <div className="w-full sm:w-64">
                    <Select label="Tambah Komponen" placeholder="Pilih komponen biaya..." options={komponenOptions} value="" onChange={addKomponen} />
                  </div>
                  <Button type="button" variant="outline" size="sm" className="min-h-11" icon={<Plus size={16} />} onClick={() => router.push('/spmb/master/komponen-biaya')}>
                    Kelola Komponen
                  </Button>
                </div>
              </div>

              {fields.length === 0 ? (
                <div className="rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center">
                  <AlertCircle size={20} className="mx-auto mb-2 text-slate-400" />
                  <p className="text-sm font-medium text-slate-700">
                    {komponenList.length === 0 ? 'Belum ada data komponen biaya aktif di sistem' : 'Belum ada komponen biaya dipilih'}
                  </p>
                  <p className="mx-auto mt-2 max-w-md text-xs text-slate-500">
                    Pilih komponen biaya pada dropdown &quot;Tambah Komponen&quot; di atas untuk memasukkannya ke rincian diskon.
                  </p>
                </div>
              ) : (
                <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                  <div className="hidden grid-cols-12 gap-2 border-b border-slate-200 bg-slate-50/90 px-4 py-3 text-xs font-bold uppercase text-slate-500 md:grid">
                    <div className="col-span-1 text-center">No</div>
                    <div className="col-span-2">Komponen Biaya</div>
                    <div className="col-span-1 text-center">Kode</div>
                    <div className="col-span-3">Jenis Diskon</div>
                    <div className="col-span-2 text-right">Nilai Diskon</div>
                    <div className="col-span-2 text-right">Maks. Potongan</div>
                    <div className="col-span-1 text-center">Aksi</div>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {fields.map((row, index) => {
                      const tipe = watchedItems[index]?.tipe_diskon;
                      const persen = tipe === 'persen';
                      const rowErrors = errors.items?.[index];
                      return (
                        <div key={row.id} className="grid grid-cols-1 items-center gap-2 bg-white px-4 py-3 transition-colors hover:bg-slate-50 md:grid-cols-12">
                          <div className="col-span-1 hidden text-center font-mono text-xs text-slate-400 md:block">{index + 1}</div>
                          <div className="font-medium text-slate-800 md:col-span-2">{row.nama}</div>
                          <div className="md:col-span-1 md:text-center">
                            <Badge variant="secondary" className="border border-slate-200 bg-slate-100 font-mono text-xs text-slate-700">{row.kode}</Badge>
                          </div>
                          <div className="md:col-span-3">
                            <Controller
                              name={`items.${index}.tipe_diskon`}
                              control={control}
                              render={({ field }) => (
                                <Select
                                  aria-label={`Jenis diskon ${row.nama}`}
                                  options={SPMB_DISCOUNT_TYPE_OPTIONS}
                                  value={field.value}
                                  onChange={(value) => {
                                    field.onChange(value);
                                    setValue(`items.${index}.nilai`, '');
                                    setValue(`items.${index}.maksimum_potongan`, '');
                                  }}
                                  error={rowErrors?.tipe_diskon?.message}
                                />
                              )}
                            />
                          </div>
                          <div className="md:col-span-2">
                            <Controller
                              name={`items.${index}.nilai`}
                              control={control}
                              render={({ field }) => (
                                <Input
                                  aria-label={`Nilai diskon ${row.nama}`}
                                  placeholder="0"
                                  className="text-right font-mono"
                                  type={persen ? 'number' : 'text'}
                                  inputMode="numeric"
                                  prefixIcon={<span className="text-xs font-semibold text-slate-400">{persen ? '%' : 'Rp'}</span>}
                                  value={persen || field.value === '' ? field.value : Number(field.value).toLocaleString('id-ID')}
                                  onChange={(e) => field.onChange(persen ? e.target.value : e.target.value.replace(/\D/g, ''))}
                                  error={rowErrors?.nilai?.message}
                                />
                              )}
                            />
                          </div>
                          <div className="md:col-span-2">
                            <Controller
                              name={`items.${index}.maksimum_potongan`}
                              control={control}
                              render={({ field }) => (
                                <Input
                                  aria-label={`Maksimum potongan ${row.nama}`}
                                  placeholder="Tanpa batas"
                                  className="text-right font-mono"
                                  inputMode="numeric"
                                  disabled={tipe === 'total_tetap'}
                                  prefixIcon={<span className="text-xs font-semibold text-slate-400">Rp</span>}
                                  value={field.value === '' ? '' : Number(field.value).toLocaleString('id-ID')}
                                  onChange={(e) => field.onChange(e.target.value.replace(/\D/g, ''))}
                                  error={rowErrors?.maksimum_potongan?.message}
                                />
                              )}
                            />
                          </div>
                          <div className="flex md:col-span-1 md:justify-center">
                            <Button type="button" variant="outline" size="sm" title="Hapus komponen dari rincian" aria-label={`Hapus ${row.nama}`} onClick={() => remove(index)}>
                              <Trash2 size={16} className="text-red-500" />
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
              {(errors.items?.message || errors.items?.root?.message) && (
                <p className="form-error">{errors.items?.message || errors.items?.root?.message}</p>
              )}
            </div>

            <Controller
              name="is_active"
              control={control}
              render={({ field }) => (
                <Checkbox
                  id="is_active"
                  label="Aktif"
                  hint="Kode aktif dapat digunakan selama masih dalam masa berlaku dan kuotanya tersedia."
                  checked={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  name={field.name}
                  ref={field.ref}
                  error={errors.is_active?.message}
                />
              )}
            />

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-600">
              Kode dimasukkan sebelum invoice pendaftaran diterbitkan. Komponen beban pendaftaran dipotong pada invoice itu; komponen daftar ulang dipotong saat tagihan daftar ulang terbit, memakai aturan yang berlaku ketika kode diklaim. Target biaya membuat komponen menjadi nilai tersebut atau lebih rendah.
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
              <Button type="button" variant="outline" onClick={() => router.push('/spmb/master/kode-diskon')} disabled={submitting}>Batal</Button>
              <Button type="submit" variant="primary" loading={submitting}>{mode === 'edit' ? 'Simpan Perubahan' : 'Simpan Kode Diskon'}</Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
