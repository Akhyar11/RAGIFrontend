'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import {
  ArrowLeft,
  Briefcase,
  Users,
  FileText,
  ExternalLink,
  Edit2,
  CheckCircle,
  Trash2,
} from 'lucide-react';
import toast from 'react-hot-toast';

import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable, type ColumnDef } from '@/components/ui/DataTable';
import { simpegPelaporanSuratTugasService } from '@/services/simpeg.pelaporan-surat-tugas.service';
import { useAuth } from '@/hooks/useAuth';
import { formatDate, getApiErrorMessage } from '@/lib/utils';
import {
  isPelaporanEditableStatus,
  PELAPORAN_VERIFY_DECISION_OPTIONS,
  type SuratTugas,
  type SuratTugasAnggota,
  type SuratTugasStatus,
} from '@/types/simpeg.surat-tugas.types';

const verifySchema = z
  .object({
    status: z.enum(['selesai', 'ditolak'], {
      message: 'Keputusan verifikasi wajib dipilih',
    }),
    catatan_approval: z.string().max(1000, 'Catatan maksimal 1000 karakter').optional(),
  })
  .refine(
    (data) => {
      if (data.status === 'ditolak') {
        return Boolean(data.catatan_approval && data.catatan_approval.trim().length > 0);
      }
      return true;
    },
    {
      message: 'Catatan alasan penolakan wajib diisi agar pelapor dapat merevisi LPJ',
      path: ['catatan_approval'],
    }
  );

type VerifyFormValues = z.infer<typeof verifySchema>;

export default function PelaporanSuratTugasDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = Number(params?.id);
  const { user, isAdmin, hasPermission } = useAuth();

  const canVerify = isAdmin || hasPermission('simpeg.surat_tugas.approve') || hasPermission('simpeg.surat_tugas.manage');
  const canDeletePerm = isAdmin || hasPermission('simpeg.surat_tugas.delete') || hasPermission('simpeg.surat_tugas.manage');

  const [item, setItem] = useState<SuratTugas | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const [verifyModalOpen, setVerifyModalOpen] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const {
    register: registerVerify,
    handleSubmit: handleSubmitVerify,
    control: controlVerify,
    reset: resetVerify,
    formState: { errors: errorsVerify },
  } = useForm<VerifyFormValues>({
    resolver: zodResolver(verifySchema),
    defaultValues: {
      status: 'selesai',
      catatan_approval: '',
    },
  });

  const fetchDetail = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    try {
      const res = await simpegPelaporanSuratTugasService.getById(id);
      if (res.status === 'success' && res.data) {
        setItem(res.data);
      }
    } catch (err: any) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat detail pelaporan surat tugas.'));
      router.push('/simpeg/pelaporan-surat-tugas');
    } finally {
      setIsLoading(false);
    }
  }, [id, router]);

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  const currentPegawaiId = (user as any)?.pegawai?.id;
  const isOwner = Boolean(item && currentPegawaiId && item.pegawai_id === currentPegawaiId);
  const canEditItem = Boolean(
    item && (canVerify || (isOwner && isPelaporanEditableStatus(item.status)))
  );
  const canDeleteItem = Boolean(
    item && (canDeletePerm || (isOwner && isPelaporanEditableStatus(item.status)))
  );

  const renderStatusBadge = (status: SuratTugasStatus) => {
    switch (status) {
      case 'selesai':
        return <Badge variant="green" className="text-2xs">Terverifikasi</Badge>;
      case 'ditolak':
        return <Badge variant="red" className="text-2xs">Ditolak / Perlu Revisi</Badge>;
      default:
        return <Badge variant="yellow" className="text-2xs">Menunggu Verifikasi Admin</Badge>;
    }
  };

  const onSubmitVerify = async (values: VerifyFormValues) => {
    if (!item) return;
    setIsVerifying(true);
    try {
      await simpegPelaporanSuratTugasService.verify(item.id, {
        status: values.status,
        catatan_approval: values.catatan_approval || '',
      });
      toast.success(
        values.status === 'selesai'
          ? 'Pelaporan surat tugas dan LPJ berhasil diverifikasi.'
          : 'Pelaporan dikembalikan kepada pelapor untuk direvisi.'
      );
      setVerifyModalOpen(false);
      fetchDetail();
    } catch (err: any) {
      toast.error(getApiErrorMessage(err, 'Gagal memverifikasi pelaporan.'));
    } finally {
      setIsVerifying(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!item) return;
    setIsDeleting(true);
    try {
      await simpegPelaporanSuratTugasService.delete(item.id);
      toast.success('Pelaporan surat tugas berhasil dihapus.');
      router.push('/simpeg/pelaporan-surat-tugas');
    } catch (err: any) {
      toast.error(getApiErrorMessage(err, 'Gagal menghapus pelaporan.'));
      setIsDeleting(false);
    }
  };

  const anggotaColumns: ColumnDef<SuratTugasAnggota>[] = [
    {
      key: 'pegawai',
      label: 'Nama Pegawai',
      render: (a) => (
        <div>
          <div className="font-bold text-slate-900 text-xs">{a.pegawai?.nama_lengkap || `Pegawai ID ${a.pegawai_id}`}</div>
          <div className="text-2xs text-slate-500 font-mono">
            {a.pegawai?.nip ? `NIP: ${a.pegawai.nip}` : '-'}
            {a.pegawai?.unit_kerja?.nama ? ` • ${a.pegawai.unit_kerja.nama}` : ''}
          </div>
        </div>
      ),
    },
    {
      key: 'jenis_pegawai',
      label: 'Unsur',
      render: (a) => (
        <Badge variant="purple" className="uppercase text-2xs">
          {a.pegawai?.jenis_pegawai || 'Pegawai'}
        </Badge>
      ),
    },
    {
      key: 'peran',
      label: 'Peran',
      render: (a) => <span className="text-xs font-medium text-slate-700">{a.peran || 'Anggota'}</span>,
    },
  ];

  if (isLoading || !item) {
    return (
      <div className="space-y-6 animate-fade-in">
        <PageHeader
          title="Detail Pelaporan Surat Tugas"
          action={
            <Link href="/simpeg/pelaporan-surat-tugas">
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
        <div className="bg-white rounded-xl border border-slate-200 p-6 text-center text-xs text-slate-400">
          Memuat rincian pelaporan surat tugas...
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title={item.nama_kegiatan}
        description={`No. Surat Tugas: ${item.nomor_surat || '-'} • Pelapor: ${item.pegawai?.nama_lengkap || '-'}`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/simpeg/pelaporan-surat-tugas">
              <Button
                variant="outline"
                icon={<ArrowLeft size={16} />}
                style={{ borderColor: 'var(--module-primary)', color: 'var(--module-primary)' }}
              >
                Kembali
              </Button>
            </Link>
            {canEditItem && (
              <Button
                variant="outline"
                icon={<Edit2 size={16} />}
                onClick={() => router.push(`/simpeg/pelaporan-surat-tugas/${item.id}/edit`)}
              >
                {item.status === 'ditolak' ? 'Revisi' : 'Edit'}
              </Button>
            )}
            {canVerify && item.status === 'menunggu_verifikasi' && (
              <Button
                icon={<CheckCircle size={16} />}
                onClick={() => {
                  resetVerify({ status: 'selesai', catatan_approval: '' });
                  setVerifyModalOpen(true);
                }}
                style={{ backgroundColor: 'var(--module-primary)' }}
              >
                Verifikasi
              </Button>
            )}
            {canDeleteItem && (
              <Button
                variant="danger"
                icon={<Trash2 size={16} />}
                onClick={() => setDeleteDialogOpen(true)}
              >
                Hapus
              </Button>
            )}
          </div>
        }
      />

      {/* RINGKASAN STATUS & CATATAN VERIFIKASI */}
      {item.catatan_approval && (
        <div
          className={`p-4 rounded-xl border text-xs ${
            item.status === 'ditolak'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          <div className="font-bold mb-1">
            Catatan Verifikasi Admin SIMPEG ({item.approver?.pegawai?.nama_lengkap || item.approver?.name || 'Admin'}):
          </div>
          <p>{item.catatan_approval}</p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* INFORMASI UTAMA */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-sm p-4 sm:p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Briefcase size={18} style={{ color: 'var(--module-primary)' }} />
              <h2 className="text-sm font-bold text-slate-900">Informasi Kegiatan & Pelaporan</h2>
            </div>
            {renderStatusBadge(item.status)}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <span className="text-2xs text-slate-400 block">Nomor Surat Tugas</span>
              <span className="font-mono font-bold text-slate-900">{item.nomor_surat || '-'}</span>
            </div>
            <div>
              <span className="text-2xs text-slate-400 block">Kategori Kegiatan</span>
              <span className="font-semibold text-slate-800">{item.kategori_kegiatan?.nama || '-'}</span>
            </div>
            <div>
              <span className="text-2xs text-slate-400 block">Pelapor / Penanggung Jawab</span>
              <span className="font-semibold text-slate-800">{item.pegawai?.nama_lengkap || '-'}</span>
            </div>
            <div>
              <span className="text-2xs text-slate-400 block">Penyelenggara</span>
              <span className="font-semibold text-slate-800">{item.penyelenggara || '-'}</span>
            </div>
            <div>
              <span className="text-2xs text-slate-400 block">Lokasi Pelaksanaan</span>
              <span className="font-semibold text-slate-800">{item.lokasi_tujuan}</span>
            </div>
            <div>
              <span className="text-2xs text-slate-400 block">Tanggal Pelaksanaan</span>
              <span className="font-semibold text-slate-800">
                {formatDate(item.tanggal_mulai)} s/d {formatDate(item.tanggal_selesai)}
              </span>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 space-y-2">
            <span className="text-2xs text-slate-400 block">Ringkasan Laporan Kegiatan</span>
            <p className="text-xs text-slate-700 whitespace-pre-line leading-relaxed bg-slate-50 p-3 rounded-lg border border-slate-100">
              {item.laporan_kegiatan || '-'}
            </p>
          </div>

          {item.keterangan && (
            <div className="space-y-1">
              <span className="text-2xs text-slate-400 block">Catatan Tambahan</span>
              <p className="text-xs text-slate-600">{item.keterangan}</p>
            </div>
          )}
        </div>

        {/* BERKAS DOKUMEN */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <FileText size={18} style={{ color: 'var(--module-primary)' }} />
            <h2 className="text-sm font-bold text-slate-900">Berkas Lampiran</h2>
          </div>

          <div className="space-y-3">
            <div className="p-3 rounded-xl border border-emerald-200 bg-emerald-50/40 space-y-2">
              <div className="text-xs font-bold text-slate-900">Laporan Pertanggungjawaban (LPJ)</div>
              <div className="text-2xs text-slate-500">
                Diunggah: {item.tanggal_upload_lpj ? formatDate(item.tanggal_upload_lpj) : '-'}
              </div>
              {item.file_lpj_url ? (
                <a
                  href={item.file_lpj_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                >
                  <ExternalLink size={14} /> Buka Berkas LPJ
                </a>
              ) : (
                <span className="text-2xs text-slate-400">Tidak ada berkas LPJ</span>
              )}
            </div>

            <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2">
              <div className="text-xs font-bold text-slate-900">Scan Surat Tugas (Opsional)</div>
              {item.file_surat_tugas_url ? (
                <a
                  href={item.file_surat_tugas_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 text-white text-xs font-semibold hover:bg-sky-700"
                >
                  <ExternalLink size={14} /> Buka Scan Surat Tugas
                </a>
              ) : (
                <span className="text-2xs text-slate-400 italic">Tidak dilampirkan</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ANGGOTA TIM */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Users size={18} style={{ color: 'var(--module-primary)' }} />
          <h2 className="text-sm font-bold text-slate-900">
            Anggota Tim Kegiatan ({item.anggota?.length || 0})
          </h2>
        </div>

        <DataTable
          columns={anggotaColumns}
          data={item.anggota || []}
          isLoading={false}
          emptyMessage="Tidak ada anggota tim tambahan (kegiatan dilaksanakan perorangan oleh pelapor)."
        />
      </div>

      {/* MODAL VERIFIKASI ADMIN */}
      <Modal
        open={verifyModalOpen}
        onClose={() => setVerifyModalOpen(false)}
        title="Verifikasi Pelaporan Surat Tugas"
        footer={
          <div className="flex justify-end gap-2 w-full">
            <Button variant="outline" onClick={() => setVerifyModalOpen(false)} disabled={isVerifying}>
              Batal
            </Button>
            <Button
              type="submit"
              form="verify-detail-form"
              loading={isVerifying}
              disabled={isVerifying}
              style={{ backgroundColor: 'var(--module-primary)' }}
            >
              Simpan Verifikasi
            </Button>
          </div>
        }
      >
        <form id="verify-detail-form" onSubmit={handleSubmitVerify(onSubmitVerify)} className="space-y-4">
          <Controller
            name="status"
            control={controlVerify}
            render={({ field }) => (
              <Select
                label="Keputusan Verifikasi"
                required
                value={field.value}
                onChange={field.onChange}
                error={errorsVerify.status?.message}
                options={PELAPORAN_VERIFY_DECISION_OPTIONS}
              />
            )}
          />
          <Textarea
            label="Catatan Verifikasi Admin SIMPEG"
            rows={3}
            placeholder="Catatan pemeriksaan LPJ (wajib diisi jika ditolak)..."
            error={errorsVerify.catatan_approval?.message}
            {...registerVerify('catatan_approval')}
          />
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Hapus Pelaporan Surat Tugas"
        message={`Apakah Anda yakin ingin menghapus pelaporan "${item.nama_kegiatan}"?`}
        confirmText="Hapus Pelaporan"
        cancelText="Batal"
        variant="danger"
        isLoading={isDeleting}
      />
    </div>
  );
}
