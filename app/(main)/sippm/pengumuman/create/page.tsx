'use client';

import React, { useState, useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Send, ArrowLeft, ShieldAlert } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { AsyncSelect } from '@/components/ui/AsyncSelect';
import { sippmService } from '@/services/sippm.service';
import type { ProposalKegiatan } from '@/types/sippm.types';
import { useAuth } from '@/hooks/useAuth';

const schema = z.object({
  nomor_surat: z.string().min(3, 'Nomor surat wajib diisi'),
  tgl_surat: z.string().min(1, 'Tanggal surat wajib diisi'),
  tgl_batas_revisi: z.string().optional(),
  jenis_kegiatan: z.enum(['', 'penelitian', 'pengabdian']).optional(),
  program_studi_id: z.number().optional().nullable(),
  hal_surat: z.string().optional(),
  nama_direktur: z.string().min(2, 'Nama Direktur wajib diisi'),
  nik_direktur: z.string().optional(),
  nama_ketua_uppm: z.string().min(2, 'Nama Ketua UPPM wajib diisi'),
  nik_ketua_uppm: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

export default function CreatePengumumanPage() {
  const router = useRouter();
  const { hasPermission } = useAuth();
  const canCreate =
    hasPermission('sippm.pengumuman.create') ||
    hasPermission('sippm.pengumuman.manage') ||
    hasPermission('sippm.proposal.finalize');

  const today = new Date().toISOString().split('T')[0];
  const nextWeek = new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0];

  const [submitting, setSubmitting] = useState(false);
  const [prodiOpt, setProdiOpt] = useState<{ value: number; label: string } | null>(null);
  const [lolosPreview, setLolosPreview] = useState<ProposalKegiatan[]>([]);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      nomor_surat: '',
      tgl_surat: today,
      tgl_batas_revisi: nextWeek,
      jenis_kegiatan: '',
      program_studi_id: null,
      hal_surat: `Pengumuman Proposal PPM Lolos Hibah Institusi ${new Date().getFullYear()}`,
      nama_direktur: 'Ir. Suci Purwandari, M.M. Ph.D',
      nik_direktur: '0630076601',
      nama_ketua_uppm: 'Dr. Ratna Susanti, S.S., M.Pd.',
      nik_ketua_uppm: '0617067301',
    },
  });

  const jenisWatch = watch('jenis_kegiatan');
  const prodiWatch = watch('program_studi_id');

  useEffect(() => {
    if (!canCreate) return;
    sippmService
      .getLolosProposalsForPengumuman({
        per_page: 50,
        jenis_kegiatan: jenisWatch || undefined,
        program_studi_id: prodiWatch || undefined,
      })
      .then((res: any) => {
        const rows = Array.isArray(res?.data) ? res.data : (res?.data as any)?.items || [];
        setLolosPreview(rows);
      })
      .catch(() => setLolosPreview([]));
  }, [canCreate, jenisWatch, prodiWatch]);

  const loadProdiOptions = useCallback(async (inputValue: string) => {
    try {
      const res = await sippmService.getProgramStudiReference(inputValue || undefined);
      return (res.data || []).map((p: any) => ({
        value: p.id,
        label: `${p.kode_prodi ? `[${p.kode_prodi}] ` : ''}${p.jenjang ? `${p.jenjang} ` : ''}${p.nama}`,
      }));
    } catch {
      return [];
    }
  }, []);

  const onSubmit = async (values: FormValues) => {
    try {
      setSubmitting(true);
      const res = await sippmService.publishPengumumanLolos({
        nomor_surat: values.nomor_surat,
        tgl_surat: values.tgl_surat,
        tgl_batas_revisi: values.tgl_batas_revisi || undefined,
        jenis_kegiatan: (values.jenis_kegiatan || null) as any,
        program_studi_id: values.program_studi_id || null,
        hal_surat: values.hal_surat || undefined,
        nama_direktur: values.nama_direktur,
        nik_direktur: values.nik_direktur || undefined,
        nama_ketua_uppm: values.nama_ketua_uppm,
        nik_ketua_uppm: values.nik_ketua_uppm || undefined,
      });

      toast.success('Pengumuman Proposal Lolos berhasil diterbitkan!');
      if (res.data?.id) {
        const blob = await sippmService.fetchPengumumanLolosPdfBlob(res.data.id);
        window.open(URL.createObjectURL(blob), '_blank');
      }
      router.push('/sippm/pengumuman');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal menerbitkan pengumuman');
    } finally {
      setSubmitting(false);
    }
  };

  if (!canCreate) {
    return (
      <div className="space-y-6 animate-fade-in w-full">
        <PageHeader
          title="Terbitkan Pengumuman Proposal Lolos"
          action={
            <Button
              variant="outline"
              size="sm"
              style={{ borderColor: 'var(--module-primary, #0d9488)', color: 'var(--module-primary, #0d9488)' }}
              onClick={() => router.back()}
              icon={<ArrowLeft size={16} />}
            >
              Kembali
            </Button>
          }
        />
        <div className="card p-6 text-center">
          <ShieldAlert size={56} className="mx-auto mb-4 opacity-40" />
          <h2 className="text-xl font-bold mb-2">Akses Ditolak</h2>
          <p className="max-w-[500px] mx-auto opacity-70">
            Anda tidak memiliki permission untuk menerbitkan pengumuman.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in w-full pb-12">
      <PageHeader
        title="Terbitkan Pengumuman Proposal Lolos"
        description="Formulir ringkas penerbitan Surat Pengumuman Proposal Lolos dengan lampiran otomatis dari proposal yang disetujui."
        action={
          <Button
            variant="outline"
            size="sm"
            style={{ borderColor: 'var(--module-primary, #0d9488)', color: 'var(--module-primary, #0d9488)' }}
            onClick={() => router.back()}
            icon={<ArrowLeft size={16} />}
          >
            Kembali
          </Button>
        }
      />

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="card p-6 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <Input
            label="Nomor Surat"
            required
            placeholder="0064/UPPM-INDO/IX/2026"
            error={errors.nomor_surat?.message}
            {...register('nomor_surat')}
          />
          <Input
            label="Tanggal Surat"
            type="date"
            required
            error={errors.tgl_surat?.message}
            {...register('tgl_surat')}
          />
          <Input
            label="Batas Akhir Revisi"
            type="date"
            error={errors.tgl_batas_revisi?.message}
            {...register('tgl_batas_revisi')}
          />

          <Select
            label="Jenis Proposal Lampiran"
            value={jenisWatch || ''}
            options={[
              { value: '', label: 'Semua (Penelitian & Pengabdian)' },
              { value: 'pengabdian', label: 'Pengabdian Masyarakat' },
              { value: 'penelitian', label: 'Penelitian' },
            ]}
            onChange={(val: any) =>
              setValue(
                'jenis_kegiatan',
                (typeof val === 'object' ? val?.value || '' : String(val || '')) as any
              )
            }
          />

          <AsyncSelect
            label="Program Studi (Opsional)"
            placeholder="Semua Program Studi..."
            isClearable
            value={prodiOpt}
            loadOptions={loadProdiOptions}
            onChange={(opt: any) => {
              setProdiOpt(opt);
              setValue('program_studi_id', opt ? Number(opt.value) : null);
            }}
          />

          <Input
            label="Perihal (Hal)"
            error={errors.hal_surat?.message}
            {...register('hal_surat')}
          />

          <Input
            label="Nama Direktur"
            required
            error={errors.nama_direktur?.message}
            {...register('nama_direktur')}
          />
          <Input label="NIDN Direktur" {...register('nik_direktur')} />

          <Input
            label="Nama Ketua UPPM"
            required
            error={errors.nama_ketua_uppm?.message}
            {...register('nama_ketua_uppm')}
          />
          <Input label="NIDN Ketua UPPM" {...register('nik_ketua_uppm')} />
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
          <div className="text-xs font-bold text-slate-800">
            Data Lampiran Proposal Lolos ({lolosPreview.length} Proposal)
          </div>
          {lolosPreview.length > 0 ? (
            <div className="space-y-1 max-h-48 overflow-y-auto">
              {lolosPreview.map((p, idx) => (
                <div
                  key={p.id}
                  className="text-xs bg-white border border-slate-200 rounded-lg px-3 py-2 flex items-center justify-between gap-3"
                >
                  <span className="truncate">
                    <strong>{idx + 1}.</strong> {p.ketua_pegawai?.nama_lengkap || '-'} — {p.judul}
                  </span>
                  <span className="font-bold text-emerald-700 shrink-0">L</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-amber-700">
              Belum ada proposal berstatus Lolos untuk kriteria di atas.
            </p>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
          <Button type="button" variant="secondary" onClick={() => router.back()}>
            Batal
          </Button>
          <Button type="submit" isLoading={submitting} icon={<Send size={16} />}>
            Terbitkan &amp; Buat PDF Pengumuman
          </Button>
        </div>
      </form>
    </div>
  );
}
