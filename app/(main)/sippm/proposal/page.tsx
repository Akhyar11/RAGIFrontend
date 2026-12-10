'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  FilePlus,
  Filter,
  Eye,
  Edit,
  Send,
  Trash2,
  Users,
  ShieldAlert,
  User,
  FlaskConical,
  HeartHandshake,
  ArrowRight,
  FileSpreadsheet,
  RotateCcw,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { PageHeader } from '@/components/layout/PageHeader';
import { Drawer } from '@/components/ui/Drawer';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { AsyncSelect } from '@/components/ui/AsyncSelect';
import { DataTable, ColumnDef } from '@/components/ui/DataTable';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DropdownMenu, DropdownMenuItem } from '@/components/ui/DropdownMenu';
import { SippmBadge } from '@/components/sippm/SippmBadge';
import { SdgBadgeList } from '@/components/sippm/SdgGoalPicker';
import { SDG_CATALOG } from '@/lib/sippm-sdg-constants';
import { sippmService } from '@/services/sippm.service';
import { fetchAllPaginated, exportSippmExcel } from '@/lib/sippm/export';
import type { ProposalKegiatan, StatusProposal, JenisKegiatan } from '@/types/sippm.types';
import type { PaginationMeta } from '@/types/api.types';
import { useAuth } from '@/hooks/useAuth';

export default function ProposalListPage() {
  const router = useRouter();
  const { isAdmin, isSuperAdmin, hasRole, hasPermission } = useAuth();

  const canRead = hasPermission('sippm.proposal.read') || hasPermission('sippm.proposal.manage');
  const canCreate = hasPermission('sippm.proposal.create') || hasPermission('sippm.proposal.manage');
  const isLppmAdmin =
    isAdmin ||
    isSuperAdmin ||
    hasRole('admin_lppm') ||
    hasPermission('sippm.proposal.assign_reviewer') ||
    hasPermission('sippm.proposal.finalize') ||
    hasPermission('sippm.proposal.manage');

  const [loading, setLoading] = useState(true);
  const [proposals, setProposals] = useState<ProposalKegiatan[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();

  // Create Type Chooser Modal
  const [showCreateChooser, setShowCreateChooser] = useState(false);

  // Filter Drawer & Pagination state
  const [showFilter, setShowFilter] = useState(false);
  const [search, setSearch] = useState('');
  const [filterJenis, setFilterJenis] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterPeriode, setFilterPeriode] = useState<string>('all');
  const [selectedPeriodeOption, setSelectedPeriodeOption] = useState<any>(null);
  const [filterSkema, setFilterSkema] = useState<string>('all');
  const [selectedSkemaOption, setSelectedSkemaOption] = useState<any>(null);
  const [filterProdi, setFilterProdi] = useState<string>('all');
  const [selectedProdiOption, setSelectedProdiOption] = useState<any>(null);
  const [filterDosen, setFilterDosen] = useState<string>('all');
  const [selectedDosenOption, setSelectedDosenOption] = useState<any>(null);
  const [filterSdgGoal, setFilterSdgGoal] = useState<string>('all');
  const [filterOrderBy, setFilterOrderBy] = useState('created_at');
  const [filterOrderDir, setFilterOrderDir] = useState<'asc' | 'desc'>('desc');
  const [exporting, setExporting] = useState(false);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);

  const buildProposalFilterParams = useCallback(() => ({
    search: search || undefined,
    jenis_kegiatan: filterJenis !== 'all' ? (filterJenis as JenisKegiatan) : undefined,
    status: filterStatus !== 'all' ? (filterStatus as StatusProposal) : undefined,
    periode_id: filterPeriode !== 'all' ? Number(filterPeriode) : undefined,
    skema_id: filterSkema !== 'all' ? Number(filterSkema) : undefined,
    program_studi_id: isLppmAdmin && filterProdi !== 'all' ? Number(filterProdi) : undefined,
    pegawai_id: isLppmAdmin && filterDosen !== 'all' ? Number(filterDosen) : undefined,
    sdg_goal: filterSdgGoal !== 'all' ? Number(filterSdgGoal) : undefined,
    sort_by: filterOrderBy,
    sort_dir: filterOrderDir,
  }), [search, filterJenis, filterStatus, filterPeriode, filterSkema, isLppmAdmin, filterProdi, filterDosen, filterSdgGoal, filterOrderBy, filterOrderDir]);

  const fetchProposals = useCallback(async () => {
    if (!canRead) return;
    setLoading(true);
    try {
      const params: any = {
        page,
        per_page: limit,
        ...buildProposalFilterParams(),
      };

      const res: any = await sippmService.getProposals(params);
      if (res?.data) {
        const dataItems = Array.isArray(res.data.data)
          ? res.data.data
          : Array.isArray(res.data)
          ? res.data
          : (res.data as any)?.items || [];
        setProposals(dataItems);
        if (res.data.meta) setMeta(res.data.meta);
        else if (res.meta) setMeta(res.meta);
      } else if (Array.isArray(res)) {
        setProposals(res);
      } else {
        setProposals([]);
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal memuat daftar proposal');
      setProposals([]);
    } finally {
      setLoading(false);
    }
  }, [canRead, page, limit, buildProposalFilterParams]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchProposals();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchProposals]);

  const loadDosenOptions = useCallback(async (inputValue: string) => {
    try {
      const res = await sippmService.getDosenReference(inputValue || undefined);
      const list = Array.isArray(res.data) ? res.data : [];
      return [
        { value: 'all', label: 'Semua Dosen' },
        ...list.map((d: any) => ({
          value: d.id.toString(),
          label: `${d.nama_lengkap} (${d.nip || '-'})`,
        })),
      ];
    } catch {
      return [{ value: 'all', label: 'Semua Dosen' }];
    }
  }, []);

  const loadPeriodeOptions = useCallback(async (inputValue: string) => {
    try {
      const res: any = await sippmService.indexPeriode({ search: inputValue || undefined, per_page: 50 });
      const list = Array.isArray(res?.data) ? res.data : [];
      return [
        { value: 'all', label: 'Semua Periode Hibah' },
        ...list.map((p: any) => ({
          value: p.id.toString(),
          label: `${p.tahun_anggaran} - ${p.nama_gelombang || p.nama_periode || ''}`,
        })),
      ];
    } catch {
      return [{ value: 'all', label: 'Semua Periode Hibah' }];
    }
  }, []);

  const loadSkemaOptions = useCallback(async (inputValue: string) => {
    try {
      const res: any = await sippmService.indexSkema({ search: inputValue || undefined, per_page: 50 });
      const list = Array.isArray(res?.data) ? res.data : (res?.data?.data || []);
      return [
        { value: 'all', label: 'Semua Skema Kegiatan' },
        ...list.map((s: any) => ({
          value: s.id.toString(),
          label: `${s.kode || s.kode_skema || ''} - ${s.nama || s.nama_skema || ''}`,
        })),
      ];
    } catch {
      return [{ value: 'all', label: 'Semua Skema Kegiatan' }];
    }
  }, []);

  const loadProdiOptions = useCallback(async (inputValue: string) => {
    try {
      const res: any = await sippmService.getProgramStudiReference(inputValue || undefined);
      const list = Array.isArray(res?.data) ? res.data : [];
      return [
        { value: 'all', label: 'Semua Program Studi' },
        ...list.map((pr: any) => ({
          value: pr.id.toString(),
          label: `${pr.kode_prodi ? `${pr.kode_prodi} - ` : ''}${pr.nama}`,
        })),
      ];
    } catch {
      return [{ value: 'all', label: 'Semua Program Studi' }];
    }
  }, []);

  const handleExportExcel = async () => {
    try {
      setExporting(true);
      const rows = await fetchAllPaginated<ProposalKegiatan>(
        sippmService.getProposals,
        buildProposalFilterParams()
      );
      if (rows.length === 0) {
        toast.error('Tidak ada data proposal sesuai filter untuk diekspor');
        return;
      }
      await exportSippmExcel(
        'proposal_hibah_sippm',
        'Proposal Hibah',
        rows.map((item: any, idx: number) => ({
          No: idx + 1,
          'Kode Proposal': item.kode_proposal || `ID-${item.id}`,
          'Judul Proposal': item.judul,
          'Jenis Kegiatan': item.jenis_kegiatan === 'pengabdian' ? 'Pengabdian' : 'Penelitian',
          Skema: item.skema?.nama || item.skema?.nama_skema || '-',
          'Periode Hibah': `${item.periode?.tahun_anggaran || ''} ${item.periode?.nama_gelombang || item.periode?.nama_periode || ''}`.trim() || '-',
          'Ketua Pengusul': item.ketua?.nama_lengkap || item.ketua_pegawai?.nama_lengkap || '-',
          'NIDN / NIP': item.ketua?.nidn || item.ketua?.nip || '-',
          'Program Studi': item.program_studi?.nama || '-',
          'Dana Diusulkan (Rp)': Number(item.dana_diusulkan ?? item.anggaran_diajukan ?? 0),
          'Dana Disetujui (Rp)': Number(item.dana_disetujui ?? item.anggaran_disetujui ?? 0),
          Status: item.status,
        }))
      );
      toast.success(`Berhasil mengekspor ${rows.length} proposal ke Excel`);
    } catch {
      toast.error('Gagal mengekspor data proposal ke Excel');
    } finally {
      setExporting(false);
    }
  };

  const [confirmSubmitId, setConfirmSubmitId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [deleteModal, setDeleteModal] = useState<{ isOpen: boolean; item: ProposalKegiatan | null; isLoading: boolean }>({
    isOpen: false,
    item: null,
    isLoading: false,
  });

  const executeSubmitProposal = async () => {
    if (!confirmSubmitId) return;
    try {
      setSubmitting(true);
      await sippmService.submitProposal(confirmSubmitId);
      toast.success('Proposal berhasil diajukan ke LPPM');
      fetchProposals();
    } catch (err: any) {
      const errors = err?.response?.data?.errors;
      if (errors && typeof errors === 'object') {
        const firstMsg = Object.values(errors).flat()[0];
        toast.error(String(firstMsg || 'Lengkapi data proposal sebelum mengajukan'));
      } else {
        toast.error(err?.response?.data?.message || 'Gagal mengajukan proposal');
      }
    } finally {
      setSubmitting(false);
      setConfirmSubmitId(null);
    }
  };

  const executeDeleteProposal = async () => {
    if (!deleteModal.item) return;
    try {
      setDeleteModal((prev) => ({ ...prev, isLoading: true }));
      await sippmService.deleteProposal(deleteModal.item.id);
      toast.success('Draf proposal berhasil dihapus');
      setDeleteModal({ isOpen: false, item: null, isLoading: false });
      fetchProposals();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal menghapus proposal');
      setDeleteModal((prev) => ({ ...prev, isLoading: false }));
    }
  };

  const formatRupiah = (val: number) => {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(val);
  };

  const columns: ColumnDef<ProposalKegiatan>[] = [
    {
      key: 'judul',
      label: 'Judul Proposal & Jenis',
      render: (row) => {
        const jenis = row.jenis_kegiatan || row.skema?.tipe || row.skema?.jenis_kegiatan || 'penelitian';
        const subLabel =
          jenis === 'penelitian'
            ? row.skema?.nama_skema || row.skema?.nama || 'Penelitian'
            : row.tempat_pengabdian || row.skema?.nama_skema || 'Pengabdian Masyarakat';
        return (
          <div>
            <div className="font-bold text-slate-900 text-xs line-clamp-1">{row.judul}</div>
            <div className="flex items-center gap-1.5 text-2xs text-slate-500 mt-1">
              <span
                className="font-bold uppercase tracking-wide"
                style={{ color: 'var(--module-primary, #0d9488)' }}
              >
                {jenis === 'pengabdian' ? 'Pengabdian' : 'Penelitian'}
              </span>
              <span>•</span>
              <span className="truncate max-w-[220px]">{subLabel}</span>
            </div>
            {Array.isArray(row.sdg_goals) && row.sdg_goals.length > 0 && (
              <div className="pt-1">
                <SdgBadgeList goals={row.sdg_goals} compact />
              </div>
            )}
          </div>
        );
      },
    },
    {
      key: 'ketua',
      label: 'Ketua & Tim',
      render: (row) => {
        const anggotaCount = row.anggota?.length ?? 0;
        const prodiName = row.program_studi?.nama || row.ketua_pegawai?.unit_kerja?.nama_unit || row.ketua_pegawai?.unit_kerja?.nama;
        return (
          <div>
            <div className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
              <User size={13} className="text-slate-400 shrink-0" />
              <span className="truncate">{row.ketua?.nama_lengkap || row.ketua_pegawai?.nama_lengkap || 'Dosen Pengusul'}</span>
            </div>
            <div className="text-2xs text-slate-400 mt-0.5">
              {prodiName ? `${prodiName} • ` : ''}
              {anggotaCount} Anggota Tim
            </div>
          </div>
        );
      },
    },
    {
      key: 'periode',
      label: 'Periode & Pelaksanaan',
      render: (row) => (
        <div>
          <div className="text-xs font-medium text-slate-800">
            {row.periode?.tahun_anggaran || '-'}
          </div>
          <div className="text-2xs text-slate-400 mt-0.5">
            {row.tgl_mulai && row.tgl_selesai
              ? `${row.tgl_mulai} s.d. ${row.tgl_selesai}`
              : row.periode?.nama_gelombang || '-'}
          </div>
        </div>
      ),
    },
    {
      key: 'anggaran_diajukan',
      label: 'Dana Diusulkan',
      render: (row) => (
        <div>
          <span className="font-bold text-xs" style={{ color: 'var(--module-primary, #0d9488)' }}>
            {formatRupiah(row.anggaran_diajukan ?? row.dana_diusulkan ?? 0)}
          </span>
          <div className="text-2xs text-slate-400 font-mono mt-0.5">{row.kode_proposal || `#${row.id}`}</div>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <SippmBadge status={row.status} />,
    },
    {
      key: 'aksi',
      label: 'Aksi',
      align: 'right',
      render: (row) => {
        const menuItems: DropdownMenuItem[] = [
          {
            label: 'Detail Proposal',
            icon: <Eye size={14} />,
            onClick: () => router.push(`/sippm/proposal/${row.id}`),
          },
        ];

        if (isLppmAdmin && (row.status === 'diajukan' || row.status === 'submitted')) {
          menuItems.push({
            label: 'Plot Reviewer',
            icon: <Users size={14} />,
            onClick: () => router.push(`/sippm/reviewer`),
          });
        }

        const isEditableStatus = ['draft', 'revisi', 'revision'].includes(row.status);
        if (isEditableStatus && (isLppmAdmin || hasPermission('sippm.proposal.update'))) {
          menuItems.push({
            label: 'Edit Proposal',
            icon: <Edit size={14} />,
            onClick: () => router.push(`/sippm/proposal/${row.id}/edit`),
          });
        }
        if (isEditableStatus && (isLppmAdmin || hasPermission('sippm.proposal.submit'))) {
          menuItems.push({
            label: 'Ajukan ke LPPM',
            icon: <Send size={14} />,
            onClick: () => setConfirmSubmitId(row.id),
          });
        }

        if (row.status === 'draft' && (isLppmAdmin || hasPermission('sippm.proposal.delete'))) {
          menuItems.push({
            label: 'Hapus Draft',
            icon: <Trash2 size={14} />,
            variant: 'danger',
            onClick: () => setDeleteModal({ isOpen: true, item: row, isLoading: false }),
          });
        }

        return (
          <div className="flex justify-end">
            <DropdownMenu items={menuItems} />
          </div>
        );
      },
    },
  ];

  if (!canRead) {
    return (
      <div className="animate-fade-in space-y-6">
        <PageHeader
          title="Proposal Usulan Riset & PkM"
          description="Daftar pengajuan proposal usulan hibah penelitian dan pengabdian masyarakat"
        />
        <div className="card p-6 text-center">
          <ShieldAlert size={56} className="mx-auto mb-4 opacity-40" />
          <h2 className="text-xl font-bold mb-2">Akses Ditolak / Dibatasi</h2>
          <p className="max-w-[500px] mx-auto opacity-70">
            Peran Anda saat ini tidak memiliki permission untuk melihat Modul Proposal SIPPM.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader
        title="Proposal Usulan Riset & PkM"
        description={
          isLppmAdmin
            ? 'Panel Admin LPPM untuk mengelola seluruh pengajuan proposal penelitian dan pengabdian masyarakat.'
            : 'Daftar pengajuan proposal penelitian & pengabdian masyarakat yang melibatkan Anda (Ketua maupun Anggota Tim).'
        }
        action={
          <div className="flex gap-2">
            <Button
              variant="outline"
              icon={<Filter size={16} />}
              style={{ borderColor: 'var(--module-primary, #0d9488)', color: 'var(--module-primary, #0d9488)' }}
              onClick={() => setShowFilter(true)}
            >
              Filter
            </Button>
            {canCreate && (
              <Button icon={<FilePlus size={16} />} onClick={() => setShowCreateChooser(true)}>
                Buat Proposal Baru
              </Button>
            )}
          </div>
        }
      />

      {/* Main DataTable */}
      <DataTable
        columns={columns}
        data={proposals}
        isLoading={loading}
        meta={meta}
        onPageChange={(newPage) => setPage(newPage)}
        onLimitChange={(newLimit) => {
          setLimit(newLimit);
          setPage(1);
        }}
        emptyMessage={
          <div className="py-8 text-center opacity-70">
            <FlaskConical size={48} className="mx-auto mb-4 opacity-40" />
            <p>Belum ada proposal usulan yang sesuai.</p>
          </div>
        }
      />

      {/* Modal Pemilihan Jenis Proposal (Penelitian vs Pengabdian) */}
      <Modal
        isOpen={showCreateChooser}
        onClose={() => setShowCreateChooser(false)}
        title="Pilih Jenis Proposal Usulan"
        size="md"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-500">
            Silakan pilih jenis proposal kegiatan yang akan Anda ajukan:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => {
                setShowCreateChooser(false);
                router.push('/sippm/proposal/create/penelitian');
              }}
              className="group p-5 rounded-xl border-2 border-slate-200 bg-white hover:border-[var(--module-primary,#0d9488)] hover:bg-[var(--module-primary-subtle,rgba(13,148,136,0.06))] transition-all text-left flex flex-col gap-3 cursor-pointer"
            >
              <div
                className="w-12 h-12 rounded-xl flex items-center justify-center transition-transform group-hover:scale-105"
                style={{
                  backgroundColor: 'var(--module-primary-subtle, rgba(13,148,136,0.12))',
                  color: 'var(--module-primary, #0d9488)',
                }}
              >
                <FlaskConical size={28} />
              </div>
              <div className="flex-1">
                <div className="font-bold text-sm text-slate-900 flex items-center justify-between">
                  Proposal Penelitian
                  <ArrowRight size={16} className="opacity-40 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Pengajuan usulan riset dasar, terapan, atau pengembangan berbasis skema penelitian.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowCreateChooser(false);
                router.push('/sippm/proposal/create/pengabdian');
              }}
              className="group p-5 rounded-xl border-2 border-slate-200 bg-white hover:border-[var(--module-primary,#0d9488)] hover:bg-[var(--module-primary-subtle,rgba(13,148,136,0.06))] transition-all text-left flex flex-col gap-3 cursor-pointer"
            >
              <div
                className="w-12 h-12 rounded-xl flex items-center justify-center transition-transform group-hover:scale-105"
                style={{
                  backgroundColor: 'var(--module-primary-subtle, rgba(13,148,136,0.12))',
                  color: 'var(--module-primary, #0d9488)',
                }}
              >
                <HeartHandshake size={28} />
              </div>
              <div className="flex-1">
                <div className="font-bold text-sm text-slate-900 flex items-center justify-between">
                  Proposal Pengabdian
                  <ArrowRight size={16} className="opacity-40 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Pengajuan kegiatan Pengabdian kepada Masyarakat (PkM) lengkap dengan lokasi &amp; mitra.
                </p>
              </div>
            </button>
          </div>
        </div>
      </Modal>

      {/* Filter Drawer Slide Right-to-Left */}
      <Drawer
        open={showFilter}
        onClose={() => setShowFilter(false)}
        title="Filter & Pengurutan Proposal"
        footer={
          <div className="flex justify-between gap-3">
            <Button
              variant="outline"
              icon={<RotateCcw size={16} />}
              onClick={() => {
                setSearch('');
                setFilterJenis('all');
                setFilterStatus('all');
                setFilterPeriode('all');
                setSelectedPeriodeOption(null);
                setFilterSkema('all');
                setSelectedSkemaOption(null);
                setFilterProdi('all');
                setSelectedProdiOption(null);
                setFilterDosen('all');
                setSelectedDosenOption(null);
                setFilterSdgGoal('all');
                setFilterOrderBy('created_at');
                setFilterOrderDir('desc');
                setPage(1);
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
            label="Pencarian Judul / Kode / Dosen"
            placeholder="Cari judul, kode, atau nama dosen..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />

          {isLppmAdmin && (
            <AsyncSelect
              label="Filter Dosen (Ketua / Anggota)"
              placeholder="Cari & pilih dosen..."
              loadOptions={loadDosenOptions}
              value={
                filterDosen === 'all'
                  ? { value: 'all', label: 'Semua Dosen' }
                  : selectedDosenOption
              }
              onChange={(val: any) => {
                setFilterDosen(val ? val.value : 'all');
                setSelectedDosenOption(val);
                setPage(1);
              }}
              isClearable
            />
          )}

          <Select
            label="Jenis Kegiatan"
            value={filterJenis}
            onChange={(val) => {
              setFilterJenis(val);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'Semua Jenis Kegiatan' },
              { value: 'penelitian', label: 'Penelitian' },
              { value: 'pengabdian', label: 'Pengabdian Masyarakat' },
            ]}
          />

          <AsyncSelect
            label="Periode Hibah"
            placeholder="Pilih periode..."
            loadOptions={loadPeriodeOptions}
            value={
              filterPeriode === 'all'
                ? { value: 'all', label: 'Semua Periode Hibah' }
                : selectedPeriodeOption
            }
            onChange={(val: any) => {
              setFilterPeriode(val ? val.value : 'all');
              setSelectedPeriodeOption(val);
              setPage(1);
            }}
            isClearable
          />

          <AsyncSelect
            label="Skema Kegiatan"
            placeholder="Pilih skema kegiatan..."
            loadOptions={loadSkemaOptions}
            value={
              filterSkema === 'all'
                ? { value: 'all', label: 'Semua Skema Kegiatan' }
                : selectedSkemaOption
            }
            onChange={(val: any) => {
              setFilterSkema(val ? val.value : 'all');
              setSelectedSkemaOption(val);
              setPage(1);
            }}
            isClearable
          />

          {isLppmAdmin && (
            <AsyncSelect
              label="Program Studi"
              placeholder="Semua Program Studi..."
              loadOptions={loadProdiOptions}
              value={
                filterProdi === 'all'
                  ? { value: 'all', label: 'Semua Program Studi' }
                  : selectedProdiOption
              }
              onChange={(val: any) => {
                setFilterProdi(val ? val.value : 'all');
                setSelectedProdiOption(val);
                setPage(1);
              }}
              isClearable
            />
          )}

          <Select
            label="Status Proposal"
            value={filterStatus}
            onChange={(val) => {
              setFilterStatus(val);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'Semua Status' },
              { value: 'draft', label: 'Draft' },
              { value: 'diajukan', label: 'Diajukan' },
              { value: 'plot_reviewer', label: 'Plot Reviewer' },
              { value: 'penilaian', label: 'Penilaian' },
              { value: 'revisi', label: 'Perlu Revisi' },
              { value: 'lolos', label: 'Disetujui / Lolos' },
              { value: 'ditolak', label: 'Ditolak' },
              { value: 'berjalan', label: 'Kontrak / Berjalan' },
              { value: 'selesai', label: 'Selesai' },
            ]}
          />

          <Select
            label="Kontribusi SDGs (1–17)"
            value={filterSdgGoal}
            onChange={(val) => {
              setFilterSdgGoal(val);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'Semua SDGs' },
              ...SDG_CATALOG.map((sdg) => ({
                value: String(sdg.number),
                label: `${sdg.code} - ${sdg.name}`,
              })),
            ]}
          />

          <hr className="border-t border-slate-200 my-2" />

          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Urut Berdasarkan"
              value={filterOrderBy}
              onChange={(val) => setFilterOrderBy(val)}
              options={[
                { value: 'created_at', label: 'Tanggal Dibuat' },
                { value: 'judul', label: 'Judul Proposal' },
                { value: 'jenis_kegiatan', label: 'Jenis Kegiatan' },
                { value: 'anggaran_diajukan', label: 'Dana Diusulkan' },
                { value: 'status', label: 'Status' },
                { value: 'id', label: 'ID Proposal' },
              ]}
            />

            <Select
              label="Arah"
              value={filterOrderDir}
              onChange={(val) => setFilterOrderDir(val as 'asc' | 'desc')}
              options={[
                { value: 'desc', label: 'Z - A (Terbaru)' },
                { value: 'asc', label: 'A - Z (Naik)' },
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
              Export Data Proposal (Excel)
            </Button>
          </div>
        </div>
      </Drawer>

      {/* Confirm Dialog for Submit Proposal */}
      <ConfirmDialog
        isOpen={!!confirmSubmitId}
        onClose={() => setConfirmSubmitId(null)}
        onConfirm={executeSubmitProposal}
        title="Ajukan Proposal ke LPPM"
        message="Apakah Anda yakin ingin mengajukan proposal ini? Proposal yang telah diajukan akan diproses ke tahap seleksi LPPM."
        confirmText="Ya, Ajukan"
        variant="primary"
        isLoading={submitting}
      />

      {/* Confirm Dialog for Delete Draft */}
      <ConfirmDialog
        isOpen={deleteModal.isOpen}
        onClose={() => setDeleteModal({ isOpen: false, item: null, isLoading: false })}
        onConfirm={executeDeleteProposal}
        isLoading={deleteModal.isLoading}
        title="Hapus Draf Proposal"
        message={
          <span>
            Apakah Anda yakin ingin menghapus draf proposal <strong>{deleteModal.item?.judul}</strong>? Tindakan ini tidak dapat dibatalkan.
          </span>
        }
        confirmText="Hapus"
        cancelText="Batal"
        variant="danger"
      />
    </div>
  );
}
