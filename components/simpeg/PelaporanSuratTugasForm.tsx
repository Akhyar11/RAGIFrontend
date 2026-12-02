'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useForm, useFieldArray, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import {
  Briefcase,
  Users,
  Plus,
  Trash2,
  Upload,
  Lock,
  ExternalLink,
  Save,
  ArrowLeft,
} from 'lucide-react';
import toast from 'react-hot-toast';

import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { AsyncSelect } from '@/components/ui/AsyncSelect';
import { simpegPelaporanSuratTugasService } from '@/services/simpeg.pelaporan-surat-tugas.service';
import { simpegSuratTugasService } from '@/services/simpeg.surat-tugas.service';
import { simpegService } from '@/services/simpeg.service';
import { useAuth } from '@/hooks/useAuth';
import { getApiErrorMessage } from '@/lib/utils';
import type { SuratTugas, SuratTugasMasters } from '@/types/simpeg.surat-tugas.types';
import type { Pegawai } from '@/types/simpeg.types';

const pelaporanSchema = z
  .object({
    pegawai_id: z.string().min(1, 'Pelapor wajib dipilih'),
    kategori_kegiatan_id: z.string().min(1, 'Kategori kegiatan wajib dipilih'),
    nomor_surat: z.string().min(1, 'Nomor surat tugas wajib diisi'),
    nama_kegiatan: z.string().min(3, 'Nama kegiatan minimal 3 karakter'),
    penyelenggara: z.string().optional(),
    lokasi_tujuan: z.string().min(2, 'Lokasi pelaksanaan wajib diisi'),
    tanggal_mulai: z.string().min(1, 'Tanggal mulai kegiatan wajib diisi'),
    tanggal_selesai: z.string().min(1, 'Tanggal selesai kegiatan wajib diisi'),
    laporan_kegiatan: z.string().min(10, 'Ringkasan laporan kegiatan minimal 10 karakter'),
    keterangan: z.string().optional(),
    anggota: z
      .array(
        z.object({
          pegawai_id: z.string().min(1, 'Anggota tim wajib dipilih'),
          peran: z.string().optional(),
          keterangan: z.string().optional(),
        })
      )
      .optional(),
  })
  .refine(
    (data) => {
      if (data.tanggal_mulai && data.tanggal_selesai) {
        return new Date(data.tanggal_selesai) >= new Date(data.tanggal_mulai);
      }
      return true;
    },
    {
      message: 'Tanggal selesai harus sama atau setelah tanggal mulai',
      path: ['tanggal_selesai'],
    }
  );

type PelaporanFormValues = z.infer<typeof pelaporanSchema>;

interface OptionType {
  value: string;
  label: string;
}

interface PelaporanSuratTugasFormProps {
  initialData?: SuratTugas | null;
}

export function PelaporanSuratTugasForm({ initialData }: PelaporanSuratTugasFormProps) {
  const router = useRouter();
  const isEdit = Boolean(initialData?.id);
  const { user, isAdmin, hasPermission } = useAuth();
  const isManager =
    isAdmin ||
    hasPermission('simpeg.surat_tugas.manage') ||
    hasPermission('simpeg.surat_tugas.approve');

  const [masters, setMasters] = useState<SuratTugasMasters | null>(null);
  const [myPegawai, setMyPegawai] = useState<Pegawai | null>(null);
  const [selectedPelaporOption, setSelectedPelaporOption] = useState<OptionType | null>(null);
  const [anggotaOptions, setAnggotaOptions] = useState<Record<number, OptionType | null>>({});
  const [fileSuratTugas, setFileSuratTugas] = useState<File | null>(null);
  const [fileLpj, setFileLpj] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    reset,
    watch,
    formState: { errors },
  } = useForm<PelaporanFormValues>({
    resolver: zodResolver(pelaporanSchema),
    defaultValues: {
      pegawai_id: '',
      kategori_kegiatan_id: '',
      nomor_surat: '',
      nama_kegiatan: '',
      penyelenggara: '',
      lokasi_tujuan: '',
      tanggal_mulai: '',
      tanggal_selesai: '',
      laporan_kegiatan: '',
      keterangan: '',
      anggota: [],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'anggota',
  });

  const watchedPelaporId = watch('pegawai_id');

  // Populate initialData on edit
  useEffect(() => {
    if (!initialData) return;

    reset({
      pegawai_id: String(initialData.pegawai_id),
      kategori_kegiatan_id: String(initialData.kategori_kegiatan_id),
      nomor_surat: initialData.nomor_surat || '',
      nama_kegiatan: initialData.nama_kegiatan || '',
      penyelenggara: initialData.penyelenggara || '',
      lokasi_tujuan: initialData.lokasi_tujuan || '',
      tanggal_mulai: initialData.tanggal_mulai ? initialData.tanggal_mulai.substring(0, 10) : '',
      tanggal_selesai: initialData.tanggal_selesai ? initialData.tanggal_selesai.substring(0, 10) : '',
      laporan_kegiatan: initialData.laporan_kegiatan || '',
      keterangan: initialData.keterangan || '',
      anggota: (initialData.anggota || []).map((a) => ({
        pegawai_id: String(a.pegawai_id),
        peran: a.peran || 'Anggota',
        keterangan: a.keterangan || '',
      })),
    });

    if (initialData.pegawai) {
      setSelectedPelaporOption({
        value: String(initialData.pegawai.id),
        label: `${initialData.pegawai.nama_lengkap}${initialData.pegawai.nip ? ` (NIP: ${initialData.pegawai.nip})` : ''}`,
      });
    }

    const mappedAnggota: Record<number, OptionType | null> = {};
    (initialData.anggota || []).forEach((a, idx) => {
      mappedAnggota[idx] = {
        value: String(a.pegawai_id),
        label: a.pegawai
          ? `${a.pegawai.nama_lengkap}${a.pegawai.nip ? ` (NIP: ${a.pegawai.nip})` : ''}`
          : `Pegawai ID ${a.pegawai_id}`,
      };
    });
    setAnggotaOptions(mappedAnggota);
  }, [initialData, reset]);

  // Fetch masters
  useEffect(() => {
    const fetchMasters = async () => {
      try {
        const res = await simpegSuratTugasService.getMasters();
        if (res.status === 'success' && res.data) {
          setMasters(res.data);
          if (!isEdit && res.data.kategori_kegiatan.length > 0) {
            setValue('kategori_kegiatan_id', String(res.data.kategori_kegiatan[0].id));
          }
        }
      } catch (err) {
        console.error('Gagal mengambil master kategori kegiatan:', err);
      }
    };
    fetchMasters();
  }, [isEdit, setValue]);

  // Fetch logged-in pegawai
  useEffect(() => {
    const fetchMe = async () => {
      try {
        const res: any = await simpegService.getMyPegawai();
        const peg: Pegawai | undefined = res?.data || res;
        if (peg && peg.id) {
          setMyPegawai(peg);
          if (!isEdit && !isManager) {
            setValue('pegawai_id', String(peg.id), { shouldValidate: true });
            setSelectedPelaporOption({
              value: String(peg.id),
              label: `${peg.nama_lengkap}${peg.nip ? ` (NIP: ${peg.nip})` : ''}`,
            });
          }
        }
      } catch (err) {
        console.error('Gagal mengambil data pegawai login:', err);
      }
    };
    fetchMe();
  }, [isEdit, isManager, setValue]);

  // Load pegawai (Dosen & Tendik) server-side
  const loadPegawaiOptions = useCallback(async (inputValue: string): Promise<OptionType[]> => {
    try {
      const res: any = await simpegService.getPegawaiList({
        search: inputValue || undefined,
        status: 'aktif',
        per_page: 50,
      });
      const responseData = res?.data || res;
      const list: Pegawai[] = Array.isArray(responseData)
        ? responseData
        : responseData?.items || responseData?.data || [];

      return list.map((p) => ({
        value: String(p.id),
        label: `${p.nama_lengkap}${p.nip ? ` (NIP: ${p.nip})` : ''} — ${(p.jenis_pegawai || 'Pegawai').toUpperCase()}`,
      }));
    } catch (err) {
      console.error('Gagal memuat daftar pegawai:', err);
      return [];
    }
  }, []);

  const onSubmit = async (values: PelaporanFormValues) => {
    if (!isEdit && !fileLpj) {
      toast.error('Berkas LPJ (PDF) wajib diunggah.');
      return;
    }

    // Cegah duplikasi anggota atau pelapor utama masuk ke daftar anggota
    const anggotaList = values.anggota || [];
    const seen = new Set<string>([values.pegawai_id]);
    for (const item of anggotaList) {
      if (item.pegawai_id === values.pegawai_id) {
        toast.error('Pelapor utama tidak perlu ditambahkan ke dalam daftar anggota tim.');
        return;
      }
      if (seen.has(item.pegawai_id)) {
        toast.error('Anggota tim tidak boleh dipilih lebih dari satu kali.');
        return;
      }
      seen.add(item.pegawai_id);
    }

    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('pegawai_id', values.pegawai_id);
      formData.append('kategori_kegiatan_id', values.kategori_kegiatan_id);
      formData.append('nomor_surat', values.nomor_surat);
      formData.append('nama_kegiatan', values.nama_kegiatan);
      if (values.penyelenggara) formData.append('penyelenggara', values.penyelenggara);
      formData.append('lokasi_tujuan', values.lokasi_tujuan);
      formData.append('tanggal_mulai', values.tanggal_mulai);
      formData.append('tanggal_selesai', values.tanggal_selesai);
      formData.append('laporan_kegiatan', values.laporan_kegiatan);
      if (values.keterangan) formData.append('keterangan', values.keterangan);

      if (isEdit) {
        formData.append('sync_anggota', '1');
      }

      anggotaList.forEach((a, idx) => {
        formData.append(`anggota[${idx}][pegawai_id]`, a.pegawai_id);
        formData.append(`anggota[${idx}][peran]`, a.peran || 'Anggota');
        if (a.keterangan) {
          formData.append(`anggota[${idx}][keterangan]`, a.keterangan);
        }
      });

      if (fileSuratTugas) {
        formData.append('file_surat_tugas', fileSuratTugas);
      }
      if (fileLpj) {
        formData.append('file_lpj', fileLpj);
      }

      if (isEdit && initialData) {
        await simpegPelaporanSuratTugasService.update(initialData.id, formData);
        toast.success('Pelaporan surat tugas berhasil diperbarui.');
        router.push(`/simpeg/pelaporan-surat-tugas/${initialData.id}`);
      } else {
        await simpegPelaporanSuratTugasService.create(formData);
        toast.success('Pelaporan kegiatan dan LPJ berhasil dikirim untuk verifikasi Admin SIMPEG.');
        router.push('/simpeg/pelaporan-surat-tugas');
      }
    } catch (err: any) {
      toast.error(getApiErrorMessage(err, 'Gagal menyimpan pelaporan surat tugas.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const kategoriOptions = (masters?.kategori_kegiatan || []).map((k) => ({
    value: String(k.id),
    label: k.nama,
  }));

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title={isEdit ? 'Edit / Revisi Pelaporan Surat Tugas' : 'Laporkan Kegiatan Surat Tugas & LPJ'}
        description="Laporkan kegiatan surat tugas yang sudah selesai beserta berkas LPJ dan daftar anggota tim (dosen maupun tendik)."
        action={
          <Link href={isEdit && initialData ? `/simpeg/pelaporan-surat-tugas/${initialData.id}` : '/simpeg/pelaporan-surat-tugas'}>
            <Button
              variant="outline"
              icon={<ArrowLeft size={16} />}
              style={{ borderColor: 'var(--module-primary)', color: 'var(--module-primary)' }}
            >
              Kembali
            </Button>
          </Link>
        }
      />

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* SECTION 1: IDENTITAS PELAPOR & KEGIATAN */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <Briefcase size={18} style={{ color: 'var(--module-primary)' }} />
            <h2 className="text-sm font-bold text-slate-900">1. Identitas Pelapor & Rincian Kegiatan</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {isManager ? (
              <Controller
                name="pegawai_id"
                control={control}
                render={({ field }) => (
                  <AsyncSelect
                    label="Pelapor / Penanggung Jawab"
                    required
                    placeholder="Cari nama atau NIP pegawai..."
                    loadOptions={loadPegawaiOptions}
                    value={selectedPelaporOption || (field.value ? { value: field.value, label: field.value } : null)}
                    onChange={(opt) => {
                      setSelectedPelaporOption(opt);
                      field.onChange(opt ? opt.value : '');
                    }}
                    isClearable
                    error={errors.pegawai_id?.message}
                  />
                )}
              />
            ) : (
              <Input
                label="Pelapor / Penanggung Jawab"
                value={
                  myPegawai?.nama_lengkap
                    ? `${myPegawai.nama_lengkap}${myPegawai.nip ? ` (NIP: ${myPegawai.nip})` : ''}`
                    : user?.name || user?.username || 'Memuat...'
                }
                disabled
                hint="Terkunci otomatis sesuai akun login Anda"
                suffixIcon={<Lock size={16} />}
              />
            )}

            <Controller
              name="kategori_kegiatan_id"
              control={control}
              render={({ field }) => (
                <div>
                  <Select
                    label="Kategori Kegiatan"
                    required
                    options={kategoriOptions}
                    value={field.value}
                    onChange={(val) => field.onChange(val || '')}
                    placeholder={kategoriOptions.length === 0 ? 'Belum ada kategori' : 'Pilih kategori kegiatan...'}
                    error={errors.kategori_kegiatan_id?.message}
                  />
                  {masters && kategoriOptions.length === 0 && (
                    <p className="text-2xs text-amber-600 mt-1">
                      Belum ada master kategori.{' '}
                      <Link href="/simpeg/master/surat-tugas" className="font-semibold underline">
                        Tambah di Master
                      </Link>
                    </p>
                  )}
                </div>
              )}
            />

            <Input
              label="Nomor Surat Tugas"
              required
              placeholder="Contoh: 045/ST/REK/XI/2026"
              error={errors.nomor_surat?.message}
              {...register('nomor_surat')}
            />

            <div className="md:col-span-2">
              <Input
                label="Nama Kegiatan"
                required
                placeholder="Contoh: Seminar Nasional Teknologi Informasi 2026"
                error={errors.nama_kegiatan?.message}
                {...register('nama_kegiatan')}
              />
            </div>

            <Input
              label="Penyelenggara"
              placeholder="Contoh: APTIKOM / Kemendikbudristek"
              error={errors.penyelenggara?.message}
              {...register('penyelenggara')}
            />

            <Input
              label="Lokasi Pelaksanaan"
              required
              placeholder="Contoh: Surakarta / Jakarta"
              error={errors.lokasi_tujuan?.message}
              {...register('lokasi_tujuan')}
            />

            <Input
              label="Tanggal Mulai Kegiatan"
              type="date"
              required
              error={errors.tanggal_mulai?.message}
              {...register('tanggal_mulai')}
            />

            <Input
              label="Tanggal Selesai Kegiatan"
              type="date"
              required
              error={errors.tanggal_selesai?.message}
              {...register('tanggal_selesai')}
            />
          </div>
        </div>

        {/* SECTION 2: ANGGOTA TIM (DOSEN / TENDIK) */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-100 flex-wrap">
            <div className="flex items-center gap-2">
              <Users size={18} style={{ color: 'var(--module-primary)' }} />
              <div>
                <h2 className="text-sm font-bold text-slate-900">2. Anggota Tim Kegiatan (Dosen / Tendik)</h2>
                <p className="text-2xs text-slate-500">
                  Cukup 1 orang pelapor yang mengirim laporan, lalu catatkan seluruh anggota tim lain (dosen maupun tendik) yang terlibat.
                </p>
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={<Plus size={16} />}
              onClick={() => append({ pegawai_id: '', peran: 'Anggota', keterangan: '' })}
            >
              Tambah Anggota
            </Button>
          </div>

          {fields.length === 0 ? (
            <div className="p-6 text-center border-2 border-dashed border-slate-200 rounded-xl">
              <Users size={28} className="mx-auto text-slate-300 mb-2" />
              <p className="text-xs text-slate-500">
                Belum ada anggota tim tercatat. Klik &quot;Tambah Anggota&quot; jika kegiatan melibatkan dosen atau tendik lainnya.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {fields.map((field, idx) => (
                <div
                  key={field.id}
                  className="p-3 bg-slate-50 border border-slate-200 rounded-xl grid grid-cols-1 md:grid-cols-12 gap-3 items-start"
                >
                  <div className="md:col-span-6">
                    <Controller
                      control={control}
                      name={`anggota.${idx}.pegawai_id`}
                      render={({ field: memberField }) => (
                        <AsyncSelect
                          label={`Anggota #${idx + 1} (Dosen / Tendik)`}
                          required
                          placeholder="Cari nama atau NIP pegawai..."
                          loadOptions={async (input) => {
                            const opts = await loadPegawaiOptions(input);
                            return opts.filter((o) => o.value !== watchedPelaporId);
                          }}
                          value={
                            anggotaOptions[idx] ||
                            (memberField.value ? { value: memberField.value, label: memberField.value } : null)
                          }
                          onChange={(opt) => {
                            setAnggotaOptions((prev) => ({ ...prev, [idx]: opt }));
                            memberField.onChange(opt ? opt.value : '');
                          }}
                          isClearable
                          error={errors.anggota?.[idx]?.pegawai_id?.message}
                        />
                      )}
                    />
                  </div>

                  <div className="md:col-span-5">
                    <Input
                      label="Peran dalam Tim"
                      placeholder="Contoh: Anggota / Pemakalah / Pendamping"
                      {...register(`anggota.${idx}.peran`)}
                    />
                  </div>

                  <div className="md:col-span-1 flex md:justify-end md:pt-6">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        remove(idx);
                        setAnggotaOptions((prev) => {
                          const next: Record<number, OptionType | null> = {};
                          Object.keys(prev)
                            .map(Number)
                            .sort((a, b) => a - b)
                            .forEach((k) => {
                              if (k < idx) next[k] = prev[k];
                              if (k > idx) next[k - 1] = prev[k];
                            });
                          return next;
                        });
                      }}
                      className="text-rose-600 hover:bg-rose-50"
                      title="Hapus Anggota"
                    >
                      <Trash2 size={16} />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* SECTION 3: LAPORAN & BERKAS LPJ */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <Upload size={18} style={{ color: 'var(--module-primary)' }} />
            <h2 className="text-sm font-bold text-slate-900">3. Ringkasan Laporan & Dokumen Pendukung</h2>
          </div>

          <Textarea
            label="Ringkasan Laporan Kegiatan"
            required
            rows={4}
            placeholder="Jelaskan hasil, capaian, atau ringkasan pelaksanaan kegiatan surat tugas yang telah selesai..."
            error={errors.laporan_kegiatan?.message}
            {...register('laporan_kegiatan')}
          />

          <Input
            label="Catatan Tambahan (Opsional)"
            placeholder="Catatan tambahan jika ada..."
            error={errors.keterangan?.message}
            {...register('keterangan')}
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Input
                label={isEdit ? 'Ganti Berkas LPJ (PDF, Opsional saat edit)' : 'Unggah Berkas LPJ Resmi (PDF)'}
                type="file"
                required={!isEdit}
                accept=".pdf"
                hint="Format PDF, ukuran maksimal 10MB."
                onChange={(e) => setFileLpj(e.target.files?.[0] || null)}
              />
              {isEdit && initialData?.file_lpj_url && !fileLpj && (
                <a
                  href={initialData.file_lpj_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-2xs font-semibold text-emerald-700 hover:underline"
                >
                  <ExternalLink size={12} /> Lihat LPJ tersimpan saat ini
                </a>
              )}
            </div>

            <div className="space-y-1.5">
              <Input
                label="Unggah Scan Surat Tugas (Opsional)"
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                hint="Opsional. Format PDF, JPG, atau PNG, maksimal 10MB."
                onChange={(e) => setFileSuratTugas(e.target.files?.[0] || null)}
              />
              {isEdit && initialData?.file_surat_tugas_url && !fileSuratTugas && (
                <a
                  href={initialData.file_surat_tugas_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-2xs font-semibold text-sky-700 hover:underline"
                >
                  <ExternalLink size={12} /> Lihat Scan Surat Tugas tersimpan
                </a>
              )}
            </div>
          </div>
        </div>

        {/* SUBMIT FOOTER */}
        <div className="flex flex-col-reverse sm:flex-row justify-end gap-2">
          <Link href={isEdit && initialData ? `/simpeg/pelaporan-surat-tugas/${initialData.id}` : '/simpeg/pelaporan-surat-tugas'}>
            <Button type="button" variant="outline" className="w-full sm:w-auto">
              Batal
            </Button>
          </Link>
          <Button
            type="submit"
            variant="primary"
            icon={<Save size={16} />}
            loading={isSubmitting}
            disabled={isSubmitting}
            style={{ backgroundColor: 'var(--module-primary)' }}
            className="w-full sm:w-auto"
          >
            {isEdit ? 'Simpan & Ajukan Ulang' : 'Kirim Pelaporan & LPJ'}
          </Button>
        </div>
      </form>
    </div>
  );
}
