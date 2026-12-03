'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import {
  Save,
  ExternalLink,
  Award,
  FileCheck,
  GraduationCap,
} from 'lucide-react';
import toast from 'react-hot-toast';

import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { AsyncSelect } from '@/components/ui/AsyncSelect';
import { simpegKompetensiService } from '@/services/simpeg.kompetensi.service';
import { simpegService } from '@/services/simpeg.service';
import { useAuth } from '@/hooks/useAuth';
import { getApiErrorMessage } from '@/lib/utils';
import type {
  KompetensiMasters,
  SertifikasiDosen,
  RiwayatTes,
  RiwayatPelatihan,
} from '@/types/simpeg.kompetensi.types';
import type { Pegawai } from '@/types/simpeg.types';

export type KompetensiTabType = 'sertifikasi' | 'tes' | 'pelatihan';

interface OptionType {
  value: string;
  label: string;
}

const terbitMasaBerlakuFields = {
  tanggal_terbit: z.string().min(1, 'Tanggal terbit wajib diisi'),
  masa_berlaku: z.string().min(1, 'Masa berlaku hingga wajib diisi'),
};

const hasValidMasaBerlaku = (data: { tanggal_terbit: string; masa_berlaku: string }) => {
  if (!data.tanggal_terbit || !data.masa_berlaku) return true;
  return new Date(data.masa_berlaku) >= new Date(data.tanggal_terbit);
};

const masaBerlakuRefineError = {
  message: 'Masa berlaku hingga harus sama dengan atau setelah tanggal terbit',
  path: ['masa_berlaku'],
};

const sertifikasiSchema = z
  .object({
    pegawai_id: z.string().min(1, 'Pegawai wajib dipilih'),
    jenis_sertifikasi_id: z.string().min(1, 'Jenis sertifikasi wajib dipilih'),
    nama_sertifikat: z.string().min(3, 'Nama sertifikat minimal 3 karakter'),
    bidang_studi: z.string().min(2, 'Bidang studi wajib diisi'),
    nomor_registrasi: z.string().optional(),
    nomor_sk: z.string().optional(),
    tahun_sertifikasi: z
      .string()
      .min(1, 'Tahun sertifikasi wajib diisi')
      .regex(/^\d{4}$/, 'Tahun sertifikasi harus berupa 4 digit angka (contoh: 2024)'),
    ...terbitMasaBerlakuFields,
    penyelenggara: z.string().min(2, 'Penyelenggara wajib diisi'),
    tautan: z.string().url('URL tidak valid').optional().or(z.literal('')),
  })
  .refine(hasValidMasaBerlaku, masaBerlakuRefineError);

const tesSchema = z
  .object({
    pegawai_id: z.string().min(1, 'Pegawai wajib dipilih'),
    jenis_tes_id: z.string().min(1, 'Jenis tes wajib dipilih'),
    nama_tes: z.string().min(2, 'Nama tes wajib diisi'),
    penyelenggara: z.string().min(2, 'Penyelenggara tes wajib diisi'),
    tahun: z
      .string()
      .min(1, 'Tahun tes wajib diisi')
      .regex(/^\d{4}$/, 'Tahun tes harus berupa 4 digit angka (contoh: 2024)'),
    skor: z
      .string()
      .min(1, 'Skor wajib diisi')
      .regex(/^\d+(\.\d+)?$/, 'Skor harus berupa angka (contoh: 550 atau 85.5)'),
    ...terbitMasaBerlakuFields,
    tautan: z.string().url('URL tidak valid').optional().or(z.literal('')),
  })
  .refine(hasValidMasaBerlaku, masaBerlakuRefineError);

const pelatihanSchema = z
  .object({
    pegawai_id: z.string().min(1, 'Pegawai wajib dipilih'),
    nama_kegiatan: z.string().min(3, 'Nama kegiatan minimal 3 karakter'),
    jenis_pelatihan_id: z.string().optional(),
    peran_id: z.string().min(1, 'Peran wajib dipilih'),
    tingkat_id: z.string().optional(),
    tanggal_mulai: z.string().min(1, 'Tanggal mulai wajib diisi'),
    tanggal_selesai: z.string().optional(),
    ...terbitMasaBerlakuFields,
    jumlah_jam: z
      .string()
      .optional()
      .refine((val) => !val || /^\d+$/.test(val), 'Jumlah jam harus berupa angka bulat positif (contoh: 32)'),
    penyelenggara: z.string().min(2, 'Penyelenggara wajib diisi'),
    tempat: z.string().optional(),
    nomor_sertifikat: z.string().optional(),
    tautan: z.string().url('URL tidak valid').optional().or(z.literal('')),
  })
  .refine(hasValidMasaBerlaku, masaBerlakuRefineError)
  .refine(
    (data) => {
      if (!data.tanggal_mulai || !data.tanggal_selesai) return true;
      return new Date(data.tanggal_selesai) >= new Date(data.tanggal_mulai);
    },
    {
      message: 'Tanggal selesai harus sama dengan atau setelah tanggal mulai',
      path: ['tanggal_selesai'],
    }
  );

interface KompetensiFormViewProps {
  tab: KompetensiTabType;
  mode: 'create' | 'edit';
  initialData?: SertifikasiDosen | RiwayatTes | RiwayatPelatihan | null;
}

export function KompetensiFormView({ tab, mode, initialData }: KompetensiFormViewProps) {
  const router = useRouter();
  const isEdit = mode === 'edit' && Boolean(initialData?.id);
  const { isAdmin, hasPermission } = useAuth();
  const isManager = isAdmin || hasPermission('simpeg.kompetensi.manage');

  const [masters, setMasters] = useState<KompetensiMasters | null>(null);
  const [myPegawai, setMyPegawai] = useState<Pegawai | null>(null);
  const [selectedPegawaiOption, setSelectedPegawaiOption] = useState<OptionType | null>(null);
  const [fileUpload, setFileUpload] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const formSertifikasi = useForm<z.infer<typeof sertifikasiSchema>>({
    resolver: zodResolver(sertifikasiSchema),
    defaultValues: {
      pegawai_id: '',
      jenis_sertifikasi_id: '',
      nama_sertifikat: '',
      bidang_studi: '',
      nomor_registrasi: '',
      nomor_sk: '',
      tahun_sertifikasi: new Date().getFullYear().toString(),
      tanggal_terbit: '',
      masa_berlaku: '',
      penyelenggara: '',
      tautan: '',
    },
  });

  const formTes = useForm<z.infer<typeof tesSchema>>({
    resolver: zodResolver(tesSchema),
    defaultValues: {
      pegawai_id: '',
      jenis_tes_id: '',
      nama_tes: '',
      penyelenggara: '',
      tahun: new Date().getFullYear().toString(),
      skor: '',
      tanggal_terbit: '',
      masa_berlaku: '',
      tautan: '',
    },
  });

  const formPelatihan = useForm<z.infer<typeof pelatihanSchema>>({
    resolver: zodResolver(pelatihanSchema),
    defaultValues: {
      pegawai_id: '',
      nama_kegiatan: '',
      jenis_pelatihan_id: '',
      peran_id: '',
      tingkat_id: '',
      tanggal_mulai: '',
      tanggal_selesai: '',
      tanggal_terbit: '',
      masa_berlaku: '',
      jumlah_jam: '',
      penyelenggara: '',
      tempat: '',
      nomor_sertifikat: '',
      tautan: '',
    },
  });

  // Load master dropdowns (already ordered by `urutan` on Backend) & logged-in pegawai
  useEffect(() => {
    const loadInitial = async () => {
      try {
        const [resMasters, resMe] = await Promise.all([
          simpegKompetensiService.getMasters(),
          simpegService.getPegawaiMe().catch(() => ({ data: null })),
        ]);

        if (resMasters.data) {
          setMasters(resMasters.data);
          if (!isEdit) {
            if (resMasters.data.jenis_sertifikasi.length > 0 && !formSertifikasi.getValues('jenis_sertifikasi_id')) {
              formSertifikasi.setValue('jenis_sertifikasi_id', String(resMasters.data.jenis_sertifikasi[0].id));
            }
            if (resMasters.data.jenis_tes.length > 0 && !formTes.getValues('jenis_tes_id')) {
              formTes.setValue('jenis_tes_id', String(resMasters.data.jenis_tes[0].id));
            }
            if (resMasters.data.peran_pelatihan.length > 0 && !formPelatihan.getValues('peran_id')) {
              formPelatihan.setValue('peran_id', String(resMasters.data.peran_pelatihan[0].id));
            }
          }
        }

        if (resMe?.data?.id) {
          setMyPegawai(resMe.data);
          if (!isEdit) {
            const pegIdStr = String(resMe.data.id);
            const pegLabel = `${resMe.data.nama_lengkap} (${resMe.data.nidn || resMe.data.nip || '-'})`;
            formSertifikasi.setValue('pegawai_id', pegIdStr);
            formTes.setValue('pegawai_id', pegIdStr);
            formPelatihan.setValue('pegawai_id', pegIdStr);
            setSelectedPegawaiOption({ value: pegIdStr, label: pegLabel });
          }
        }
      } catch (err) {
        console.error('Gagal memuat master kompetensi:', err);
      }
    };

    loadInitial();
  }, [isEdit, formSertifikasi, formTes, formPelatihan]);

  // Populate fields in edit mode
  useEffect(() => {
    if (!isEdit || !initialData) return;

    if (initialData.pegawai) {
      setSelectedPegawaiOption({
        value: String(initialData.pegawai.id),
        label: `${initialData.pegawai.nama_lengkap} (${initialData.pegawai.nidn || initialData.pegawai.nip || '-'})`,
      });
    } else if (initialData.pegawai_id) {
      setSelectedPegawaiOption({
        value: String(initialData.pegawai_id),
        label: `Pegawai ID ${initialData.pegawai_id}`,
      });
    }

    if (tab === 'sertifikasi') {
      const s = initialData as SertifikasiDosen;
      formSertifikasi.reset({
        pegawai_id: String(s.pegawai_id),
        jenis_sertifikasi_id: String(s.jenis_sertifikasi_id),
        nama_sertifikat: s.nama_sertifikat,
        bidang_studi: s.bidang_studi,
        nomor_registrasi: s.nomor_registrasi || '',
        nomor_sk: s.nomor_sk || '',
        tahun_sertifikasi: String(s.tahun_sertifikasi),
        tanggal_terbit: s.tanggal_terbit ? s.tanggal_terbit.substring(0, 10) : '',
        masa_berlaku: s.masa_berlaku ? s.masa_berlaku.substring(0, 10) : '',
        penyelenggara: s.penyelenggara,
        tautan: s.tautan || '',
      });
    } else if (tab === 'tes') {
      const t = initialData as RiwayatTes;
      formTes.reset({
        pegawai_id: String(t.pegawai_id),
        jenis_tes_id: String(t.jenis_tes_id),
        nama_tes: t.nama_tes,
        penyelenggara: t.penyelenggara,
        tahun: String(t.tahun),
        skor: String(t.skor),
        tanggal_terbit: t.tanggal_terbit ? t.tanggal_terbit.substring(0, 10) : '',
        masa_berlaku: t.masa_berlaku ? t.masa_berlaku.substring(0, 10) : '',
        tautan: t.tautan || '',
      });
    } else {
      const p = initialData as RiwayatPelatihan;
      formPelatihan.reset({
        pegawai_id: String(p.pegawai_id),
        nama_kegiatan: p.nama_kegiatan,
        jenis_pelatihan_id: p.jenis_pelatihan_id ? String(p.jenis_pelatihan_id) : '',
        peran_id: String(p.peran_id),
        tingkat_id: p.tingkat_id ? String(p.tingkat_id) : '',
        tanggal_mulai: p.tanggal_mulai ? p.tanggal_mulai.substring(0, 10) : '',
        tanggal_selesai: p.tanggal_selesai ? p.tanggal_selesai.substring(0, 10) : '',
        tanggal_terbit: p.tanggal_terbit ? p.tanggal_terbit.substring(0, 10) : '',
        masa_berlaku: p.masa_berlaku ? p.masa_berlaku.substring(0, 10) : '',
        jumlah_jam: p.jumlah_jam ? String(p.jumlah_jam) : '',
        penyelenggara: p.penyelenggara,
        tempat: p.tempat || '',
        nomor_sertifikat: p.nomor_sertifikat || '',
        tautan: p.tautan || '',
      });
    }
  }, [isEdit, initialData, tab, formSertifikasi, formTes, formPelatihan]);

  const loadPegawaiOptions = useCallback(async (inputValue: string): Promise<OptionType[]> => {
    try {
      const res: any = await simpegService.getPegawaiList({
        search: inputValue || undefined,
        per_page: 25,
      });
      const responseData = res?.data || res;
      const list: Pegawai[] = Array.isArray(responseData)
        ? responseData
        : responseData?.items || responseData?.data || [];

      return list.map((p) => ({
        value: String(p.id),
        label: `${p.nama_lengkap} (${p.nidn || p.nip || '-'})`,
      }));
    } catch (err) {
      console.error('Gagal memuat daftar pegawai:', err);
      return [];
    }
  }, []);

  const handleCancel = () => {
    router.push(`/simpeg/kompetensi?tab=${tab}`);
  };

  const handleSubmitFormData = async (values: Record<string, any>) => {
    setIsSubmitting(true);
    try {
      const formData = new FormData();
      Object.keys(values).forEach((key) => {
        if (values[key] !== undefined && values[key] !== null) {
          formData.append(key, String(values[key]));
        }
      });
      if (fileUpload) {
        formData.append('file', fileUpload);
      }

      if (tab === 'sertifikasi') {
        if (isEdit && initialData) {
          await simpegKompetensiService.updateSertifikasi(initialData.id, formData);
          toast.success('Sertifikasi dosen berhasil diperbarui');
        } else {
          await simpegKompetensiService.createSertifikasi(formData);
          toast.success('Sertifikasi dosen berhasil ditambahkan');
        }
      } else if (tab === 'tes') {
        if (isEdit && initialData) {
          await simpegKompetensiService.updateTes(initialData.id, formData);
          toast.success('Riwayat tes berhasil diperbarui');
        } else {
          await simpegKompetensiService.createTes(formData);
          toast.success('Riwayat tes berhasil ditambahkan');
        }
      } else {
        if (isEdit && initialData) {
          await simpegKompetensiService.updatePelatihan(initialData.id, formData);
          toast.success('Riwayat pelatihan berhasil diperbarui');
        } else {
          await simpegKompetensiService.createPelatihan(formData);
          toast.success('Riwayat pelatihan berhasil ditambahkan');
        }
      }

      router.push(`/simpeg/kompetensi?tab=${tab}`);
    } catch (err: any) {
      toast.error(getApiErrorMessage(err, 'Gagal menyimpan data kompetensi'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const existingFileUrl =
    isEdit && initialData?.file_path
      ? `${process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8000'}/${initialData.file_path}`
      : null;

  const renderPegawaiSelector = (control: any, errorMessage?: string) => {
    if (isManager) {
      return (
        <Controller
          name="pegawai_id"
          control={control}
          render={({ field }) => (
            <AsyncSelect
              label="Pegawai / Dosen"
              required
              placeholder="Cari nama, NIP, atau NIDN pegawai..."
              loadOptions={loadPegawaiOptions}
              value={selectedPegawaiOption || (field.value ? { value: field.value, label: field.value } : null)}
              onChange={(opt) => {
                setSelectedPegawaiOption(opt);
                field.onChange(opt ? opt.value : '');
              }}
              error={errorMessage}
            />
          )}
        />
      );
    }

    return (
      <Input
        label="Pegawai / Dosen"
        readOnly
        value={myPegawai ? `${myPegawai.nama_lengkap} (${myPegawai.nidn || myPegawai.nip || '-'})` : 'Memuat profil pegawai...'}
      />
    );
  };

  if (tab === 'sertifikasi') {
    const errors = formSertifikasi.formState.errors;
    return (
      <div className="card">
        <div className="card-body">
          <div className="flex items-center gap-2 pb-4 mb-4 border-b border-slate-100">
            <Award size={18} style={{ color: 'var(--module-primary)' }} />
            <div>
              <h2 className="text-sm font-bold text-slate-900">Data Sertifikasi Dosen</h2>
              <p className="text-2xs text-slate-500">
                Lengkapi informasi sertifikat pendidik atau sertifikasi keahlian resmi beserta masa berlakunya.
              </p>
            </div>
          </div>

          <form onSubmit={formSertifikasi.handleSubmit(handleSubmitFormData)} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {renderPegawaiSelector(formSertifikasi.control, errors.pegawai_id?.message)}

              <div>
                <Controller
                  name="jenis_sertifikasi_id"
                  control={formSertifikasi.control}
                  render={({ field }) => (
                    <Select
                      label="Jenis Sertifikasi"
                      required
                      options={(masters?.jenis_sertifikasi || []).map((j) => ({
                        value: String(j.id),
                        label: j.nama,
                      }))}
                      placeholder={
                        (masters?.jenis_sertifikasi || []).length === 0
                          ? '-- Belum ada data jenis sertifikasi --'
                          : '-- Pilih Jenis Sertifikasi --'
                      }
                      value={field.value}
                      onChange={field.onChange}
                      error={errors.jenis_sertifikasi_id?.message}
                    />
                  )}
                />
                {(masters?.jenis_sertifikasi || []).length === 0 && (
                  <p className="text-2xs text-slate-600 flex items-center gap-2 mt-1">
                    <span>Belum ada jenis sertifikasi.</span>
                    <Link href="/simpeg/master/kompetensi" className="font-semibold underline text-[var(--module-primary)]">
                      Kelola di Master
                    </Link>
                  </p>
                )}
              </div>

              <Input
                label="Tahun Sertifikasi"
                type="number"
                required
                {...formSertifikasi.register('tahun_sertifikasi')}
                error={errors.tahun_sertifikasi?.message}
              />

              <div className="md:col-span-2 lg:col-span-2">
                <Input
                  label="Nama Sertifikat Resmi"
                  required
                  placeholder="Contoh: Sertifikat Pendidik Profesional"
                  {...formSertifikasi.register('nama_sertifikat')}
                  error={errors.nama_sertifikat?.message}
                />
              </div>

              <Input
                label="Bidang Studi / Keahlian"
                required
                placeholder="Contoh: Teknik Informatika"
                {...formSertifikasi.register('bidang_studi')}
                error={errors.bidang_studi?.message}
              />

              <Input
                label="Lembaga Penyelenggara"
                required
                placeholder="Contoh: Kemendikbudristek"
                {...formSertifikasi.register('penyelenggara')}
                error={errors.penyelenggara?.message}
              />

              <Input
                label="Nomor Registrasi / No. Sertifikat"
                placeholder="Contoh: REG-2025-00129"
                {...formSertifikasi.register('nomor_registrasi')}
                error={errors.nomor_registrasi?.message}
              />

              <Input
                label="Nomor SK Penetapan"
                placeholder="Contoh: SK/DIKTI/2025/110"
                {...formSertifikasi.register('nomor_sk')}
                error={errors.nomor_sk?.message}
              />

              <Input
                label="Tanggal Terbit"
                type="date"
                required
                {...formSertifikasi.register('tanggal_terbit')}
                error={errors.tanggal_terbit?.message}
              />

              <Input
                label="Masa Berlaku Hingga"
                type="date"
                required
                {...formSertifikasi.register('masa_berlaku')}
                error={errors.masa_berlaku?.message}
              />

              <Input
                label="Tautan Verifikasi (Opsional)"
                placeholder="https://..."
                {...formSertifikasi.register('tautan')}
                error={errors.tautan?.message}
              />

              <div className="lg:col-span-3 space-y-1.5">
                <Input
                  label={isEdit ? 'Ganti Berkas Sertifikat (Opsional)' : 'Unggah Berkas Sertifikat'}
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  hint="Format PDF, JPG, atau PNG, maksimal 10MB."
                  onChange={(e) => setFileUpload(e.target.files?.[0] || null)}
                />
                {existingFileUrl && !fileUpload && (
                  <a
                    href={existingFileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-2xs font-semibold text-emerald-700 hover:underline"
                  >
                    <ExternalLink size={12} /> Lihat berkas sertifikat tersimpan saat ini
                  </a>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 mt-6 pt-4 border-t border-slate-100">
              <Button type="button" variant="outline" onClick={handleCancel}>
                Batal
              </Button>
              <Button type="submit" loading={isSubmitting} disabled={isSubmitting}>
                <Save size={16} className="mr-2" />
                {isEdit ? 'Simpan Perubahan' : 'Simpan Sertifikasi'}
              </Button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  if (tab === 'tes') {
    const errors = formTes.formState.errors;
    return (
      <div className="card">
        <div className="card-body">
          <div className="flex items-center gap-2 pb-4 mb-4 border-b border-slate-100">
            <FileCheck size={18} style={{ color: 'var(--module-primary)' }} />
            <div>
              <h2 className="text-sm font-bold text-slate-900">Data Riwayat Tes Kemampuan</h2>
              <p className="text-2xs text-slate-500">
                Catat hasil tes kemampuan bahasa atau potensi akademik resmi (TOEFL, IELTS, TPA, TKDA).
              </p>
            </div>
          </div>

          <form onSubmit={formTes.handleSubmit(handleSubmitFormData)} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {renderPegawaiSelector(formTes.control, errors.pegawai_id?.message)}

              <div>
                <Controller
                  name="jenis_tes_id"
                  control={formTes.control}
                  render={({ field }) => (
                    <Select
                      label="Jenis Tes Resmi"
                      required
                      options={(masters?.jenis_tes || []).map((t) => ({
                        value: String(t.id),
                        label: `${t.nama} (${t.kategori === 'bahasa' ? 'Bahasa' : 'Potensi Akademik'})`,
                      }))}
                      placeholder={
                        (masters?.jenis_tes || []).length === 0
                          ? '-- Belum ada data jenis tes --'
                          : '-- Pilih Jenis Tes --'
                      }
                      value={field.value}
                      onChange={field.onChange}
                      error={errors.jenis_tes_id?.message}
                    />
                  )}
                />
                {(masters?.jenis_tes || []).length === 0 && (
                  <p className="text-2xs text-slate-600 flex items-center gap-2 mt-1">
                    <span>Belum ada jenis tes resmi.</span>
                    <Link href="/simpeg/master/kompetensi" className="font-semibold underline text-[var(--module-primary)]">
                      Kelola di Master
                    </Link>
                  </p>
                )}
              </div>

              <Input
                label="Skor / Nilai Hasil Tes"
                type="number"
                step="0.01"
                required
                placeholder="Contoh: 550"
                {...formTes.register('skor')}
                error={errors.skor?.message}
              />

              <div className="md:col-span-2 lg:col-span-2">
                <Input
                  label="Nama Lengkap Sertifikat Tes"
                  required
                  placeholder="Contoh: Test of English as a Foreign Language ITP"
                  {...formTes.register('nama_tes')}
                  error={errors.nama_tes?.message}
                />
              </div>

              <Input
                label="Tahun Tes"
                type="number"
                required
                {...formTes.register('tahun')}
                error={errors.tahun?.message}
              />

              <Input
                label="Lembaga Penyelenggara"
                required
                placeholder="Contoh: Pusat Bahasa ITB / PLTI"
                {...formTes.register('penyelenggara')}
                error={errors.penyelenggara?.message}
              />

              <Input
                label="Tanggal Terbit"
                type="date"
                required
                {...formTes.register('tanggal_terbit')}
                error={errors.tanggal_terbit?.message}
              />

              <Input
                label="Masa Berlaku Hingga"
                type="date"
                required
                {...formTes.register('masa_berlaku')}
                error={errors.masa_berlaku?.message}
              />

              <div className="lg:col-span-3">
                <Input
                  label="Tautan Verifikasi (Opsional)"
                  placeholder="https://..."
                  {...formTes.register('tautan')}
                  error={errors.tautan?.message}
                />
              </div>

              <div className="lg:col-span-3 space-y-1.5">
                <Input
                  label={isEdit ? 'Ganti Berkas Skor Tes (Opsional)' : 'Unggah Berkas Skor Tes'}
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  hint="Format PDF, JPG, atau PNG, maksimal 10MB."
                  onChange={(e) => setFileUpload(e.target.files?.[0] || null)}
                />
                {existingFileUrl && !fileUpload && (
                  <a
                    href={existingFileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-2xs font-semibold text-emerald-700 hover:underline"
                  >
                    <ExternalLink size={12} /> Lihat berkas skor tes tersimpan saat ini
                  </a>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 mt-6 pt-4 border-t border-slate-100">
              <Button type="button" variant="outline" onClick={handleCancel}>
                Batal
              </Button>
              <Button type="submit" loading={isSubmitting} disabled={isSubmitting}>
                <Save size={16} className="mr-2" />
                {isEdit ? 'Simpan Perubahan' : 'Simpan Riwayat Tes'}
              </Button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  const errors = formPelatihan.formState.errors;
  return (
    <div className="card">
      <div className="card-body">
        <div className="flex items-center gap-2 pb-4 mb-4 border-b border-slate-100">
          <GraduationCap size={18} style={{ color: 'var(--module-primary)' }} />
          <div>
            <h2 className="text-sm font-bold text-slate-900">Data Pelatihan, Diklat & Workshop</h2>
            <p className="text-2xs text-slate-500">
              Catat riwayat keikutsertaan atau kepanitiaan dalam pelatihan, diklat, maupun workshop.
            </p>
          </div>
        </div>

        <form onSubmit={formPelatihan.handleSubmit(handleSubmitFormData)} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {renderPegawaiSelector(formPelatihan.control, errors.pegawai_id?.message)}

            <div className="lg:col-span-2">
              <Input
                label="Nama Kegiatan Pelatihan / Diklat / Workshop"
                required
                placeholder="Contoh: Pelatihan Pekerti Dosen Muda Angkatan 10"
                {...formPelatihan.register('nama_kegiatan')}
                error={errors.nama_kegiatan?.message}
              />
            </div>

            <Controller
              name="jenis_pelatihan_id"
              control={formPelatihan.control}
              render={({ field }) => (
                <Select
                  label="Jenis Pelatihan"
                  options={[
                    { value: '', label: '-- Pilih Jenis --' },
                    ...(masters?.jenis_pelatihan || []).map((p) => ({
                      value: String(p.id),
                      label: p.nama,
                    })),
                  ]}
                  value={field.value}
                  onChange={field.onChange}
                />
              )}
            />

            <Controller
              name="peran_id"
              control={formPelatihan.control}
              render={({ field }) => (
                <Select
                  label="Peran Dalam Kegiatan"
                  required
                  options={(masters?.peran_pelatihan || []).map((p) => ({
                    value: String(p.id),
                    label: p.nama,
                  }))}
                  placeholder="-- Pilih Peran --"
                  value={field.value}
                  onChange={field.onChange}
                  error={errors.peran_id?.message}
                />
              )}
            />

            <Controller
              name="tingkat_id"
              control={formPelatihan.control}
              render={({ field }) => (
                <Select
                  label="Tingkat Kegiatan"
                  options={[
                    { value: '', label: '-- Pilih Tingkat --' },
                    ...(masters?.tingkat_kegiatan || []).map((t) => ({
                      value: String(t.id),
                      label: t.nama,
                    })),
                  ]}
                  value={field.value}
                  onChange={field.onChange}
                />
              )}
            />

            <Input
              label="Tanggal Mulai"
              type="date"
              required
              {...formPelatihan.register('tanggal_mulai')}
              error={errors.tanggal_mulai?.message}
            />

            <Input
              label="Tanggal Selesai (Opsional)"
              type="date"
              {...formPelatihan.register('tanggal_selesai')}
              error={errors.tanggal_selesai?.message}
            />

            <Input
              label="Jumlah Jam (JP)"
              type="number"
              placeholder="Contoh: 36"
              {...formPelatihan.register('jumlah_jam')}
              error={errors.jumlah_jam?.message}
            />

            <Input
              label="Lembaga Penyelenggara"
              required
              placeholder="Contoh: LP3M Universitas / Kemendikbud"
              {...formPelatihan.register('penyelenggara')}
              error={errors.penyelenggara?.message}
            />

            <Input
              label="Tempat Pelaksanaan"
              placeholder="Contoh: Bandung / Daring (Zoom)"
              {...formPelatihan.register('tempat')}
              error={errors.tempat?.message}
            />

            <Input
              label="Nomor Sertifikat Pelatihan"
              placeholder="Contoh: 104/PEKERTI/LP3M/2026"
              {...formPelatihan.register('nomor_sertifikat')}
              error={errors.nomor_sertifikat?.message}
            />

            <Input
              label="Tanggal Terbit"
              type="date"
              required
              {...formPelatihan.register('tanggal_terbit')}
              error={errors.tanggal_terbit?.message}
            />

            <Input
              label="Masa Berlaku Hingga"
              type="date"
              required
              {...formPelatihan.register('masa_berlaku')}
              error={errors.masa_berlaku?.message}
            />

            <Input
              label="Tautan Sertifikat (Opsional)"
              placeholder="https://..."
              {...formPelatihan.register('tautan')}
              error={errors.tautan?.message}
            />

            <div className="lg:col-span-3 space-y-1.5">
              <Input
                label={isEdit ? 'Ganti Sertifikat Pelatihan (Opsional)' : 'Unggah Sertifikat Pelatihan'}
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                hint="Format PDF, JPG, atau PNG, maksimal 10MB."
                onChange={(e) => setFileUpload(e.target.files?.[0] || null)}
              />
              {existingFileUrl && !fileUpload && (
                <a
                  href={existingFileUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-2xs font-semibold text-emerald-700 hover:underline"
                >
                  <ExternalLink size={12} /> Lihat sertifikat pelatihan tersimpan saat ini
                </a>
              )}
            </div>
          </div>

          {((masters?.jenis_pelatihan || []).length === 0 || (masters?.peran_pelatihan || []).length === 0) && (
            <p className="text-2xs text-slate-600 flex items-center gap-2">
              <span>Master jenis pelatihan atau peran belum lengkap?</span>
              <Link href="/simpeg/master/kompetensi" className="font-semibold underline text-[var(--module-primary)]">
                Kelola di Master Kompetensi
              </Link>
            </p>
          )}

          <div className="flex justify-end gap-2 mt-6 pt-4 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={handleCancel}>
              Batal
            </Button>
            <Button type="submit" loading={isSubmitting} disabled={isSubmitting}>
              <Save size={16} className="mr-2" />
              {isEdit ? 'Simpan Perubahan' : 'Simpan Riwayat Pelatihan'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
