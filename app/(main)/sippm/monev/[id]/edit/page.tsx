'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, Save, FileText, Info, ShieldAlert } from 'lucide-react';
import toast from 'react-hot-toast';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { Badge } from '@/components/ui/Badge';
import { Alert } from '@/components/ui/Alert';
import { sippmService } from '@/services/sippm.service';
import type { MonevHibah } from '@/types/sippm.types';
import { useAuth } from '@/hooks/useAuth';

const LOKASI_OPTIONS = [
  { value: 'laboratorium', label: '(a) Laboratorium' },
  { value: 'lapangan', label: '(b) Lapangan' },
  { value: 'lainnya', label: '(c) Lainnya' },
];

const CARA_PEMANTAUAN_OPTIONS = [
  { value: 'kunjungan_laboratorium', label: '(a) Kunjungan Laboratorium' },
  { value: 'peninjauan_lapangan', label: '(b) Peninjauan Lapangan' },
  { value: 'wawancara', label: '(c) Wawancara' },
  { value: 'lainnya', label: '(d) Lainnya' },
];

const CAPAIAN_TAHAPAN_OPTIONS = [
  { value: 'persiapan', label: '(i) Tahap Persiapan' },
  { value: 'pelaksanaan', label: '(ii) Tahap Pelaksanaan' },
  { value: 'pengolahan_data', label: '(iii) Tahap Pengolahan / Analisis Data' },
  { value: 'penulisan_laporan', label: '(iv) Tahap Penulisan Laporan' },
];

const KESESUAIAN_WAKTU_OPTIONS = [
  { value: 'true', label: 'Sesuai Jadwal' },
  { value: 'false', label: 'Tidak Sesuai Jadwal' },
];

const ALASAN_TIDAK_SESUAI_OPTIONS = [
  { value: '', label: 'Pilih Alasan (Jika Tidak Sesuai)' },
  { value: 'pencairan_terlambat', label: '(i) Pencairan dana terlambat' },
  { value: 'pemesanan_lama', label: '(ii) Pemesanan bahan dan atau alat lama' },
  { value: 'sumber_data', label: '(iii) Sumber data / informasi sudah didapat / diakses' },
  { value: 'lainnya', label: '(iv) Lainnya' },
];

const PUBLIKASI_ADA_OPTIONS = [
  { value: 'false', label: 'Tidak Ada' },
  { value: 'true', label: 'Ada Publikasi' },
];

const POTENSI_HKI_OPTIONS = [
  { value: 'hak_cipta', label: '(a) Hak Cipta' },
  { value: 'hak_paten', label: '(b) Hak Paten' },
  { value: 'tidak_ada', label: '(c) Tidak Ada' },
];

const BAHAN_AJAR_OPTIONS = [
  { value: 'direncanakan', label: '(a) Ya, direncanakan' },
  { value: 'digunakan', label: '(b) Ya, telah digunakan' },
  { value: 'tidak_ada', label: '(c) Tidak ada' },
];

const monevSchema = z.object({
  tanggal_pelaksanaan: z.string().optional(),
  bidang_keahlian: z.string().optional(),
  lokasi_jenis: z.enum(['laboratorium', 'lapangan', 'lainnya']),
  lokasi_lainnya: z.string().optional(),
  nama_alamat_lokasi: z.string().optional(),
  cara_pemantauan: z.enum(['kunjungan_laboratorium', 'peninjauan_lapangan', 'wawancara', 'lainnya']),
  cara_pemantauan_lainnya: z.string().optional(),
  capaian_tahapan: z.enum(['persiapan', 'pelaksanaan', 'pengolahan_data', 'penulisan_laporan']),
  persentase_capaian: z.number().min(0, 'Minimal 0%').max(100, 'Maksimal 100%'),
  kesesuaian_waktu: z.string(),
  alasan_tidak_sesuai: z.string().optional(),
  alasan_lainnya: z.string().optional(),
  publikasi_ada: z.string(),
  judul_artikel: z.string().optional(),
  nama_jurnal: z.string().optional(),
  nama_prosiding: z.string().optional(),
  tanggal_publikasi: z.string().optional(),
  potensi_hki: z.enum(['hak_cipta', 'hak_paten', 'tidak_ada']),
  status_bahan_ajar: z.enum(['direncanakan', 'digunakan', 'tidak_ada']),
  penilaian_umum: z.string().min(5, 'Penilaian umum wajib diisi minimal 5 karakter'),
  pemonev_nama: z.string().min(2, 'Nama pemonev wajib diisi'),
  tanggal_monev: z.string().optional(),
});

type MonevFormValues = z.infer<typeof monevSchema>;

function formatRupiah(val: number | string | null | undefined): string {
  if (val === null || val === undefined || isNaN(Number(val))) return '-';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(val));
}

export default function EditMonevHibahPage() {
  const params = useParams();
  const router = useRouter();
  const { hasPermission } = useAuth();
  const canEditMonev =
    hasPermission('sippm.monev.update') ||
    hasPermission('sippm.kontrak.update') ||
    hasPermission('sippm.kontrak.manage');
  const monevId = Number(params?.id);

  const [item, setItem] = useState<MonevHibah | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const {
    control,
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<MonevFormValues>({
    resolver: zodResolver(monevSchema) as any,
    defaultValues: {
      lokasi_jenis: 'lapangan',
      cara_pemantauan: 'wawancara',
      capaian_tahapan: 'pelaksanaan',
      persentase_capaian: 50,
      kesesuaian_waktu: 'true',
      publikasi_ada: 'false',
      potensi_hki: 'tidak_ada',
      status_bahan_ajar: 'tidak_ada',
      penilaian_umum: '',
      pemonev_nama: '',
    },
  });

  const kesesuaianWatch = watch('kesesuaian_waktu');
  const lokasiWatch = watch('lokasi_jenis');
  const pemantauanWatch = watch('cara_pemantauan');

  useEffect(() => {
    if (!monevId || !canEditMonev) return;
    let active = true;

    const loadDetail = async () => {
      try {
        setLoading(true);
        const res = await sippmService.showMonev(monevId);
        if (!active) return;

        const data: MonevHibah = res.data;
        setItem(data);
        reset({
          tanggal_pelaksanaan: data.tanggal_pelaksanaan || '',
          bidang_keahlian: data.bidang_keahlian || data.proposal?.rumpun_ilmu || '',
          lokasi_jenis: data.lokasi_jenis || 'lapangan',
          lokasi_lainnya: data.lokasi_lainnya || '',
          nama_alamat_lokasi: data.nama_alamat_lokasi || '',
          cara_pemantauan: data.cara_pemantauan || 'wawancara',
          cara_pemantauan_lainnya: data.cara_pemantauan_lainnya || '',
          capaian_tahapan: data.capaian_tahapan || 'pelaksanaan',
          persentase_capaian: data.persentase_capaian ?? 50,
          kesesuaian_waktu: data.kesesuaian_waktu ? 'true' : 'false',
          alasan_tidak_sesuai: data.alasan_tidak_sesuai || '',
          alasan_lainnya: data.alasan_lainnya || '',
          publikasi_ada: data.publikasi_ada ? 'true' : 'false',
          judul_artikel: data.judul_artikel || data.proposal?.judul || '',
          nama_jurnal: data.nama_jurnal || '',
          nama_prosiding: data.nama_prosiding || '',
          tanggal_publikasi: data.tanggal_publikasi || '',
          potensi_hki: data.potensi_hki || 'tidak_ada',
          status_bahan_ajar: data.status_bahan_ajar || 'tidak_ada',
          penilaian_umum: data.penilaian_umum || '',
          pemonev_nama: data.pemonev_nama || 'Tim Pemonev UPPM',
          tanggal_monev: data.tanggal_monev || new Date().toISOString().split('T')[0],
        });
      } catch {
        toast.error('Gagal memuat data Instrumen Monev Hibah');
        router.push('/sippm/monev');
      } finally {
        if (active) setLoading(false);
      }
    };

    loadDetail();
    return () => {
      active = false;
    };
  }, [monevId, canEditMonev, reset, router]);

  if (!canEditMonev) {
    return (
      <div className="animate-fade-in space-y-6 w-full">
        <PageHeader
          title="Instrumen Monev Hibah"
          action={
            <Button
              variant="outline"
              icon={<ArrowLeft size={16} />}
              onClick={() => router.push('/sippm/monev')}
              style={{ borderColor: 'var(--module-primary, #0d9488)', color: 'var(--module-primary, #0d9488)' }}
            >
              Kembali
            </Button>
          }
        />
        <div className="card p-6 text-center">
          <ShieldAlert size={56} className="mx-auto mb-4 opacity-40 text-rose-500" />
          <h2 className="text-xl font-bold mb-2">Akses Ditolak / Dibatasi</h2>
          <p className="max-w-[500px] mx-auto opacity-70">
            Hanya Pemonev / Admin LPPM yang berwenang mengisi atau mengubah Instrumen Monev Hibah.
          </p>
        </div>
      </div>
    );
  }

  const onSaveMonev = async (values: MonevFormValues) => {
    if (!item) return;
    try {
      setSaving(true);
      await sippmService.updateMonev(item.id, {
        ...values,
        persentase_capaian: Number(values.persentase_capaian),
        kesesuaian_waktu: values.kesesuaian_waktu === 'true',
        publikasi_ada: values.publikasi_ada === 'true',
        alasan_tidak_sesuai:
          values.kesesuaian_waktu === 'false' && values.alasan_tidak_sesuai
            ? values.alasan_tidak_sesuai
            : null,
        tanggal_pelaksanaan: values.tanggal_pelaksanaan || null,
        tanggal_publikasi: values.tanggal_publikasi || null,
        tanggal_monev: values.tanggal_monev || null,
      });
      toast.success(
        'Instrumen Monev berhasil disimpan, dokumen PDF diperbarui, dan status Termin 2 siap dicairkan!'
      );
      router.push('/sippm/monev');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal menyimpan data Monev Hibah.');
    } finally {
      setSaving(false);
    }
  };

  const handleOpenPdf = async () => {
    if (!item) return;
    const toastId = toast.loading('Membuka dokumen Instrumen Monev...');
    try {
      const blob = await sippmService.fetchMonevPdfBlob(item.id);
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener,noreferrer');
      toast.dismiss(toastId);
    } catch {
      toast.dismiss(toastId);
      toast.error('Gagal membuka dokumen PDF Instrumen Monev');
    }
  };

  return (
    <div className="w-full space-y-4 md:space-y-6 animate-fade-in">
      <PageHeader
        title="Isi / Edit Instrumen Monitoring dan Evaluasi"
        description="Lengkapi 17 butir Instrumen Monitoring dan Evaluasi resmi UPPM Politeknik Indonusa Surakarta."
        breadcrumbs={[
          { label: 'Portal SSO', href: '/dashboard' },
          { label: 'SIPPM', href: '/sippm' },
          { label: 'Monev Hibah', href: '/sippm/monev' },
          { label: 'Isi / Edit Instrumen' },
        ]}
        action={
          <div className="flex items-center gap-2">
            {item && (
              <Button
                type="button"
                variant="outline"
                icon={<FileText size={16} />}
                onClick={handleOpenPdf}
              >
                Lihat PDF Monev
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              icon={<ArrowLeft size={16} />}
              onClick={() => router.push('/sippm/monev')}
              style={{ borderColor: 'var(--module-primary, #0d9488)', color: 'var(--module-primary, #0d9488)' }}
            >
              Kembali
            </Button>
          </div>
        }
      />

      <Alert variant="info" icon={<Info size={16} className="shrink-0 mt-0.5" />}>
        Menyimpan form Instrumen Monev ini akan otomatis memperbarui berkas PDF resmi (F-INDO-PPM-14) serta mengubah status <strong>Termin 2 (30%)</strong> proposal ini pada halaman Pencairan Dana menjadi <strong>Siap Dicairkan</strong>.
      </Alert>

      {loading ? (
        <Card className="p-6 text-center text-xs text-slate-500">
          Memuat data Instrumen Monitoring dan Evaluasi...
        </Card>
      ) : (
        <form onSubmit={handleSubmit(onSaveMonev)} className="space-y-4 md:space-y-6">
          {/* Informasi Proposal & Kontrak */}
          <Card className="p-4 md:p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Identitas Proposal & Kontrak</h2>
                <p className="text-2xs text-slate-500">
                  Data otomatis terhubung dari proposal hibah dan kontrak pelaksanaan.
                </p>
              </div>
              <Badge variant={item?.status_monev === 'selesai' ? 'green' : 'yellow'}>
                {item?.status_monev === 'selesai' ? 'Sudah Dilaksanakan Monev' : 'Menunggu Pelaksanaan Monev'}
              </Badge>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div>
                <div className="text-2xs text-slate-500">No. Kontrak / Kode Proposal</div>
                <div className="font-semibold text-slate-900 font-mono">
                  {item?.kontrak?.nomor_kontrak || '-'} ({item?.proposal?.kode_proposal || '-'})
                </div>
              </div>
              <div>
                <div className="text-2xs text-slate-500">Ketua Pelaksana & Prodi</div>
                <div className="font-semibold text-slate-900">
                  {item?.proposal?.ketua?.nama_lengkap || item?.proposal?.ketua_pegawai?.nama_lengkap || '-'}
                  {item?.proposal?.program_studi?.nama ? ` · ${item.proposal.program_studi.nama}` : ''}
                </div>
              </div>
              <div>
                <div className="text-2xs text-slate-500">Periode Hibah & Dana Disetujui</div>
                <div className="font-semibold text-emerald-700">
                  {item?.proposal?.periode?.nama_periode || '-'} · {formatRupiah(item?.kontrak?.dana_disetujui)}
                </div>
              </div>
              <div className="md:col-span-3">
                <div className="text-2xs text-slate-500">Judul Kegiatan</div>
                <div className="font-bold text-slate-900">{item?.proposal?.judul || '-'}</div>
              </div>
            </div>
          </Card>

          {/* Bagian 1: Waktu, Keahlian, Lokasi & Cara Pemantauan */}
          <Card className="p-4 md:p-6 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">
              1. Pelaksanaan, Lokasi & Metode Pemantauan (Butir 1 – 10)
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <Input
                label="Waktu Pelaksanaan (Butir 2)"
                type="date"
                {...register('tanggal_pelaksanaan')}
                error={errors.tanggal_pelaksanaan?.message}
              />
              <Input
                label="Bidang Keahlian (Butir 5)"
                placeholder="Mis. Pemasaran / Manajemen..."
                {...register('bidang_keahlian')}
                error={errors.bidang_keahlian?.message}
              />
              <Controller
                control={control}
                name="lokasi_jenis"
                render={({ field }) => (
                  <Select
                    label="Jenis Lokasi Kegiatan (Butir 8)"
                    value={field.value}
                    onChange={field.onChange}
                    options={LOKASI_OPTIONS}
                    error={errors.lokasi_jenis?.message}
                  />
                )}
              />
              {lokasiWatch === 'lainnya' && (
                <Input
                  label="Lokasi Lainnya (Sebutkan)"
                  {...register('lokasi_lainnya')}
                />
              )}
              <Input
                label="Nama & Alamat Lokasi Kegiatan"
                placeholder="Nama instansi dan alamat lengkap lokasi..."
                {...register('nama_alamat_lokasi')}
              />
              <Controller
                control={control}
                name="cara_pemantauan"
                render={({ field }) => (
                  <Select
                    label="Cara Pemantauan (Butir 9)"
                    value={field.value}
                    onChange={field.onChange}
                    options={CARA_PEMANTAUAN_OPTIONS}
                  />
                )}
              />
              {pemantauanWatch === 'lainnya' && (
                <Input
                  label="Cara Pemantauan Lainnya (Sebutkan)"
                  {...register('cara_pemantauan_lainnya')}
                />
              )}
            </div>
          </Card>

          {/* Bagian 2: Capaian & Kesesuaian Waktu */}
          <Card className="p-4 md:p-6 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">
              2. Capaian Tahapan & Kesesuaian Jadwal (Butir 11 – 12)
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <Controller
                control={control}
                name="capaian_tahapan"
                render={({ field }) => (
                  <Select
                    label="Capaian Tahapan Kegiatan (Butir 11a)"
                    value={field.value}
                    onChange={field.onChange}
                    options={CAPAIAN_TAHAPAN_OPTIONS}
                  />
                )}
              />
              <Input
                label="Persentase Capaian (%) (Butir 11b)"
                type="number"
                min={0}
                max={100}
                {...register('persentase_capaian', { valueAsNumber: true })}
                error={errors.persentase_capaian?.message}
              />
              <Controller
                control={control}
                name="kesesuaian_waktu"
                render={({ field }) => (
                  <Select
                    label="Kesesuaian Waktu Pelaksanaan (Butir 12)"
                    value={field.value}
                    onChange={field.onChange}
                    options={KESESUAIAN_WAKTU_OPTIONS}
                  />
                )}
              />
              {kesesuaianWatch === 'false' && (
                <>
                  <Controller
                    control={control}
                    name="alasan_tidak_sesuai"
                    render={({ field }) => (
                      <Select
                        label="Alasan Tidak Sesuai"
                        value={field.value || ''}
                        onChange={field.onChange}
                        options={ALASAN_TIDAK_SESUAI_OPTIONS}
                      />
                    )}
                  />
                  <Input
                    label="Alasan Lainnya (Jika Dipilih)"
                    {...register('alasan_lainnya')}
                  />
                </>
              )}
            </div>
          </Card>

          {/* Bagian 3: Publikasi, Potensi HKI & Bahan Ajar */}
          <Card className="p-4 md:p-6 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">
              3. Luaran Publikasi, HKI & Bahan Ajar (Butir 14 – 16)
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <Controller
                control={control}
                name="publikasi_ada"
                render={({ field }) => (
                  <Select
                    label="Status Publikasi Hasil (Butir 14)"
                    value={field.value}
                    onChange={field.onChange}
                    options={PUBLIKASI_ADA_OPTIONS}
                  />
                )}
              />
              <Input
                label="Judul Artikel Publikasi"
                {...register('judul_artikel')}
              />
              <Input label="Nama Jurnal" {...register('nama_jurnal')} />
              <Input label="Nama Prosiding" {...register('nama_prosiding')} />
              <Input label="Tanggal Publikasi" type="date" {...register('tanggal_publikasi')} />
              <Controller
                control={control}
                name="potensi_hki"
                render={({ field }) => (
                  <Select
                    label="Potensi HKI (Butir 15)"
                    value={field.value}
                    onChange={field.onChange}
                    options={POTENSI_HKI_OPTIONS}
                  />
                )}
              />
              <Controller
                control={control}
                name="status_bahan_ajar"
                render={({ field }) => (
                  <Select
                    label="Hasil sebagai Bahan Ajar (Butir 16)"
                    value={field.value}
                    onChange={field.onChange}
                    options={BAHAN_AJAR_OPTIONS}
                  />
                )}
              />
            </div>
          </Card>

          {/* Bagian 4: Penilaian Umum & Pengesahan Pemonev */}
          <Card className="p-4 md:p-6 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">
              4. Penilaian Umum & Pengesahan Pemonev (Butir 17)
            </h2>
            <Textarea
              label="Penilaian Umum Pemonev"
              rows={4}
              {...register('penilaian_umum')}
              error={errors.penilaian_umum?.message}
            />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="Nama Pemonev"
                {...register('pemonev_nama')}
                error={errors.pemonev_nama?.message}
              />
              <Input
                label="Tanggal Monev"
                type="date"
                {...register('tanggal_monev')}
              />
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-4 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={() => router.push('/sippm/monev')}
                disabled={saving}
              >
                Batal
              </Button>
              <Button type="submit" variant="primary" icon={<Save size={16} />} isLoading={saving}>
                Simpan Instrumen Monev
              </Button>
            </div>
          </Card>
        </form>
      )}
    </div>
  );
}
