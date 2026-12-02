'use client';

import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Save } from 'lucide-react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { spmbService } from '@/services/spmb.service';
import { GelombangPenerimaan } from '@/types/spmb.types';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { AsyncSelect } from '@/components/ui/AsyncSelect';
import { Button } from '@/components/ui/Button';
import { PageHeader } from '@/components/layout/PageHeader';
import { PeriodeTanggalInput } from '@/components/spmb/PeriodeTanggalInput';

// ============================================================
// VALIDATION SCHEMA (MANDATORY ZOD STANDARD)
// ============================================================
const gelombangFormSchema = z.object({
  nama: z.string().min(1, 'Nama gelombang wajib diisi').max(255, 'Nama gelombang maksimal 255 karakter'),
  jalur_masuk_ids: z.array(z.number()).optional(),
  program_studi_ids: z.array(z.number()).optional(),
  potongan_biaya_daftar_ulang: z.number().min(0, 'Potongan biaya daftar ulang minimal 0').max(100, 'Potongan biaya daftar ulang maksimal 100').optional(),
  kuota_total: z.number().min(1, 'Kuota pendaftar minimal 1'),
  tanggal_buka: z.string().regex(/^\d{2}-\d{2}$/, 'Periode buka pendaftaran wajib diisi'),
  tanggal_tutup: z.string().regex(/^\d{2}-\d{2}$/, 'Periode tutup pendaftaran wajib diisi'),
  tanggal_pengumuman: z.string().optional().nullable(),
  status: z.enum(['draft', 'aktif', 'ditutup', 'selesai']),
});

type GelombangFormValues = z.infer<typeof gelombangFormSchema>;

export default function CreateGelombangPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const { register, handleSubmit, control, formState: { errors } } = useForm<GelombangFormValues>({
    resolver: zodResolver(gelombangFormSchema) as any,
    defaultValues: {
      nama: '',
      jalur_masuk_ids: [],
      program_studi_ids: [],
      kuota_total: 100,
      status: 'draft',
      potongan_biaya_daftar_ulang: 0,
      tanggal_buka: '',
      tanggal_tutup: '',
      tanggal_pengumuman: '',
    }
  });

  const loadJalurMasuk = useCallback(async (input: string) => {
    try {
      const res = await spmbService.getJalurMasuk({ limit: 100 });
      const list = res?.data || [];
      return list
        .filter((j: any) => j.is_active && (j.nama || '').toLowerCase().includes(input.toLowerCase()))
        .map((j: any) => ({
          value: j.id,
          label: j.nama,
          ...j
        }));
    } catch {
      return [];
    }
  }, []);

  const loadProdi = useCallback(async (input: string) => {
    try {
      const res = await spmbService.getProgramStudi({ search: input || undefined, limit: 100 });
      return (res?.data || []).map((p: { id: number; nama: string; jenjang?: string }) => ({
        value: p.id,
        label: `${p.nama}${p.jenjang ? ` (${p.jenjang})` : ''}`,
      }));
    } catch {
      return [];
    }
  }, []);

  const onSubmit = async (data: Partial<GelombangPenerimaan>) => {
    try {
      setLoading(true);
      const payload = {
        ...data,
        jalur_masuk_ids: data.jalur_masuk_ids ?? [],
        program_studi_ids: data.program_studi_ids ?? [],
        potongan_biaya_daftar_ulang: data.potongan_biaya_daftar_ulang !== undefined ? Number(data.potongan_biaya_daftar_ulang) : undefined,
      };
      await spmbService.createGelombang(payload as any);
      toast.success('Gelombang penerimaan baru berhasil ditambahkan');
      router.push('/spmb/master/gelombang');
    } catch (error: any) {
      toast.error(error.message || 'Gagal menyimpan data gelombang');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader 
        title="Tambah Gelombang"
        description="Buat periode dan kuota gelombang pendaftaran SPMB."
        action={
          <Button
            variant="outline"
            onClick={() => router.back()} 
            style={{ borderColor: 'var(--module-primary)', color: 'var(--module-primary)' }}
            icon={<ArrowLeft size={16} />}
          >
            Kembali
          </Button>
        }
      />

      <div className="card">
        <div className="card-body">
          <form onSubmit={handleSubmit(onSubmit)}>
            {/* GRID LAYOUT MAKS 3 KOLOM */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <Controller
                  name="jalur_masuk_ids"
                  control={control}
                  render={({ field }) => (
                    <AsyncSelect
                      label="Jalur Masuk (Opsional, bisa lebih dari satu)"
                      placeholder="Kosong = gelombang umum untuk semua jalur"
                      loadOptions={loadJalurMasuk}
                      defaultOptions={true}
                      isMulti
                      isClearable
                      value={field.value ?? []}
                      onChange={(opts: Array<{ value: number | string }> | null) => field.onChange((opts || []).map((opt) => Number(opt.value)))}
                      error={errors.jalur_masuk_ids?.message as string | undefined}
                      hint="Pilih jalur yang boleh memakai gelombang ini. Kosongkan agar gelombang dapat dipakai jalur mana pun yang tidak punya gelombang khusus."
                    />
                  )}
                />
              </div>

              <div>
                <Controller
                  name="program_studi_ids"
                  control={control}
                  render={({ field }) => (
                    <AsyncSelect
                      label="Program Studi (Opsional, bisa lebih dari satu)"
                      placeholder="Kosong = berlaku untuk semua prodi"
                      loadOptions={loadProdi}
                      defaultOptions={true}
                      isMulti
                      isClearable
                      value={field.value ?? []}
                      onChange={(opts: Array<{ value: number | string }> | null) => field.onChange((opts || []).map((opt) => Number(opt.value)))}
                      error={errors.program_studi_ids?.message as string | undefined}
                      hint="Pilih prodi yang boleh memakai gelombang ini. Kosongkan agar berlaku untuk semua prodi."
                    />
                  )}
                />
              </div>

              <div>
                <Input 
                  label="Nama Gelombang"
                  placeholder="Contoh: Gelombang 1 - Prestasi"
                  required
                  error={errors.nama?.message}
                  {...register('nama')} 
                />
              </div>

              <div>
                <Input 
                  type="number"
                  label="Kuota Pendaftar"
                  placeholder="100"
                  required
                  hint="Jumlah maksimal kuota pendaftar."
                  error={errors.kuota_total?.message}
                  {...register('kuota_total', { valueAsNumber: true })} 
                />
              </div>

              <div>
                <Input 
                  type="number"
                  label="Potongan Biaya Daftar Ulang (%)"
                  placeholder="0"
                  min={0}
                  max={100}
                  hint="Persentase potongan biaya daftar ulang (0-100%)."
                  error={errors.potongan_biaya_daftar_ulang?.message}
                  {...register('potongan_biaya_daftar_ulang', { valueAsNumber: true })} 
                />
              </div>

              <div>
                <Controller
                  name="status"
                  control={control}
                  render={({ field }) => (
                    <Select
                      label="Status Gelombang"
                      required
                      options={[
                        { value: 'draft', label: 'Draft (Belum Dipublikasikan)' },
                        { value: 'aktif', label: 'Aktifkan Jadwal (Dibuka Otomatis pada Periode)' },
                        { value: 'ditutup', label: 'Ditutup (Pendaftaran Berakhir)' },
                        { value: 'selesai', label: 'Selesai (Sudah Pengumuman)' }
                      ]}
                      value={field.value}
                      onChange={field.onChange}
                      hint="Jadwal aktif akan membuka pendaftaran otomatis sesuai tanggal dan bulan yang dipilih."
                      error={errors.status?.message}
                    />
                  )}
                />
              </div>

              <div>
                <Controller
                  name="tanggal_buka"
                  control={control}
                  render={({ field }) => (
                    <PeriodeTanggalInput
                      label="Periode Buka Pendaftaran"
                      required
                      value={field.value}
                      onChange={field.onChange}
                      error={errors.tanggal_buka?.message}
                    />
                  )}
                />
              </div>

              <div>
                <Controller
                  name="tanggal_tutup"
                  control={control}
                  render={({ field }) => (
                    <PeriodeTanggalInput
                      label="Periode Tutup Pendaftaran"
                      required
                      value={field.value}
                      onChange={field.onChange}
                      error={errors.tanggal_tutup?.message}
                    />
                  )}
                />
              </div>

              <div>
                <Input 
                  type="date"
                  label="Tanggal Pengumuman"
                  hint="Opsional, jadwal pengumuman kelulusan."
                  error={errors.tanggal_pengumuman?.message}
                  {...register('tanggal_pengumuman')} 
                />
              </div>
            </div>

            {/* ACTION AREA */}
            <div className="flex justify-end gap-2 mt-6 pt-4 border-t border-slate-100">
              <Button
                type="button"
                variant="secondary"
                onClick={() => router.back()}
                disabled={loading}
              >
                Batal
              </Button>
              
              <Button
                type="submit"
                variant="primary"
                loading={loading}
                disabled={loading}
                icon={<Save size={16} />}
              >
                Simpan Gelombang
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

