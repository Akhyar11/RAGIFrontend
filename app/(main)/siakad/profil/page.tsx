'use client';

import { FEEDER_PUSH_ENABLED } from '@/services/feeder.service';
import React, { useCallback, useEffect, useState } from 'react';
import { Controller, useForm, useWatch, type FieldErrors } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { User, MapPin, Users, UserCheck, Accessibility, School, CalendarDays, GraduationCap, Save, RefreshCw, Database } from 'lucide-react';

import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Select, type SelectOption } from '@/components/ui/Select';
import { Checkbox } from '@/components/ui/Checkbox';
import { Badge } from '@/components/ui/Badge';
import { siakadService } from '@/services/siakad.service';
import { isMahasiswaAktif, mahasiswaStatusLabel } from '@/types/siakad.types';
import { useAuthStore } from '@/store/authStore';
import { formatDate } from '@/lib/utils';

type TabKey = 'biodata' | 'alamat' | 'ortu' | 'wali' | 'khusus' | 'riwayat';
type Anggota = 'ayah' | 'ibu' | 'wali';
type ReferensiMap = Record<string, { kode: string; nama: string; nilai: number | null }[]>;

/** Nilai tetap domain (closed-set), selaras kolom `jenis_kelamin` backend. */
const JENIS_KELAMIN_OPTIONS: SelectOption[] = [
  { value: 'L', label: 'Laki-laki' },
  { value: 'P', label: 'Perempuan' },
];

const digitsOnly = (panjang: number | null, label: string) =>
  z.string().refine((v) => v === '' || (panjang ? v.length === panjang : true) && /^\d+$/.test(v), {
    message: panjang ? `${label} harus ${panjang} digit angka` : `${label} hanya boleh berisi angka`,
  });
const tanggalOpsional = (label: string) =>
  z.string().refine((v) => v === '' || !Number.isNaN(Date.parse(v)), { message: `${label} tidak valid` });
const teks = (maks: number, label: string) => z.string().max(maks, `${label} maksimal ${maks} karakter`);

const profilSchema = z.object({
  nik: digitsOnly(16, 'NIK'),
  nomor_kk: digitsOnly(16, 'No. KK'),
  nisn: digitsOnly(10, 'NISN'),
  tempat_lahir: teks(100, 'Tempat lahir'),
  tanggal_lahir: tanggalOpsional('Tanggal lahir'),
  jenis_kelamin: z.enum(['L', 'P'], { message: 'Jenis kelamin wajib dipilih' }),
  agama: teks(50, 'Agama'),
  telepon: digitsOnly(null, 'Telepon'),
  handphone: digitsOnly(null, 'No. handphone'),
  email: z.string().refine((v) => v === '' || z.string().email().safeParse(v).success, { message: 'Format email tidak valid' }),
  penerima_kps: z.boolean(),
  nomor_kps: teks(50, 'No. KPS'),
  alamat: z.string(),
  rt: teks(10, 'RT'),
  rw: teks(10, 'RW'),
  dusun: teks(100, 'Dusun'),
  kelurahan: teks(100, 'Kelurahan'),
  kecamatan: teks(100, 'Kecamatan'),
  kota: teks(100, 'Kota/Kabupaten'),
  provinsi: teks(100, 'Provinsi'),
  kode_pos: digitsOnly(null, 'Kode pos'),
  jenis_tinggal: teks(50, 'Jenis tinggal'),
  alat_transportasi: teks(50, 'Alat transportasi'),
  nama_ibu_kandung: z.string().trim().min(1, 'Nama ibu kandung wajib diisi'),
  nik_ibu: digitsOnly(16, 'NIK ibu'),
  nama_ayah: teks(150, 'Nama ayah'),
  nik_ayah: digitsOnly(16, 'NIK ayah'),
  nama_wali: teks(150, 'Nama wali'),
  tanggal_lahir_ayah: tanggalOpsional('Tanggal lahir'),
  pendidikan_ayah: teks(100, 'Pendidikan'),
  pekerjaan_ayah: teks(100, 'Pekerjaan'),
  penghasilan_ayah: teks(100, 'Penghasilan'),
  tanggal_lahir_ibu: tanggalOpsional('Tanggal lahir'),
  pendidikan_ibu: teks(100, 'Pendidikan'),
  pekerjaan_ibu: teks(100, 'Pekerjaan'),
  penghasilan_ibu: teks(100, 'Penghasilan'),
  tanggal_lahir_wali: tanggalOpsional('Tanggal lahir'),
  pendidikan_wali: teks(100, 'Pendidikan'),
  pekerjaan_wali: teks(100, 'Pekerjaan'),
  penghasilan_wali: teks(100, 'Penghasilan'),
  kebutuhan_khusus_mahasiswa: z.number().int().min(0),
  kebutuhan_khusus_ayah: z.number().int().min(0),
  kebutuhan_khusus_ibu: z.number().int().min(0),
});
type ProfilForm = z.infer<typeof profilSchema>;

const TAB_FIELDS: Record<Exclude<TabKey, 'riwayat'>, (keyof ProfilForm)[]> = {
  biodata: ['nik', 'nomor_kk', 'nisn', 'tempat_lahir', 'tanggal_lahir', 'jenis_kelamin', 'agama', 'telepon', 'handphone', 'email', 'penerima_kps', 'nomor_kps'],
  alamat: ['alamat', 'rt', 'rw', 'dusun', 'kelurahan', 'kecamatan', 'kota', 'provinsi', 'kode_pos', 'jenis_tinggal', 'alat_transportasi'],
  ortu: ['nama_ayah', 'nik_ayah', 'nama_ibu_kandung', 'nik_ibu', 'tanggal_lahir_ayah', 'pendidikan_ayah', 'pekerjaan_ayah', 'penghasilan_ayah', 'tanggal_lahir_ibu', 'pendidikan_ibu', 'pekerjaan_ibu', 'penghasilan_ibu'],
  wali: ['nama_wali', 'tanggal_lahir_wali', 'pendidikan_wali', 'pekerjaan_wali', 'penghasilan_wali'],
  khusus: ['kebutuhan_khusus_mahasiswa', 'kebutuhan_khusus_ayah', 'kebutuhan_khusus_ibu'],
};

const TABS: { key: TabKey; label: string; icon: React.ReactNode }[] = [
  { key: 'biodata', label: 'Biodata Pribadi', icon: <User size={16} /> },
  { key: 'alamat', label: 'Alamat', icon: <MapPin size={16} /> },
  { key: 'ortu', label: 'Orang Tua', icon: <Users size={16} /> },
  { key: 'wali', label: 'Wali', icon: <UserCheck size={16} /> },
  { key: 'khusus', label: 'Kebutuhan Khusus', icon: <Accessibility size={16} /> },
  { key: 'riwayat', label: 'Riwayat & PDDikti', icon: <GraduationCap size={16} /> },
];

const EMPTY_FORM: ProfilForm = {
  nik: '', nomor_kk: '', nisn: '', tempat_lahir: '', tanggal_lahir: '', jenis_kelamin: 'L', agama: '', telepon: '', handphone: '', email: '',
  penerima_kps: false, nomor_kps: '', alamat: '', rt: '', rw: '', dusun: '', kelurahan: '', kecamatan: '', kota: '', provinsi: '', kode_pos: '',
  jenis_tinggal: '', alat_transportasi: '', nama_ibu_kandung: '', nik_ibu: '', nama_ayah: '', nik_ayah: '', nama_wali: '',
  tanggal_lahir_ayah: '', pendidikan_ayah: '', pekerjaan_ayah: '', penghasilan_ayah: '',
  tanggal_lahir_ibu: '', pendidikan_ibu: '', pekerjaan_ibu: '', penghasilan_ibu: '',
  tanggal_lahir_wali: '', pendidikan_wali: '', pekerjaan_wali: '', penghasilan_wali: '',
  kebutuhan_khusus_mahasiswa: 0, kebutuhan_khusus_ayah: 0, kebutuhan_khusus_ibu: 0,
};

function toFormValues(detail: Record<string, unknown>, fallbackEmail: string): ProfilForm {
  const next: Record<string, unknown> = { ...EMPTY_FORM };
  for (const key of Object.keys(EMPTY_FORM) as (keyof ProfilForm)[]) {
    const raw = detail[key];
    if (typeof EMPTY_FORM[key] === 'boolean') next[key] = Boolean(raw);
    else if (typeof EMPTY_FORM[key] === 'number') next[key] = Number(raw || 0);
    else if (key.startsWith('tanggal_lahir')) next[key] = typeof raw === 'string' ? raw.slice(0, 10) : '';
    else next[key] = raw == null ? '' : String(raw);
  }
  if (!next.email) next.email = fallbackEmail;
  if (next.jenis_kelamin !== 'L' && next.jenis_kelamin !== 'P') next.jenis_kelamin = 'L';
  return next as ProfilForm;
}

export default function MahasiswaProfilPage() {
  const { user } = useAuthStore();
  const [activeTab, setActiveTab] = useState<TabKey>('biodata');
  const [loading, setLoading] = useState(true);
  const [syncingFeeder, setSyncingFeeder] = useState(false);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [mahasiswa, setMahasiswa] = useState<any>(null);
  const [referensi, setReferensi] = useState<ReferensiMap>({});

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ProfilForm>({ resolver: zodResolver(profilSchema), defaultValues: EMPTY_FORM });
  const nilaiKhusus = useWatch({ control, name: ['kebutuhan_khusus_mahasiswa', 'kebutuhan_khusus_ayah', 'kebutuhan_khusus_ibu'] });
  const penerimaKps = useWatch({ control, name: 'penerima_kps' });

  const fetchProfil = useCallback(async () => {
    try {
      const res = await siakadService.getMahasiswaProfil();
      if (res.data) {
        setMahasiswa(res.data);
        reset(toFormValues(res.data, res.data.user?.email || ''));
      }
    } catch {
      toast.error('Gagal memuat profil mahasiswa');
    } finally {
      setLoading(false);
    }
  }, [reset]);

  useEffect(() => {
    let active = true;
    siakadService
      .getMahasiswaProfil()
      .then((res) => {
        if (active && res.data) {
          setMahasiswa(res.data);
          reset(toFormValues(res.data, res.data.user?.email || ''));
        }
      })
      .catch(() => toast.error('Gagal memuat profil mahasiswa'))
      .finally(() => active && setLoading(false));
    siakadService
      .getMahasiswaProfilReferensi()
      .then((res) => setReferensi(res.data || {}))
      .catch(() => toast.error('Gagal memuat daftar pilihan biodata'));
    return () => {
      active = false;
    };
  }, [reset]);

  const onSubmit = async (values: ProfilForm) => {
    try {
      const res = await siakadService.updateMahasiswaProfil(values);
      toast.success(res.message || 'Biodata berhasil diperbarui');
      if (res.data) setMahasiswa(res.data);
    } catch (err) {
      const e = err as { response?: { data?: { message?: string } }; message?: string };
      toast.error(e.response?.data?.message || e.message || 'Gagal menyimpan perubahan');
    }
  };

  /** Validasi gagal: pindah ke tab yang memuat field error pertama agar pengguna melihatnya. */
  const onInvalid = (formErrors: FieldErrors<ProfilForm>) => {
    const firstTab = (Object.keys(TAB_FIELDS) as (keyof typeof TAB_FIELDS)[]).find((tab) =>
      TAB_FIELDS[tab].some((field) => formErrors[field]),
    );
    if (firstTab) setActiveTab(firstTab);
    toast.error('Periksa kembali isian yang belum valid');
  };

  const handleSyncFeeder = async () => {
    try {
      setSyncingFeeder(true);
      const res = await siakadService.syncMahasiswaProfilToFeeder();
      toast.success(res.message || 'Biodata berhasil disinkronkan ke Neo Feeder PDDikti');
      await fetchProfil();
    } catch (err) {
      const e = err as { response?: { data?: { message?: string } }; message?: string };
      toast.error(e.response?.data?.message || e.message || 'Gagal sinkronisasi ke Neo Feeder');
    } finally {
      setSyncingFeeder(false);
    }
  };

  const opsi = (tipe: string): SelectOption[] => (referensi[tipe] || []).map((o) => ({ value: o.nama, label: o.nama }));

  /** Dropdown dari master referensi; nilai tersimpan yang belum ada di master tetap tampil agar tidak hilang. */
  const referensiSelect = (tipe: string, field: keyof ProfilForm, label: string) => (
    <Controller
      control={control}
      name={field}
      render={({ field: f }) => {
        const options = opsi(tipe);
        const current = String(f.value ?? '');
        if (current !== '' && !options.some((o) => o.value === current)) options.unshift({ value: current, label: current });
        return (
          <Select
            label={label}
            options={options}
            value={current}
            onChange={f.onChange}
            placeholder="-- Pilih --"
            isClearable
            error={errors[field]?.message as string | undefined}
          />
        );
      }}
    />
  );

  const kebutuhanKhusus = (field: 'kebutuhan_khusus_mahasiswa' | 'kebutuhan_khusus_ayah' | 'kebutuhan_khusus_ibu', title: string) => {
    const nilai = Number(nilaiKhusus[['kebutuhan_khusus_mahasiswa', 'kebutuhan_khusus_ayah', 'kebutuhan_khusus_ibu'].indexOf(field)] || 0);
    return (
      <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
        <span className="text-xs font-bold text-slate-800 uppercase">{title}</span>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {(referensi.kebutuhan_khusus || []).map((o) => {
            const bit = Number(o.nilai || 0);
            return (
              <Checkbox
                key={o.kode}
                label={`${o.kode} - ${o.nama}`}
                checked={(nilai & bit) !== 0}
                onChange={(e) => setValue(field, e.target.checked ? nilai | bit : nilai & ~bit, { shouldDirty: true })}
              />
            );
          })}
        </div>
      </div>
    );
  };

  const kartuAnggota = (anggota: Anggota, title: string) => {
    const namaField = (anggota === 'ibu' ? 'nama_ibu_kandung' : `nama_${anggota}`) as keyof ProfilForm;
    return (
      <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
        <span className="text-xs font-bold text-slate-800 uppercase flex items-center gap-2">
          <Users size={16} /> {title}
        </span>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Input label={anggota === 'ibu' ? 'Nama Ibu Kandung *' : 'Nama Lengkap'} error={errors[namaField]?.message as string | undefined} {...register(namaField)} />
          {anggota !== 'wali' && (
            <Input
              label="NIK"
              maxLength={16}
              error={errors[`nik_${anggota}` as keyof ProfilForm]?.message as string | undefined}
              {...register(`nik_${anggota}` as keyof ProfilForm)}
            />
          )}
          <Input label="Tanggal Lahir" type="date" error={errors[`tanggal_lahir_${anggota}` as keyof ProfilForm]?.message as string | undefined} {...register(`tanggal_lahir_${anggota}` as keyof ProfilForm)} />
          {referensiSelect('pendidikan', `pendidikan_${anggota}` as keyof ProfilForm, 'Pendidikan')}
          {referensiSelect('pekerjaan', `pekerjaan_${anggota}` as keyof ProfilForm, 'Pekerjaan')}
          {referensiSelect('penghasilan', `penghasilan_${anggota}` as keyof ProfilForm, 'Penghasilan')}
        </div>
      </div>
    );
  };

  const judulSeksi = (judul: string, deskripsi: string) => (
    <div className="border-b border-slate-100 pb-3">
      <h3 className="text-sm font-bold text-slate-900">{judul}</h3>
      <p className="text-xs text-slate-500">{deskripsi}</p>
    </div>
  );

  if (loading) {
    return (
      <div className="space-y-6 animate-fade-in py-12 text-center text-slate-400">
        <RefreshCw className="animate-spin mx-auto mb-3 text-[var(--module-primary)]" size={28} />
        <p className="text-xs font-semibold">Memuat biodata mahasiswa...</p>
      </div>
    );
  }

  const isTransfer = mahasiswa?.jenis_pendaftaran === 'Peserta Didik Pindahan' || Boolean(mahasiswa?.konversi_transfer || mahasiswa?.konversi_id);

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Biodata Mahasiswa"
        description="Kelola biodata pribadi, alamat, data orang tua/wali, dan kebutuhan khusus. Data bersumber dari Neo Feeder PDDikti dan SPMB."
        breadcrumbs={[
          { label: 'Portal SSO', href: '/dashboard' },
          { label: 'SIAKAD', href: '/siakad' },
          { label: 'Biodata Mahasiswa' },
        ]}
        action={
          <div className="flex items-center gap-2 flex-wrap">
            <Button type="button" variant="outline" icon={<RefreshCw size={16} className={syncingFeeder ? 'animate-spin' : ''} />} onClick={handleSyncFeeder} title={FEEDER_PUSH_ENABLED ? undefined : 'Kirim ke Neo Feeder sedang dinonaktifkan'} disabled={!FEEDER_PUSH_ENABLED || syncingFeeder}>
              {syncingFeeder ? 'Sinkronisasi...' : 'Sinkronkan ke Neo Feeder'}
            </Button>
            <Button type="submit" form="form-biodata-mahasiswa" variant="primary" icon={<Save size={16} />} loading={isSubmitting}>
              Simpan Biodata
            </Button>
          </div>
        }
      />

      {/* Ringkasan identitas akademik */}
      <div className="card overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 sm:p-6">
          <div
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[var(--module-primary-subtle)] text-lg font-bold text-[var(--module-primary)]"
            aria-hidden="true"
          >
            {(mahasiswa?.nama_lengkap || user?.username || '?')
              .split(' ')
              .filter(Boolean)
              .slice(0, 2)
              .map((kata: string) => kata[0])
              .join('')
              .toUpperCase()}
          </div>
          <div className="min-w-0 flex-1 space-y-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 truncate">{mahasiswa?.nama_lengkap || user?.username}</h2>
              <p className="text-xs text-slate-500">
                NIM <span className="font-mono font-semibold text-slate-700">{mahasiswa?.nim || user?.username}</span>
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant={isMahasiswaAktif(mahasiswa?.status) ? 'green' : mahasiswa?.status === 'C' ? 'amber' : 'gray'}>{mahasiswaStatusLabel(mahasiswa?.status)}</Badge>
              <Badge variant="blue">{mahasiswa?.program_studi?.nama || '-'} ({mahasiswa?.program_studi?.jenjang || '-'})</Badge>
              {mahasiswa?.angkatan && <Badge variant="purple">Angkatan {mahasiswa.angkatan}</Badge>}
              {isTransfer && <Badge variant="amber">Mahasiswa Pindahan</Badge>}
            </div>
          </div>
        </div>
        <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t border-slate-100 bg-slate-50/60 divide-y sm:divide-y-0 sm:divide-x divide-slate-100">
          {[
            { icon: <School size={16} />, label: 'Kelas', value: mahasiswa?.kelas },
            { icon: <UserCheck size={16} />, label: 'Pembimbing Akademik', value: mahasiswa?.dosen_wali?.nama_lengkap },
            { icon: <CalendarDays size={16} />, label: 'Mulai Masuk', value: mahasiswa?.tanggal_masuk ? formatDate(mahasiswa.tanggal_masuk) : null },
          ].map((item) => (
            <div key={item.label} className="flex items-start gap-3 p-4">
              <span className="mt-0.5 text-slate-400">{item.icon}</span>
              <div className="min-w-0">
                <dt className="text-2xs uppercase tracking-wide text-slate-500">{item.label}</dt>
                <dd className={`text-xs font-semibold truncate ${item.value ? 'text-slate-900' : 'text-slate-400'}`}>{item.value || 'Belum diisi'}</dd>
              </div>
            </div>
          ))}
          <div className="flex items-start gap-3 p-4">
            <span className="mt-0.5 text-slate-400"><Database size={16} /></span>
            <div className="min-w-0">
              <dt className="text-2xs uppercase tracking-wide text-slate-500">Status PDDikti</dt>
              <dd className="pt-0.5">
                <Badge variant={mahasiswa?.id_feeder_biodata ? 'green' : 'amber'}>{mahasiswa?.id_feeder_biodata ? 'Tersinkronisasi' : 'Belum Sinkron'}</Badge>
              </dd>
            </div>
          </div>
        </dl>
      </div>

      {/* Tab navigasi */}
      <div className="flex border-b border-slate-200 gap-2 overflow-x-auto">
        {TABS.map((tab) => (
          <Button
            key={tab.key}
            type="button"
            variant="tab"
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-2 px-4 py-3 text-xs font-semibold rounded-t-lg transition-all border-b-2 cursor-pointer whitespace-nowrap ${
              activeTab === tab.key
                ? 'border-[var(--module-primary)] text-[var(--module-primary)] bg-[var(--module-primary-subtle)]'
                : 'border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-100'
            }`}
          >
            {tab.icon} {tab.label}
          </Button>
        ))}
      </div>

      <form id="form-biodata-mahasiswa" onSubmit={handleSubmit(onSubmit, onInvalid)} noValidate className="space-y-6">
        {activeTab === 'biodata' && (
          <div className="card p-6 space-y-4 animate-fade-in">
            {judulSeksi('Identitas Diri', 'Sesuai KTP/KK dan ijazah. NIM dan nama dikunci; perubahan nama resmi melalui BAAK.')}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <Input label="NIM" value={mahasiswa?.nim || ''} disabled readOnly />
              <Input label="Nama Lengkap" value={mahasiswa?.nama_lengkap || ''} disabled readOnly />
              <Input label="NIK" maxLength={16} error={errors.nik?.message} {...register('nik')} />
              <Input label="No. Kartu Keluarga (KK)" maxLength={16} error={errors.nomor_kk?.message} {...register('nomor_kk')} />
              <Input label="NISN" maxLength={10} error={errors.nisn?.message} {...register('nisn')} />
              <Input label="Tempat Lahir" error={errors.tempat_lahir?.message} {...register('tempat_lahir')} />
              <Input label="Tanggal Lahir" type="date" error={errors.tanggal_lahir?.message} {...register('tanggal_lahir')} />
              <Controller control={control} name="jenis_kelamin" render={({ field }) => (
                <Select label="Jenis Kelamin" options={JENIS_KELAMIN_OPTIONS} value={field.value} onChange={field.onChange} error={errors.jenis_kelamin?.message} />
              )} />
              {referensiSelect('agama', 'agama', 'Agama')}
              <Input label="Telepon" error={errors.telepon?.message} {...register('telepon')} />
              <Input label="No. Handphone" error={errors.handphone?.message} {...register('handphone')} />
              <Input label="Email" type="email" error={errors.email?.message} {...register('email')} />
              <div className="flex items-end pb-2">
                <Controller control={control} name="penerima_kps" render={({ field }) => (
                  <Checkbox label="Penerima KPS" checked={field.value} onChange={(e) => field.onChange(e.target.checked)} />
                )} />
              </div>
              {penerimaKps && <Input label="No. KPS" error={errors.nomor_kps?.message} {...register('nomor_kps')} />}
            </div>
          </div>
        )}

        {activeTab === 'alamat' && (
          <div className="card p-6 space-y-4 animate-fade-in">
            {judulSeksi('Alamat & Tempat Tinggal', 'Alamat domisili untuk surat-menyurat dan pelaporan PDDikti.')}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="md:col-span-2 lg:col-span-3">
                <Textarea label="Alamat (Jalan / Kompleks / No. Rumah)" rows={2} error={errors.alamat?.message} {...register('alamat')} />
              </div>
              <Input label="RT" error={errors.rt?.message} {...register('rt')} />
              <Input label="RW" error={errors.rw?.message} {...register('rw')} />
              <Input label="Dusun" error={errors.dusun?.message} {...register('dusun')} />
              <Input label="Kelurahan / Desa" error={errors.kelurahan?.message} {...register('kelurahan')} />
              <Input label="Kecamatan" error={errors.kecamatan?.message} {...register('kecamatan')} />
              <Input label="Kota / Kabupaten" error={errors.kota?.message} {...register('kota')} />
              <Input label="Provinsi" error={errors.provinsi?.message} {...register('provinsi')} />
              <Input label="Kode Pos" error={errors.kode_pos?.message} {...register('kode_pos')} />
              {referensiSelect('jenis_tinggal', 'jenis_tinggal', 'Jenis Tinggal')}
              {referensiSelect('alat_transportasi', 'alat_transportasi', 'Alat Transportasi')}
            </div>
          </div>
        )}

        {activeTab === 'ortu' && (
          <div className="card p-6 space-y-4 animate-fade-in">
            {judulSeksi('Data Orang Tua', 'Nama Ibu Kandung wajib valid sesuai ketentuan data pokok PDDikti.')}
            <div className="space-y-4">
              {kartuAnggota('ayah', 'Ayah Kandung')}
              {kartuAnggota('ibu', 'Ibu Kandung')}
            </div>
          </div>
        )}

        {activeTab === 'wali' && (
          <div className="card p-6 space-y-4 animate-fade-in">
            {judulSeksi('Data Wali', 'Opsional; diisi jika mahasiswa tinggal atau dibiayai oleh wali.')}
            {kartuAnggota('wali', 'Wali')}
          </div>
        )}

        {activeTab === 'khusus' && (
          <div className="card p-6 space-y-4 animate-fade-in">
            {judulSeksi('Kebutuhan Khusus', 'Centang kebutuhan khusus yang berlaku; kosongkan bila tidak ada.')}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {kebutuhanKhusus('kebutuhan_khusus_mahasiswa', 'Mahasiswa')}
              {kebutuhanKhusus('kebutuhan_khusus_ayah', 'Ayah')}
              {kebutuhanKhusus('kebutuhan_khusus_ibu', 'Ibu')}
            </div>
          </div>
        )}

        {activeTab === 'riwayat' && (
          <div className="card p-6 space-y-4 animate-fade-in">
            {judulSeksi('Riwayat Akademik & Status Neo Feeder', 'Rekaman registrasi mahasiswa yang dilaporkan ke PDDikti.')}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <span className="text-slate-500 block">Program Studi</span>
                <strong className="text-slate-900 block">{mahasiswa?.program_studi?.nama || '-'} ({mahasiswa?.program_studi?.jenjang || '-'})</strong>
                <span className="text-2xs text-slate-500 block">Fakultas {mahasiswa?.program_studi?.fakultas?.nama || '-'}</span>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <span className="text-slate-500 block">Jalur Masuk</span>
                <strong className="text-slate-900 block">{mahasiswa?.jalur_masuk || '-'}</strong>
                <span className="text-2xs text-slate-500 block">{isTransfer ? 'Peserta Didik Pindahan' : 'Peserta Didik Baru'}</span>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <span className="text-slate-500 block">Angkatan & Tanggal Masuk</span>
                <strong className="text-slate-900 block">{mahasiswa?.angkatan || '-'}</strong>
                <span className="text-2xs text-slate-500 block">Terdaftar sejak {mahasiswa?.tanggal_masuk ? formatDate(mahasiswa.tanggal_masuk) : '-'}</span>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <span className="text-slate-500 block">ID Neo Feeder</span>
                <span className="font-mono text-2xs text-slate-700 block">Biodata: {mahasiswa?.id_feeder_biodata || mahasiswa?.id_feeder || 'Belum disinkronkan'}</span>
                <span className="font-mono text-2xs text-slate-700 block">Riwayat: {mahasiswa?.id_feeder_riwayat || 'Belum disinkronkan'}</span>
              </div>
            </div>
          </div>
        )}
      </form>
    </div>
  );
}
