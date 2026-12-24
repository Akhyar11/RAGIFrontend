'use client';

import { useEffect, useMemo, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useForm, useWatch, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, Save, BookOpen, Users, MapPin, CalendarDays, Snowflake, Projector, Wifi, Star, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { AsyncSelect } from '@/components/ui/AsyncSelect';
import { Card, CardBody } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { PeriodeSelector } from '@/components/siakad/PeriodeSelector';
import { SIAKAD_OPTION_TYPES, useSiakadOptions } from '@/lib/siakad-options';
import { DataTable, type ColumnDef } from '@/components/ui/DataTable';
import { DropdownMenu } from '@/components/ui/DropdownMenu';
import { siakadService } from '@/services/siakad.service';
import { getApiErrorMessage } from '@/lib/utils';
import toast from 'react-hot-toast';

const kelasSchema = z.object({
  mata_kuliah_id: z.number({ error: 'Mata kuliah wajib dipilih' }).min(1, 'Mata kuliah wajib dipilih'),
  tahun_akademik_id: z.number({ error: 'Periode akademik wajib dipilih' }).min(1, 'Periode akademik wajib dipilih'),
  program_studi_id: z.number({ error: 'Program studi wajib dipilih' }).min(1, 'Program studi wajib dipilih'),
  ruangan_id: z.number({ error: 'Ruangan wajib dipilih' }).min(1, 'Ruangan wajib dipilih'),
  dosen_id: z.number({ error: 'Dosen pengampu wajib dipilih' }).min(1, 'Dosen pengampu wajib dipilih'),
  team_teaching_dosen_ids: z.array(z.number()).optional(),
  kode_kelas: z.string().min(2, 'Kode kelas minimal 2 karakter').max(50, 'Kode kelas maksimal 50 karakter'),
  nama_kelas: z.string().min(3, 'Nama kelas minimal 3 karakter').max(150, 'Nama kelas maksimal 150 karakter'),
  kapasitas: z.number({ error: 'Kapasitas wajib diisi' }).min(1, 'Kapasitas minimal 1 kursi'),
  kuota_krs: z.number({ error: 'Kuota KRS wajib diisi' }).min(1, 'Kuota minimal 1 mahasiswa'),
  hari: z.string().min(1, 'Hari wajib dipilih'),
  jam_mulai: z.string().min(1, 'Jam mulai wajib diisi'),
  jam_selesai: z.string().min(1, 'Jam selesai wajib diisi'),
  is_gabungan: z.boolean().optional(),
  gabungan_program_studi_ids: z.array(z.number()).optional(),
  tipe_sesi: z.enum(['gabungan', 'teori', 'praktik']).optional(),
  parent_kelas_id: z.number().nullable().optional(),
  rombel_ids: z.array(z.number()).min(1, 'Rombel wajib dipilih'),
}).refine((f) => !f.jam_mulai || !f.jam_selesai || f.jam_selesai > f.jam_mulai, { path: ['jam_selesai'], message: 'Harus setelah jam mulai' });

export type KelasFormValues = z.infer<typeof kelasSchema>;

export interface KelasFormInitial {
  mata_kuliah_id: number;
  tahun_akademik_id: number;
  program_studi_id: number;
  ruangan_id: number;
  dosen_id: number;
  team_teaching_dosen_ids: number[];
  kode_kelas: string;
  nama_kelas: string;
  kapasitas: number;
  kuota_krs: number;
  hari: string;
  jam_mulai: string;
  jam_selesai: string;
  is_gabungan: boolean;
  gabungan_program_studi_ids: number[];
  tipe_sesi: 'gabungan' | 'teori' | 'praktik';
  parent_kelas_id: number | null;
  rombel_ids: number[];
  mata_kuliah_label: string;
}

interface DosenSumber {
  id: number;
  nama_lengkap: string;
  nidn: string | null;
  sks?: number | null;
}

interface SumberMk {
  mata_kuliah_id: number;
  kode_mk: string;
  nama: string;
  total_sks: number;
  rps: { kode: string; tahun_ajaran: string; dosen: DosenSumber[] } | null;
  rombel: { id: number; nama: string; prodi: string | null; dosen: DosenSumber[] }[];
}

const opsiDosen = (d: DosenSumber) => ({ value: d.id, label: `${d.nama_lengkap} — NIDN ${d.nidn || '-'}` });

interface BarisDosen {
  id: number;
  nama: string;
  nidn: string | null;
  utama: boolean;
  sks: number | null;
  kelas: string[];
}

function SectionTitle({ step, title, description, icon }: { step: string; title: string; description: string; icon: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 pb-4 border-b border-slate-100">
      <span
        className="flex items-center justify-center w-8 h-8 rounded-lg shrink-0"
        style={{ background: 'var(--module-primary-subtle)', color: 'var(--module-primary)' }}
      >
        {icon}
      </span>
      <div>
        <p className="text-xs font-extrabold text-slate-900">
          <span style={{ color: 'var(--module-primary)' }}>{step}.</span> {title}
        </p>
        <p className="text-xs text-slate-500 mt-0.5">{description}</p>
      </div>
    </div>
  );
}

export interface KelasFormProps {
  mode: 'create' | 'edit';
  kelasId?: number;
  initialValues?: Partial<KelasFormInitial> | null;
  loadingInitial?: boolean;
  title: string;
  description: string;
  breadcrumbLabel: string;
  submitLabel: string;
}

export default function KelasForm({
  mode,
  kelasId,
  initialValues,
  loadingInitial = false,
  title,
  description,
  breadcrumbLabel,
  submitLabel,
}: KelasFormProps) {
  const router = useRouter();

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<KelasFormValues>({
    resolver: zodResolver(kelasSchema),
    defaultValues: {
      mata_kuliah_id: 0,
      tahun_akademik_id: 0,
      program_studi_id: 0,
      ruangan_id: 0,
      dosen_id: 0,
      team_teaching_dosen_ids: [],
      kode_kelas: '',
      nama_kelas: '',
      kapasitas: 40,
      kuota_krs: 40,
      hari: 'senin',
      jam_mulai: '08:00',
      jam_selesai: '10:30',
      is_gabungan: false,
      gabungan_program_studi_ids: [],
      tipe_sesi: 'gabungan' as const,
      parent_kelas_id: null,
      rombel_ids: [],
    },
  });

  const programStudiId = watch('program_studi_id');
  const mataKuliahId = watch('mata_kuliah_id');
  const dosenId = watch('dosen_id');
  const tahunAkademikId = watch('tahun_akademik_id');
  const tipeSesi = watch('tipe_sesi');
  const parentKelasId = watch('parent_kelas_id');
  const hariOptions = useSiakadOptions(SIAKAD_OPTION_TYPES.HARI_KULIAH);
  const [parentCandidates, setParentCandidates] = useState<any[]>([]);
  const [sumber, setSumber] = useState<SumberMk[]>([]);
  const [memuatSumber, setMemuatSumber] = useState(false);
  const rombelIds = useWatch({ control, name: 'rombel_ids' });

  const isGabungan = useWatch({ control, name: 'is_gabungan' });
  const gabunganIds = useWatch({ control, name: 'gabungan_program_studi_ids' });
  const kunciGabungan = isGabungan ? (gabunganIds || []).join(',') : '';

  // Mata kuliah, rombel, dan dosen mengikuti Distribusi Mengajar (dosen: RPS lebih dulu).
  useEffect(() => {
    if (!tahunAkademikId || !programStudiId) return;
    let aktif = true;
    void Promise.resolve().then(() => {
      setMemuatSumber(true);
      setSumber([]);
    });
    siakadService
      .getSumberKelas({
        tahun_akademik_id: tahunAkademikId,
        program_studi_id: programStudiId,
        gabungan_program_studi_ids: kunciGabungan ? kunciGabungan.split(',').map(Number) : undefined,
      })
      .then((res: any) => {
        if (aktif) setSumber(res.data || []);
      })
      .catch((err: any) => toast.error(getApiErrorMessage(err, 'Gagal memuat distribusi mata kuliah')))
      .finally(() => {
        if (aktif) setMemuatSumber(false);
      });
    return () => {
      aktif = false;
    };
  }, [tahunAkademikId, programStudiId, kunciGabungan]);

  const mkSumber = useMemo(() => sumber.find((m) => m.mata_kuliah_id === mataKuliahId), [sumber, mataKuliahId]);
  const dosenSumber = useMemo(() => {
    if (!mkSumber || !rombelIds?.length) return [];
    if (mkSumber.rps) return mkSumber.rps.dosen;
    const semua = mkSumber.rombel.filter((r) => rombelIds.includes(r.id)).flatMap((r) => r.dosen);
    return semua.filter((d, i) => semua.findIndex((x) => x.id === d.id) === i);
  }, [mkSumber, rombelIds]);
  const dosenTerkunci = dosenSumber.length > 0;
  const [dosenDipilih, setDosenDipilih] = useState<Record<number, DosenSumber>>({});

  useEffect(() => {
    if (!dosenSumber.length) return;
    setValue('dosen_id', dosenSumber[0].id, { shouldValidate: true });
    setValue('team_teaching_dosen_ids', dosenSumber.slice(1).map((d) => d.id));
  }, [dosenSumber, setValue]);

  useEffect(() => {
    if (!tahunAkademikId) {
      setParentCandidates([]);
      return;
    }
    // Induk boleh beda MK (teori MK sendiri, praktik MK sendiri); syarat hanya satu periode.
    siakadService.getKelas({ tahun_akademik_id: tahunAkademikId }).then((res: any) => {
      const list: any[] = res.data || [];
      setParentCandidates(
        list.filter(
          (k: any) =>
            !k.parent_kelas_id &&
            (mode === 'edit' ? Number(k.id) !== Number(kelasId) : true)
        )
      );
    }).catch(() => setParentCandidates([]));
  }, [tahunAkademikId, mode, kelasId]);

  useEffect(() => {
    const init = async () => {
      try {
        const [dRes, pRes, rRes, taRes] = await Promise.all([
          siakadService.getDosens({ per_page: 300 }),
          siakadService.getProdi(),
          siakadService.getRefRuangan(),
          siakadService.getTahunAkademiks(),
        ]);

        const prodis: any[] = pRes.data || [];
        const dosens: any[] = dRes.data || [];
        const ruangans: any[] = rRes.data || [];
        const periods: any[] = taRes.data || [];

        const activePeriod = periods.find((t) => t.is_active) || periods[0];
        const defaultRoom = ruangans[0];

        try {
          sessionStorage.setItem('siakad-ref-prodi', JSON.stringify(prodis));
          sessionStorage.setItem('siakad-ref-dosen', JSON.stringify(dosens));
          sessionStorage.setItem('siakad-ref-ruangan', JSON.stringify(ruangans));
        } catch {}

        // Mode edit: nilai awal diisi dari data kelas oleh parent via initialValues
        if (mode === 'create') {
          reset({
            mata_kuliah_id: 0,
            tahun_akademik_id: activePeriod?.id || 0,
            program_studi_id: prodis[0]?.id || 0,
            ruangan_id: defaultRoom?.id || 0,
            dosen_id: 0,
            team_teaching_dosen_ids: [],
            kode_kelas: '',
            nama_kelas: '',
            kapasitas: defaultRoom?.kapasitas || 40,
            kuota_krs: defaultRoom?.kapasitas || 40,
            hari: 'senin',
            jam_mulai: '08:00',
            jam_selesai: '10:30',
            is_gabungan: false,
            gabungan_program_studi_ids: [],
            tipe_sesi: 'gabungan' as const,
            parent_kelas_id: null,
            rombel_ids: [],
          });
        }
      } catch {
        toast.error('Gagal memuat opsi referensi kelas');
      }
    };
    init();
  }, [reset, mode, kelasId]);

  // Terapkan nilai awal mode edit setelah referensi siap
  useEffect(() => {
    if (mode === 'edit' && initialValues) {
      reset({
        mata_kuliah_id: initialValues.mata_kuliah_id || 0,
        tahun_akademik_id: initialValues.tahun_akademik_id || 0,
        program_studi_id: initialValues.program_studi_id || 0,
        ruangan_id: initialValues.ruangan_id || 0,
        dosen_id: initialValues.dosen_id || 0,
        team_teaching_dosen_ids: initialValues.team_teaching_dosen_ids || [],
        kode_kelas: initialValues.kode_kelas || '',
        nama_kelas: initialValues.nama_kelas || '',
        kapasitas: initialValues.kapasitas || 40,
        kuota_krs: initialValues.kuota_krs || 40,
        hari: initialValues.hari || 'senin',
        jam_mulai: initialValues.jam_mulai || '08:00',
        jam_selesai: initialValues.jam_selesai || '10:30',
        is_gabungan: initialValues.is_gabungan || false,
        gabungan_program_studi_ids: initialValues.gabungan_program_studi_ids || [],
        tipe_sesi: initialValues.tipe_sesi || 'gabungan',
        parent_kelas_id: initialValues.parent_kelas_id ?? null,
        rombel_ids: initialValues.rombel_ids || [],
      });
    }
  }, [mode, initialValues, reset]);

  const refCache = useMemo(() => {
    const read = (key: string) => {
      try {
        return JSON.parse(sessionStorage.getItem(key) || '[]');
      } catch {
        return [];
      }
    };
    if (typeof window === 'undefined') return { prodis: [], dosens: [], ruangans: [] };
    return {
      prodis: read('siakad-ref-prodi'),
      dosens: read('siakad-ref-dosen'),
      ruangans: read('siakad-ref-ruangan'),
    };
  }, [programStudiId, mataKuliahId, dosenId, tahunAkademikId]);

  const prodiOptions = useMemo(
    () =>
      (refCache.prodis as any[]).map((p: any) => ({
        value: p.id,
        label: `${p.nama}${p.jenjang ? ` (${p.jenjang})` : ''}`,
      })),
    [refCache]
  );

  const mkOptions = useMemo(
    () => {
      const list = sumber.map((m) => ({ value: m.mata_kuliah_id, label: `${m.kode_mk} — ${m.nama} (${m.total_sks} SKS)` }));
      // Kelas lama yang mata kuliahnya tidak ada di distribusi tetap tampil namanya.
      if (initialValues?.mata_kuliah_id && !list.some((o) => o.value === initialValues.mata_kuliah_id)) {
        list.push({ value: initialValues.mata_kuliah_id, label: initialValues.mata_kuliah_label || '-' });
      }
      return list;
    },
    [sumber, initialValues]
  );
  const rombelOptions = useMemo(() => (mkSumber?.rombel || []).map((r) => ({ value: r.id, label: r.prodi ? `${r.nama} — ${r.prodi}` : r.nama })), [mkSumber]);

  const loadDosenOptions = useCallback(
    async (keyword: string) => {
      try {
        const res = await siakadService.getDosens({ per_page: 50, search: keyword || undefined });
        const list: any[] = res.data || refCache.dosens;
        const q = keyword.toLowerCase();

        const filtered = list.filter((d: any) =>
          !keyword
            ? true
            : d.nama_lengkap?.toLowerCase().includes(q) || d.nidn?.includes(keyword)
        );

        return filtered.map((d: DosenSumber) => ({ ...opsiDosen(d), data: d }));
      } catch {
        return [];
      }
    },
    [refCache.dosens]
  );

  const loadRuanganOptions = async (keyword: string) => {
    try {
      const res = await siakadService.getRefRuangan({ search: keyword || undefined });
      const list: any[] = res.data || refCache.ruangans;
      const q = keyword.toLowerCase();
      return list
        .filter((r: any) =>
          !keyword
            ? true
            : r.nama?.toLowerCase().includes(q) ||
              r.kode?.toLowerCase().includes(q) ||
              r.gedung?.nama?.toLowerCase().includes(q)
        )
        .map((r: any) => ({
          value: r.id,
          label: `${r.nama} (${r.kode}) — ${r.gedung?.nama || ''} • ${r.kapasitas} kursi`,
          raw: r,
        }));
    } catch {
      return [];
    }
  };

  const timIds = useWatch({ control, name: 'team_teaching_dosen_ids' });

  const barisDosen: BarisDosen[] = useMemo(() => {
    const namaRombel = (mkSumber?.rombel || []).filter((r) => rombelIds?.includes(r.id));
    const ids = [dosenId, ...(timIds || []).filter((id) => id !== dosenId)].filter(Boolean);
    return ids.map((id, i) => {
      const data: any = dosenSumber.find((d) => d.id === id) || (refCache.dosens as any[]).find((d: any) => d.id === id) || dosenDipilih[id];
      const diajar = mkSumber?.rps ? namaRombel : namaRombel.filter((r) => r.dosen.some((d) => d.id === id));
      return {
        id,
        nama: data?.nama_lengkap || `Dosen ID ${id}`,
        nidn: data?.nidn || null,
        utama: i === 0 && id === dosenId,
        sks: data?.sks ?? mkSumber?.total_sks ?? null,
        kelas: (diajar.length ? diajar : namaRombel).map((r) => r.nama),
      };
    });
  }, [dosenId, timIds, dosenSumber, mkSumber, rombelIds, refCache.dosens, dosenDipilih]);

  const susunDosen = (ids: number[]) => {
    setValue('dosen_id', ids[0] || 0, { shouldValidate: true });
    setValue('team_teaching_dosen_ids', ids.slice(1));
  };
  const idDosen = barisDosen.map((b) => b.id);

  const kolomDosen: ColumnDef<BarisDosen>[] = [
    {
      key: 'nama',
      label: 'DOSEN',
      render: (b) => (
        <div>
          <span className="block text-xs font-bold text-slate-800">{b.nama}</span>
          {b.nidn && <span className="font-mono text-2xs text-slate-400 block">NIDN: {b.nidn}</span>}
        </div>
      ),
    },
    { key: 'peran', label: 'PERAN', render: (b) => <Badge variant={b.utama ? 'blue' : 'gray'}>{b.utama ? 'Pengampu Utama' : 'Pendamping'}</Badge> },
    { key: 'sks', label: 'SKS', align: 'center', render: (b) => <span className="font-mono font-bold text-slate-700 text-xs">{b.sks != null ? `${b.sks} SKS` : '-'}</span> },
    {
      key: 'kelas',
      label: 'KELAS',
      render: (b) =>
        b.kelas.length ? (
          <div className="flex flex-wrap gap-2">
            {b.kelas.map((nama) => (
              <Badge key={nama} variant="gray" className="text-2xs font-mono">
                {nama}
              </Badge>
            ))}
          </div>
        ) : (
          <span className="text-slate-400 italic text-2xs">-</span>
        ),
    },
  ];
  // Dosen dari RPS atau distribusi tidak diubah di sini.
  if (!dosenTerkunci) {
    kolomDosen.push({
      key: 'aksi',
      label: 'AKSI',
      align: 'center',
      render: (b) => (
        <div className="flex justify-center">
          <DropdownMenu
            items={[
              ...(b.utama ? [] : [{ label: 'Jadikan Pengampu Utama', icon: <Star size={14} />, onClick: () => susunDosen([b.id, ...idDosen.filter((id) => id !== b.id)]) }]),
              { label: 'Hapus', icon: <Trash2 size={14} />, variant: 'danger' as const, onClick: () => susunDosen(idDosen.filter((id) => id !== b.id)) },
            ]}
          />
        </div>
      ),
    });
  }

  // Nama dan kode kelas dibentuk dari mata kuliah dan rombel; kode terkunci saat ubah.
  const isiNama = (mk: SumberMk | undefined, ids: number[]) => {
    const rombel = [...new Set((mk?.rombel || []).filter((r) => ids.includes(r.id)).map((r) => r.nama))].join('+');
    if (!mk || !rombel) return;
    setValue('nama_kelas', `${mk.nama} ${rombel}`, { shouldValidate: true });
    if (mode === 'create') setValue('kode_kelas', `${mk.kode_mk}-${rombel}`, { shouldValidate: true });
  };

  const kosongkanKelas = () => {
    setValue('rombel_ids', []);
    setValue('dosen_id', 0);
    setValue('team_teaching_dosen_ids', []);
    setValue('nama_kelas', '');
    setValue('kode_kelas', '');
  };

  const handleProdiChange = (val: any) => {
    setValue('program_studi_id', Number(val), { shouldValidate: true });
    setValue('mata_kuliah_id', 0);
    kosongkanKelas();
  };

  const handleMkChange = (val: any) => {
    const mkId = Number(val);
    kosongkanKelas();
    setValue('mata_kuliah_id', mkId, { shouldValidate: true });
    // Hanya satu rombel: langsung dipilihkan.
    const mk = sumber.find((m) => m.mata_kuliah_id === mkId);
    if (mk?.rombel.length === 1) {
      setValue('rombel_ids', [mk.rombel[0].id], { shouldValidate: true });
      isiNama(mk, [mk.rombel[0].id]);
    }
  };

  const onSubmit = async (values: KelasFormValues) => {
    try {
      if (mode === 'edit' && kelasId) {
        await siakadService.updateKelas(kelasId, {
          nama_kelas: values.nama_kelas,
          ruangan_id: values.ruangan_id,
          dosen_id: values.dosen_id,
          team_teaching_dosen_ids: values.team_teaching_dosen_ids || [],
          kapasitas: values.kapasitas,
          kuota_krs: values.kuota_krs,
          hari: values.hari,
          jam_mulai: values.jam_mulai,
          jam_selesai: values.jam_selesai,
          is_gabungan: values.is_gabungan || false,
          gabungan_program_studi_ids: values.gabungan_program_studi_ids || [],
          tipe_sesi: values.tipe_sesi || 'gabungan',
          parent_kelas_id: values.parent_kelas_id ?? null,
          rombel_ids: values.rombel_ids || [],
        });
        toast.success('Jadwal perkuliahan berhasil diperbarui');
      } else {
        await siakadService.createKelas({
          ...values,
          team_teaching_dosen_ids: values.team_teaching_dosen_ids || [],
        });
        toast.success('Jadwal perkuliahan baru berhasil dibuka');
      }
      router.push('/siakad/perkuliahan/kelas');
    } catch (err: any) {
      toast.error(err.response?.data?.message || err.message || (mode === 'edit' ? 'Gagal memperbarui jadwal perkuliahan' : 'Gagal membuka jadwal perkuliahan baru'));
    }
  };

  const isEdit = mode === 'edit';

  if (loadingInitial) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[40vh] text-slate-400">
        <span className="text-xs font-bold animate-pulse">Memuat data jadwal perkuliahan...</span>
      </div>
    );
  }

  return (
    <div className="space-y-4 animate-fade-in">
      <PageHeader
        title={title}
        description={description}
        breadcrumbs={[
          { label: 'Portal SSO', href: '/dashboard' },
          { label: 'SIAKAD', href: '/siakad' },
          { label: 'Jadwal Perkuliahan', href: '/siakad/perkuliahan/kelas' },
          { label: breadcrumbLabel },
        ]}
        action={
          <Button
            variant="outline"
            icon={<ArrowLeft size={16} />}
            onClick={() => router.push('/siakad/perkuliahan/kelas')}
            style={{ borderColor: 'var(--module-primary)', color: 'var(--module-primary)' }}
          >
            Kembali
          </Button>
        }
      />

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <Card>
          <CardBody className="space-y-4">
            <div className="flex items-end justify-between gap-4 flex-wrap">
              <div className="flex-1 min-w-[260px]">
                <SectionTitle
                  step="0"
                  title="Periode Akademik Aktif"
                  description="Semester tempat kelas ini dibuka."
                  icon={<CalendarDays size={16} />}
                />
              </div>
              <Controller
                name="tahun_akademik_id"
                control={control}
                render={({ field }) => (
                  <PeriodeSelector
                    value={field.value || null}
                    onChange={(id) => {
                      if (field.value && field.value !== id) {
                        setValue('mata_kuliah_id', 0);
                        kosongkanKelas();
                      }
                      field.onChange(id);
                    }}
                    required
                    isDisabled={isEdit}
                    hint={isEdit ? 'Periode terkunci mengikuti kelas yang dibuka' : undefined}
                    error={errors.tahun_akademik_id?.message}
                  />
                )}
              />
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardBody className="space-y-4">
            <SectionTitle
              step="1"
              title="Identitas Mata Kuliah & Program Studi"
              description="Pilih program studi, lalu mata kuliah."
              icon={<BookOpen size={16} />}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <Controller
                name="program_studi_id"
                control={control}
                render={({ field }) => (
                  <Select
                    label="Program Studi"
                    required
                    placeholder="Pilih program studi..."
                    options={prodiOptions}
                    value={field.value || ''}
                    onChange={handleProdiChange}
                    isDisabled={isEdit}
                    error={errors.program_studi_id?.message}
                  />
                )}
              />

              <div className="md:col-span-2">
                <Controller
                  name="mata_kuliah_id"
                  control={control}
                  render={({ field }) => (
                    <Select
                      label="Mata Kuliah Ditawarkan"
                      required
                      placeholder="Cari kode / nama mata kuliah..."
                      options={mkOptions}
                      value={field.value || ''}
                      onChange={handleMkChange}
                      isDisabled={isEdit}
                      error={errors.mata_kuliah_id?.message}
                      hint={
                        isEdit
                          ? 'Mata kuliah terkunci mengikuti kelas yang dibuka'
                          : memuatSumber
                            ? 'Memuat distribusi...'
                            : sumber.length
                              ? 'Sesuai Distribusi Mata Kuliah semester ini'
                              : 'Belum ada Distribusi Mata Kuliah untuk prodi dan semester ini'
                      }
                    />
                  )}
                />
              </div>

              <Controller
                name="rombel_ids"
                control={control}
                render={({ field }) => (
                  <AsyncSelect
                    // Daftar rombel berubah mengikuti mata kuliah dan prodi gabungan.
                    key={rombelOptions.map((o) => o.value).join(',')}
                    label="Rombel"
                    required
                    isMulti
                    placeholder={mataKuliahId ? 'Pilih rombel...' : 'Pilih mata kuliah dulu'}
                    defaultOptions={rombelOptions}
                    loadOptions={async (cari: string) => rombelOptions.filter((o) => o.label.toLowerCase().includes(cari.toLowerCase()))}
                    value={rombelOptions.filter((o) => (field.value || []).includes(o.value))}
                    onChange={(vals: any) => {
                      const ids = (vals || []).map((v: { value: number }) => Number(v.value));
                      field.onChange(ids);
                      isiNama(mkSumber, ids);
                    }}
                    error={errors.rombel_ids?.message}
                  />
                )}
              />

              <Input
                label="Kode Kelas Internal"
                required
                placeholder="cth. IF101-A"
                disabled={isEdit}
                error={errors.kode_kelas?.message}
                {...register('kode_kelas')}
              />

              <div>
                <Input
                  label="Nama Kelas Lengkap"
                  required
                  placeholder="cth. Algoritma & Pemrograman 25A"
                  error={errors.nama_kelas?.message}
                  {...register('nama_kelas')}
                />
              </div>

              <div className="md:col-span-3 flex items-start gap-2.5 p-3 bg-slate-50 border border-slate-200 rounded-xl">
                <Controller
                  name="is_gabungan"
                  control={control}
                  render={({ field }) => (
                    <input
                      type="checkbox"
                      checked={!!field.value}
                      onChange={(e) => field.onChange(e.target.checked)}
                      className="mt-1 rounded text-primary-600 focus:ring-primary-500 cursor-pointer"
                    />
                  )}
                />
                <div className="flex-1">
                  <span className="text-xs font-extrabold text-slate-900 block">Kelas Gabungan (lintas prodi)</span>
                  <span className="text-2xs text-slate-500 block">Satu jadwal, satu pengampu, dan satu penilaian OBE dipakai bersama beberapa prodi. Mahasiswa tiap prodi peserta bisa KRS ke kelas ini.</span>
                  {watch('is_gabungan') && (
                    <div className="mt-2">
                      <Controller
                        name="gabungan_program_studi_ids"
                        control={control}
                        render={({ field }) => (
                          <Select
                            label="Prodi Peserta Gabungan"
                            required
                            placeholder="Pilih prodi peserta..."
                            options={prodiOptions}
                            value={field.value || []}
                            onChange={(vals: any) => field.onChange((vals || []).map(Number))}
                            isMulti
                            hint="Homebase + prodi terpilih bisa mengisi KRS ke kelas ini"
                            error={errors.gabungan_program_studi_ids?.message}
                          />
                        )}
                      />
                    </div>
                  )}
                </div>
              </div>
              <div className="md:col-span-3 grid grid-cols-1 md:grid-cols-3 gap-4 p-3 bg-slate-50 border border-slate-200 rounded-xl">
                <Controller
                  name="tipe_sesi"
                  control={control}
                  render={({ field }) => (
                    <Select
                      label="Tipe Sesi Kelas"
                      required
                      placeholder="Pilih tipe sesi..."
                      options={[
                        { value: 'gabungan', label: 'Gabungan (teori+praktik satu jadwal)' },
                        { value: 'teori', label: 'Teori — induk gabungan' },
                        { value: 'praktik', label: 'Praktik — anak per rombel' },
                      ]}
                      value={field.value || 'gabungan'}
                      onChange={(val: any) => {
                        field.onChange(val);
                        if (val !== 'praktik') setValue('parent_kelas_id', null, { shouldValidate: true });
                      }}
                      hint={tipeSesi === 'teori' ? 'Satu jadwal besar untuk 2 rombel (cth. 24A+24B)' : tipeSesi === 'praktik' ? 'Wajib pilih induk teori + rombel sendiri' : 'Kelas biasa satu jadwal'}
                      error={errors.tipe_sesi?.message}
                    />
                  )}
                />
                <Controller
                  name="parent_kelas_id"
                  control={control}
                  render={({ field }) => (
                    <Select
                      label="Kelas Induk Teori"
                      placeholder={tipeSesi === 'praktik' ? 'Pilih induk teori...' : 'Hanya untuk sesi praktik'}
                      options={parentCandidates.map((k: any) => ({ value: k.id, label: `${k.kode_kelas} — ${k.nama_kelas}${k.mata_kuliah ? ` (${k.mata_kuliah.kode_mk})` : ''}` }))}
                      value={field.value || ''}
                      onChange={(val: any) => field.onChange(val ? Number(val) : null)}
                      isDisabled={tipeSesi !== 'praktik'}
                      isClearable
                      hint="Anak praktik wajib satu periode dengan induk; MK boleh beda (teori & praktikum MK sendiri)"
                      error={errors.parent_kelas_id?.message}
                    />
                  )}
                />
                {tipeSesi === 'praktik' && !parentKelasId && (
                  <p className="md:col-span-3 text-2xs text-amber-700 font-bold">Pilih kelas induk teori terlebih dahulu agar jadwal praktik terhubung ke teori gabungannya.</p>
                )}
              </div>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardBody className="space-y-4">
            <SectionTitle
              step="2"
              title="Dosen Pengajar"
              description="Dosen utama dan dosen pendamping."
              icon={<Users size={16} />}
            />

            {dosenTerkunci ? (
              <div className="p-3 border rounded-xl text-2xs text-slate-700 flex items-center gap-2" style={{ background: 'var(--module-primary-subtle)', borderColor: 'var(--module-primary)' }}>
                <Users size={14} className="shrink-0" />
                <span>
                  {mkSumber?.rps
                    ? `Dosen diambil dari RPS ${mkSumber.rps.kode} (${mkSumber.rps.tahun_ajaran}).`
                    : 'Belum ada RPS disetujui pada tahun akademik ini; dosen diambil dari Distribusi Mata Kuliah.'}
                </span>
              </div>
            ) : mataKuliahId > 0 ? (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-2xs text-slate-500 flex items-center gap-2">
                <Users size={14} className="text-slate-400 shrink-0" />
                <span>Pilih rombel. Jika RPS dan distribusi tidak menyebut dosen, tambahkan secara manual.</span>
              </div>
            ) : null}

            {!dosenTerkunci && (
              <AsyncSelect
                label="Tambah Dosen"
                placeholder="Cari nama / NIDN dosen..."
                loadOptions={loadDosenOptions}
                value={null}
                onChange={(opt: any) => {
                  if (!opt?.value) return;
                  setDosenDipilih((lama) => ({ ...lama, [opt.value]: opt.data }));
                  if (!idDosen.includes(opt.value)) susunDosen([...idDosen, opt.value]);
                }}
              />
            )}
            <DataTable columns={kolomDosen} data={barisDosen} emptyMessage={rombelIds?.length ? 'Belum ada dosen.' : 'Pilih mata kuliah dan rombel untuk melihat dosen.'} />
            {errors.dosen_id?.message && <p className="form-error">{errors.dosen_id.message}</p>}
          </CardBody>
        </Card>

        <Card>
          <CardBody className="space-y-4">
            <SectionTitle
              step="3"
              title="Ruangan, Jadwal & Kuota"
              description="Tempat, waktu, dan jumlah peserta."
              icon={<MapPin size={16} />}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="md:col-span-2 lg:col-span-3">
                <Controller
                  name="ruangan_id"
                  control={control}
                  render={({ field }) => (
                    <AsyncSelect
                      label="Ruangan Perkuliahan"
                      required
                      placeholder="Cari ruang / gedung / kode..."
                      loadOptions={loadRuanganOptions}
                      value={field.value || null}
                      onChange={(opt: any) => {
                        const id = opt?.value ? Number(opt.value) : 0;
                        field.onChange(id);
                        const room = opt?.raw;
                        if (room?.kapasitas) {
                          setValue('kapasitas', room.kapasitas, { shouldValidate: true });
                          setValue('kuota_krs', room.kapasitas, { shouldValidate: true });
                        }
                      }}
                      error={errors.ruangan_id?.message}
                      formatOptionLabel={(opt: any) => (
                        <div>
                          <span className="flex items-center gap-2 font-semibold">
                            {opt.raw?.nama || opt.label}
                            {opt.raw?.kode && <Badge variant="gray">{opt.raw.kode}</Badge>}
                          </span>
                          <span className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                            <span>
                              {opt.raw?.gedung?.nama || ''} • Lt. {opt.raw?.lantai ?? '-'} • {opt.raw?.kapasitas} kursi
                            </span>
                            {opt.raw?.ada_ac && (
                              <span className="inline-flex items-center gap-1 text-sky-600">
                                <Snowflake size={12} /> AC
                              </span>
                            )}
                            {opt.raw?.ada_proyektor && (
                              <span className="inline-flex items-center gap-1 text-amber-600">
                                <Projector size={12} /> Proyektor
                              </span>
                            )}
                            {opt.raw?.ada_wifi && (
                              <span className="inline-flex items-center gap-1 text-emerald-600">
                                <Wifi size={12} /> WiFi
                              </span>
                            )}
                          </span>
                        </div>
                      )}
                    />
                  )}
                />
              </div>

              <Controller
                name="hari"
                control={control}
                render={({ field }) => (
                  <Select
                    label="Hari Perkuliahan"
                    required
                    options={hariOptions}
                    value={field.value || ''}
                    onChange={(val: any) => field.onChange(val)}
                    error={errors.hari?.message}
                  />
                )}
              />

              <Input
                label="Jam Mulai"
                type="time"
                required
                error={errors.jam_mulai?.message}
                {...register('jam_mulai')}
              />
              <Input
                label="Jam Selesai"
                type="time"
                required
                error={errors.jam_selesai?.message}
                {...register('jam_selesai')}
              />
              <Input
                label="Kapasitas Ruang"
                type="number"
                min={1}
                required
                error={errors.kapasitas?.message}
                {...register('kapasitas', { valueAsNumber: true })}
              />
              <Input
                label="Kuota Maksimal KRS"
                type="number"
                min={1}
                required
                error={errors.kuota_krs?.message}
                {...register('kuota_krs', { valueAsNumber: true })}
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
              <Button type="button" variant="secondary" onClick={() => router.push('/siakad/perkuliahan/kelas')}>
                Batal
              </Button>
              <Button type="submit" variant="primary" icon={<Save size={16} />} loading={isSubmitting} disabled={isSubmitting}>
                {isSubmitting ? 'Menyimpan...' : submitLabel}
              </Button>
            </div>
          </CardBody>
        </Card>
      </form>
    </div>
  );
}
