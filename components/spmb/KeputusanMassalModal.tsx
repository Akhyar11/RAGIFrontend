'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { DataTable } from '@/components/ui/DataTable';
import { Badge } from '@/components/ui/Badge';
import { useAuth } from '@/hooks/useAuth';
import { spmbService, type PendaftaranCalonMhs } from '@/services/spmb.service';
import { HASIL_SELEKSI_STATUS, SPMB_STATUS } from '@/lib/spmb/registration-options';

// Aksi administrasi bernilai sama dengan status pendaftaran yang dihasilkannya.
const AKSI = {
  LULUS_ADMINISTRASI: SPMB_STATUS.LULUS_ADMINISTRASI,
  GAGAL_ADMINISTRASI: SPMB_STATUS.GAGAL_ADMINISTRASI,
  LULUS_SELEKSI: 'lulus_seleksi',
  KONVERSI: 'konversi',
} as const;

type Aksi = (typeof AKSI)[keyof typeof AKSI];

const keputusanSchema = z.object({
  aksi: z
    .string()
    .refine((v) => (Object.values(AKSI) as string[]).includes(v), 'Keputusan wajib dipilih.'),
  catatan: z.string().max(1000, 'Catatan maksimal 1000 karakter.'),
});

type KeputusanForm = z.infer<typeof keputusanSchema>;

const AKSI_OPTIONS: { value: Aksi; label: string; izin: string }[] = [
  { value: AKSI.LULUS_ADMINISTRASI, label: 'Lulus Administrasi', izin: 'spmb.manage' },
  { value: AKSI.GAGAL_ADMINISTRASI, label: 'Gagal Administrasi', izin: 'spmb.manage' },
  { value: AKSI.LULUS_SELEKSI, label: 'Lulus Seleksi', izin: 'spmb.seleksi.update' },
  { value: AKSI.KONVERSI, label: 'Konversi Menjadi Mahasiswa', izin: 'spmb.manage' },
];

/** Alasan pendaftar dilewati untuk aksi tertentu; null berarti dapat diproses. */
function alasanDilewati(aksi: Aksi, row: PendaftaranCalonMhs): string | null {
  if (row.status === SPMB_STATUS.MAHASISWA_BARU) return 'Sudah menjadi mahasiswa';
  if (aksi === AKSI.KONVERSI) return row.status === SPMB_STATUS.LULUS_ADMINISTRASI ? null : 'Belum Lulus Administrasi';
  if (row.status === SPMB_STATUS.DRAFT) return 'Pendaftaran masih draf';
  if (aksi === AKSI.LULUS_SELEKSI) {
    if (row.status === SPMB_STATUS.GAGAL_ADMINISTRASI) return 'Gagal Administrasi';
    if (row.hasil_seleksi?.status === HASIL_SELEKSI_STATUS.LULUS) return 'Sudah lulus seleksi';
    return row.program_studi_id ? null : 'Program studi belum dipilih';
  }
  return row.status === aksi ? 'Status sudah sama' : null;
}

function pesanError(err: unknown): string {
  const error = err as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } };
  const errors = error?.response?.data?.errors;
  return errors ? Object.values(errors).flat().join(' ') : error?.response?.data?.message || 'Gagal diproses';
}

interface Props {
  open: boolean;
  selected: PendaftaranCalonMhs[];
  onClose: () => void;
  /** Dipanggil setelah proses selesai dengan ID yang berhasil diproses. */
  onProcessed: (berhasil: number[]) => void;
}

export function KeputusanMassalModal({ open, selected, onClose, onProcessed }: Props) {
  const { hasPermission } = useAuth();
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<KeputusanForm>({ resolver: zodResolver(keputusanSchema), defaultValues: { aksi: '', catatan: '' } });
  const aksi = watch('aksi') as Aksi | '';
  const [progres, setProgres] = useState<number | null>(null);
  const [gagal, setGagal] = useState<Record<number, string>>({});

  const sedangProses = progres !== null;
  const sasaran = aksi ? selected.filter((row) => !alasanDilewati(aksi, row)) : [];
  const keputusanAdministrasi = aksi === AKSI.LULUS_ADMINISTRASI || aksi === AKSI.GAGAL_ADMINISTRASI;

  const tutup = () => {
    if (sedangProses) return;
    reset();
    setGagal({});
    onClose();
  };

  const prosesSatu = async (pilihan: Aksi, id: number, catatan: string) => {
    // Status dibaca ulang agar data pilihan yang sudah usang tidak menimpa keputusan terbaru.
    const terbaru: PendaftaranCalonMhs = (await spmbService.getPendaftaranDetail(id)).data;
    const alasan = alasanDilewati(pilihan, terbaru);
    if (alasan) throw { response: { data: { message: alasan } } };

    if (pilihan === AKSI.KONVERSI) {
      await spmbService.konversiMahasiswa(id);
    } else if (pilihan === AKSI.LULUS_SELEKSI) {
      await spmbService.tetapkanHasilSeleksi(id, {
        status: HASIL_SELEKSI_STATUS.LULUS,
        program_studi_diterima_id: terbaru.program_studi_id,
      });
    } else {
      await spmbService.updateStatusPendaftaran(id, { status: pilihan, catatan_verifikasi: catatan || undefined });
    }
  };

  const proses = async (values: KeputusanForm) => {
    const pilihan = values.aksi as Aksi;
    const berhasil: number[] = [];
    const galat: Record<number, string> = {};
    setGagal({});
    // Berurutan: kuota prodi dan nomor urut NIM tidak boleh diperebutkan.
    for (let i = 0; i < sasaran.length; i += 1) {
      setProgres(i + 1);
      try {
        await prosesSatu(pilihan, sasaran[i].id, values.catatan);
        berhasil.push(sasaran[i].id);
      } catch (err) {
        galat[sasaran[i].id] = pesanError(err);
      }
    }
    setProgres(null);
    setGagal(galat);
    if (berhasil.length) toast.success(`${berhasil.length} pendaftar berhasil diproses.`);
    onProcessed(berhasil);
    const jumlahGagal = Object.keys(galat).length;
    if (jumlahGagal) toast.error(`${jumlahGagal} pendaftar gagal diproses. Lihat keterangannya pada daftar.`);
    else {
      reset();
      onClose();
    }
  };

  return (
    <Modal
      open={open}
      onClose={tutup}
      title={`Keputusan untuk ${selected.length} Pendaftar`}
      size="xl"
      footer={
        <>
          <Button variant="secondary" onClick={tutup} disabled={sedangProses}>
            Tutup
          </Button>
          <Button variant="primary" onClick={handleSubmit(proses)} disabled={sedangProses || (!!aksi && sasaran.length === 0)}>
            {sedangProses ? `Memproses ${progres} dari ${sasaran.length}...` : `Proses ${sasaran.length} Pendaftar`}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Select
          label="Keputusan"
          required
          placeholder="-- Pilih Keputusan --"
          options={AKSI_OPTIONS.filter((item) => hasPermission(item.izin))}
          value={aksi}
          error={errors.aksi?.message}
          isDisabled={sedangProses}
          onChange={(val: any) => {
            setValue('aksi', val ? String(val) : '', { shouldValidate: true });
            setGagal({});
          }}
        />

        {keputusanAdministrasi && (
          <Textarea
            label="Catatan Verifikasi (Tampil ke Calon Mhs)"
            disabled={sedangProses}
            error={errors.catatan?.message}
            {...register('catatan')}
            rows={3}
          />
        )}
        {aksi === AKSI.LULUS_SELEKSI && (
          <p className="text-xs text-slate-600">Program studi diterima memakai pilihan pertama masing-masing pendaftar.</p>
        )}
        {aksi === AKSI.KONVERSI && (
          <p className="text-xs text-slate-600">
            Hanya yang daftar ulangnya lunas yang dikonversi. NIM membutuhkan inisial (prefix) pada program studi.
          </p>
        )}

        <div className="max-h-80 overflow-auto">
          <DataTable
            data={selected}
            columns={[
              { key: 'no_pendaftaran', label: 'NO. PENDAFTARAN', render: (row) => <span className="font-mono text-xs font-bold text-slate-800">{row.no_pendaftaran}</span> },
              { key: 'nama_lengkap', label: 'NAMA PENDAFTAR', render: (row) => <span className="text-xs font-semibold text-slate-900">{row.nama_lengkap}</span> },
              {
                key: 'status',
                label: 'STATUS PROSES',
                render: (row) => {
                  if (gagal[row.id]) return <span className="text-2xs font-bold text-rose-700">{gagal[row.id]}</span>;
                  if (!aksi) return <Badge variant="secondary">Menunggu pilihan</Badge>;
                  const alasan = alasanDilewati(aksi, row);
                  return <Badge variant={alasan ? 'warning' : 'success'}>{alasan ? `Dilewati: ${alasan}` : 'Akan diproses'}</Badge>;
                },
              },
            ]}
          />
        </div>
      </div>
    </Modal>
  );
}
