'use client';

import { useEffect, useState } from 'react';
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
import { spmbService, type KeputusanMassalPaket, type PendaftaranCalonMhs } from '@/services/spmb.service';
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
  aksi: z.string().refine((v) => (Object.values(AKSI) as string[]).includes(v), 'Keputusan wajib dipilih.'),
  catatan: z.string().max(1000, 'Catatan maksimal 1000 karakter.'),
});

type KeputusanForm = z.infer<typeof keputusanSchema>;

const AKSI_OPTIONS: { value: Aksi; label: string; izin: string }[] = [
  { value: AKSI.LULUS_ADMINISTRASI, label: 'Lulus Administrasi', izin: 'spmb.manage' },
  { value: AKSI.GAGAL_ADMINISTRASI, label: 'Gagal Administrasi', izin: 'spmb.manage' },
  { value: AKSI.LULUS_SELEKSI, label: 'Lulus Seleksi', izin: 'spmb.seleksi.update' },
  { value: AKSI.KONVERSI, label: 'Konversi Menjadi Mahasiswa', izin: 'spmb.manage' },
];

const INTERVAL_POLLING_MS = 2000;

/** Pratinjau saja; keputusan akhir selalu ditentukan server saat memproses. */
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
  return errors ? Object.values(errors).flat().join(' ') : error?.response?.data?.message || 'Gagal memulai keputusan massal.';
}

const paketAktif = (paket: KeputusanMassalPaket | null) => paket?.status === 'menunggu' || paket?.status === 'berjalan';

interface Props {
  open: boolean;
  selected: PendaftaranCalonMhs[];
  onClose: () => void;
  /** Dipanggil saat paket selesai dengan ID yang berhasil diproses. */
  onProcessed: (berhasil: number[]) => void;
}

export function KeputusanMassalModal({ open, selected, onClose, onProcessed }: Props) {
  const { hasPermission } = useAuth();
  const [paket, setPaket] = useState<KeputusanMassalPaket | null>(null);
  const [mengirim, setMengirim] = useState(false);
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<KeputusanForm>({ resolver: zodResolver(keputusanSchema), defaultValues: { aksi: '', catatan: '' } });
  const aksi = watch('aksi') as Aksi | '';

  const berjalan = paketAktif(paket);
  const sasaran = aksi ? selected.filter((row) => !alasanDilewati(aksi, row)) : [];
  const keputusanAdministrasi = aksi === AKSI.LULUS_ADMINISTRASI || aksi === AKSI.GAGAL_ADMINISTRASI;
  const hasilPerId = new Map((paket?.hasil ?? []).map((item) => [item.id, item]));

  // Saat dibuka, lanjutkan paket yang masih berjalan (mis. halaman dimuat ulang).
  useEffect(() => {
    if (!open) return;
    spmbService
      .getKeputusanMassalTerakhir()
      .then((res) => {
        if (paketAktif(res.data)) setPaket(res.data);
      })
      .catch(() => undefined);
  }, [open]);

  // Pantau progres di server sampai selesai.
  useEffect(() => {
    if (!paket || !paketAktif(paket)) return;
    const id = paket.id;
    const timer = setInterval(async () => {
      try {
        const res = await spmbService.getKeputusanMassal(id);
        setPaket(res.data);
        if (!paketAktif(res.data)) {
          clearInterval(timer);
          const berhasil = res.data.hasil.filter((item) => item.hasil === 'berhasil').map((item) => item.id);
          onProcessed(berhasil);
          if (res.data.status === 'gagal') toast.error(res.data.error || 'Keputusan massal gagal di server.');
          else toast.success(`Selesai: ${res.data.berhasil} berhasil, ${res.data.dilewati} dilewati, ${res.data.gagal} gagal.`);
        }
      } catch {
        // Gangguan jaringan sesaat: coba lagi pada putaran berikutnya.
      }
    }, INTERVAL_POLLING_MS);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paket?.id, paket?.status]);

  const tutup = () => {
    // Paket tetap berjalan di server walau modal ditutup.
    reset();
    setPaket(null);
    onClose();
  };

  const kirim = async (values: KeputusanForm) => {
    setMengirim(true);
    try {
      const res = await spmbService.buatKeputusanMassal({
        aksi: values.aksi,
        ids: selected.map((row) => row.id),
        catatan: values.catatan || undefined,
      });
      setPaket(res.data);
    } catch (err) {
      toast.error(pesanError(err));
    } finally {
      setMengirim(false);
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
          <Button variant="secondary" onClick={tutup}>
            {berjalan ? 'Tutup (proses tetap berjalan)' : 'Tutup'}
          </Button>
          {!paket && (
            <Button variant="primary" onClick={handleSubmit(kirim)} disabled={mengirim || (!!aksi && sasaran.length === 0)}>
              {mengirim ? 'Mengirim...' : `Proses ${sasaran.length} Pendaftar`}
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-4">
        {paket ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <p className="text-xs font-bold text-slate-800">
              {berjalan
                ? `Diproses server: ${paket.diproses} dari ${paket.total}`
                : paket.status === 'gagal'
                  ? 'Gagal di server'
                  : 'Selesai'}
            </p>
            <p className="mt-1 text-2xs text-slate-600">
              {paket.berhasil} berhasil, {paket.dilewati} dilewati, {paket.gagal} gagal. Proses berjalan di server, jadi aman ditutup.
            </p>
          </div>
        ) : (
          <>
            <Select
              label="Keputusan"
              required
              placeholder="-- Pilih Keputusan --"
              options={AKSI_OPTIONS.filter((item) => hasPermission(item.izin))}
              value={aksi}
              error={errors.aksi?.message}
              onChange={(val: any) => setValue('aksi', val ? String(val) : '', { shouldValidate: true })}
            />
            {keputusanAdministrasi && (
              <Textarea label="Catatan Verifikasi (Tampil ke Calon Mhs)" error={errors.catatan?.message} rows={3} {...register('catatan')} />
            )}
            {aksi === AKSI.LULUS_SELEKSI && (
              <p className="text-xs text-slate-600">Program studi diterima memakai pilihan pertama masing-masing pendaftar.</p>
            )}
            {aksi === AKSI.KONVERSI && (
              <p className="text-xs text-slate-600">
                Hanya yang daftar ulangnya lunas yang dikonversi. NIM membutuhkan inisial (prefix) pada program studi.
              </p>
            )}
          </>
        )}

        <div className="max-h-80 overflow-auto">
          <DataTable
            data={paket ? paket.hasil.map((item) => ({ ...item })) : selected}
            columns={[
              {
                key: 'no_pendaftaran',
                label: 'NO. PENDAFTARAN',
                render: (row: any) => <span className="font-mono text-xs font-bold text-slate-800">{row.no_pendaftaran}</span>,
              },
              {
                key: 'nama_lengkap',
                label: 'NAMA PENDAFTAR',
                render: (row: any) => <span className="text-xs font-semibold text-slate-900">{row.nama_lengkap ?? row.nama}</span>,
              },
              {
                key: 'status',
                label: 'STATUS PROSES',
                render: (row: any) => {
                  const hasil = hasilPerId.get(row.id);
                  if (hasil) {
                    const variant = hasil.hasil === 'berhasil' ? 'success' : hasil.hasil === 'gagal' ? 'danger' : 'warning';
                    return <Badge variant={variant}>{`${hasil.hasil === 'berhasil' ? 'Berhasil' : hasil.hasil === 'gagal' ? 'Gagal' : 'Dilewati'}: ${hasil.pesan}`}</Badge>;
                  }
                  if (paket) return <Badge variant="secondary">Menunggu giliran</Badge>;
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
