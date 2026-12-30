'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Filter,
  Printer,
  Upload,
  FileText,
  Send,
  CheckCircle2,
  ShieldAlert,
  FileSearch,
  Award,
  Eye,
  FileSpreadsheet,
  RotateCcw,
  Pencil,
  Lock,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { PageHeader } from '@/components/layout/PageHeader';
import { Drawer } from '@/components/ui/Drawer';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { AsyncSelect } from '@/components/ui/AsyncSelect';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable, ColumnDef } from '@/components/ui/DataTable';
import { DropdownMenu, DropdownMenuItem } from '@/components/ui/DropdownMenu';
import { Badge } from '@/components/ui/Badge';
import { sippmService } from '@/services/sippm.service';
import { fetchAllPaginated, exportSippmExcel } from '@/lib/sippm/export';
import type { PengumumanHibah, ProposalKegiatan } from '@/types/sippm.types';
import type { PaginationMeta } from '@/types/api.types';
import { useAuth } from '@/hooks/useAuth';

type PengumumanTab = 'lolos' | 'riwayat';

const publishLolosSchema = z.object({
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

type PublishLolosValues = z.infer<typeof publishLolosSchema>;

const budgetSchema = z.object({
  anggaran_disetujui: z
    .number({ message: 'Nominal anggaran disetujui wajib berupa angka' })
    .min(0, 'Nominal anggaran tidak boleh negatif'),
});

type BudgetFormValues = z.infer<typeof budgetSchema>;

function formatRupiah(nominal: number | string | undefined): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(Number(nominal || 0));
}

export default function PengumumanHibahPage() {
  const router = useRouter();
  const { hasPermission } = useAuth();
  const canRead =
    hasPermission('sippm.pengumuman.read') || hasPermission('sippm.pengumuman.manage');
  const canCreate =
    hasPermission('sippm.pengumuman.create') ||
    hasPermission('sippm.pengumuman.manage') ||
    hasPermission('sippm.proposal.finalize');

  const [activeTab, setActiveTab] = useState<PengumumanTab>('lolos');

  // Proposal Lolos state (auto-populated from Stage 1 + Stage 2 approved)
  const [lolosLoading, setLolosLoading] = useState(true);
  const [lolosProposals, setLolosProposals] = useState<ProposalKegiatan[]>([]);
  const [lolosMeta, setLolosMeta] = useState<PaginationMeta | undefined>();
  const [lolosPage, setLolosPage] = useState(1);
  const [lolosLimit, setLolosLimit] = useState(15);

  // Riwayat Pengumuman state
  const [loading, setLoading] = useState(true);
  const [announcements, setAnnouncements] = useState<PengumumanHibah[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);

  // Shared Filter Drawer
  const [showFilter, setShowFilter] = useState(false);
  const [search, setSearch] = useState('');
  const [filterJenis, setFilterJenis] = useState('');
  const [filterProdiId, setFilterProdiId] = useState('');
  const [filterProdiLabel, setFilterProdiLabel] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterTahun, setFilterTahun] = useState('');
  const [filterPeriodeId, setFilterPeriodeId] = useState('');
  const [filterPeriodeLabel, setFilterPeriodeLabel] = useState('');
  const [filterOrderBy, setFilterOrderBy] = useState('created_at');
  const [filterOrderDir, setFilterOrderDir] = useState<'asc' | 'desc'>('desc');
  const [exporting, setExporting] = useState(false);

  // Modal: Terbitkan Pengumuman Proposal Lolos (Compact Form)
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [modalProdiOption, setModalProdiOption] = useState<{ value: number; label: string } | null>(
    null
  );
  const [submitting, setSubmitting] = useState(false);

  // Existing Upload Modals & Confirm Publish
  const [showUploadSignedModal, setShowUploadSignedModal] = useState<number | null>(null);
  const [showUploadTemplateModal, setShowUploadTemplateModal] = useState<number | null>(null);
  const [signedFile, setSignedFile] = useState<File | null>(null);
  const [templateType, setTemplateType] = useState<'mitra_indo' | 'mitra_intl'>('mitra_indo');
  const [templateFile, setTemplateFile] = useState<File | null>(null);
  const [confirmPublishId, setConfirmPublishId] = useState<number | null>(null);

  const [editBudgetTarget, setEditBudgetTarget] = useState<ProposalKegiatan | null>(null);
  const [savingBudget, setSavingBudget] = useState(false);

  const {
    register: registerBudget,
    handleSubmit: handleSubmitBudget,
    reset: resetBudget,
    formState: { errors: budgetErrors },
  } = useForm<BudgetFormValues>({
    resolver: zodResolver(budgetSchema),
    defaultValues: { anggaran_disetujui: 0 },
  });

  const today = new Date().toISOString().split('T')[0];
  const nextWeek = new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0];

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<PublishLolosValues>({
    resolver: zodResolver(publishLolosSchema),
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

  const modalJenisWatch = watch('jenis_kegiatan');
  const modalProdiIdWatch = watch('program_studi_id');

  const fetchLolosProposals = useCallback(async () => {
    if (!canRead) return;
    setLolosLoading(true);
    try {
      const res: any = await sippmService.getLolosProposalsForPengumuman({
        page: lolosPage,
        per_page: lolosLimit,
        search: search || undefined,
        jenis_kegiatan: filterJenis || undefined,
        program_studi_id: filterProdiId || undefined,
        periode_id: filterPeriodeId || undefined,
        tahun_anggaran: filterTahun || undefined,
        sort_by: filterOrderBy,
        sort_dir: filterOrderDir,
      });
      const rows = Array.isArray(res?.data) ? res.data : (res?.data as any)?.items || [];
      setLolosProposals(rows);
      if (res?.meta) setLolosMeta(res.meta);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal memuat proposal lolos evaluasi');
      setLolosProposals([]);
    } finally {
      setLolosLoading(false);
    }
  }, [canRead, lolosPage, lolosLimit, search, filterJenis, filterProdiId, filterPeriodeId, filterTahun, filterOrderBy, filterOrderDir]);

  const fetchAnnouncements = useCallback(async () => {
    if (!canRead) return;
    setLoading(true);
    try {
      const params: Record<string, any> = {
        page,
        limit,
        search: search || undefined,
        status: filterStatus || undefined,
        tahun_anggaran: filterTahun || undefined,
        periode_id: filterPeriodeId || undefined,
        orderBy: filterOrderBy,
        orderDir: filterOrderDir,
      };

      const res: any = await sippmService.indexPengumuman(params);
      if (res?.data) {
        const dataItems = Array.isArray(res.data.data)
          ? res.data.data
          : Array.isArray(res.data)
          ? res.data
          : (res.data as any)?.items || [];
        setAnnouncements(dataItems);
        if (res.data.meta) setMeta(res.data.meta);
        else if (res.meta) setMeta(res.meta);
      } else {
        setAnnouncements([]);
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal memuat daftar pengumuman');
      setAnnouncements([]);
    } finally {
      setLoading(false);
    }
  }, [canRead, page, limit, search, filterStatus, filterTahun, filterPeriodeId, filterOrderBy, filterOrderDir]);

  useEffect(() => {
    fetchLolosProposals();
  }, [fetchLolosProposals]);

  useEffect(() => {
    fetchAnnouncements();
  }, [fetchAnnouncements]);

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

  const openLolosPdf = async (pengumumanId: number) => {
    try {
      const blob = await sippmService.fetchPengumumanLolosPdfBlob(pengumumanId);
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal membuka PDF Pengumuman Proposal Lolos');
    }
  };

  const openFormPenilaianPdf = async (proposalId: number) => {
    try {
      const blob = await sippmService.fetchFormPenilaianPdfBlob(proposalId);
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal membuka Formulir Penilaian Usulan');
    }
  };

  const loadPeriodeOptions = useCallback(async (search: string) => {
    try {
      const res: any = await sippmService.indexPeriode({ search: search || undefined, per_page: 50 });
      const rows = Array.isArray(res?.data) ? res.data : (res?.data?.data || []);
      return rows.map((p: any) => ({
        value: p.id,
        label: `${p.tahun_anggaran} - ${p.nama_gelombang || p.nama_periode || ''}`,
      }));
    } catch {
      return [];
    }
  }, []);

  const handleExportExcel = async () => {
    try {
      setExporting(true);
      const rows = await fetchAllPaginated<ProposalKegiatan>(
        sippmService.getLolosProposalsForPengumuman,
        {
          search: search || undefined,
          jenis_kegiatan: filterJenis || undefined,
          program_studi_id: filterProdiId || undefined,
          periode_id: filterPeriodeId || undefined,
          tahun_anggaran: filterTahun || undefined,
          sort_by: filterOrderBy,
          sort_dir: filterOrderDir,
        }
      );
      if (rows.length === 0) {
        toast.error('Tidak ada data proposal lolos evaluasi untuk diekspor');
        return;
      }
      await exportSippmExcel(
        'proposal_lolos_hibah_sippm',
        'Proposal Lolos',
        rows.map((item: any, idx: number) => ({
          No: idx + 1,
          'Kode Proposal': item.kode_proposal || `PROP-${item.id}`,
          'Judul Proposal': item.judul,
          Jenis: item.jenis_kegiatan === 'pengabdian' ? 'Pengabdian' : 'Penelitian',
          Skema: item.skema?.nama || item.skema?.nama_skema || '-',
          Periode: `${item.periode?.tahun_anggaran || ''} ${item.periode?.nama_gelombang || ''}`.trim() || '-',
          'Ketua Pengusul': item.ketua_pegawai?.nama_lengkap || item.ketua?.nama_lengkap || '-',
          'Program Studi': item.program_studi?.nama || '-',
          'Dana Disetujui (Rp)': Number(item.anggaran_disetujui ?? 0),
          Status: item.status,
        }))
      );
      toast.success(`Berhasil mengekspor ${rows.length} proposal lolos`);
    } catch {
      toast.error('Gagal mengekspor proposal lolos evaluasi');
    } finally {
      setExporting(false);
    }
  };

  // Preview proposals that will go into LAMPIRAN in the modal
  const matchingModalProposals = useMemo(() => {
    return lolosProposals.filter((p) => {
      if (modalJenisWatch && p.jenis_kegiatan !== modalJenisWatch) return false;
      if (modalProdiIdWatch && Number(p.program_studi_id) !== Number(modalProdiIdWatch)) return false;
      return true;
    });
  }, [lolosProposals, modalJenisWatch, modalProdiIdWatch]);

  const openTerbitkanModal = () => {
    const year = new Date().getFullYear();
    reset({
      nomor_surat: '',
      tgl_surat: today,
      tgl_batas_revisi: nextWeek,
      jenis_kegiatan: '',
      program_studi_id: filterProdiId ? Number(filterProdiId) : null,
      hal_surat: `Pengumuman Proposal PPM Lolos Hibah Institusi ${year}`,
      nama_direktur: 'Ir. Suci Purwandari, M.M. Ph.D',
      nik_direktur: '0630076601',
      nama_ketua_uppm: 'Dr. Ratna Susanti, S.S., M.Pd.',
      nik_ketua_uppm: '0617067301',
    });
    setModalProdiOption(
      filterProdiId
        ? { value: Number(filterProdiId), label: filterProdiLabel || `Prodi #${filterProdiId}` }
        : null
    );
    setShowPublishModal(true);
  };

  const handleSubmitPublishLolos = async (values: PublishLolosValues) => {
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

      toast.success('Pengumuman Proposal Lolos diterbitkan & file PDF berhasil dibuat!');
      setShowPublishModal(false);
      setActiveTab('riwayat');
      fetchAnnouncements();

      if (res.data?.id) {
        openLolosPdf(res.data.id);
      }
    } catch (err: any) {
      const apiErrors = err?.response?.data?.errors;
      if (apiErrors && typeof apiErrors === 'object') {
        const firstMsg = Object.values(apiErrors).flat()[0];
        toast.error(String(firstMsg || 'Validasi gagal'));
      } else {
        toast.error(err?.response?.data?.message || 'Gagal menerbitkan pengumuman');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleUploadSigned = async (id: number) => {
    if (!signedFile) return;
    setSubmitting(true);
    try {
      await sippmService.uploadSignedPengumuman(id, signedFile);
      toast.success('Scan surat TTD basah berhasil diunggah!');
      setShowUploadSignedModal(null);
      setSignedFile(null);
      fetchAnnouncements();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal mengunggah file scan TTD');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUploadTemplate = async (id: number) => {
    if (!templateFile) return;
    setSubmitting(true);
    try {
      await sippmService.uploadTemplatePengumuman(id, templateType, templateFile);
      toast.success('File template proposal berhasil diunggah!');
      setShowUploadTemplateModal(null);
      setTemplateFile(null);
      fetchAnnouncements();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal mengunggah file template proposal');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveBudget = handleSubmitBudget(async (values) => {
    if (!editBudgetTarget) return;

    try {
      setSavingBudget(true);
      await sippmService.updateLolosProposalAnggaran(editBudgetTarget.id, values.anggaran_disetujui);
      toast.success('Biaya disetujui berhasil diperbarui.');
      setEditBudgetTarget(null);
      fetchLolosProposals();
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { message?: string } } };
      toast.error(apiErr?.response?.data?.message || 'Gagal mengubah biaya disetujui.');
    } finally {
      setSavingBudget(false);
    }
  });

  const executePublish = async () => {
    if (!confirmPublishId) return;
    setSubmitting(true);
    try {
      await sippmService.publishPengumuman(confirmPublishId);
      toast.success('Pengumuman diterbitkan & file pengumuman proposal lolos berhasil dibuat!');
      fetchAnnouncements();
      openLolosPdf(confirmPublishId);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal mempublish pengumuman');
    } finally {
      setSubmitting(false);
      setConfirmPublishId(null);
    }
  };

  const formatDateString = (val?: string) => {
    if (!val) return '-';
    return val.split('T')[0];
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'draft':
        return <Badge variant="warning">Draf</Badge>;
      case 'pending_scan':
        return <Badge variant="blue">Scan TTD Uploaded</Badge>;
      case 'published':
        return (
          <Badge variant="success">
            <CheckCircle2 size={12} className="inline mr-1" /> Diterbitkan
          </Badge>
        );
      default:
        return <Badge variant="gray">{status}</Badge>;
    }
  };

  const lolosColumns: ColumnDef<ProposalKegiatan>[] = [
    {
      key: 'pengusul',
      label: 'Nama Pengusul',
      render: (row) => (
        <div className="space-y-0.5">
          <div className="text-xs font-bold text-slate-900">
            {row.ketua_pegawai?.nama_lengkap || row.ketua?.nama_lengkap || '-'}
          </div>
          <div className="text-2xs text-slate-500">
            NIP/NIDN: {row.ketua_pegawai?.nip || row.ketua?.nip || '-'}
          </div>
        </div>
      ),
    },
    {
      key: 'judul',
      label: 'Judul Proposal',
      render: (row) => (
        <div className="space-y-0.5 max-w-md">
          <div className="text-xs font-bold text-slate-900 line-clamp-2">{row.judul}</div>
          <div className="text-2xs text-slate-500 font-mono">
            {row.kode_proposal || `PROP-${row.id}`} • {row.skema?.nama_skema || '-'}
          </div>
        </div>
      ),
    },
    {
      key: 'program_studi',
      label: 'Program Studi',
      render: (row) => (
        <div className="text-xs font-semibold text-slate-800">
          {row.program_studi
            ? `${row.program_studi.jenjang ? `${row.program_studi.jenjang} ` : ''}${row.program_studi.nama}`
            : '-'}
        </div>
      ),
    },
    {
      key: 'jenis_kegiatan',
      label: 'Jenis',
      render: (row) => (
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-2xs font-bold uppercase ${
            row.jenis_kegiatan === 'pengabdian'
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              : 'bg-sky-50 text-sky-700 border border-sky-200'
          }`}
        >
          {row.jenis_kegiatan === 'pengabdian' ? 'Pengabdian' : 'Penelitian'}
        </span>
      ),
    },
    {
      key: 'anggaran_disetujui',
      label: 'Dana Disetujui',
      align: 'right',
      render: (row) => (
        <div className="space-y-0.5 text-right">
          <div className="text-xs font-bold text-emerald-700">
            {formatRupiah(row.anggaran_disetujui || row.anggaran_diajukan)}
          </div>
          {row.is_pengumuman_locked && (
            <div className="inline-flex items-center gap-1 text-2xs text-slate-400">
              <Lock size={10} /> Terkunci (Pengumuman Terbit)
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'hasil',
      label: 'Hasil Akhir',
      align: 'center',
      render: () => (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-2xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
          Lolos (L)
        </span>
      ),
    },
    {
      key: 'aksi',
      label: 'Aksi',
      align: 'right',
      render: (row) => {
        const menuItems: DropdownMenuItem[] = [
          {
            label: 'Lihat Detail Proposal',
            icon: <Eye size={14} />,
            onClick: () => router.push(`/sippm/proposal/${row.id}`),
          },
          {
            label: 'Unduh Form Penilaian Usulan (PDF)',
            icon: <FileText size={14} />,
            onClick: () => openFormPenilaianPdf(row.id),
          },
        ];

        if (canCreate && !row.is_pengumuman_locked) {
          menuItems.push({
            label: 'Ubah Biaya Disetujui',
            icon: <Pencil size={14} />,
            onClick: () => {
              setEditBudgetTarget(row);
              resetBudget({
                anggaran_disetujui: Number(row.anggaran_disetujui || row.anggaran_diajukan || 0),
              });
            },
          });
        }

        return <DropdownMenu items={menuItems} align="right" />;
      },
    },
  ];

  const riwayatColumns: ColumnDef<PengumumanHibah>[] = [
    {
      key: 'nomor_surat',
      label: 'Nomor & Perihal Surat',
      render: (row) => (
        <div className="space-y-0.5 max-w-md">
          <div className="font-bold text-xs text-slate-900">{row.nomor_surat}</div>
          <div className="text-2xs text-slate-600 line-clamp-2">{row.hal_surat}</div>
          <div className="text-2xs text-slate-400">Surakarta, {formatDateString(row.tgl_surat)}</div>
        </div>
      ),
    },
    {
      key: 'lingkup',
      label: 'Prodi & Jenis',
      render: (row) => (
        <div className="space-y-0.5">
          <div className="text-xs font-semibold text-slate-800">
            {row.program_studi
              ? `${row.program_studi.jenjang ? `${row.program_studi.jenjang} ` : ''}${row.program_studi.nama}`
              : 'Semua Program Studi'}
          </div>
          <div className="text-2xs text-slate-500">
            {row.jenis_kegiatan === 'pengabdian'
              ? 'Pengabdian Masyarakat'
              : row.jenis_kegiatan === 'penelitian'
              ? 'Penelitian'
              : 'Penelitian & Pengabdian'}
            {Array.isArray(row.lampiran_proposal_ids)
              ? ` • ${row.lampiran_proposal_ids.length} Proposal`
              : ''}
          </div>
        </div>
      ),
    },
    {
      key: 'tahun_anggaran',
      label: 'Tahun',
      render: (row) => <span className="font-semibold text-xs">T.A. {row.tahun_anggaran}</span>,
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => getStatusBadge(row.status),
    },
    {
      key: 'aksi',
      label: 'Aksi',
      align: 'right',
      render: (row) => {
        const menuItems: DropdownMenuItem[] = [
          {
            label: 'Unduh PDF Pengumuman Proposal Lolos',
            icon: <Printer size={14} />,
            onClick: () => openLolosPdf(row.id),
          },
        ];

        if (canCreate) {
          menuItems.push(
            {
              label: 'Upload Scan TTD',
              icon: <Upload size={14} />,
              onClick: () => setShowUploadSignedModal(row.id),
            },
            {
              label: 'Upload Template',
              icon: <FileText size={14} />,
              onClick: () => setShowUploadTemplateModal(row.id),
            }
          );

          if (row.status !== 'published') {
            menuItems.push({
              label: 'Terbitkan Pengumuman',
              icon: <Send size={14} />,
              onClick: () => setConfirmPublishId(row.id),
            });
          }
        }

        return <DropdownMenu items={menuItems} align="right" />;
      },
    },
  ];

  if (!canRead) {
    return (
      <div className="animate-fade-in space-y-6 w-full">
        <PageHeader
          title="Pengumuman Hibah Internal"
          description="Daftar proposal lolos tahap 1 & 2 serta penerbitan Surat Pengumuman Proposal Lolos"
        />
        <div className="card p-6 text-center">
          <ShieldAlert size={56} className="mx-auto mb-4 opacity-40" />
          <h2 className="text-xl font-bold mb-2">Akses Ditolak / Dibatasi</h2>
          <p className="max-w-[500px] mx-auto opacity-70">
            Peran Anda saat ini tidak memiliki permission untuk melihat Pengumuman Hibah.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-in space-y-6 w-full pb-12">
      <PageHeader
        title="Pengumuman Hibah Internal"
        description="Proposal yang telah disetujui Prodi (Tahap 1) & LPPM (Tahap 2) otomatis tampil di sini untuk diterbitkan sebagai Pengumuman Proposal Lolos."
        action={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              icon={<Filter size={16} />}
              style={{
                borderColor: 'var(--module-primary, #0d9488)',
                color: 'var(--module-primary, #0d9488)',
              }}
              onClick={() => setShowFilter(true)}
            >
              Filter
            </Button>
            {canCreate && (
              <Button icon={<Send size={16} />} onClick={openTerbitkanModal}>
                Terbitkan Pengumuman
              </Button>
            )}
          </div>
        }
      />

      {/* Rounded-Top Underline Tabs */}
      <div className="border-b border-slate-200 flex items-center gap-1 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab('lolos')}
          className={`px-4 py-2.5 text-xs font-bold flex items-center gap-2 whitespace-nowrap transition-colors border-b-2 rounded-t-lg cursor-pointer ${
            activeTab === 'lolos'
              ? 'border-[var(--module-primary,#0d9488)] text-[var(--module-primary,#0d9488)] bg-[var(--module-primary-subtle,rgba(13,148,136,0.08))]'
              : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50'
          }`}
        >
          <Award size={14} />
          <span>Proposal Lolos Evaluasi</span>
          <span
            className={`px-1.5 py-0.5 rounded-full text-2xs font-bold ${
              activeTab === 'lolos'
                ? 'bg-[var(--module-primary,#0d9488)] text-white'
                : 'bg-slate-200 text-slate-700'
            }`}
          >
            {lolosMeta?.total ?? lolosProposals.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('riwayat')}
          className={`px-4 py-2.5 text-xs font-bold flex items-center gap-2 whitespace-nowrap transition-colors border-b-2 rounded-t-lg cursor-pointer ${
            activeTab === 'riwayat'
              ? 'border-[var(--module-primary,#0d9488)] text-[var(--module-primary,#0d9488)] bg-[var(--module-primary-subtle,rgba(13,148,136,0.08))]'
              : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50'
          }`}
        >
          <FileText size={14} />
          <span>Riwayat Surat Pengumuman</span>
          <span
            className={`px-1.5 py-0.5 rounded-full text-2xs font-bold ${
              activeTab === 'riwayat'
                ? 'bg-[var(--module-primary,#0d9488)] text-white'
                : 'bg-slate-200 text-slate-700'
            }`}
          >
            {meta?.total ?? announcements.length}
          </span>
        </button>
      </div>

      {activeTab === 'lolos' ? (
        <DataTable
          columns={lolosColumns}
          data={lolosProposals}
          isLoading={lolosLoading}
          meta={lolosMeta}
          onPageChange={(newPage) => setLolosPage(newPage)}
          onLimitChange={(newLimit) => {
            setLolosLimit(newLimit);
            setLolosPage(1);
          }}
          emptyMessage={
            <div className="py-8 text-center opacity-70">
              <Award size={44} className="mx-auto mb-3 opacity-40" />
              <p className="text-xs">
                Belum ada proposal yang disetujui Tahap 1 (Prodi) dan Tahap 2 (LPPM).
              </p>
            </div>
          }
        />
      ) : (
        <DataTable
          columns={riwayatColumns}
          data={announcements}
          isLoading={loading}
          meta={meta}
          onPageChange={(newPage) => setPage(newPage)}
          onLimitChange={(newLimit) => {
            setLimit(newLimit);
            setPage(1);
          }}
          emptyMessage={
            <div className="py-8 text-center opacity-70">
              <FileSearch size={44} className="mx-auto mb-3 opacity-40" />
              <p className="text-xs">Belum ada surat pengumuman yang diterbitkan.</p>
            </div>
          }
        />
      )}

      {/* Compact Modal: Terbitkan Pengumuman Proposal Lolos */}
      <Modal
        isOpen={showPublishModal}
        onClose={() => !submitting && setShowPublishModal(false)}
        title="Terbitkan Pengumuman Proposal Lolos"
        size="lg"
      >
        <form onSubmit={handleSubmit(handleSubmitPublishLolos)} noValidate className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Nomor Surat"
              required
              placeholder="Contoh: 0064/UPPM-INDO/IX/2026"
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

            <Select
              label="Jenis Proposal Lampiran"
              value={modalJenisWatch || ''}
              options={[
                { value: '', label: 'Semua (Penelitian & Pengabdian)' },
                { value: 'pengabdian', label: 'Pengabdian Masyarakat' },
                { value: 'penelitian', label: 'Penelitian' },
              ]}
              onChange={(val: any) => {
                const v = typeof val === 'object' ? val?.value || '' : String(val || '');
                setValue('jenis_kegiatan', v as any);
              }}
            />

            <AsyncSelect
              label="Program Studi (Opsional)"
              placeholder="Semua Program Studi..."
              isClearable
              value={modalProdiOption}
              loadOptions={loadProdiOptions}
              onChange={(opt: any) => {
                setModalProdiOption(opt);
                setValue('program_studi_id', opt ? Number(opt.value) : null);
              }}
            />

            <Input
              label="Perihal (Hal)"
              placeholder="Pengumuman Proposal PPM Lolos Hibah Institusi"
              error={errors.hal_surat?.message}
              {...register('hal_surat')}
            />

            <Input
              label="Batas Akhir Revisi"
              type="date"
              error={errors.tgl_batas_revisi?.message}
              {...register('tgl_batas_revisi')}
            />

            <Input
              label="Nama Direktur"
              required
              error={errors.nama_direktur?.message}
              {...register('nama_direktur')}
            />
            <Input
              label="NIDN Direktur"
              placeholder="0630076601"
              {...register('nik_direktur')}
            />

            <Input
              label="Nama Ketua UPPM"
              required
              error={errors.nama_ketua_uppm?.message}
              {...register('nama_ketua_uppm')}
            />
            <Input
              label="NIDN Ketua UPPM"
              placeholder="0617067301"
              {...register('nik_ketua_uppm')}
            />
          </div>

          {/* Automatic preview of Lampiran Proposal Lolos */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">
                Lampiran Proposal Lolos Otomatis ({matchingModalProposals.length} Proposal)
              </span>
              <span className="text-2xs text-slate-500">
                Diambil otomatis dari proposal yang disetujui Tahap 1 &amp; 2
              </span>
            </div>
            {matchingModalProposals.length > 0 ? (
              <div className="max-h-36 overflow-y-auto space-y-1">
                {matchingModalProposals.map((p, idx) => (
                  <div
                    key={p.id}
                    className="text-2xs bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2"
                  >
                    <span className="truncate text-slate-700">
                      <strong>{idx + 1}.</strong> {p.ketua_pegawai?.nama_lengkap || '-'} —{' '}
                      {p.judul}
                    </span>
                    <span className="shrink-0 font-bold text-emerald-700">L</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-2xs text-amber-700">
                Belum ada proposal lolos untuk filter jenis/prodi yang dipilih. PDF tetap dapat dibuat.
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <Button
              type="button"
              variant="secondary"
              disabled={submitting}
              onClick={() => setShowPublishModal(false)}
            >
              Batal
            </Button>
            <Button type="submit" isLoading={submitting} icon={<Send size={16} />}>
              Terbitkan &amp; Buat PDF Pengumuman
            </Button>
          </div>
        </form>
      </Modal>

      {/* Filter Drawer Slide Right-to-Left */}
      <Drawer
        open={showFilter}
        onClose={() => setShowFilter(false)}
        title="Filter & Urutkan"
        footer={
          <div className="flex justify-between gap-3">
            <Button
              variant="outline"
              icon={<RotateCcw size={16} />}
              onClick={() => {
                setSearch('');
                setFilterJenis('');
                setFilterProdiId('');
                setFilterProdiLabel('');
                setFilterStatus('');
                setFilterTahun('');
                setFilterPeriodeId('');
                setFilterPeriodeLabel('');
                setFilterOrderBy('created_at');
                setFilterOrderDir('desc');
                setPage(1);
                setLolosPage(1);
                setShowFilter(false);
              }}
            >
              Reset
            </Button>
            <Button onClick={() => setShowFilter(false)}>
              Terapkan Filter
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <Input
            label="Kata Kunci"
            placeholder="Judul proposal, pengusul, nomor surat..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
              setLolosPage(1);
            }}
          />

          <Select
            label="Jenis Kegiatan"
            value={filterJenis}
            options={[
              { value: '', label: 'Semua Jenis' },
              { value: 'pengabdian', label: 'Pengabdian Masyarakat' },
              { value: 'penelitian', label: 'Penelitian' },
            ]}
            onChange={(val: any) => {
              const v = typeof val === 'object' ? val?.value || '' : String(val || '');
              setFilterJenis(v);
              setLolosPage(1);
            }}
          />

          <AsyncSelect
            label="Program Studi"
            placeholder="Semua Program Studi..."
            isClearable
            value={
              filterProdiId
                ? { value: Number(filterProdiId), label: filterProdiLabel || `Prodi #${filterProdiId}` }
                : null
            }
            loadOptions={loadProdiOptions}
            onChange={(opt: any) => {
              setFilterProdiId(opt ? String(opt.value) : '');
              setFilterProdiLabel(opt ? opt.label : '');
              setLolosPage(1);
            }}
          />

          <Select
            label="Status Pengumuman"
            value={filterStatus}
            onChange={(val: any) => {
              setFilterStatus(typeof val === 'object' ? val?.value || '' : String(val || ''));
              setPage(1);
            }}
            options={[
              { value: '', label: 'Semua Status' },
              { value: 'draft', label: 'Draf' },
              { value: 'pending_scan', label: 'Scan TTD Uploaded' },
              { value: 'published', label: 'Diterbitkan' },
            ]}
          />

          <Input
            label="Tahun Anggaran"
            placeholder="Contoh: 2026"
            value={filterTahun}
            onChange={(e) => {
              setFilterTahun(e.target.value);
              setPage(1);
              setLolosPage(1);
            }}
          />

          <AsyncSelect
            label="Periode / Gelombang Hibah"
            placeholder="Semua Periode Hibah..."
            isClearable
            value={
              filterPeriodeId
                ? { value: Number(filterPeriodeId), label: filterPeriodeLabel || `Periode #${filterPeriodeId}` }
                : null
            }
            loadOptions={loadPeriodeOptions}
            onChange={(opt: any) => {
              setFilterPeriodeId(opt ? String(opt.value) : '');
              setFilterPeriodeLabel(opt ? opt.label : '');
              setPage(1);
              setLolosPage(1);
            }}
          />

          <hr className="border-t border-slate-200 my-2" />

          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Urut Berdasarkan"
              value={filterOrderBy}
              onChange={(val: any) =>
                setFilterOrderBy(
                  typeof val === 'object' ? val?.value || 'created_at' : String(val || 'created_at')
                )
              }
              options={[
                { value: 'created_at', label: 'Tanggal Dibuat' },
                { value: 'judul', label: 'Judul' },
                { value: 'nomor_surat', label: 'Nomor Surat' },
              ]}
            />
            <Select
              label="Arah"
              value={filterOrderDir}
              onChange={(val: any) =>
                setFilterOrderDir(
                  (typeof val === 'object' ? val?.value || 'desc' : String(val || 'desc')) as
                    | 'asc'
                    | 'desc'
                )
              }
              options={[
                { value: 'desc', label: 'Terbaru / Z-A' },
                { value: 'asc', label: 'Terlama / A-Z' },
              ]}
            />
          </div>

          <div className="pt-2 border-t border-slate-200 space-y-2">
            <Button
              variant="outline"
              className="w-full"
              icon={<FileSpreadsheet size={16} />}
              loading={exporting}
              onClick={() => {
                setShowFilter(false);
                handleExportExcel();
              }}
              style={{
                borderColor: 'var(--module-primary)',
                color: 'var(--module-primary)',
              }}
            >
              Export Excel
            </Button>
          </div>
        </div>
      </Drawer>

      {/* Modal Upload Scan TTD */}
      {showUploadSignedModal !== null && (
        <Modal
          open={showUploadSignedModal !== null}
          onClose={() => setShowUploadSignedModal(null)}
          title="Upload Scan Surat TTD Basah"
          footer={
            <>
              <Button variant="secondary" onClick={() => setShowUploadSignedModal(null)}>
                Batal
              </Button>
              <Button
                onClick={() => handleUploadSigned(showUploadSignedModal)}
                disabled={!signedFile || submitting}
                isLoading={submitting}
              >
                Simpan Scan TTD
              </Button>
            </>
          }
        >
          <div className="space-y-4">
            <p className="text-xs opacity-70">
              Unggah file hasil scan surat pengumuman yang telah ditandatangani &amp; distempel (PDF/JPG/PNG, maks 10MB).
            </p>
            <Input
              type="file"
              label="File Scan TTD (.pdf, .jpg, .png)"
              onChange={(e) => setSignedFile(e.target.files?.[0] || null)}
            />
          </div>
        </Modal>
      )}

      {/* Modal Upload Template */}
      {showUploadTemplateModal !== null && (
        <Modal
          open={showUploadTemplateModal !== null}
          onClose={() => setShowUploadTemplateModal(null)}
          title="Upload Template Proposal Dosen"
          footer={
            <>
              <Button variant="secondary" onClick={() => setShowUploadTemplateModal(null)}>
                Batal
              </Button>
              <Button
                onClick={() => handleUploadTemplate(showUploadTemplateModal)}
                disabled={!templateFile || submitting}
                isLoading={submitting}
              >
                Unggah Template
              </Button>
            </>
          }
        >
          <div className="space-y-4">
            <Select
              label="Kategori Template Proposal"
              value={templateType}
              onChange={(val: any) =>
                setTemplateType((typeof val === 'object' ? val?.value : val) as any)
              }
              options={[
                { value: 'mitra_indo', label: 'Template Proposal Mitra Indonesia (.docx)' },
                { value: 'mitra_intl', label: 'Template Proposal Mitra Internasional (.docx)' },
              ]}
            />
            <Input
              type="file"
              label="Pilih File Template (.docx / .pdf)"
              onChange={(e) => setTemplateFile(e.target.files?.[0] || null)}
            />
          </div>
        </Modal>
      )}

      {/* Modal Ubah Biaya Disetujui (Khusus sebelum dokumen pengumuman diterbitkan) */}
      <Modal
        open={Boolean(editBudgetTarget)}
        onClose={() => !savingBudget && setEditBudgetTarget(null)}
        title="Ubah Dana / Biaya Disetujui"
        size="sm"
      >
        {editBudgetTarget && (
          <form onSubmit={handleSaveBudget} className="space-y-4">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-1">
              <div className="text-xs font-bold text-slate-900 line-clamp-2">
                {editBudgetTarget.judul}
              </div>
              <div className="text-2xs text-slate-500">
                Pengusul: {editBudgetTarget.ketua_pegawai?.nama_lengkap || '-'} • Usulan awal:{' '}
                {formatRupiah(editBudgetTarget.anggaran_diajukan)}
              </div>
            </div>

            <Input
              label="Dana Disetujui (Rp)"
              type="number"
              min={0}
              required
              {...registerBudget('anggaran_disetujui', { valueAsNumber: true })}
              error={budgetErrors.anggaran_disetujui?.message}
            />

            <p className="text-2xs text-slate-500">
              Perubahan biaya hanya dapat dilakukan sebelum dokumen Pengumuman Hibah untuk proposal ini dibuat.
            </p>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <Button
                type="button"
                variant="secondary"
                disabled={savingBudget}
                onClick={() => setEditBudgetTarget(null)}
              >
                Batal
              </Button>
              <Button type="submit" isLoading={savingBudget}>
                Simpan Biaya
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Confirm Dialog for Publish */}
      <ConfirmDialog
        isOpen={!!confirmPublishId}
        onClose={() => setConfirmPublishId(null)}
        onConfirm={executePublish}
        title="Terbitkan Pengumuman Proposal Lolos"
        message="Apakah Anda yakin ingin menerbitkan pengumuman ini dan membuat file PDF pengumuman proposal lolos?"
        confirmText="Ya, Terbitkan"
        variant="primary"
        isLoading={submitting}
      />
    </div>
  );
}
