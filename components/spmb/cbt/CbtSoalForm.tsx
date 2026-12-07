'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { PageHeader } from '@/components/layout/PageHeader';
import { AsyncSelect } from '@/components/ui/AsyncSelect';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Checkbox } from '@/components/ui/Checkbox';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { getApiErrorMessage } from '@/lib/utils';
import { spmbCbtService } from '@/services/spmbCbt.service';
import {
  CBT_TINGKAT_OPTIONS,
  CBT_TINGKAT_VALUES,
  CBT_TIPE_SOAL_OPTIONS,
  CBT_TIPE_SOAL_VALUES,
  type CbtTipeSoal,
  type SpmbCbtSoal,
} from '@/types/spmb-cbt.types';
import { ArrowLeft, Plus, Save, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';

const soalSchema = z.object({
  kategori_id: z.string().optional().default(''),
  tipe_soal: z.enum(CBT_TIPE_SOAL_VALUES, { message: 'Tipe soal wajib dipilih.' }),
  tingkat_kesulitan: z.enum(CBT_TINGKAT_VALUES, { message: 'Tingkat kesulitan wajib dipilih.' }),
  bobot: z.coerce.number().min(0, 'Bobot minimal 0.').max(100, 'Bobot maksimal 100.'),
  pertanyaan: z.string().trim().min(1, 'Pertanyaan soal wajib diisi.'),
  kunci_jawaban: z.string().optional().default(''),
  pembahasan: z.string().optional().default(''),
  is_active: z.boolean().default(true),
});

type SoalFormInput = z.input<typeof soalSchema>;
type SoalFormValues = z.output<typeof soalSchema>;

const kategoriSchema = z.object({
  kode: z.string().trim().max(30, 'Kode maksimal 30 karakter.').optional().default(''),
  nama: z.string().trim().min(1, 'Nama kategori wajib diisi.').max(100, 'Maksimal 100 karakter.'),
  deskripsi: z.string().max(1000, 'Maksimal 1000 karakter.').optional().default(''),
});

type KategoriFormInput = z.input<typeof kategoriSchema>;
type KategoriFormValues = z.output<typeof kategoriSchema>;

interface DraftOpsi {
  teks: string;
  is_benar: boolean;
}

const DEFAULT_OPSI = (): DraftOpsi[] => [
  { teks: '', is_benar: true },
  { teks: '', is_benar: false },
  { teks: '', is_benar: false },
  { teks: '', is_benar: false },
];

function extractVal(val: unknown): string {
  if (val === null || val === undefined || val === '') return '';
  if (typeof val === 'object' && val !== null && 'value' in (val as Record<string, unknown>)) {
    const v = (val as { value: unknown }).value;
    return v === null || v === undefined ? '' : String(v);
  }
  return String(val);
}

export default function CbtSoalForm({ soalId }: { soalId?: number }) {
  const router = useRouter();
  const isEdit = Boolean(soalId);

  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [draftOpsi, setDraftOpsi] = useState<DraftOpsi[]>(DEFAULT_OPSI());
  const [opsiError, setOpsiError] = useState('');

  const [kategoriModalOpen, setKategoriModalOpen] = useState(false);
  const [kategoriKey, setKategoriKey] = useState(0);
  const [createdKategoris, setCreatedKategoris] = useState<Array<{ value: string; label: string }>>(
    []
  );

  const soalForm = useForm<SoalFormInput, unknown, SoalFormValues>({
    resolver: zodResolver(soalSchema),
    defaultValues: {
      kategori_id: '',
      tipe_soal: 'pilihan_ganda',
      tingkat_kesulitan: 'sedang',
      bobot: 10,
      pertanyaan: '',
      kunci_jawaban: '',
      pembahasan: '',
      is_active: true,
    },
  });

  const kategoriForm = useForm<KategoriFormInput, unknown, KategoriFormValues>({
    resolver: zodResolver(kategoriSchema),
    defaultValues: { kode: '', nama: '', deskripsi: '' },
  });

  const tipeSoalWatch = useWatch({ control: soalForm.control, name: 'tipe_soal' });

  useEffect(() => {
    if (!soalId) return;
    let active = true;
    (async () => {
      try {
        setLoading(true);
        const res = await spmbCbtService.getSoalDetail(soalId);
        const row: SpmbCbtSoal | undefined = res?.data;
        if (row && active) {
          soalForm.reset({
            kategori_id: row.kategori_id ? String(row.kategori_id) : '',
            tipe_soal: row.tipe_soal,
            tingkat_kesulitan: row.tingkat_kesulitan,
            bobot: Number(row.bobot ?? 10),
            pertanyaan: row.pertanyaan,
            kunci_jawaban: row.kunci_jawaban || '',
            pembahasan: row.pembahasan || '',
            is_active: row.is_active,
          });
          if (row.kategori?.id) {
            setCreatedKategoris([
              {
                value: String(row.kategori.id),
                label: row.kategori.kode
                  ? `${row.kategori.kode} — ${row.kategori.nama}`
                  : row.kategori.nama,
              },
            ]);
          }
          if (Array.isArray(row.opsi) && row.opsi.length > 0) {
            setDraftOpsi(row.opsi.map((o) => ({ teks: o.teks, is_benar: Boolean(o.is_benar) })));
          } else {
            setDraftOpsi(DEFAULT_OPSI());
          }
        }
      } catch (err) {
        toast.error(getApiErrorMessage(err, 'Gagal memuat detail soal CBT.'));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [soalId, soalForm]);

  const loadKategoriOptions = useCallback(
    async (search = '') => {
      const res = await spmbCbtService.getKategoriList({
        search: search || undefined,
        per_page: 50,
      });
      const fetched = (res.data || []).map((k) => ({
        value: String(k.id),
        label: k.kode ? `${k.kode} — ${k.nama}` : k.nama,
      }));
      const merged = [...createdKategoris];
      for (const item of fetched) {
        if (!merged.some((m) => m.value === item.value)) {
          merged.push(item);
        }
      }
      return merged;
    },
    [createdKategoris]
  );

  const onSaveKategori = async (values: KategoriFormValues) => {
    try {
      const res = await spmbCbtService.createKategori({
        kode: values.kode?.trim() || null,
        nama: values.nama.trim(),
        deskripsi: values.deskripsi?.trim() || null,
      });
      const created = res.data;
      if (created?.id) {
        const option = {
          value: String(created.id),
          label: created.kode ? `${created.kode} — ${created.nama}` : created.nama,
        };
        setCreatedKategoris((prev) => [option, ...prev.filter((o) => o.value !== option.value)]);
        soalForm.setValue('kategori_id', option.value, { shouldValidate: true });
        setKategoriKey((k) => k + 1);
      }
      toast.success('Kategori soal CBT berhasil dibuat.');
      kategoriForm.reset({ kode: '', nama: '', deskripsi: '' });
      setKategoriModalOpen(false);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal menyimpan kategori soal CBT.'));
    }
  };

  const onSaveSoal = async (values: SoalFormValues) => {
    setOpsiError('');
    const payload: Record<string, unknown> = {
      kategori_id: values.kategori_id ? Number(values.kategori_id) : null,
      tipe_soal: values.tipe_soal,
      tingkat_kesulitan: values.tingkat_kesulitan,
      bobot: Number(values.bobot) || 0,
      pertanyaan: values.pertanyaan.trim(),
      kunci_jawaban:
        values.tipe_soal === 'pilihan_ganda' ? null : values.kunci_jawaban?.trim() || null,
      pembahasan: values.pembahasan?.trim() || null,
      is_active: values.is_active,
    };

    if (values.tipe_soal === 'pilihan_ganda') {
      const filled = draftOpsi
        .map((o, idx) => ({ teks: o.teks.trim(), is_benar: o.is_benar, urutan: idx + 1 }))
        .filter((o) => o.teks.length > 0);
      if (filled.length < 2) {
        setOpsiError('Minimal 2 opsi jawaban harus diisi untuk pilihan ganda.');
        return;
      }
      if (filled.filter((o) => o.is_benar).length !== 1) {
        setOpsiError('Tandai tepat 1 opsi yang berisi teks sebagai kunci jawaban.');
        return;
      }
      payload.opsi = filled;
    }

    try {
      setSaving(true);
      if (soalId) {
        await spmbCbtService.updateSoal(soalId, payload);
        toast.success('Soal CBT berhasil diperbarui.');
      } else {
        await spmbCbtService.createSoal(payload);
        toast.success('Soal CBT berhasil ditambahkan.');
      }
      router.push('/spmb/cbt/kelola');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal menyimpan soal CBT.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={isEdit ? 'Ubah Soal CBT' : 'Tambah Soal CBT'}
        description="Kelola pertanyaan, kategori kemampuan, opsi jawaban, bobot skor, dan pembahasan untuk Bank Soal CBT SPMB."
        backUrl="/spmb/cbt/kelola"
        breadcrumbs={[
          { label: 'SPMB', href: '/spmb' },
          { label: 'Manajemen CBT', href: '/spmb/cbt/kelola' },
          { label: isEdit ? 'Ubah Soal' : 'Tambah Soal' },
        ]}
      />

      <Card className="p-6">
        {loading ? (
          <div className="py-12 text-center text-sm text-slate-500">Memuat data soal CBT...</div>
        ) : (
          <form onSubmit={soalForm.handleSubmit(onSaveSoal)} className="space-y-6">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Kategori Kemampuan
                </label>
                <div className="flex items-start gap-2">
                  <div className="flex-1">
                    <Controller
                      name="kategori_id"
                      control={soalForm.control}
                      render={({ field }) => (
                        <AsyncSelect
                          key={`soal-kat-${kategoriKey}`}
                          loadOptions={loadKategoriOptions}
                          value={field.value || ''}
                          onChange={(v) => field.onChange(extractVal(v))}
                          placeholder="Pilih kategori..."
                        />
                      )}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    icon={<Plus size={16} />}
                    style={{
                      borderColor: 'var(--module-primary)',
                      color: 'var(--module-primary)',
                    }}
                    onClick={() => {
                      kategoriForm.reset({ kode: '', nama: '', deskripsi: '' });
                      setKategoriModalOpen(true);
                    }}
                    title="Buat kategori baru"
                  />
                </div>
              </div>

              <Controller
                name="tipe_soal"
                control={soalForm.control}
                render={({ field }) => (
                  <Select
                    label="Tipe Soal"
                    required
                    options={CBT_TIPE_SOAL_OPTIONS}
                    value={field.value}
                    onChange={(v) => field.onChange(extractVal(v) as CbtTipeSoal)}
                    error={soalForm.formState.errors.tipe_soal?.message}
                  />
                )}
              />

              <Controller
                name="tingkat_kesulitan"
                control={soalForm.control}
                render={({ field }) => (
                  <Select
                    label="Tingkat Kesulitan"
                    required
                    options={CBT_TINGKAT_OPTIONS}
                    value={field.value}
                    onChange={(v) => field.onChange(extractVal(v))}
                    error={soalForm.formState.errors.tingkat_kesulitan?.message}
                  />
                )}
              />

              <Input
                label="Bobot Skor"
                type="number"
                step="0.01"
                min={0}
                max={100}
                error={soalForm.formState.errors.bobot?.message}
                {...soalForm.register('bobot')}
              />

              <div className="flex items-end pb-2 md:col-span-1 lg:col-span-2">
                <Controller
                  name="is_active"
                  control={soalForm.control}
                  render={({ field }) => (
                    <Checkbox
                      label="Aktif di Bank Soal"
                      checked={Boolean(field.value)}
                      onChange={(e) => field.onChange(e.target.checked)}
                    />
                  )}
                />
              </div>

              <div className="col-span-full">
                <Textarea
                  label="Pertanyaan"
                  required
                  rows={4}
                  placeholder="Tuliskan pertanyaan soal CBT..."
                  error={soalForm.formState.errors.pertanyaan?.message}
                  {...soalForm.register('pertanyaan')}
                />
              </div>

              {tipeSoalWatch === 'pilihan_ganda' ? (
                <div className="col-span-full space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700">
                      Opsi Jawaban (Tandai 1 Jawaban Benar)
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      icon={<Plus size={14} />}
                      style={{
                        borderColor: 'var(--module-primary)',
                        color: 'var(--module-primary)',
                      }}
                      onClick={() =>
                        setDraftOpsi((prev) => [...prev, { teks: '', is_benar: false }])
                      }
                    >
                      Tambah Opsi
                    </Button>
                  </div>
                  {opsiError && <p className="text-xs text-rose-600">{opsiError}</p>}
                  <div className="space-y-2">
                    {draftOpsi.map((opsi, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <Checkbox
                          checked={opsi.is_benar}
                          onChange={() =>
                            setDraftOpsi((prev) =>
                              prev.map((item, i) => ({ ...item, is_benar: i === idx }))
                            )
                          }
                          aria-label={`Tandai opsi ${idx + 1} benar`}
                        />
                        <div className="flex-1">
                          <Input
                            placeholder={`Opsi ${String.fromCharCode(65 + idx)}`}
                            value={opsi.teks}
                            onChange={(e) => {
                              const teks = e.target.value;
                              setDraftOpsi((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, teks } : item))
                              );
                            }}
                          />
                        </div>
                        {draftOpsi.length > 2 && (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            icon={<Trash2 size={14} />}
                            onClick={() =>
                              setDraftOpsi((prev) => prev.filter((_, i) => i !== idx))
                            }
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="col-span-full">
                  <Textarea
                    label={
                      tipeSoalWatch === 'isian_singkat'
                        ? 'Kunci Jawaban Singkat'
                        : 'Rubrik / Kunci Referensi'
                    }
                    rows={2}
                    placeholder="Kunci jawaban..."
                    {...soalForm.register('kunci_jawaban')}
                  />
                </div>
              )}

              <div className="col-span-full">
                <Textarea
                  label="Pembahasan (Opsional)"
                  rows={2}
                  placeholder="Catatan pembahasan soal..."
                  {...soalForm.register('pembahasan')}
                />
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => router.push('/spmb/cbt/kelola')}
              >
                <ArrowLeft className="mr-1.5 h-4 w-4" />
                Kembali
              </Button>
              <Button type="submit" disabled={saving}>
                <Save className="mr-1.5 h-4 w-4" />
                {saving ? 'Menyimpan...' : 'Simpan Soal'}
              </Button>
            </div>
          </form>
        )}
      </Card>

      {/* Modal <= 5 input (3 input) untuk Kategori Baru */}
      <Modal
        open={kategoriModalOpen}
        onClose={() => setKategoriModalOpen(false)}
        title="Tambah Kategori Soal CBT"
        size="md"
        footer={
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setKategoriModalOpen(false)}>
              Batal
            </Button>
            <Button
              type="submit"
              form="form-cbt-kategori-page"
              icon={<Save size={16} />}
              loading={kategoriForm.formState.isSubmitting}
              disabled={kategoriForm.formState.isSubmitting}
            >
              Simpan
            </Button>
          </div>
        }
      >
        <form
          id="form-cbt-kategori-page"
          onSubmit={kategoriForm.handleSubmit(onSaveKategori)}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 items-start">
            <Input
              label="Kode (Opsional)"
              placeholder="cth: TPA"
              error={kategoriForm.formState.errors.kode?.message}
              {...kategoriForm.register('kode')}
            />
            <Input
              label="Nama Kategori"
              required
              placeholder="cth: Tes Potensi Akademik"
              error={kategoriForm.formState.errors.nama?.message}
              {...kategoriForm.register('nama')}
            />
          </div>
          <Textarea
            label="Deskripsi (Opsional)"
            rows={2}
            error={kategoriForm.formState.errors.deskripsi?.message}
            {...kategoriForm.register('deskripsi')}
          />
        </form>
      </Modal>
    </div>
  );
}
