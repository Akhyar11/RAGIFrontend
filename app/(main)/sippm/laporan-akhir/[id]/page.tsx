'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  ArrowLeft,
  FileText,
  Upload,
  CheckCircle2,
  Clock,
  BookOpen,
  Award,
  Users,
  Wallet,
  ClipboardCheck,
  Building2,
  ExternalLink,
  AlertCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Badge } from '@/components/ui/Badge';
import { Alert } from '@/components/ui/Alert';
import {
  BuktiPembayaranActions,
  BuktiPembayaranPreviewModal,
  type BuktiPembayaranTarget,
} from '@/components/sippm/BuktiPembayaranPreviewModal';
import { sippmService } from '@/services/sippm.service';
import type { KontrakKegiatan } from '@/types/sippm.types';
import { useAuth } from '@/hooks/useAuth';

const uploadSchema = z.object({
  persentase_capaian: z.number().min(0, 'Minimal 0%').max(100, 'Maksimal 100%'),
  catatan_lppm: z.string().optional(),
});

type UploadFormValues = z.infer<typeof uploadSchema>;

function formatRupiah(val: number | string | null | undefined): string {
  if (val === null || val === undefined || isNaN(Number(val))) return '-';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(val));
}

export default function DetailLaporanAkhirPage() {
  const params = useParams();
  const router = useRouter();
  const { hasPermission } = useAuth();
  const canUpload =
    hasPermission('sippm.kontrak.update') ||
    hasPermission('sippm.proposal.update');
  const canVerify =
    hasPermission('sippm.kontrak.update') ||
    hasPermission('sippm.pencairan.verify');
  const kontrakId = Number(params?.id);

  const [detail, setDetail] = useState<KontrakKegiatan | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [fileLaporan, setFileLaporan] = useState<File | null>(null);
  const [fileLogbook, setFileLogbook] = useState<File | null>(null);
  const [fileAnggaran, setFileAnggaran] = useState<File | null>(null);
  const [catatanVerifikasi, setCatatanVerifikasi] = useState('');
  const [previewBukti, setPreviewBukti] = useState<BuktiPembayaranTarget | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<UploadFormValues>({
    resolver: zodResolver(uploadSchema) as any,
    defaultValues: { persentase_capaian: 100, catatan_lppm: '' },
  });

  const fetchDetail = useCallback(async () => {
    if (!kontrakId) return;
    try {
      setLoading(true);
      const res = await sippmService.showLaporanAkhir(kontrakId);
      setDetail(res.data ?? null);

      const laporanAkhir = res.data?.laporan?.find((l) => l.jenis_laporan === 'akhir');
      reset({
        persentase_capaian: laporanAkhir?.persentase_capaian ?? 100,
        catatan_lppm: laporanAkhir?.catatan_lppm ?? '',
      });
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal memuat detail Laporan Akhir.');
      router.push('/sippm/laporan-akhir');
    } finally {
      setLoading(false);
    }
  }, [kontrakId, reset, router]);

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  const handleOpenBlob = async (fetcher: () => Promise<Blob>, errorMsg: string) => {
    const toastId = toast.loading('Membuka dokumen...');
    try {
      const blob = await fetcher();
      window.open(URL.createObjectURL(blob), '_blank', 'noopener,noreferrer');
      toast.dismiss(toastId);
    } catch {
      toast.dismiss(toastId);
      toast.error(errorMsg);
    }
  };

  const onSubmitUpload = async (values: UploadFormValues) => {
    if (!detail) return;
    const existingAkhir = detail.laporan?.find((l) => l.jenis_laporan === 'akhir');
    if (!fileLaporan && !existingAkhir?.file_laporan) {
      toast.error('Silakan pilih berkas PDF Laporan Akhir terlebih dahulu.');
      return;
    }

    try {
      setUploading(true);
      const fd = new FormData();
      fd.append('persentase_capaian', String(values.persentase_capaian));
      if (values.catatan_lppm) fd.append('catatan_lppm', values.catatan_lppm);
      if (fileLaporan) fd.append('file_laporan', fileLaporan);
      if (fileLogbook) fd.append('file_logbook', fileLogbook);
      if (fileAnggaran) fd.append('file_penggunaan_anggaran', fileAnggaran);

      const res = await sippmService.uploadLaporanAkhir(detail.id, fd);
      toast.success(res.message || 'Laporan Akhir berhasil disimpan!');
      setFileLaporan(null);
      setFileLogbook(null);
      setFileAnggaran(null);
      fetchDetail();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal mengunggah Laporan Akhir.');
    } finally {
      setUploading(false);
    }
  };

  const handleVerify = async (status: 'disetujui' | 'revisi') => {
    if (!detail) return;
    try {
      setVerifying(true);
      const res = await sippmService.verifyLaporanAkhir(detail.id, {
        status_verifikasi: status,
        catatan_lppm: catatanVerifikasi.trim() || undefined,
      });
      toast.success(res.message || 'Status Laporan Akhir diperbarui!');
      fetchDetail();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal memverifikasi Laporan Akhir.');
    } finally {
      setVerifying(false);
    }
  };

  const proposal = detail?.proposal;
  const monev = detail?.monev;
  const termin1 = detail?.pencairan_dana?.find((p) => p.termin_ke === 1);
  const termin2 = detail?.pencairan_dana?.find((p) => p.termin_ke === 2);
  const laporanAkhir = detail?.laporan?.find((l) => l.jenis_laporan === 'akhir');
  const publikasiList = proposal?.publikasi || [];
  const hkiList = proposal?.hki_dan_buku || [];
  const logbooks = proposal?.logbooks || [];

  return (
    <div className="w-full space-y-4 md:space-y-6 animate-fade-in">
      <PageHeader
        title="Detail Lengkap & Laporan Akhir Hibah"
        description="Rekam jejak menyeluruh penelitian / pengabdian mulai dari pengajuan proposal, evaluasi, kontrak, pencairan, monev, luaran, hingga laporan akhir."
        breadcrumbs={[
          { label: 'Portal SSO', href: '/dashboard' },
          { label: 'SIPPM', href: '/sippm' },
          { label: 'Laporan Akhir', href: '/sippm/laporan-akhir' },
          { label: proposal?.kode_proposal || 'Detail' },
        ]}
        action={
          <Button
            type="button"
            variant="outline"
            icon={<ArrowLeft size={16} />}
            onClick={() => router.push('/sippm/laporan-akhir')}
            style={{ borderColor: 'var(--module-primary, #0d9488)', color: 'var(--module-primary, #0d9488)' }}
          >
            Kembali
          </Button>
        }
      />

      {loading || !detail || !proposal ? (
        <Card className="p-6 text-center text-xs text-slate-500">
          Memuat informasi lengkap penelitian / pengabdian...
        </Card>
      ) : (
        <div className="space-y-4 md:space-y-6">
          {/* Ringkasan Siklus Hibah (Start to End) */}
          <Card className="p-4 md:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant="info" className="text-2xs uppercase">
                    {proposal.jenis_kegiatan}
                  </Badge>
                  <span className="font-mono text-xs font-bold text-slate-700">
                    {proposal.kode_proposal || '-'}
                  </span>
                  <span className="text-2xs text-slate-400">·</span>
                  <span className="font-mono text-xs font-semibold text-slate-700">
                    {detail.nomor_kontrak}
                  </span>
                </div>
                <h2 className="text-sm md:text-base font-bold text-slate-900 mt-1">
                  {proposal.judul}
                </h2>
              </div>
              <Badge
                variant={
                  laporanAkhir?.status_verifikasi === 'disetujui'
                    ? 'green'
                    : laporanAkhir
                    ? 'blue'
                    : 'yellow'
                }
              >
                {laporanAkhir?.status_verifikasi === 'disetujui'
                  ? 'Laporan Akhir Disetujui'
                  : laporanAkhir?.status_verifikasi === 'diajukan'
                  ? 'Menunggu Verifikasi LPPM'
                  : laporanAkhir?.status_verifikasi === 'revisi'
                  ? 'Laporan Akhir Perlu Revisi'
                  : 'Menunggu Unggah Laporan Akhir'}
              </Badge>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 text-2xs">
              {[
                { label: '1. Proposal', status: 'Lolos Seleksi', ok: true },
                { label: '2. Penilaian LPPM', status: proposal.penilai_lppm_nama || 'Disetujui', ok: true },
                { label: '3. Kontrak SPK', status: detail.status_spk_label || 'Aktif', ok: true },
                {
                  label: '4. Termin 1 (70%)',
                  status: termin1?.tgl_cair ? `Cair ${termin1.tgl_cair}` : 'Sudah Dicairkan',
                  ok: true,
                },
                {
                  label: '5. Monev Hibah',
                  status: monev?.status_monev === 'selesai' ? `${monev.persentase_capaian}% Selesai` : 'Tercatat',
                  ok: Boolean(monev),
                },
                {
                  label: '6. Termin 2 (30%)',
                  status: termin2?.tgl_cair ? `Cair ${termin2.tgl_cair}` : 'Sudah Dicairkan',
                  ok: true,
                },
                {
                  label: '7. Laporan Akhir',
                  status: laporanAkhir ? (laporanAkhir.status_verifikasi || 'Diajukan') : 'Belum Unggah',
                  ok: laporanAkhir?.status_verifikasi === 'disetujui',
                },
              ].map((step) => (
                <div
                  key={step.label}
                  className="p-2.5 rounded-lg border border-slate-200 bg-slate-50/70 space-y-1"
                >
                  <div className="flex items-center gap-1 font-semibold text-slate-700">
                    {step.ok ? (
                      <CheckCircle2 size={12} className="text-emerald-600 shrink-0" />
                    ) : (
                      <Clock size={12} className="text-amber-600 shrink-0" />
                    )}
                    <span className="truncate">{step.label}</span>
                  </div>
                  <div className="text-2xs text-slate-500 truncate">{step.status}</div>
                </div>
              ))}
            </div>
          </Card>

          {/* 1. Informasi Proposal, Tim, Mitra & Target Luaran */}
          <Card className="p-4 md:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
              <div className="flex items-center gap-2">
                <FileText size={16} style={{ color: 'var(--module-primary)' }} />
                <h3 className="text-sm font-bold text-slate-900">1. Informasi Proposal & Tim Pelaksana</h3>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {proposal.file_proposal_url && (
                  <a
                    href={proposal.file_proposal_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold hover:underline"
                    style={{ color: 'var(--module-primary)' }}
                  >
                    <ExternalLink size={13} />
                    <span>Lihat File Proposal</span>
                  </a>
                )}
                {proposal.file_form_penilaian_url && (
                  <a
                    href={proposal.file_form_penilaian_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold hover:underline"
                    style={{ color: 'var(--module-primary)' }}
                  >
                    <ExternalLink size={13} />
                    <span>Form Penilaian Usulan LPPM</span>
                  </a>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div>
                <div className="text-2xs text-slate-500">Periode Hibah & Skema</div>
                <div className="font-semibold text-slate-900">
                  {proposal.periode?.nama_periode || '-'} ({proposal.periode?.tahun_anggaran || '-'})
                </div>
                <div className="text-2xs text-slate-500">{proposal.skema?.nama || '-'}</div>
              </div>
              <div>
                <div className="text-2xs text-slate-500">Ketua Pelaksana & Program Studi</div>
                <div className="font-semibold text-slate-900">
                  {proposal.ketua_pegawai?.nama_lengkap || proposal.ketua?.nama_lengkap || '-'}
                </div>
                <div className="text-2xs text-slate-500">{proposal.program_studi?.nama || '-'}</div>
              </div>
              <div>
                <div className="text-2xs text-slate-500">Rumpun Ilmu / Target TKT / Jadwal</div>
                <div className="font-semibold text-slate-900">
                  {proposal.rumpun_ilmu || '-'} {proposal.target_tkt ? `· TKT ${proposal.target_tkt}` : ''}
                </div>
                <div className="text-2xs text-slate-500">
                  {proposal.tgl_mulai || detail.tgl_mulai || '-'} s.d. {proposal.tgl_selesai || detail.tgl_selesai || '-'}
                </div>
              </div>
              <div className="md:col-span-3">
                <div className="text-2xs text-slate-500">Abstrak</div>
                <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                  {proposal.abstrak || '-'}
                </p>
              </div>
            </div>

            {/* Anggota, Mitra, & Target Luaran */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-slate-100 text-xs">
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                  <Users size={14} />
                  <span>Anggota Tim ({proposal.anggota?.length || 0})</span>
                </div>
                {(proposal.anggota || []).length === 0 ? (
                  <div className="text-2xs text-slate-400">Tidak ada anggota tambahan.</div>
                ) : (
                  <ul className="space-y-1">
                    {(proposal.anggota || []).map((a, idx) => (
                      <li key={a.id || idx} className="text-2xs text-slate-700">
                        • {a.pegawai?.nama_lengkap || a.mahasiswa?.nama_lengkap || a.nama_mahasiswa || a.nama_eksternal || '-'}{' '}
                        <span className="text-slate-400">({a.jenis_tim})</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                  <Building2 size={14} />
                  <span>Mitra & Lokasi ({proposal.mitra?.length || 0})</span>
                </div>
                {proposal.tempat_pengabdian && (
                  <div className="text-2xs text-slate-700">
                    Lokasi: {proposal.tempat_pengabdian}
                    {proposal.alamat_pengabdian ? `, ${proposal.alamat_pengabdian}` : ''}
                  </div>
                )}
                {(proposal.mitra || []).map((m, idx) => (
                  <div key={m.id || idx} className="text-2xs text-slate-700">
                    • {m.nama_mitra} {m.bidang_masalah ? `(${m.bidang_masalah})` : ''}
                  </div>
                ))}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                  <Award size={14} />
                  <span>Target Luaran Rencana ({proposal.target_luaran?.length || 0})</span>
                </div>
                {(proposal.target_luaran || []).length === 0 ? (
                  <div className="text-2xs text-slate-400">Belum ada target luaran tercatat.</div>
                ) : (
                  <ul className="space-y-1">
                    {(proposal.target_luaran || []).map((t, idx) => (
                      <li key={t.id || idx} className="text-2xs text-slate-700">
                        • {t.jenis_luaran?.nama || t.kategori_luaran?.nama || 'Target Luaran'}
                        {t.deskripsi ? ` — ${t.deskripsi}` : ''}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </Card>

          {/* 2. Kontrak SPK, Riwayat Pencairan & Monev */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card className="p-4 md:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                <div className="flex items-center gap-2">
                  <Wallet size={16} style={{ color: 'var(--module-primary)' }} />
                  <h3 className="text-sm font-bold text-slate-900">2. Kontrak SPK & Pencairan Dana</h3>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      handleOpenBlob(
                        () => sippmService.fetchKontrakPdfBlob(detail.id),
                        'Gagal membuka PDF Kontrak SPK'
                      )
                    }
                  >
                    PDF Kontrak
                  </Button>
                  {detail.is_signed && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        handleOpenBlob(
                          () => sippmService.fetchKontrakScanBlob(detail.id),
                          'Gagal membuka scan Kontrak'
                        )
                      }
                    >
                      Scan TTD
                    </Button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <div className="text-2xs text-slate-500">Nomor Kontrak</div>
                  <div className="font-mono font-bold text-slate-900">{detail.nomor_kontrak}</div>
                </div>
                <div>
                  <div className="text-2xs text-slate-500">Dana Disetujui (Diusulkan)</div>
                  <div className="font-bold text-emerald-700">
                    {formatRupiah(detail.dana_disetujui)}{' '}
                    <span className="text-2xs text-slate-400 font-normal">
                      ({formatRupiah(proposal.anggaran_diajukan)})
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-100">
                {[
                  { title: 'Termin 1 (70%)', row: termin1 },
                  { title: 'Termin 2 (30%)', row: termin2 },
                ].map(({ title, row }) => (
                  <div
                    key={title}
                    className="p-2.5 rounded-lg border border-slate-200 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-slate-900">{title}</div>
                      <div className="text-2xs text-slate-500">
                        Tanggal Cair: {row?.tgl_cair || '-'}
                      </div>
                      <BuktiPembayaranActions
                        pencairan={row}
                        terminLabel={title}
                        nomorKontrak={detail.nomor_kontrak}
                        onPreview={setPreviewBukti}
                      />
                    </div>
                    <div className="text-right space-y-0.5">
                      <div className="font-bold text-slate-900">{formatRupiah(row?.nominal)}</div>
                      <Badge variant="green" className="text-2xs">
                        {row?.status === 'cair' || row?.status_termin === 'already_disburse'
                          ? 'Sudah Dicairkan'
                          : row?.status_termin || '-'}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-4 md:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                <div className="flex items-center gap-2">
                  <ClipboardCheck size={16} style={{ color: 'var(--module-primary)' }} />
                  <h3 className="text-sm font-bold text-slate-900">3. Hasil Monitoring & Evaluasi (Monev)</h3>
                </div>
                {monev?.id && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      handleOpenBlob(
                        () => sippmService.fetchMonevPdfBlob(monev.id),
                        'Gagal membuka PDF Instrumen Monev'
                      )
                    }
                  >
                    PDF Monev (F-INDO-PPM-14)
                  </Button>
                )}
              </div>

              {!monev ? (
                <div className="text-xs text-slate-500">Data Monev Hibah belum tercatat.</div>
              ) : (
                <div className="space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="text-2xs text-slate-500">Pemonev & Tanggal</div>
                      <div className="font-semibold text-slate-900">{monev.pemonev_nama || '-'}</div>
                      <div className="text-2xs text-slate-500">{monev.tanggal_monev || '-'}</div>
                    </div>
                    <div>
                      <div className="text-2xs text-slate-500">Capaian & Jadwal</div>
                      <div className="font-bold text-slate-900">
                        {monev.persentase_capaian}% · {monev.capaian_tahapan}
                      </div>
                      <div className="text-2xs text-slate-500">
                        {monev.kesesuaian_waktu ? 'Sesuai Jadwal' : 'Tidak Sesuai Jadwal'}
                      </div>
                    </div>
                    <div>
                      <div className="text-2xs text-slate-500">Lokasi & Cara Pemantauan</div>
                      <div className="text-slate-800">{monev.nama_alamat_lokasi || '-'}</div>
                      <div className="text-2xs text-slate-500 capitalize">
                        {(monev.cara_pemantauan || '-').replace('_', ' ')}
                      </div>
                    </div>
                    <div>
                      <div className="text-2xs text-slate-500">Potensi HKI & Bahan Ajar</div>
                      <div className="text-slate-800 capitalize">
                        HKI: {(monev.potensi_hki || '-').replace('_', ' ')}
                      </div>
                      <div className="text-2xs text-slate-500 capitalize">
                        Bahan Ajar: {(monev.status_bahan_ajar || '-').replace('_', ' ')}
                      </div>
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <div className="text-2xs text-slate-500 mb-1">Penilaian Umum Pemonev</div>
                    <div className="text-xs text-slate-800">{monev.penilaian_umum || '-'}</div>
                  </div>
                </div>
              )}
            </Card>
          </div>

          {/* 4. Realisasi Luaran (Jika Ada) & Logbook Pelaksanaan */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card className="p-4 md:p-6 space-y-3">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                <BookOpen size={16} style={{ color: 'var(--module-primary)' }} />
                <h3 className="text-sm font-bold text-slate-900">
                  4. Realisasi Luaran Penelitian / Pengabdian
                </h3>
              </div>

              {publikasiList.length === 0 && hkiList.length === 0 ? (
                <Alert variant="info" icon={<AlertCircle size={15} />}>
                  Belum ada luaran publikasi ilmiah atau HKI/Buku yang ditautkan ke proposal ini.
                </Alert>
              ) : (
                <div className="space-y-3 text-xs">
                  {publikasiList.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-2xs font-bold uppercase text-slate-500">
                        Publikasi Ilmiah ({publikasiList.length})
                      </div>
                      {publikasiList.map((pub) => (
                        <div key={pub.id} className="p-2.5 rounded-lg border border-slate-200 space-y-0.5">
                          <div className="font-semibold text-slate-900">{pub.judul_artikel}</div>
                          <div className="text-2xs text-slate-500">
                            {pub.nama_jurnal_prosiding || pub.nama_jurnal || '-'} · {pub.indexing || '-'} · {pub.volume_issue_tahun || ''}
                          </div>
                          <div className="flex items-center gap-2 pt-0.5">
                            <Badge variant={pub.is_verified_lppm ? 'green' : 'yellow'} className="text-2xs">
                              {pub.is_verified_lppm ? 'Terverifikasi LPPM' : 'Menunggu Verifikasi'}
                            </Badge>
                            {pub.doi && <span className="text-2xs text-slate-500">DOI: {pub.doi}</span>}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {hkiList.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-2xs font-bold uppercase text-slate-500">
                        HKI, Paten & Buku ({hkiList.length})
                      </div>
                      {hkiList.map((hki) => (
                        <div key={hki.id} className="p-2.5 rounded-lg border border-slate-200 space-y-0.5">
                          <div className="font-semibold text-slate-900">{hki.judul || hki.judul_hki}</div>
                          <div className="text-2xs text-slate-500">
                            {hki.jenis_luaran || hki.kategori_hki || '-'} · No. {hki.nomor_pencatatan_isbn || hki.nomor_pendaftaran || '-'} · {hki.penerbit_lembaga || '-'}
                          </div>
                          <Badge variant={hki.is_verified_lppm ? 'green' : 'yellow'} className="text-2xs">
                            {hki.is_verified_lppm ? 'Terverifikasi LPPM' : 'Menunggu Verifikasi'}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </Card>

            <Card className="p-4 md:p-6 space-y-3">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                <Clock size={16} style={{ color: 'var(--module-primary)' }} />
                <h3 className="text-sm font-bold text-slate-900">
                  5. Catatan Logbook Kegiatan ({logbooks.length})
                </h3>
              </div>

              {logbooks.length === 0 ? (
                <div className="text-xs text-slate-500">Belum ada catatan logbook kegiatan harian/mingguan.</div>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {logbooks.map((lb: any) => (
                    <div key={lb.id} className="p-2.5 rounded-lg border border-slate-200 text-xs space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">{lb.tgl_kegiatan || '-'}</span>
                        <span className="text-2xs text-slate-500">{lb.persentase_capaian ?? 0}%</span>
                      </div>
                      <div className="text-2xs text-slate-700">{lb.catatan_kegiatan || lb.uraian_kegiatan || '-'}</div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          {/* 6. Unggah Dokumen & Verifikasi Laporan Akhir */}
          <Card className="p-4 md:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
              <div className="flex items-center gap-2">
                <Upload size={16} style={{ color: 'var(--module-primary)' }} />
                <h3 className="text-sm font-bold text-slate-900">6. Dokumen & Verifikasi Laporan Akhir</h3>
              </div>
              {laporanAkhir && (
                <div className="flex items-center gap-2 flex-wrap">
                  {laporanAkhir.file_laporan && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        handleOpenBlob(
                          () => sippmService.fetchLaporanAkhirFileBlob(detail.id, 'laporan'),
                          'Gagal membuka file Laporan Akhir'
                        )
                      }
                    >
                      Unduh Laporan Akhir
                    </Button>
                  )}
                  {laporanAkhir.file_logbook && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        handleOpenBlob(
                          () => sippmService.fetchLaporanAkhirFileBlob(detail.id, 'logbook'),
                          'Gagal membuka file Logbook'
                        )
                      }
                    >
                      Unduh Logbook PDF
                    </Button>
                  )}
                  {laporanAkhir.file_penggunaan_anggaran && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        handleOpenBlob(
                          () => sippmService.fetchLaporanAkhirFileBlob(detail.id, 'anggaran'),
                          'Gagal membuka file Penggunaan Anggaran'
                        )
                      }
                    >
                      Unduh SPJ Anggaran
                    </Button>
                  )}
                </div>
              )}
            </div>

            {canUpload && (
            <form onSubmit={handleSubmit(onSubmitUpload)} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <Input
                  label="Capaian Akhir (%)"
                  type="number"
                  min={0}
                  max={100}
                  {...register('persentase_capaian', { valueAsNumber: true })}
                  error={errors.persentase_capaian?.message}
                />
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700">
                    File Laporan Akhir (PDF)
                  </label>
                  <Input
                    type="file"
                    accept="application/pdf"
                    onChange={(e) => setFileLaporan(e.target.files?.[0] || null)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700">
                    File Logbook Lengkap (PDF, Opsional)
                  </label>
                  <Input
                    type="file"
                    accept="application/pdf"
                    onChange={(e) => setFileLogbook(e.target.files?.[0] || null)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700">
                    File Penggunaan Anggaran (PDF, Opsional)
                  </label>
                  <Input
                    type="file"
                    accept="application/pdf"
                    onChange={(e) => setFileAnggaran(e.target.files?.[0] || null)}
                  />
                </div>
              </div>

              <Textarea
                label="Catatan Laporan Akhir"
                placeholder="Ringkasan hasil akhir atau keterangan tambahan..."
                rows={2}
                {...register('catatan_lppm')}
              />

              <div className="flex flex-wrap items-center justify-end gap-2">
                <Button type="submit" variant="primary" icon={<Upload size={15} />} isLoading={uploading}>
                  {laporanAkhir ? 'Perbarui Dokumen Laporan Akhir' : 'Unggah Laporan Akhir'}
                </Button>
              </div>
            </form>
            )}

            {!canUpload && !laporanAkhir && (
              <div className="text-xs text-slate-500">
                Ketua pengusul belum mengunggah berkas Laporan Akhir.
              </div>
            )}

            {laporanAkhir && canVerify && (
              <div className="pt-4 border-t border-slate-100 space-y-3">
                <div className="text-xs font-bold text-slate-800">Verifikasi Admin UPPM / LPPM</div>
                <Textarea
                  label="Catatan Verifikasi LPPM (Opsional)"
                  placeholder="Catatan persetujuan atau arahan revisi..."
                  rows={2}
                  value={catatanVerifikasi}
                  onChange={(e) => setCatatanVerifikasi(e.target.value)}
                />
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={verifying}
                    onClick={() => handleVerify('revisi')}
                  >
                    Kembalikan untuk Revisi
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    icon={<CheckCircle2 size={15} />}
                    isLoading={verifying}
                    onClick={() => handleVerify('disetujui')}
                  >
                    Setujui Laporan Akhir (Tandai Selesai)
                  </Button>
                </div>
              </div>
            )}
          </Card>
        </div>
      )}

      <BuktiPembayaranPreviewModal target={previewBukti} onClose={() => setPreviewBukti(null)} />
    </div>
  );
}
