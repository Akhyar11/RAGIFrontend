'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { PageHeader } from '@/components/layout/PageHeader';
import { AsyncSelect } from '@/components/ui/AsyncSelect';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Checkbox } from '@/components/ui/Checkbox';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { getApiErrorMessage } from '@/lib/utils';
import { SPMB_STATUS } from '@/lib/spmb/registration-options';
import { spmbService } from '@/services/spmb.service';
import { spmbCbtService } from '@/services/spmbCbt.service';
import {
  CBT_MODE_PESERTA_OPTIONS,
  CBT_MODE_PESERTA_VALUES,
  CBT_STATUS_UJIAN_OPTIONS,
  CBT_STATUS_UJIAN_VALUES,
  CBT_TINGKAT_LABEL,
  CBT_TIPE_SOAL_LABEL,
  type SpmbCbtSoal,
  type SpmbCbtUjian,
} from '@/types/spmb-cbt.types';
import { ArrowLeft, CheckSquare, ListChecks, Save, Search, Square } from 'lucide-react';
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

interface SelectedSoalDraft {
  cbt_soal_id: number;
  urutan: number;
  bobot_override: string;
  is_active: boolean;
}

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

  // Checklist Bank Soal untuk periode ini
  const [bankSoal, setBankSoal] = useState<SpmbCbtSoal[]>([]);
  const [soalLoading, setSoalLoading] = useState(true);
  const [soalSearch, setSoalSearch] = useState('');
  const [kategoriFilter, setKategoriFilter] = useState('');
  const [selectedMap, setSelectedMap] = useState<Record<number, SelectedSoalDraft>>({});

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
        const [res, mappedRes] = await Promise.all([
          spmbCbtService.getUjianDetail(ujianId),
          spmbCbtService.getUjianSoal(ujianId),
        ]);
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
        const mappedRows = Array.isArray(mappedRes?.data) ? mappedRes.data : [];
        if (active) {
          const nextMap: Record<number, SelectedSoalDraft> = {};
          mappedRows.forEach((row, index) => {
            nextMap[row.cbt_soal_id] = {
              cbt_soal_id: row.cbt_soal_id,
              urutan: row.urutan || index + 1,
              bobot_override:
                row.bobot_override !== null && row.bobot_override !== undefined
                  ? String(row.bobot_override)
                  : '',
              is_active: row.is_active ?? true,
            };
          });
          setSelectedMap(nextMap);
        }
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

  const loadBankSoalPool = useCallback(async () => {
    try {
      setSoalLoading(true);
      const res = await spmbCbtService.getSoalList({
        per_page: 100,
        search: soalSearch || undefined,
        kategori_id: kategoriFilter || undefined,
        is_active: 'true',
      });
      setBankSoal(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat daftar Bank Soal CBT.'));
    } finally {
      setSoalLoading(false);
    }
  }, [soalSearch, kategoriFilter]);

  useEffect(() => {
    void Promise.resolve().then(loadBankSoalPool);
  }, [loadBankSoalPool]);

  const loadKategoriOptions = useCallback(async (q: string) => {
    const res = await spmbCbtService.getKategoriList({ search: q, per_page: 50 });
    const rows = Array.isArray(res?.data) ? res.data : [];
    return rows.map((k) => ({
      value: String(k.id),
      label: k.kode ? `${k.kode} — ${k.nama}` : k.nama,
    }));
  }, []);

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

  const toggleSelectSoal = (soal: SpmbCbtSoal, checked: boolean) => {
    setSelectedMap((prev) => {
      const next = { ...prev };
      if (!checked) {
        delete next[soal.id];
      } else {
        const maxUrutan = Object.values(next).reduce((m, x) => Math.max(m, x.urutan), 0);
        next[soal.id] = {
          cbt_soal_id: soal.id,
          urutan: maxUrutan + 1,
          bobot_override: '',
          is_active: true,
        };
      }
      return next;
    });
  };

  const selectAllVisible = () => {
    setSelectedMap((prev) => {
      const next = { ...prev };
      let maxUrutan = Object.values(next).reduce((m, x) => Math.max(m, x.urutan), 0);
      bankSoal.forEach((soal) => {
        if (!next[soal.id]) {
          maxUrutan += 1;
          next[soal.id] = {
            cbt_soal_id: soal.id,
            urutan: maxUrutan,
            bobot_override: '',
            is_active: true,
          };
        }
      });
      return next;
    });
  };

  const clearAllSelected = () => {
    setSelectedMap({});
  };

  const selectedCount = useMemo(() => Object.keys(selectedMap).length, [selectedMap]);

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

      const syncItems = Object.values(selectedMap)
        .sort((a, b) => a.urutan - b.urutan)
        .map((item) => ({
          cbt_soal_id: item.cbt_soal_id,
          urutan: Number(item.urutan) || 1,
          bobot_override:
            item.bobot_override !== '' && !Number.isNaN(Number(item.bobot_override))
              ? Number(item.bobot_override)
              : null,
          is_active: item.is_active,
        }));

      if (ujianId) {
        await spmbCbtService.updateUjian(ujianId, payload);
        await spmbCbtService.syncUjianSoal(ujianId, { items: syncItems });
        toast.success('Periode ujian CBT & daftar soal berhasil diperbarui.');
        router.push('/spmb/cbt/kelola');
      } else {
        const res = await spmbCbtService.createUjian(payload);
        const createdId = res?.data?.id;
        if (createdId && syncItems.length > 0) {
          await spmbCbtService.syncUjianSoal(createdId, { items: syncItems });
        }
        toast.success(
          syncItems.length > 0
            ? `Periode ujian CBT berhasil dibuat dengan ${syncItems.length} soal aktif.`
            : 'Periode ujian CBT berhasil dibuat.'
        );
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
        description="Atur jadwal, target gelombang/jalur/prodi, ambang kelayakan beasiswa, serta pilih soal yang akan ditampilkan."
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

            {/* Checklist Soal yang Ditampilkan pada Periode Ini */}
            <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ListChecks className="h-4 w-4 text-slate-700" />
                  <h3 className="text-sm font-bold text-slate-900">
                    Pilih Soal yang Ditampilkan pada Periode Ini
                  </h3>
                  <Badge variant={selectedCount > 0 ? 'green' : 'gray'}>
                    {selectedCount} soal dipilih
                  </Badge>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={selectAllVisible}
                    disabled={soalLoading || bankSoal.length === 0}
                  >
                    <CheckSquare className="mr-1.5 h-3.5 w-3.5" />
                    Pilih Semua Terfilter
                  </Button>
                  {selectedCount > 0 && (
                    <Button type="button" size="sm" variant="outline" onClick={clearAllSelected}>
                      <Square className="mr-1.5 h-3.5 w-3.5" />
                      Kosongkan
                    </Button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="relative min-w-[220px] flex-1 max-w-sm">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <Input
                    value={soalSearch}
                    onChange={(e) => setSoalSearch(e.target.value)}
                    placeholder="Cari pertanyaan di Bank Soal..."
                    className="pl-9"
                  />
                </div>
                <div className="w-64">
                  <AsyncSelect
                    value={kategoriFilter}
                    onChange={(v) => setKategoriFilter(extractVal(v))}
                    loadOptions={loadKategoriOptions}
                    placeholder="Filter kategori soal..."
                    isClearable
                  />
                </div>
              </div>

              <div className="max-h-80 overflow-y-auto rounded-lg border border-slate-200">
                {soalLoading ? (
                  <div className="p-6 text-center text-xs text-slate-500">
                    Memuat daftar soal dari Bank Soal...
                  </div>
                ) : bankSoal.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">
                    Belum ada soal aktif yang cocok. Tambahkan soal di tab Bank Soal & Kategori.
                  </div>
                ) : (
                  <table className="min-w-full divide-y divide-slate-200 text-xs">
                    <thead className="sticky top-0 bg-slate-50 text-left font-semibold uppercase tracking-wide text-slate-600">
                      <tr>
                        <th className="w-12 px-3 py-2.5">Pakai</th>
                        <th className="px-3 py-2.5">Pertanyaan & Kategori</th>
                        <th className="px-3 py-2.5">Tipe / Kesulitan</th>
                        <th className="w-24 px-3 py-2.5">Urutan</th>
                        <th className="w-28 px-3 py-2.5">Bobot</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white">
                      {bankSoal.map((soal) => {
                        const sel = selectedMap[soal.id];
                        const checked = Boolean(sel);
                        return (
                          <tr key={soal.id} className={checked ? 'bg-slate-50/80' : undefined}>
                            <td className="px-3 py-2.5">
                              <Checkbox
                                checked={checked}
                                onChange={(e) => toggleSelectSoal(soal, e.target.checked)}
                              />
                            </td>
                            <td className="px-3 py-2.5">
                              <div className="line-clamp-2 font-medium text-slate-900">
                                {soal.pertanyaan}
                              </div>
                              <div className="text-slate-500">
                                {soal.kategori?.nama || 'Umum'} • Bobot default {soal.bobot}
                              </div>
                            </td>
                            <td className="px-3 py-2.5 text-slate-600">
                              <div>{CBT_TIPE_SOAL_LABEL[soal.tipe_soal] || soal.tipe_soal}</div>
                              <div className="text-slate-400">
                                {CBT_TINGKAT_LABEL[soal.tingkat_kesulitan] ||
                                  soal.tingkat_kesulitan}
                              </div>
                            </td>
                            <td className="px-3 py-2.5">
                              {checked ? (
                                <Input
                                  type="number"
                                  min={1}
                                  value={sel.urutan}
                                  onChange={(e) =>
                                    setSelectedMap((prev) => ({
                                      ...prev,
                                      [soal.id]: {
                                        ...prev[soal.id],
                                        urutan: Number(e.target.value) || 1,
                                      },
                                    }))
                                  }
                                />
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>
                            <td className="px-3 py-2.5">
                              {checked ? (
                                <Input
                                  type="number"
                                  step="0.01"
                                  min={0}
                                  max={100}
                                  placeholder={String(soal.bobot)}
                                  value={sel.bobot_override}
                                  onChange={(e) =>
                                    setSelectedMap((prev) => ({
                                      ...prev,
                                      [soal.id]: {
                                        ...prev[soal.id],
                                        bobot_override: e.target.value,
                                      },
                                    }))
                                  }
                                />
                              ) : (
                                <span className="text-slate-400">{soal.bobot}</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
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
                {saving
                  ? 'Menyimpan...'
                  : isEdit
                    ? 'Simpan Perubahan'
                    : `Simpan Periode${selectedCount > 0 ? ` (${selectedCount} Soal)` : ''}`}
              </Button>
            </div>
          </form>
        )}
      </Card>
    </div>
  );
}
