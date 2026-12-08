'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { PageHeader } from '@/components/layout/PageHeader';
import { AsyncSelect } from '@/components/ui/AsyncSelect';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Checkbox } from '@/components/ui/Checkbox';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import CbtBatchPicker from '@/components/spmb/cbt/CbtBatchPicker';
import { getApiErrorMessage } from '@/lib/utils';
import { SPMB_STATUS } from '@/lib/spmb/registration-options';
import { spmbService } from '@/services/spmb.service';
import { spmbCbtService } from '@/services/spmbCbt.service';
import {
  CBT_MODE_PESERTA_OPTIONS,
  CBT_MODE_PESERTA_VALUES,
  CBT_STATUS_UJIAN_OPTIONS,
  CBT_STATUS_UJIAN_VALUES,
  type SpmbCbtUjian,
} from '@/types/spmb-cbt.types';
import { ArrowLeft, Save } from 'lucide-react';
import toast from 'react-hot-toast';

const ujianSchema = z.object({
  kode_ujian: z.string().trim().max(60, 'Maksimal 60 karakter.').optional().default(''),
  judul: z.string().trim().min(1, 'Judul ujian CBT wajib diisi.').max(255, 'Maksimal 255 karakter.'),
  deskripsi: z.string().optional().default(''),
  gelombang_id: z.string().optional().default(''),
  jalur_masuk_id: z.string().optional().default(''),
  program_studi_id: z.string().optional().default(''),
  tahun_akademik_id: z.string().optional().default(''),
  dibuka_at: z.string().optional().default(''),
  ditutup_at: z.string().optional().default(''),
  durasi_menit: z.coerce.number().int().min(5, 'Minimal 5 menit.').max(600, 'Maksimal 600 menit.'),
  maks_percobaan: z.coerce.number().int().min(1, 'Minimal 1x.').max(10, 'Maksimal 10x.'),
  mode_peserta: z.enum(CBT_MODE_PESERTA_VALUES),
  syarat_status_pendaftaran: z.string().optional().default(''),
  nilai_ambang_lulus: z.string().optional().default(''),
  nilai_ambang_beasiswa: z.string().optional().default(''),
  status: z.enum(CBT_STATUS_UJIAN_VALUES),
  acak_soal: z.boolean().default(true),
  acak_opsi: z.boolean().default(true),
  tampilkan_hasil_ke_peserta: z.boolean().default(false),
  wajib_lunas_pendaftaran: z.boolean().default(false),
});

type UjianFormInput = z.input<typeof ujianSchema>;
type UjianFormValues = z.output<typeof ujianSchema>;

const SYARAT_STATUS_OPTIONS = [
  { value: '', label: 'Semua Status Pendaftaran' },
  { value: 'submitted', label: 'Minimal Sudah Submit (Submitted)' },
  { value: 'verified', label: 'Sudah Terverifikasi (Verified)' },
  { value: 'lulus_administrasi', label: 'Lulus Administrasi' },
  { value: SPMB_STATUS.MAHASISWA_BARU, label: 'Sudah Mahasiswa Baru' },
];

function extractVal(val: unknown): string {
  if (val === null || val === undefined || val === '') return '';
  if (typeof val === 'object' && val !== null && 'value' in (val as Record<string, unknown>)) {
    const v = (val as { value: unknown }).value;
    return v === null || v === undefined ? '' : String(v);
  }
  return String(val);
}

function toDatetimeLocal(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function CbtPeriodeForm({ ujianId }: { ujianId?: number }) {
  const router = useRouter();
  const isEdit = Boolean(ujianId);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);

  const [batchIds, setBatchIds] = useState<number[]>([]);
  const [batchChanged, setBatchChanged] = useState(false);

  const form = useForm<UjianFormInput, unknown, UjianFormValues>({
    resolver: zodResolver(ujianSchema),
    defaultValues: {
      kode_ujian: '',
      judul: '',
      deskripsi: '',
      gelombang_id: '',
      jalur_masuk_id: '',
      program_studi_id: '',
      tahun_akademik_id: '',
      dibuka_at: '',
      ditutup_at: '',
      durasi_menit: 60,
      maks_percobaan: 1,
      mode_peserta: 'semua_pendaftar',
      syarat_status_pendaftaran: '',
      nilai_ambang_lulus: '',
      nilai_ambang_beasiswa: '',
      status: 'draft',
      acak_soal: true,
      acak_opsi: true,
      tampilkan_hasil_ke_peserta: false,
      wajib_lunas_pendaftaran: false,
    },
  });

  useEffect(() => {
    if (!ujianId) return;
    let active = true;
    (async () => {
      try {
        setLoading(true);
        const res = await spmbCbtService.getUjianDetail(ujianId);
        const u: SpmbCbtUjian | undefined = res?.data;
        if (u && active) {
          form.reset({
            kode_ujian: u.kode_ujian || '',
            judul: u.judul,
            deskripsi: u.deskripsi || '',
            gelombang_id: u.gelombang_id ? String(u.gelombang_id) : '',
            jalur_masuk_id: u.jalur_masuk_id ? String(u.jalur_masuk_id) : '',
            program_studi_id: u.program_studi_id ? String(u.program_studi_id) : '',
            tahun_akademik_id: u.tahun_akademik_id ? String(u.tahun_akademik_id) : '',
            dibuka_at: toDatetimeLocal(u.dibuka_at),
            ditutup_at: toDatetimeLocal(u.ditutup_at),
            durasi_menit: u.durasi_menit,
            maks_percobaan: u.maks_percobaan,
            mode_peserta: u.mode_peserta,
            syarat_status_pendaftaran: u.syarat_status_pendaftaran || '',
            nilai_ambang_lulus:
              u.nilai_ambang_lulus !== null && u.nilai_ambang_lulus !== undefined
                ? String(u.nilai_ambang_lulus)
                : '',
            nilai_ambang_beasiswa:
              u.nilai_ambang_beasiswa !== null && u.nilai_ambang_beasiswa !== undefined
                ? String(u.nilai_ambang_beasiswa)
                : '',
            status: u.status,
            acak_soal: u.acak_soal,
            acak_opsi: u.acak_opsi,
            tampilkan_hasil_ke_peserta: u.tampilkan_hasil_ke_peserta,
            wajib_lunas_pendaftaran: u.wajib_lunas_pendaftaran,
          });
        }
        if (u && active) setBatchIds((u.batches || []).map((b) => b.id));
      } catch (err) {
        toast.error(getApiErrorMessage(err, 'Gagal memuat detail periode ujian CBT.'));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [ujianId, form]);

  const loadGelombangOptions = useCallback(async (q: string) => {
    const res = await spmbService.getGelombang({ nama: q, per_page: 30 });
    const rows = Array.isArray(res?.data) ? res.data : [];
    return rows.map((r: { id: number; nama: string }) => ({ value: String(r.id), label: r.nama }));
  }, []);

  const loadJalurOptions = useCallback(async (q: string) => {
    const res = await spmbService.getJalurMasuk({ name: q, limit: 30 });
    const rows = Array.isArray(res?.data) ? res.data : [];
    return rows.map((r: { id: number; kode?: string; nama: string }) => ({
      value: String(r.id),
      label: r.kode ? `${r.kode} — ${r.nama}` : r.nama,
    }));
  }, []);

  const loadProdiOptions = useCallback(async (q: string) => {
    const res = await spmbService.getProgramStudi({ search: q, limit: 30 });
    const rows = Array.isArray(res?.data) ? res.data : [];
    return rows.map((r: { id: number; kode_prodi?: string; nama: string }) => ({
      value: String(r.id),
      label: r.kode_prodi ? `${r.kode_prodi} — ${r.nama}` : r.nama,
    }));
  }, []);

  const loadTahunAkademikOptions = useCallback(async () => {
    const res = await spmbService.getTahunAkademikList();
    const rows = Array.isArray(res?.data) ? res.data : [];
    return rows.map((r: { id: number; kode?: string; nama: string }) => ({
      value: String(r.id),
      label: r.kode ? `${r.kode} — ${r.nama}` : r.nama,
    }));
  }, []);

  const onSave = async (values: UjianFormValues) => {
    try {
      setSaving(true);
      const payload = {
        kode_ujian: values.kode_ujian || null,
        judul: values.judul,
        deskripsi: values.deskripsi || null,
        gelombang_id: values.gelombang_id ? Number(values.gelombang_id) : null,
        jalur_masuk_id: values.jalur_masuk_id ? Number(values.jalur_masuk_id) : null,
        program_studi_id: values.program_studi_id ? Number(values.program_studi_id) : null,
        tahun_akademik_id: values.tahun_akademik_id ? Number(values.tahun_akademik_id) : null,
        dibuka_at: values.dibuka_at ? new Date(values.dibuka_at).toISOString() : null,
        ditutup_at: values.ditutup_at ? new Date(values.ditutup_at).toISOString() : null,
        durasi_menit: Number(values.durasi_menit),
        maks_percobaan: Number(values.maks_percobaan),
        mode_peserta: values.mode_peserta,
        syarat_status_pendaftaran: values.syarat_status_pendaftaran || null,
        nilai_ambang_lulus: values.nilai_ambang_lulus !== '' ? Number(values.nilai_ambang_lulus) : null,
        nilai_ambang_beasiswa:
          values.nilai_ambang_beasiswa !== '' ? Number(values.nilai_ambang_beasiswa) : null,
        status: values.status,
        acak_soal: values.acak_soal,
        acak_opsi: values.acak_opsi,
        tampilkan_hasil_ke_peserta: values.tampilkan_hasil_ke_peserta,
        wajib_lunas_pendaftaran: values.wajib_lunas_pendaftaran,
      };

      if (ujianId) {
        await spmbCbtService.updateUjian(ujianId, payload);
        // Hanya dikirim bila diubah, agar periode lama tanpa batch tidak kehilangan soalnya.
        if (batchChanged) await spmbCbtService.setUjianBatch(ujianId, batchIds);
        toast.success('Periode ujian CBT berhasil diperbarui.');
        router.push('/spmb/cbt/kelola');
      } else {
        const res = await spmbCbtService.createUjian(payload);
        const createdId = res?.data?.id;
        if (createdId && batchIds.length > 0) {
          await spmbCbtService.setUjianBatch(createdId, batchIds);
        }
        toast.success('Periode ujian CBT berhasil dibuat.');
        if (createdId && values.mode_peserta === 'terpilih') {
          router.push(`/spmb/cbt/kelola/${createdId}`);
        } else {
          router.push('/spmb/cbt/kelola');
        }
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal menyimpan periode ujian CBT.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={isEdit ? 'Edit Periode Ujian CBT' : 'Buat Periode Ujian CBT'}
        description="Atur jadwal, target gelombang/jalur/prodi, ambang kelayakan beasiswa, serta pilih batch soal yang dipakai."
        backUrl="/spmb/cbt/kelola"
        breadcrumbs={[
          { label: 'SPMB', href: '/spmb' },
          { label: 'Manajemen CBT', href: '/spmb/cbt/kelola' },
          { label: isEdit ? 'Edit Periode' : 'Buat Periode' },
        ]}
      />

      <Card className="p-6">
        {loading ? (
          <div className="py-12 text-center text-sm text-slate-500">
            Memuat data periode ujian CBT...
          </div>
        ) : (
          <form onSubmit={form.handleSubmit(onSave)} className="space-y-6">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              <div className="lg:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Judul Periode Ujian CBT <span className="text-rose-500">*</span>
                </label>
                <Input
                  {...form.register('judul')}
                  placeholder="Misal: CBT Seleksi Gelombang 1 — TA 2026/2027"
                  error={form.formState.errors.judul?.message}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Kode Ujian (Opsional)
                </label>
                <Input
                  {...form.register('kode_ujian')}
                  placeholder="Otomatis jika dikosongkan"
                  error={form.formState.errors.kode_ujian?.message}
                />
              </div>

              <div className="col-span-full">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Deskripsi / Petunjuk Peserta
                </label>
                <Textarea
                  rows={2}
                  {...form.register('deskripsi')}
                  placeholder="Instruksi pengerjaan ujian CBT untuk calon mahasiswa..."
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Gelombang Pendaftaran (Kosong = Semua)
                </label>
                <Controller
                  name="gelombang_id"
                  control={form.control}
                  render={({ field }) => (
                    <AsyncSelect
                      value={field.value}
                      onChange={(v) => field.onChange(extractVal(v))}
                      loadOptions={loadGelombangOptions}
                      placeholder="Semua gelombang..."
                      isClearable
                    />
                  )}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Jalur Masuk (Kosong = Semua)
                </label>
                <Controller
                  name="jalur_masuk_id"
                  control={form.control}
                  render={({ field }) => (
                    <AsyncSelect
                      value={field.value}
                      onChange={(v) => field.onChange(extractVal(v))}
                      loadOptions={loadJalurOptions}
                      placeholder="Semua jalur masuk..."
                      isClearable
                    />
                  )}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Program Studi (Kosong = Semua)
                </label>
                <Controller
                  name="program_studi_id"
                  control={form.control}
                  render={({ field }) => (
                    <AsyncSelect
                      value={field.value}
                      onChange={(v) => field.onChange(extractVal(v))}
                      loadOptions={loadProdiOptions}
                      placeholder="Semua program studi..."
                      isClearable
                    />
                  )}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Tahun Akademik (Opsional)
                </label>
                <Controller
                  name="tahun_akademik_id"
                  control={form.control}
                  render={({ field }) => (
                    <AsyncSelect
                      value={field.value}
                      onChange={(v) => field.onChange(extractVal(v))}
                      loadOptions={loadTahunAkademikOptions}
                      placeholder="Pilih tahun akademik..."
                      isClearable
                    />
                  )}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Jadwal Buka
                </label>
                <Input type="datetime-local" {...form.register('dibuka_at')} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Jadwal Tutup
                </label>
                <Input
                  type="datetime-local"
                  {...form.register('ditutup_at')}
                  error={form.formState.errors.ditutup_at?.message}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Durasi (Menit) <span className="text-rose-500">*</span>
                </label>
                <Input
                  type="number"
                  min={5}
                  max={600}
                  {...form.register('durasi_menit')}
                  error={form.formState.errors.durasi_menit?.message}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Maks Percobaan
                </label>
                <Input
                  type="number"
                  min={1}
                  max={10}
                  {...form.register('maks_percobaan')}
                  error={form.formState.errors.maks_percobaan?.message}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Status Ujian
                </label>
                <Controller
                  name="status"
                  control={form.control}
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onChange={(v) => field.onChange(extractVal(v))}
                      options={CBT_STATUS_UJIAN_OPTIONS}
                    />
                  )}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Mode Target Peserta
                </label>
                <Controller
                  name="mode_peserta"
                  control={form.control}
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onChange={(v) => field.onChange(extractVal(v))}
                      options={CBT_MODE_PESERTA_OPTIONS}
                    />
                  )}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Syarat Status Pendaftaran
                </label>
                <Controller
                  name="syarat_status_pendaftaran"
                  control={form.control}
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onChange={(v) => field.onChange(extractVal(v))}
                      options={SYARAT_STATUS_OPTIONS}
                    />
                  )}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Ambang Nilai Standar Lulus (0–100)
                </label>
                <Input
                  type="number"
                  step="0.01"
                  min={0}
                  max={100}
                  placeholder="Misal: 65"
                  {...form.register('nilai_ambang_lulus')}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Ambang Nilai Layak Beasiswa (0–100)
                </label>
                <Input
                  type="number"
                  step="0.01"
                  min={0}
                  max={100}
                  placeholder="Misal: 85"
                  {...form.register('nilai_ambang_beasiswa')}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 md:grid-cols-2">
              <Controller
                name="acak_soal"
                control={form.control}
                render={({ field }) => (
                  <Checkbox
                    label="Acak urutan soal untuk setiap peserta"
                    checked={field.value}
                    onChange={(e) => field.onChange(e.target.checked)}
                  />
                )}
              />
              <Controller
                name="acak_opsi"
                control={form.control}
                render={({ field }) => (
                  <Checkbox
                    label="Acak opsi pilihan ganda"
                    checked={field.value}
                    onChange={(e) => field.onChange(e.target.checked)}
                  />
                )}
              />
              <Controller
                name="tampilkan_hasil_ke_peserta"
                control={form.control}
                render={({ field }) => (
                  <Checkbox
                    label="Tampilkan skor & rekomendasi ke peserta setelah submit"
                    checked={field.value}
                    onChange={(e) => field.onChange(e.target.checked)}
                  />
                )}
              />
              <Controller
                name="wajib_lunas_pendaftaran"
                control={form.control}
                render={({ field }) => (
                  <Checkbox
                    label="Wajib lunas biaya pendaftaran untuk ikut ujian"
                    checked={field.value}
                    onChange={(e) => field.onChange(e.target.checked)}
                  />
                )}
              />
            </div>

            <CbtBatchPicker
              value={batchIds}
              onChange={(ids) => {
                setBatchIds(ids);
                setBatchChanged(true);
              }}
            />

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
                {saving ? 'Menyimpan...' : isEdit ? 'Simpan Perubahan' : 'Simpan Periode'}
              </Button>
            </div>
          </form>
        )}
      </Card>
    </div>
  );
}
