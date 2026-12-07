'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { PageHeader } from '@/components/layout/PageHeader';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import { lmsService } from '@/services/lms.service';
import { useLanguage } from '@/contexts/LanguageContext';
import { getApiErrorMessage } from '@/lib/utils';
import type { LmsPengaturanDefinition } from '@/types/lms.types';
import { Info, Languages, Save, Settings, Sparkles } from 'lucide-react';

/**
 * Key pengaturan modul yang dikelola halaman ini.
 *
 * Key konfigurasi bersifat tetap (bukan entitas master), sehingga dideklarasikan
 * terpusat di sini dan label/batas nilai tetap diambil dari `definitions`
 * backend agar tidak ada duplikasi teks.
 */
type PengaturanKey =
  | 'lms_fitur_presensi'
  | 'lms_gate_kartu_ujian_presensi'
  | 'lms_max_soal_import'
  | 'lms_upload_max_size_mb'
  | 'lms_video_max_size_mb'
  | 'lms_translation_enabled'
  | 'lms_translation_provider'
  | 'lms_translation_default_lang'
  | 'lms_translation_mode_default'
  | 'lms_translation_cache_enabled'
  | 'lms_translation_gemini_key'
  | 'lms_translation_gemini_model'
  | 'lms_translation_deepl_key'
  | 'lms_translation_google_key'
  | 'lms_translation_libretranslate_url'
  | 'lms_translation_libretranslate_key';

const pengaturanSchema = z.object({
  lms_fitur_presensi: z.boolean(),
  lms_gate_kartu_ujian_presensi: z.boolean(),
  lms_max_soal_import: z
    .string()
    .min(1, 'Wajib diisi.')
    .refine((v) => /^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= 1000, 'Nilai harus 1–1000.'),
  lms_upload_max_size_mb: z
    .string()
    .min(1, 'Wajib diisi.')
    .refine((v) => /^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= 200, 'Nilai harus 1–200.'),
  lms_video_max_size_mb: z
    .string()
    .min(1, 'Wajib diisi.')
    .refine((v) => /^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= 2048, 'Nilai harus 1–2048.'),
  lms_translation_enabled: z.boolean(),
  lms_translation_provider: z.enum(['gemini', 'deepl', 'google', 'libretranslate']),
  lms_translation_default_lang: z.enum(['id', 'en']),
  lms_translation_mode_default: z.enum(['formal', 'standard']),
  lms_translation_cache_enabled: z.boolean(),
  lms_translation_gemini_key: z.string().optional().default(''),
  lms_translation_gemini_model: z.string().optional().default('gemini-2.5-flash'),
  lms_translation_deepl_key: z.string().optional().default(''),
  lms_translation_google_key: z.string().optional().default(''),
  lms_translation_libretranslate_url: z.string().optional().default('http://localhost:5000'),
  lms_translation_libretranslate_key: z.string().optional().default(''),
});

type PengaturanFormValues = z.infer<typeof pengaturanSchema>;

export default function LmsPengaturanModulPage() {
  const { refreshConfig } = useLanguage();
  const [definitions, setDefinitions] = useState<LmsPengaturanDefinition[]>([]);
  const [configuredSecrets, setConfiguredSecrets] = useState<Record<string, boolean>>({});
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isTesting, setIsTesting] = useState<boolean>(false);

  const form = useForm<PengaturanFormValues>({
    resolver: zodResolver(pengaturanSchema) as any,
    defaultValues: {
      lms_fitur_presensi: true,
      lms_gate_kartu_ujian_presensi: false,
      lms_max_soal_import: '500',
      lms_upload_max_size_mb: '100',
      lms_video_max_size_mb: '500',
      lms_translation_enabled: true,
      lms_translation_provider: 'google',
      lms_translation_default_lang: 'id',
      lms_translation_mode_default: 'formal',
      lms_translation_cache_enabled: true,
      lms_translation_gemini_key: '',
      lms_translation_gemini_model: 'gemini-2.5-flash',
      lms_translation_deepl_key: '',
      lms_translation_google_key: '',
      lms_translation_libretranslate_url: 'http://localhost:5000',
      lms_translation_libretranslate_key: '',
    },
  });

  const activeProvider = form.watch('lms_translation_provider');

  const definitionMap = useMemo(() => {
    const map = new Map<string, LmsPengaturanDefinition>();
    definitions.forEach((definition) => map.set(definition.key, definition));
    return map;
  }, [definitions]);

  const applyValues = useCallback(
    (values: Record<string, boolean | number | string>) => {
      form.reset({
        lms_fitur_presensi: Boolean(values.lms_fitur_presensi ?? true),
        lms_gate_kartu_ujian_presensi: Boolean(values.lms_gate_kartu_ujian_presensi ?? false),
        lms_max_soal_import: String(values.lms_max_soal_import ?? ''),
        lms_upload_max_size_mb: String(values.lms_upload_max_size_mb ?? ''),
        lms_video_max_size_mb: String(values.lms_video_max_size_mb ?? ''),
        lms_translation_enabled: Boolean(values.lms_translation_enabled ?? true),
        lms_translation_provider: ((): PengaturanFormValues['lms_translation_provider'] => {
          const p = String(values.lms_translation_provider ?? 'google');
          if (p === 'gemini' || p === 'deepl' || p === 'google' || p === 'libretranslate') {
            return p;
          }
          return 'google';
        })(),
        lms_translation_default_lang:
          values.lms_translation_default_lang === 'en' ? 'en' : 'id',
        lms_translation_mode_default:
          values.lms_translation_mode_default === 'standard' ? 'standard' : 'formal',
        lms_translation_cache_enabled: Boolean(values.lms_translation_cache_enabled ?? true),
        lms_translation_gemini_key: String(values.lms_translation_gemini_key ?? ''),
        lms_translation_gemini_model: String(values.lms_translation_gemini_model ?? 'gemini-2.5-flash'),
        lms_translation_deepl_key: String(values.lms_translation_deepl_key ?? ''),
        lms_translation_google_key: String(values.lms_translation_google_key ?? ''),
        lms_translation_libretranslate_url: String(
          values.lms_translation_libretranslate_url ?? 'http://localhost:5000'
        ),
        lms_translation_libretranslate_key: String(values.lms_translation_libretranslate_key ?? ''),
      });
    },
    [form]
  );

  useEffect(() => {
    let active = true;

    const fetchSettings = async () => {
      try {
        const res = await lmsService.getPengaturanModul();
        if (!active || !res.data) return;

        setDefinitions(res.data.definitions ?? []);
        setConfiguredSecrets(res.data.configured_secrets ?? {});
        applyValues(res.data.values ?? {});
      } catch (err: unknown) {
        toast.error(getApiErrorMessage(err, 'Gagal memuat pengaturan modul LMS'));
      } finally {
        if (active) setIsLoading(false);
      }
    };

    fetchSettings();

    return () => {
      active = false;
    };
  }, [applyValues]);

  const onSubmit = async (values: PengaturanFormValues) => {
    try {
      const payload: Record<string, boolean | number | string> = {
        lms_fitur_presensi: values.lms_fitur_presensi,
        lms_gate_kartu_ujian_presensi: values.lms_gate_kartu_ujian_presensi,
        lms_max_soal_import: Number(values.lms_max_soal_import),
        lms_upload_max_size_mb: Number(values.lms_upload_max_size_mb),
        lms_video_max_size_mb: Number(values.lms_video_max_size_mb),
        lms_translation_enabled: values.lms_translation_enabled,
        lms_translation_provider: values.lms_translation_provider,
        lms_translation_default_lang: values.lms_translation_default_lang,
        lms_translation_mode_default: values.lms_translation_mode_default,
        lms_translation_cache_enabled: values.lms_translation_cache_enabled,
        lms_translation_gemini_model: values.lms_translation_gemini_model || 'gemini-2.5-flash',
        lms_translation_libretranslate_url:
          values.lms_translation_libretranslate_url || 'http://localhost:5000',
      };

      // Pertahankan API key tersimpan bila admin mengosongkan input saat memperbarui setting lain.
      const secretKeys = [
        'lms_translation_gemini_key',
        'lms_translation_deepl_key',
        'lms_translation_google_key',
        'lms_translation_libretranslate_key',
      ] as const;
      for (const secretKey of secretKeys) {
        const val = values[secretKey]?.trim();
        if (val) {
          payload[secretKey] = val;
        }
      }

      const res = await lmsService.updatePengaturanModul(payload);

      if (res.data) {
        const nextSecrets: Record<string, boolean> = { ...configuredSecrets };
        secretKeys.forEach((secretKey) => {
          const cfgFlag = `${secretKey}_configured`;
          if (typeof res.data?.[cfgFlag] === 'boolean') {
            nextSecrets[cfgFlag] = Boolean(res.data[cfgFlag]);
          }
        });
        setConfiguredSecrets(nextSecrets);
        applyValues(res.data);
      }
      await refreshConfig();
      toast.success('Pengaturan modul LMS tersimpan');
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, 'Gagal menyimpan pengaturan modul LMS'));
    }
  };

  const handleTestTranslation = async () => {
    setIsTesting(true);
    try {
      const res = await lmsService.testTranslationProvider();
      if (res.data) {
        toast.success(
          `Provider ${res.data.provider} aktif: "${res.data.translated_text}"`,
          { duration: 5000 }
        );
      } else {
        toast.success('Koneksi provider translasi berhasil.');
      }
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, 'Gagal menguji koneksi provider translasi.'));
    } finally {
      setIsTesting(false);
    }
  };

  const renderDefinitionHint = (key: PengaturanKey, fallback: string) =>
    definitionMap.get(key)?.description ?? fallback;

  const renderDefinitionLabel = (key: PengaturanKey, fallback: string) =>
    definitionMap.get(key)?.label ?? fallback;

  return (
    <>
      <PageHeader
        title="Pengaturan Modul LMS"
        description="Konfigurasi global modul LMS — berlaku untuk seluruh kelas."
        backUrl="/lms"
      />

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      ) : (
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="p-4 bg-white rounded-xl border border-slate-200/80 shadow-xs space-y-4">
            <div className="flex items-center gap-2">
              <Settings size={16} style={{ color: 'var(--module-primary)' }} />
              <h5 className="text-xs font-bold uppercase tracking-wider text-slate-700">Fitur</h5>
            </div>

            <Controller
              name="lms_fitur_presensi"
              control={form.control}
              render={({ field }) => (
                <ToggleSwitch
                  checked={field.value}
                  onChange={field.onChange}
                  label={renderDefinitionLabel('lms_fitur_presensi', 'Fitur Presensi')}
                  description={renderDefinitionHint(
                    'lms_fitur_presensi',
                    'Mengaktifkan fitur presensi lokal LMS untuk dosen/mahasiswa.'
                  )}
                />
              )}
            />
            <Controller
              name="lms_gate_kartu_ujian_presensi"
              control={form.control}
              render={({ field }) => (
                <ToggleSwitch
                  checked={field.value}
                  onChange={field.onChange}
                  label={renderDefinitionLabel('lms_gate_kartu_ujian_presensi', 'Gate Kehadiran Cetak Kartu Ujian')}
                  description={renderDefinitionHint(
                    'lms_gate_kartu_ujian_presensi',
                    'Wajibkan persentase kehadiran minimal kelas sebelum mahasiswa dapat mencetak kartu ujian.'
                  )}
                />
              )}
            />
          </div>

          <div className="p-4 bg-white rounded-xl border border-slate-200/80 shadow-xs space-y-4">
            <div className="flex items-center gap-2">
              <Save size={16} style={{ color: 'var(--module-primary)' }} />
              <h5 className="text-xs font-bold uppercase tracking-wider text-slate-700">Batas Data &amp; Berkas</h5>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <Controller
                name="lms_max_soal_import"
                control={form.control}
                render={({ field }) => (
                  <Input
                    label={renderDefinitionLabel('lms_max_soal_import', 'Maksimal Soal per Import')}
                    type="number"
                    min={1}
                    max={1000}
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    hint={renderDefinitionHint('lms_max_soal_import', 'Batas baris soal per import XLSX.')}
                    error={form.formState.errors.lms_max_soal_import?.message}
                  />
                )}
              />
              <Controller
                name="lms_upload_max_size_mb"
                control={form.control}
                render={({ field }) => (
                  <Input
                    label={renderDefinitionLabel('lms_upload_max_size_mb', 'Batas Ukuran Berkas Materi (MB)')}
                    type="number"
                    min={1}
                    max={200}
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    hint={renderDefinitionHint('lms_upload_max_size_mb', 'Berlaku untuk materi/tugas non-video.')}
                    error={form.formState.errors.lms_upload_max_size_mb?.message}
                  />
                )}
              />
              <Controller
                name="lms_video_max_size_mb"
                control={form.control}
                render={({ field }) => (
                  <Input
                    label={renderDefinitionLabel('lms_video_max_size_mb', 'Batas Ukuran Video (MB)')}
                    type="number"
                    min={1}
                    max={2048}
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    hint={renderDefinitionHint('lms_video_max_size_mb', 'Berlaku untuk materi bertipe video.')}
                    error={form.formState.errors.lms_video_max_size_mb?.message}
                  />
                )}
              />
            </div>
          </div>

          <div className="p-4 bg-white rounded-xl border border-slate-200/80 shadow-xs space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <Languages size={16} style={{ color: 'var(--module-primary)' }} />
                <h5 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Translasi Multi-Bahasa (ID / EN)
                </h5>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                icon={<Sparkles size={15} />}
                loading={isTesting}
                disabled={isTesting}
                onClick={handleTestTranslation}
              >
                Uji Koneksi Provider
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Controller
                name="lms_translation_enabled"
                control={form.control}
                render={({ field }) => (
                  <ToggleSwitch
                    checked={field.value}
                    onChange={field.onChange}
                    label={renderDefinitionLabel('lms_translation_enabled', 'Aktifkan Translasi Multi-Bahasa')}
                    description={renderDefinitionHint(
                      'lms_translation_enabled',
                      'Menampilkan pengalih bahasa ID/EN dan tombol terjemahan pada materi, tugas, serta forum.'
                    )}
                  />
                )}
              />
              <Controller
                name="lms_translation_cache_enabled"
                control={form.control}
                render={({ field }) => (
                  <ToggleSwitch
                    checked={field.value}
                    onChange={field.onChange}
                    label={renderDefinitionLabel('lms_translation_cache_enabled', 'Cache Database (lms_translations)')}
                    description={renderDefinitionHint(
                      'lms_translation_cache_enabled',
                      'Simpan terjemahan pada database agar reuse antar pengguna dan menghemat kuota provider.'
                    )}
                  />
                )}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Controller
                name="lms_translation_provider"
                control={form.control}
                render={({ field }) => (
                  <Select
                    label={renderDefinitionLabel('lms_translation_provider', 'Provider Translasi')}
                    value={field.value}
                    onChange={(val) => field.onChange(val)}
                    options={[
                      { value: 'google', label: 'Google Translate (Gratis / Cloud v2)' },
                      { value: 'gemini', label: 'Google Gemini (Kontekstual Akademik)' },
                      { value: 'deepl', label: 'DeepL API (Formal Akademik)' },
                      { value: 'libretranslate', label: 'LibreTranslate (Self-Hosted)' },
                    ]}
                  />
                )}
              />
              <Controller
                name="lms_translation_default_lang"
                control={form.control}
                render={({ field }) => (
                  <Select
                    label={renderDefinitionLabel('lms_translation_default_lang', 'Bahasa Default')}
                    value={field.value}
                    onChange={(val) => field.onChange(val)}
                    options={[
                      { value: 'id', label: 'Bahasa Indonesia (ID)' },
                      { value: 'en', label: 'English (EN)' },
                    ]}
                  />
                )}
              />
              <Controller
                name="lms_translation_mode_default"
                control={form.control}
                render={({ field }) => (
                  <Select
                    label={renderDefinitionLabel('lms_translation_mode_default', 'Gaya Bahasa Default')}
                    value={field.value}
                    onChange={(val) => field.onChange(val)}
                    options={[
                      { value: 'formal', label: 'Akademik Formal' },
                      { value: 'standard', label: 'Standar' },
                    ]}
                  />
                )}
              />
            </div>

            {activeProvider === 'gemini' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                <Controller
                  name="lms_translation_gemini_key"
                  control={form.control}
                  render={({ field }) => (
                    <Input
                      type="password"
                      label={renderDefinitionLabel('lms_translation_gemini_key', 'Gemini API Key')}
                      value={field.value}
                      onChange={field.onChange}
                      placeholder={
                        configuredSecrets.lms_translation_gemini_key_configured
                          ? 'Sudah dikonfigurasi (kosongkan jika tidak diubah)'
                          : 'AIza...'
                      }
                    />
                  )}
                />
                <Controller
                  name="lms_translation_gemini_model"
                  control={form.control}
                  render={({ field }) => (
                    <Input
                      label={renderDefinitionLabel('lms_translation_gemini_model', 'Gemini Model')}
                      value={field.value}
                      onChange={field.onChange}
                      placeholder="gemini-2.5-flash"
                    />
                  )}
                />
              </div>
            )}

            {activeProvider === 'deepl' && (
              <div className="pt-2 border-t border-slate-100">
                <Controller
                  name="lms_translation_deepl_key"
                  control={form.control}
                  render={({ field }) => (
                    <Input
                      type="password"
                      label={renderDefinitionLabel('lms_translation_deepl_key', 'DeepL API Key')}
                      value={field.value}
                      onChange={field.onChange}
                      placeholder={
                        configuredSecrets.lms_translation_deepl_key_configured
                          ? 'Sudah dikonfigurasi (kosongkan jika tidak diubah)'
                          : 'xxxx-xxxx:fx'
                      }
                    />
                  )}
                />
              </div>
            )}

            {activeProvider === 'google' && (
              <div className="pt-2 border-t border-slate-100">
                <Controller
                  name="lms_translation_google_key"
                  control={form.control}
                  render={({ field }) => (
                    <Input
                      type="password"
                      label={renderDefinitionLabel('lms_translation_google_key', 'Google Cloud API Key (Opsional)')}
                      value={field.value}
                      onChange={field.onChange}
                      hint="Kosongkan untuk memakai endpoint Google Translate standar tanpa API key."
                    />
                  )}
                />
              </div>
            )}

            {activeProvider === 'libretranslate' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                <Controller
                  name="lms_translation_libretranslate_url"
                  control={form.control}
                  render={({ field }) => (
                    <Input
                      label={renderDefinitionLabel('lms_translation_libretranslate_url', 'URL Server LibreTranslate')}
                      value={field.value}
                      onChange={field.onChange}
                      placeholder="http://localhost:5000"
                    />
                  )}
                />
                <Controller
                  name="lms_translation_libretranslate_key"
                  control={form.control}
                  render={({ field }) => (
                    <Input
                      type="password"
                      label={renderDefinitionLabel('lms_translation_libretranslate_key', 'LibreTranslate API Key (Opsional)')}
                      value={field.value}
                      onChange={field.onChange}
                    />
                  )}
                />
              </div>
            )}
          </div>

          <div className="flex items-start gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 text-2xs text-slate-600">
            <Info size={16} className="shrink-0 mt-0.5 text-slate-400" />
            <span>
              Perubahan langsung berlaku setelah disimpan. Menonaktifkan fitur presensi menyembunyikan presensi untuk
              dosen &amp; mahasiswa, namun admin tetap dapat membuka panel integrasi untuk keperluan dukungan.
            </span>
          </div>

          <div className="flex justify-end">
            <Button
              type="submit"
              loading={form.formState.isSubmitting}
              disabled={form.formState.isSubmitting}
              icon={<Save size={16} />}
            >
              Simpan Pengaturan
            </Button>
          </div>
        </form>
      )}
    </>
  );
}
