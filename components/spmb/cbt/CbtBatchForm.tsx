'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Controller, useFieldArray, useForm, useWatch, type Control, type UseFormReturn } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { PageHeader } from '@/components/layout/PageHeader';
import { AsyncSelect } from '@/components/ui/AsyncSelect';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Checkbox } from '@/components/ui/Checkbox';
import { Input } from '@/components/ui/Input';
import { Radio } from '@/components/ui/Radio';
import { Select } from '@/components/ui/Select';
import { RichTextarea } from '@/components/ui/RichTextarea';
import { CbtGambarField } from '@/components/spmb/cbt/CbtGambarField';
import { Textarea } from '@/components/ui/Textarea';
import { richTextToPlain } from '@/lib/rich-text';
import { useAuth } from '@/hooks/useAuth';
import { useDrafForm } from '@/hooks/useDrafForm';
import { getApiErrorMessage } from '@/lib/utils';
import { spmbCbtService } from '@/services/spmbCbt.service';
import {
  CBT_TINGKAT_LABEL,
  CBT_TIPE_SOAL_LABEL,
  type SpmbCbtSoal,
} from '@/types/spmb-cbt.types';
import { ArrowLeft, CheckCircle2, Circle, Copy, Plus, Save, Trash2, X } from 'lucide-react';
import toast from 'react-hot-toast';

const TIPE_OPTIONS = Object.entries(CBT_TIPE_SOAL_LABEL).map(([value, label]) => ({ value, label }));
const TINGKAT_OPTIONS = Object.entries(CBT_TINGKAT_LABEL).map(([value, label]) => ({ value, label }));
const BACK_URL = '/spmb/cbt/kelola?tab=bank-soal';

// nullish: draf lama di penyimpanan lokal belum punya kolom gambar.
const gambarSchema = z.object({ path: z.string(), url: z.string() }).nullish();

const soalSchema = z
  .object({
    soal_id: z.number().nullable(),
    tipe_soal: z.enum(['pilihan_ganda', 'isian_singkat', 'uraian']),
    tingkat_kesulitan: z.enum(['mudah', 'sedang', 'sukar']),
    kategori_id: z.string(),
    kategori_label: z.string(),
    bobot: z
      .string()
      .trim()
      .min(1, 'Bobot wajib diisi.')
      .refine((v) => Number(v) >= 0 && Number(v) <= 100, 'Bobot harus 0 sampai 100.'),
    pertanyaan: z
      .string()
      .refine((v) => richTextToPlain(v).length > 0, 'Pertanyaan wajib diisi.'),
    kunci_jawaban: z.string(),
    pembahasan: z.string(),
    gambar: gambarSchema,
    opsi: z.array(z.object({ teks: z.string(), gambar: gambarSchema })),
    kunci_opsi: z.number(),
  })
  .superRefine((soal, ctx) => {
    if (soal.tipe_soal !== 'pilihan_ganda') return;
    if (soal.opsi.length < 2 || soal.opsi.some((o) => richTextToPlain(o.teks).length === 0 && !o.gambar)) {
      ctx.addIssue({ code: 'custom', path: ['kunci_opsi'], message: 'Isi minimal 2 opsi (teks atau gambar), tanpa opsi kosong.' });
    } else if (soal.kunci_opsi < 0 || soal.kunci_opsi >= soal.opsi.length) {
      ctx.addIssue({ code: 'custom', path: ['kunci_opsi'], message: 'Tandai satu opsi sebagai kunci jawaban.' });
    }
  });

const batchSchema = z.object({
  judul: z.string().trim().min(1, 'Judul batch wajib diisi.').max(255, 'Maksimal 255 karakter.'),
  deskripsi: z.string().max(2000, 'Maksimal 2000 karakter.'),
  is_active: z.boolean(),
  soal: z.array(soalSchema).min(1, 'Batch minimal berisi 1 soal.'),
});

type BatchFormValues = z.infer<typeof batchSchema>;
type SoalValues = BatchFormValues['soal'][number];

const soalBaru = (acuan?: SoalValues): SoalValues => ({
  soal_id: null,
  tipe_soal: acuan?.tipe_soal ?? 'pilihan_ganda',
  tingkat_kesulitan: acuan?.tingkat_kesulitan ?? 'sedang',
  kategori_id: acuan?.kategori_id ?? '',
  kategori_label: acuan?.kategori_label ?? '',
  bobot: acuan?.bobot ?? '10',
  pertanyaan: '',
  kunci_jawaban: '',
  pembahasan: '',
  gambar: null,
  opsi: [{ teks: '', gambar: null }, { teks: '', gambar: null }],
  kunci_opsi: -1,
});

const dariServer = (soal: SpmbCbtSoal): SoalValues => ({
  soal_id: soal.id,
  tipe_soal: soal.tipe_soal,
  tingkat_kesulitan: soal.tingkat_kesulitan,
  kategori_id: soal.kategori_id ? String(soal.kategori_id) : '',
  kategori_label: soal.kategori?.nama || '',
  bobot: String(Number(soal.bobot)),
  pertanyaan: soal.pertanyaan,
  kunci_jawaban: soal.kunci_jawaban || '',
  pembahasan: soal.pembahasan || '',
  gambar: soal.gambar_path ? { path: soal.gambar_path, url: soal.gambar_url ?? '' } : null,
  opsi: soal.opsi?.length
    ? soal.opsi.map((o) => ({ teks: o.teks, gambar: o.gambar_path ? { path: o.gambar_path, url: o.gambar_url ?? '' } : null }))
    : [{ teks: '', gambar: null }, { teks: '', gambar: null }],
  kunci_opsi: soal.opsi?.findIndex((o) => o.is_benar) ?? -1,
});

const drafValid = (nilai: unknown) => {
  const soal = (nilai as Partial<BatchFormValues> | null)?.soal;
  return Array.isArray(soal) && soal.length > 0 && soal.every((s) => Array.isArray(s?.opsi));
};

function SoalRingkas({
  index,
  form,
  onOpen,
}: {
  index: number;
  form: UseFormReturn<BatchFormValues>;
  onOpen: () => void;
}) {
  const soal = useWatch({ control: form.control, name: `soal.${index}` });
  const bermasalah = Boolean(form.formState.errors.soal?.[index]);

  return (
    <Card
      role="button"
      tabIndex={0}
      aria-label={`Ubah soal ${index + 1}`}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen();
        }
      }}
      className={`flex cursor-pointer gap-3 p-4 ${bermasalah ? 'border-rose-400 bg-rose-50' : ''}`}
    >
      <NomorSoal nomor={index + 1} />
      <div className="min-w-0 flex-1 space-y-2">
        <p className={`line-clamp-2 text-sm font-semibold ${soal.pertanyaan ? 'text-slate-900' : 'text-slate-400'}`}>
          {richTextToPlain(soal.pertanyaan) || 'Pertanyaan belum diisi'}
        </p>
        {soal.tipe_soal === 'pilihan_ganda' ? (
          <ul className="grid grid-cols-1 gap-1 md:grid-cols-2">
            {soal.opsi.map((o, i) => (
              <li
                key={i}
                className={`flex items-center gap-1.5 text-xs ${
                  soal.kunci_opsi === i ? 'font-semibold text-emerald-700' : 'text-slate-500'
                }`}
              >
                {soal.kunci_opsi === i ? <CheckCircle2 size={13} /> : <Circle size={13} />}
                <span className="truncate">{richTextToPlain(o.teks) || (o.gambar ? '[gambar]' : `Opsi ${i + 1}`)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs italic text-slate-400">{CBT_TIPE_SOAL_LABEL[soal.tipe_soal]}</p>
        )}
        <p className="text-2xs text-slate-500">
          {[soal.kategori_label || 'Tanpa kategori', CBT_TINGKAT_LABEL[soal.tingkat_kesulitan], `Bobot ${soal.bobot || 0}`].join(' • ')}
        </p>
        {bermasalah && <p className="form-error">Soal ini belum lengkap. Klik untuk memperbaiki.</p>}
      </div>
    </Card>
  );
}

function NomorSoal({ nomor }: { nomor: number }) {
  return (
    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--module-primary-subtle)] text-xs font-bold text-[var(--module-primary)]">
      {nomor}
    </span>
  );
}

function SoalCard({
  index,
  total,
  form,
  terkunci,
  loadKategori,
  onDuplicate,
  onRemove,
}: {
  index: number;
  total: number;
  form: UseFormReturn<BatchFormValues>;
  terkunci: boolean;
  loadKategori: (q: string) => Promise<Array<{ value: string; label: string }>>;
  onDuplicate: () => void;
  onRemove: () => void;
}) {
  const control: Control<BatchFormValues> = form.control;
  const tipe = useWatch({ control, name: `soal.${index}.tipe_soal` });
  const kategoriLabel = useWatch({ control, name: `soal.${index}.kategori_label` });
  const kategoriId = useWatch({ control, name: `soal.${index}.kategori_id` });
  const kunci = useWatch({ control, name: `soal.${index}.kunci_opsi` });
  const opsi = useFieldArray({ control, name: `soal.${index}.opsi` });
  const errors = form.formState.errors.soal?.[index];

  const hapusOpsi = (i: number) => {
    opsi.remove(i);
    if (kunci === i) form.setValue(`soal.${index}.kunci_opsi`, -1);
    else if (kunci > i) form.setValue(`soal.${index}.kunci_opsi`, kunci - 1);
  };

  return (
    <Card className="border-l-4 border-l-[var(--module-primary)] shadow-md">
      <div className="space-y-4 p-5">
        <div className="flex items-start gap-3">
          <NomorSoal nomor={index + 1} />
          <div className="grid flex-1 grid-cols-1 items-start gap-3 md:grid-cols-3">
            <div className="md:col-span-2">
              <Controller
                control={control}
                name={`soal.${index}.pertanyaan`}
                render={({ field }) => (
                  <RichTextarea
                    ariaLabel={`Pertanyaan soal ${index + 1}`}
                    placeholder="Tulis pertanyaan..."
                    minHeight={80}
                    autoFocus
                    pastePlainText
                    value={field.value}
                    onChange={field.onChange}
                    error={errors?.pertanyaan?.message}
                  />
                )}
              />
              <div className="mt-2">
                <Controller
                  control={control}
                  name={`soal.${index}.gambar`}
                  render={({ field }) => (
                    <CbtGambarField
                      label="Gambar soal"
                      disabled={terkunci}
                      value={field.value ?? null}
                      onChange={field.onChange}
                    />
                  )}
                />
              </div>
            </div>
            <Controller
              control={control}
              name={`soal.${index}.tipe_soal`}
              render={({ field }) => (
                <Select
                  options={TIPE_OPTIONS}
                  value={field.value}
                  disabled={terkunci}
                  onChange={(v) => field.onChange(v)}
                />
              )}
            />
          </div>
        </div>

        <div className="space-y-2 md:pl-10">
          {tipe === 'pilihan_ganda' ? (
            <>
              <p className="text-2xs text-slate-500">Klik lingkaran untuk menandai kunci jawaban.</p>
              {opsi.fields.map((field, i) => (
                <div
                  key={field.id}
                  className={`flex items-center gap-3 rounded-lg border px-3 py-1.5 ${
                    kunci === i ? 'border-emerald-300 bg-emerald-50' : 'border-transparent hover:bg-slate-50'
                  }`}
                >
                  <Radio
                    name={`kunci-${index}`}
                    aria-label={`Opsi ${i + 1} benar`}
                    className="text-emerald-600"
                    checked={kunci === i}
                    disabled={terkunci}
                    onChange={() =>
                      form.setValue(`soal.${index}.kunci_opsi`, i, { shouldDirty: true, shouldValidate: true })
                    }
                  />
                  <div className="flex flex-1 flex-wrap items-start gap-2">
                    <div className="min-w-48 flex-1">
                      <Controller
                        control={control}
                        name={`soal.${index}.opsi.${i}.teks`}
                        render={({ field: teksField }) => (
                          <RichTextarea
                            variant="inline"
                            minHeight={36}
                            ariaLabel={`Teks opsi ${i + 1}`}
                            placeholder={`Opsi ${i + 1}`}
                            value={teksField.value}
                            onChange={teksField.onChange}
                          />
                        )}
                      />
                    </div>
                    <Controller
                      control={control}
                      name={`soal.${index}.opsi.${i}.gambar`}
                      render={({ field: gambarField }) => (
                        <CbtGambarField
                          label={`Gambar opsi ${i + 1}`}
                          disabled={terkunci}
                          value={gambarField.value ?? null}
                          onChange={gambarField.onChange}
                        />
                      )}
                    />
                  </div>
                  {kunci === i && <span className="text-2xs font-semibold text-emerald-700">Kunci</span>}
                  {!terkunci && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      aria-label={`Hapus opsi ${i + 1}`}
                      icon={<X size={14} />}
                      disabled={opsi.fields.length <= 2}
                      onClick={() => hapusOpsi(i)}
                    />
                  )}
                </div>
              ))}
              {errors?.kunci_opsi?.message && <p className="form-error">{errors.kunci_opsi.message}</p>}
              {!terkunci && opsi.fields.length < 10 && (
                <Button type="button" size="sm" variant="ghost" icon={<Plus size={14} />} onClick={() => opsi.append({ teks: '', gambar: null })}>
                  Tambah opsi
                </Button>
              )}
            </>
          ) : (
            <Input
              label={tipe === 'isian_singkat' ? 'Kunci jawaban' : 'Rambu jawaban (opsional)'}
              hint={tipe === 'isian_singkat' ? 'Pisahkan beberapa jawaban yang diterima dengan tanda |' : 'Dinilai manual oleh panitia.'}
              readOnly={terkunci}
              {...form.register(`soal.${index}.kunci_jawaban`)}
            />
          )}
        </div>

        <div className="grid grid-cols-1 items-start gap-3 md:grid-cols-3">
          <AsyncSelect
            label="Kategori"
            placeholder="Tanpa kategori"
            value={kategoriId}
            defaultOptions={kategoriId ? [{ value: kategoriId, label: kategoriLabel }] : true}
            loadOptions={loadKategori}
            isClearable
            onChange={(v) => {
              const option = v && typeof v === 'object' ? (v as { value?: unknown; label?: string }) : null;
              form.setValue(`soal.${index}.kategori_id`, String(option ? (option.value ?? '') : (v ?? '')), {
                shouldDirty: true,
              });
              form.setValue(`soal.${index}.kategori_label`, option?.label ?? '');
            }}
          />
          <Controller
            control={control}
            name={`soal.${index}.tingkat_kesulitan`}
            render={({ field }) => (
              <Select
                label="Kesulitan"
                options={TINGKAT_OPTIONS}
                value={field.value}
                onChange={(v) => field.onChange(v)}
              />
            )}
          />
          <Input
            label="Bobot"
            type="number"
            step="0.01"
            hint={terkunci ? 'Bobot tetap dapat diubah; nilai peserta yang sudah selesai dihitung ulang.' : undefined}
            error={errors?.bobot?.message}
            {...form.register(`soal.${index}.bobot`)}
          />
        </div>

        <Input
          aria-label={`Pembahasan soal ${index + 1}`}
          placeholder="Pembahasan (opsional)"
          {...form.register(`soal.${index}.pembahasan`)}
        />
      </div>

      {!terkunci && (
        <div className="flex justify-end gap-1 border-t border-slate-100 px-5 py-2">
          <Button type="button" size="sm" variant="ghost" icon={<Copy size={14} />} onClick={onDuplicate}>
            Duplikat
          </Button>
          <Button type="button" size="sm" variant="ghost" icon={<Trash2 size={14} />} disabled={total === 1} onClick={onRemove}>
            Hapus
          </Button>
        </div>
      )}
    </Card>
  );
}

export default function CbtBatchForm({ batchId }: { batchId?: number }) {
  const router = useRouter();
  const [loading, setLoading] = useState(Boolean(batchId));
  const [loadError, setLoadError] = useState<string | null>(null);
  const [terkunci, setTerkunci] = useState(false);

  const form = useForm<BatchFormValues>({
    resolver: zodResolver(batchSchema),
    defaultValues: { judul: '', deskripsi: '', is_active: true, soal: [soalBaru()] },
  });
  const soal = useFieldArray({ control: form.control, name: 'soal' });
  const { reset } = form;
  const { isSubmitting } = form.formState;
  const [aktif, setAktif] = useState(0);
  const { user } = useAuth();
  const draf = useDrafForm(
    form,
    !loading && user ? `cbt-batch-draf:${user.id}:${batchId ?? 'baru'}` : null,
    drafValid
  );
  const semuaSoal = useWatch({ control: form.control, name: 'soal' });
  const totalBobot = Math.round(semuaSoal.reduce((n, s) => n + (Number(s.bobot) || 0), 0) * 100) / 100;

  const tambahSoal = () => {
    const jumlah = form.getValues('soal').length;
    soal.append(soalBaru(form.getValues(`soal.${jumlah - 1}`)), { shouldFocus: false });
    setAktif(jumlah);
  };

  useEffect(() => {
    if (!batchId) return;
    let active = true;
    spmbCbtService
      .getBatchDetail(batchId)
      .then((res) => {
        const batch = res.data;
        if (!active || !batch) return;
        setTerkunci(Boolean(batch.terkunci));
        reset({
          judul: batch.judul,
          deskripsi: batch.deskripsi || '',
          is_active: batch.is_active,
          soal: batch.soal?.length ? batch.soal.map(dariServer) : [soalBaru()],
        });
        setLoading(false);
      })
      .catch((err) => {
        if (active) setLoadError(getApiErrorMessage(err, 'Gagal memuat batch soal.'));
      });
    return () => {
      active = false;
    };
  }, [batchId, reset]);

  const loadKategori = useCallback(async (q: string) => {
    const res = await spmbCbtService.getKategoriList({ search: q || undefined, is_active: true, per_page: 50 });
    return (res.data || []).map((k) => ({ value: String(k.id), label: k.nama }));
  }, []);

  const onSave = async (values: BatchFormValues) => {
    try {
      await spmbCbtService.saveBatch(batchId, {
        judul: values.judul,
        deskripsi: values.deskripsi.trim() || null,
        is_active: values.is_active,
        soal: values.soal.map((s) => ({
          id: s.soal_id,
          tipe_soal: s.tipe_soal,
          tingkat_kesulitan: s.tingkat_kesulitan,
          kategori_id: s.kategori_id ? Number(s.kategori_id) : null,
          bobot: Number(s.bobot),
          pertanyaan: s.pertanyaan,
          kunci_jawaban: s.tipe_soal === 'pilihan_ganda' ? null : s.kunci_jawaban.trim() || null,
          pembahasan: s.pembahasan.trim() || null,
          gambar_path: s.gambar?.path ?? null,
          opsi:
            s.tipe_soal === 'pilihan_ganda'
              ? s.opsi.map((o, i) => ({ teks: o.teks.trim(), gambar_path: o.gambar?.path ?? null, is_benar: i === s.kunci_opsi }))
              : undefined,
        })),
      });
      draf.selesai();
      toast.success(`Batch soal tersimpan (${values.soal.length} soal).`);
      router.push(BACK_URL);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal menyimpan batch soal.'));
    }
  };

  const keluar = () => router.push(BACK_URL);

  return (
    <div className="space-y-6">
      <PageHeader
        title={batchId ? 'Ubah Batch Soal' : 'Buat Batch Soal'}
        breadcrumbs={[
          { label: 'SPMB', href: '/spmb' },
          { label: 'Bank Soal', href: BACK_URL },
          { label: batchId ? 'Ubah' : 'Buat' },
        ]}
        action={
          <Button
            variant="outline"
            icon={<ArrowLeft size={16} />}
            style={{ borderColor: 'var(--module-primary)', color: 'var(--module-primary)' }}
            onClick={keluar}
          >
            Kembali
          </Button>
        }
      />

      {loading ? (
        <Card className="p-4 text-center text-xs text-slate-500">{loadError || 'Memuat batch soal...'}</Card>
      ) : (
        <form
          onSubmit={form.handleSubmit(onSave, (errors) => {
            const pertama = Object.keys(errors.soal ?? {}).map(Number).filter(Number.isInteger)[0];
            if (pertama !== undefined) setAktif(pertama);
            toast.error('Masih ada isian yang belum lengkap.');
          })}
          className="mx-auto max-w-3xl space-y-4"
        >
          {draf.usang && (
            <Card className="flex flex-wrap items-center justify-between gap-2 border-amber-300 bg-amber-50 p-4 text-xs text-amber-800">
              <span>Ada draf lama, tetapi batch ini sudah berubah sejak draf dibuat.</span>
              <span className="flex gap-2">
                <Button type="button" size="sm" variant="outline" onClick={draf.pakaiUsang}>
                  Pakai draf
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={draf.buang}>
                  Buang
                </Button>
              </span>
            </Card>
          )}
          {draf.dipulihkan && (
            <Card className="flex flex-wrap items-center justify-between gap-2 p-4 text-xs text-slate-700">
              <span>Isian yang belum disimpan telah dipulihkan.</span>
              <Button type="button" size="sm" variant="ghost" onClick={draf.buang}>
                Buang draf
              </Button>
            </Card>
          )}
          {terkunci && (
            <Card className="border-amber-300 bg-amber-50 p-4 text-xs text-amber-800">
              Batch ini sudah dikerjakan peserta. Redaksi dan bobot soal masih dapat diperbaiki; tipe, kunci, opsi, serta jumlah soal terkunci.
            </Card>
          )}
          <Card className="space-y-3 border-t-8 border-t-[var(--module-primary)] p-5">
            <Input
              aria-label="Judul batch"
              placeholder="Judul batch, misal: TPA Gelombang 1"
              className="text-lg font-bold"
              error={form.formState.errors.judul?.message}
              {...form.register('judul')}
            />
            <Textarea
              aria-label="Deskripsi batch"
              placeholder="Deskripsi (opsional)"
              rows={2}
              className="min-h-[60px] text-sm"
              error={form.formState.errors.deskripsi?.message}
              {...form.register('deskripsi')}
            />
            <Checkbox label="Batch aktif (bisa dipilih saat membuat periode)" {...form.register('is_active')} />
          </Card>

          {soal.fields.map((field, index) =>
            index === aktif ? (
              <SoalCard
                key={field.id}
                index={index}
                total={soal.fields.length}
                form={form}
                terkunci={terkunci}
                loadKategori={loadKategori}
                onDuplicate={() => {
                  soal.insert(index + 1, { ...form.getValues(`soal.${index}`), soal_id: null }, { shouldFocus: false });
                  setAktif(index + 1);
                }}
                onRemove={() => {
                  soal.remove(index);
                  setAktif(Math.max(0, index - 1));
                }}
              />
            ) : (
              <SoalRingkas key={field.id} index={index} form={form} onOpen={() => setAktif(index)} />
            )
          )}

          <div className="sticky bottom-3 z-10">
            <Card className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 shadow-lg">
              <span className="text-xs text-slate-600">
                <strong>{soal.fields.length}</strong> soal • total bobot <strong>{totalBobot}</strong>
                {draf.tersimpanPada && (
                  <span className="block text-2xs text-slate-500">
                    Draf tersimpan di browser{' '}
                    {new Date(draf.tersimpanPada).toLocaleTimeString('id-ID')} — belum dikirim ke server
                  </span>
                )}
              </span>
              <div className="flex gap-2">
                {!terkunci && (
                  <Button type="button" variant="outline" icon={<Plus size={16} />} onClick={tambahSoal}>
                    Tambah Soal
                  </Button>
                )}
                <Button type="submit" icon={<Save size={16} />} loading={isSubmitting} disabled={isSubmitting}>
                  Simpan Batch
                </Button>
              </div>
            </Card>
          </div>
        </form>
      )}
    </div>
  );
}
