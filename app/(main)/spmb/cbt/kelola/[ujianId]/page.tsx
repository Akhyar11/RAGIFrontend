'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { SORT_ORDER_OPTIONS } from '@/lib/constants';
import { PageHeader } from '@/components/layout/PageHeader';
import { AsyncSelect } from '@/components/ui/AsyncSelect';
import CbtBatchPicker from '@/components/spmb/cbt/CbtBatchPicker';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Checkbox } from '@/components/ui/Checkbox';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable, type ColumnDef } from '@/components/ui/DataTable';
import { Drawer } from '@/components/ui/Drawer';
import { DropdownMenu, type DropdownMenuItem } from '@/components/ui/DropdownMenu';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { useAuth } from '@/hooks/useAuth';
import { getApiErrorMessage } from '@/lib/utils';
import { spmbService } from '@/services/spmb.service';
import { spmbCbtService } from '@/services/spmbCbt.service';
import type { PaginationMeta } from '@/types/api.types';
import {
  CBT_CALON_PESERTA_SORT_OPTIONS,
  CBT_HAS_ATTEMPT_FILTER_OPTIONS,
  CBT_IS_INVITED_FILTER_OPTIONS,
  CBT_PENDAFTARAN_STATUS_FILTER_OPTIONS,
  CBT_STATUS_UJIAN_LABEL,
  type CbtCalonPesertaSortBy,
  type SpmbCbtCalonPeserta,
  type SpmbCbtUjian,
} from '@/types/spmb-cbt.types';
import {
  CalendarClock,
  Filter,
  ListChecks,
  Save,
  ShieldAlert,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import toast from 'react-hot-toast';

type DetailTab = 'soal' | 'peserta';

const inviteSchema = z.object({
  catatan: z.string().max(255, 'Catatan maksimal 255 karakter.').optional().default(''),
});

type InviteFormValues = z.output<typeof inviteSchema>;

function extractVal(val: unknown): string {
  if (val === null || val === undefined || val === '') return '';
  if (typeof val === 'object' && val !== null && 'value' in (val as Record<string, unknown>)) {
    const v = (val as { value: unknown }).value;
    return v === null || v === undefined ? '' : String(v);
  }
  return String(val);
}

function isCalonPesertaSortBy(value: string): value is CbtCalonPesertaSortBy {
  return CBT_CALON_PESERTA_SORT_OPTIONS.some((option) => option.value === value);
}

export default function SpmbCbtUjianDetailPage() {
  const params = useParams<{ ujianId: string }>();
  const ujianId = Number(params?.ujianId || 0);
  const { hasPermission, is_loading: authLoading } = useAuth();

  const canRead =
    hasPermission('spmb.cbt.read') ||
    hasPermission('spmb.cbt.manage') ||
    hasPermission('spmb.manage');
  const canManage = hasPermission('spmb.cbt.manage') || hasPermission('spmb.manage');
  const inviteForm = useForm<z.input<typeof inviteSchema>, unknown, InviteFormValues>({
    resolver: zodResolver(inviteSchema),
    defaultValues: { catatan: '' },
  });

  const [activeTab, setActiveTab] = useState<DetailTab>('soal');
  const [ujian, setUjian] = useState<SpmbCbtUjian | null>(null);
  const [loading, setLoading] = useState(true);

  // Bank soal pool + selection map
  const [batchIds, setBatchIds] = useState<number[]>([]);
  const [savingBatch, setSavingBatch] = useState(false);

  const [calonPesertaList, setCalonPesertaList] = useState<SpmbCbtCalonPeserta[]>([]);
  const [pesertaLoading, setPesertaLoading] = useState(false);
  const [pesertaMeta, setPesertaMeta] = useState<PaginationMeta>({
    current_page: 1,
    last_page: 1,
    per_page: 15,
    total: 0,
  });
  const [pesertaPage, setPesertaPage] = useState(1);
  const [pesertaPerPage, setPesertaPerPage] = useState(15);
  const [showPesertaFilter, setShowPesertaFilter] = useState(false);
  const [searchDraft, setSearchDraft] = useState('');
  const [attemptDraft, setAttemptDraft] = useState('');
  const [statusDraft, setStatusDraft] = useState('');
  const [invitedDraft, setInvitedDraft] = useState('');
  const [gelombangDraft, setGelombangDraft] = useState('');
  const [prodiDraft, setProdiDraft] = useState('');
  const [pesertaSortByDraft, setPesertaSortByDraft] =
    useState<CbtCalonPesertaSortBy>('nama_lengkap');
  const [pesertaSortOrderDraft, setPesertaSortOrderDraft] = useState<'asc' | 'desc'>('asc');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [appliedHasAttempt, setAppliedHasAttempt] = useState('');
  const [appliedStatus, setAppliedStatus] = useState('');
  const [appliedInvited, setAppliedInvited] = useState('');
  const [appliedGelombangId, setAppliedGelombangId] = useState('');
  const [appliedProdiId, setAppliedProdiId] = useState('');
  const [pesertaSortBy, setPesertaSortBy] = useState<CbtCalonPesertaSortBy>('nama_lengkap');
  const [pesertaSortOrder, setPesertaSortOrder] = useState<'asc' | 'desc'>('asc');
  const [pickedIds, setPickedIds] = useState<number[]>([]);
  const [removeTarget, setRemoveTarget] = useState<SpmbCbtCalonPeserta | null>(null);
  const [removing, setRemoving] = useState(false);

  // Invite confirmation
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviting, setInviting] = useState(false);

  const loadGelombangOptions = useCallback(async (q: string) => {
    const res = await spmbService.getGelombang({ nama: q, per_page: 30 });
    const rows = Array.isArray(res?.data) ? res.data : [];
    return rows.map((row: { id: number; nama: string }) => ({
      value: String(row.id),
      label: row.nama,
    }));
  }, []);

  const loadProdiOptions = useCallback(async (q: string) => {
    const res = await spmbService.getProgramStudi({ search: q, limit: 30 });
    const rows = Array.isArray(res?.data) ? res.data : [];
    return rows.map((row: { id: number; kode_prodi?: string; nama: string }) => ({
      value: String(row.id),
      label: row.kode_prodi ? `${row.kode_prodi} — ${row.nama}` : row.nama,
    }));
  }, []);

  const loadDetail = useCallback(async () => {
    if (!ujianId) return;
    try {
      setLoading(true);
      const res = await spmbCbtService.getUjianDetail(ujianId);
      setUjian(res?.data || null);
      setBatchIds((res?.data?.batches || []).map((b) => b.id));
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat detail periode ujian CBT.'));
    } finally {
      setLoading(false);
    }
  }, [ujianId]);

  const loadCalonPeserta = useCallback(async () => {
    if (!ujianId) return;
    try {
      setPesertaLoading(true);
      const res = await spmbCbtService.getUjianCalonPeserta(ujianId, {
        page: pesertaPage,
        per_page: pesertaPerPage,
        search: appliedSearch || undefined,
        has_attempt: appliedHasAttempt || undefined,
        is_invited: appliedInvited || undefined,
        status: appliedStatus || undefined,
        gelombang_id: appliedGelombangId || undefined,
        program_studi_id: appliedProdiId || undefined,
        sort_by: pesertaSortBy,
        sort_order: pesertaSortOrder,
      });
      setCalonPesertaList(Array.isArray(res?.data) ? res.data : []);
      if (res.meta) setPesertaMeta(res.meta);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat daftar pendaftar CBT.'));
    } finally {
      setPesertaLoading(false);
    }
  }, [
    ujianId,
    pesertaPage,
    pesertaPerPage,
    appliedSearch,
    appliedHasAttempt,
    appliedInvited,
    appliedStatus,
    appliedGelombangId,
    appliedProdiId,
    pesertaSortBy,
    pesertaSortOrder,
  ]);

  useEffect(() => {
    if (canRead && ujianId) {
      void Promise.resolve().then(loadDetail);
    }
  }, [canRead, ujianId, loadDetail]);

  useEffect(() => {
    if (canRead && activeTab === 'peserta' && ujianId) {
      void Promise.resolve().then(loadCalonPeserta);
    }
  }, [canRead, activeTab, ujianId, loadCalonPeserta]);

  const handleSaveBatch = async () => {
    if (!ujianId) return;
    try {
      setSavingBatch(true);
      await spmbCbtService.setUjianBatch(ujianId, batchIds);
      toast.success('Batch soal periode berhasil disimpan.');
      await loadDetail();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal menyimpan batch soal periode.'));
    } finally {
      setSavingBatch(false);
    }
  };

  const handleAssignPeserta = async (values: InviteFormValues) => {
    if (!ujianId || pickedIds.length === 0) {
      toast.error('Pilih minimal satu pendaftar.');
      return;
    }
    try {
      setInviting(true);
      await spmbCbtService.assignUjianPeserta(ujianId, {
        pendaftaran_ids: pickedIds,
        catatan: values.catatan.trim() || null,
      });
      toast.success('Peserta CBT berhasil ditambahkan.');
      setInviteOpen(false);
      setPickedIds([]);
      inviteForm.reset();
      await Promise.all([loadCalonPeserta(), loadDetail()]);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal menambahkan peserta ujian CBT.'));
    } finally {
      setInviting(false);
    }
  };

  const confirmRemovePeserta = async () => {
    if (!removeTarget || !ujianId) return;
    try {
      setRemoving(true);
      await spmbCbtService.removeUjianPeserta(ujianId, removeTarget.id);
      toast.success('Peserta berhasil dikeluarkan dari daftar undangan.');
      setRemoveTarget(null);
      await Promise.all([loadCalonPeserta(), loadDetail()]);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal menghapus peserta dari daftar.'));
    } finally {
      setRemoving(false);
    }
  };

  const openPesertaFilter = () => {
    setSearchDraft(appliedSearch);
    setAttemptDraft(appliedHasAttempt);
    setStatusDraft(appliedStatus);
    setInvitedDraft(appliedInvited);
    setGelombangDraft(appliedGelombangId);
    setProdiDraft(appliedProdiId);
    setPesertaSortByDraft(pesertaSortBy);
    setPesertaSortOrderDraft(pesertaSortOrder);
    setShowPesertaFilter(true);
  };

  const selectablePeserta = calonPesertaList.filter((row) => !row.is_invited);
  const allVisibleSelected =
    selectablePeserta.length > 0 &&
    selectablePeserta.every((row) => pickedIds.includes(row.id));

  const toggleVisiblePeserta = (checked: boolean) => {
    const visibleIds = selectablePeserta.map((row) => row.id);
    setPickedIds((prev) => {
      if (checked) return Array.from(new Set([...prev, ...visibleIds]));
      return prev.filter((id) => !visibleIds.includes(id));
    });
  };

  const resetPesertaFilters = () => {
    setSearchDraft('');
    setAttemptDraft('');
    setStatusDraft('');
    setInvitedDraft('');
    setGelombangDraft('');
    setProdiDraft('');
    setPesertaSortByDraft('nama_lengkap');
    setPesertaSortOrderDraft('asc');
    setAppliedSearch('');
    setAppliedHasAttempt('');
    setAppliedStatus('');
    setAppliedInvited('');
    setAppliedGelombangId('');
    setAppliedProdiId('');
    setPesertaSortBy('nama_lengkap');
    setPesertaSortOrder('asc');
    setPesertaPage(1);
    setPickedIds([]);
    setShowPesertaFilter(false);
  };

  const applyPesertaFilters = () => {
    setAppliedSearch(searchDraft.trim());
    setAppliedHasAttempt(attemptDraft);
    setAppliedStatus(statusDraft);
    setAppliedInvited(invitedDraft);
    setAppliedGelombangId(gelombangDraft);
    setAppliedProdiId(prodiDraft);
    setPesertaSortBy(pesertaSortByDraft);
    setPesertaSortOrder(pesertaSortOrderDraft);
    setPesertaPage(1);
    setPickedIds([]);
    setShowPesertaFilter(false);
  };

  const calonPesertaColumns: ColumnDef<SpmbCbtCalonPeserta>[] = [
    {
      key: 'select',
      label: 'PILIH',
      align: 'center',
      headerRender: () => (
        <Checkbox
          id={`cbt-candidate-select-all-${ujianId}`}
          checked={allVisibleSelected}
          disabled={!canManage || selectablePeserta.length === 0 || inviting}
          aria-label="Pilih semua pendaftar pada halaman ini"
          onChange={(event) => toggleVisiblePeserta(event.target.checked)}
        />
      ),
      render: (row) => (
        <Checkbox
          id={`cbt-candidate-${row.id}`}
          checked={row.is_invited || pickedIds.includes(row.id)}
          disabled={!canManage || row.is_invited || inviting}
          aria-label={`Pilih ${row.nama_lengkap}`}
          onChange={(event) =>
            setPickedIds((prev) =>
              event.target.checked
                ? Array.from(new Set([...prev, row.id]))
                : prev.filter((id) => id !== row.id)
            )
          }
        />
      ),
    },
    {
      key: 'no_pendaftaran',
      label: 'NO. PENDAFTARAN',
      render: (row) => <span className="font-mono text-xs text-slate-700">{row.no_pendaftaran}</span>,
    },
    {
      key: 'nama_lengkap',
      label: 'CALON MAHASISWA',
      render: (row) => (
        <div>
          <div className="text-xs font-semibold text-slate-900">{row.nama_lengkap}</div>
          <div className="text-2xs text-slate-500">{row.asal_sekolah || '-'}</div>
        </div>
      ),
    },
    {
      key: 'program_studi',
      label: 'PRODI / GELOMBANG',
      render: (row) => (
        <div className="text-xs text-slate-600">
          <div>{row.program_studi?.nama || '-'}</div>
          <div className="text-2xs text-slate-400">{row.gelombang_penerimaan?.nama || '-'}</div>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'STATUS',
      render: (row) => (
        <Badge className="text-2xs" variant="gray">
          {CBT_PENDAFTARAN_STATUS_FILTER_OPTIONS.find((option) => option.value === row.status)
            ?.label || 'Status lainnya'}
        </Badge>
      ),
    },
    {
      key: 'has_attempt',
      label: 'RIWAYAT CBT',
      render: (row) => (
        <Badge className="text-2xs" variant={row.has_attempt ? 'success' : 'gray'}>
          {row.has_attempt ? 'Pernah CBT' : 'Belum CBT'}
        </Badge>
      ),
    },
    {
      key: 'is_invited',
      label: 'UNDANGAN',
      render: (row) => (
        <Badge className="text-2xs" variant={row.is_invited ? 'success' : 'gray'}>
          {row.is_invited ? 'Sudah diundang' : 'Belum diundang'}
        </Badge>
      ),
    },
    ...(canManage
      ? [
          {
            key: 'actions',
            label: 'AKSI',
            align: 'right' as const,
            render: (row: SpmbCbtCalonPeserta) => {
              const items: DropdownMenuItem[] = row.is_invited
                ? [
                    {
                      label: 'Keluarkan dari undangan',
                      icon: <Trash2 size={14} />,
                      variant: 'danger',
                      onClick: () => setRemoveTarget(row),
                    },
                  ]
                : [];
              return items.length > 0 ? <DropdownMenu items={items} /> : null;
            },
          },
        ]
      : []),
  ];

  if (!authLoading && !canRead) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Detail Periode Ujian CBT"
          backUrl="/spmb/cbt/kelola"
          breadcrumbs={[
            { label: 'SPMB', href: '/spmb' },
            { label: 'Manajemen CBT', href: '/spmb/cbt/kelola' },
            { label: 'Detail Periode' },
          ]}
        />
        <Card className="p-4 md:p-6">
          <EmptyState
            icon={<ShieldAlert className="h-10 w-10 text-slate-400" />}
            title="Akses Ditolak"
            description="Anda tidak memiliki hak akses (spmb.cbt.read) untuk membuka detail periode ujian CBT."
          />
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={ujian ? ujian.judul : 'Memuat Periode Ujian CBT...'}
        description={
          ujian
            ? `Kode ${ujian.kode_ujian} • Durasi ${ujian.durasi_menit} menit • ${
                ujian.mode_peserta === 'terpilih'
                  ? 'Khusus Peserta Terdaftar'
                  : 'Semua Pendaftar Memenuhi Syarat'
              }`
            : undefined
        }
        backUrl="/spmb/cbt/kelola"
        breadcrumbs={[
          { label: 'SPMB', href: '/spmb' },
          { label: 'Manajemen CBT', href: '/spmb/cbt/kelola' },
          { label: ujian?.kode_ujian || 'Detail' },
        ]}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {ujian && (
              <Badge variant={ujian.status === 'aktif' ? 'success' : 'gray'}>
                {CBT_STATUS_UJIAN_LABEL[ujian.status] || ujian.status}
              </Badge>
            )}
            {activeTab === 'peserta' && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  style={{ borderColor: 'var(--module-primary)', color: 'var(--module-primary)' }}
                  onClick={openPesertaFilter}
                >
                  <Filter size={16} className="mr-1.5" />
                  Filter
                </Button>
                {canManage && (
                  <Button
                    size="sm"
                    disabled={pickedIds.length === 0 || inviting}
                    onClick={() => {
                      inviteForm.reset();
                      setInviteOpen(true);
                    }}
                  >
                    <UserPlus className="mr-1.5 h-4 w-4" />
                    Tambah Undangan ({pickedIds.length})
                  </Button>
                )}
              </>
            )}
          </div>
        }
      />

      {ujian && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          <Card className="p-4">
            <div className="text-xs font-medium text-slate-500">Scope Gelombang & Jalur</div>
            <div className="mt-1 text-sm font-semibold text-slate-900">
              {ujian.gelombang?.nama || 'Semua Gelombang'} / {ujian.jalur_masuk?.nama || 'Semua Jalur'}
            </div>
            <div className="mt-0.5 text-xs text-slate-500">
              Prodi: {ujian.program_studi?.nama || 'Semua Prodi'}
            </div>
          </Card>
          <Card className="p-4">
            <div className="text-xs font-medium text-slate-500">Jadwal Pelaksanaan</div>
            <div className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-slate-900">
              <CalendarClock className="h-4 w-4 text-slate-400" />
              <span>
                {ujian.dibuka_at
                  ? new Date(ujian.dibuka_at).toLocaleDateString('id-ID')
                  : 'Fleksibel'}{' '}
                –{' '}
                {ujian.ditutup_at
                  ? new Date(ujian.ditutup_at).toLocaleDateString('id-ID')
                  : 'Fleksibel'}
              </span>
            </div>
            <div className="mt-0.5 text-xs text-slate-500">
              Ambang Beasiswa: {ujian.nilai_ambang_beasiswa ?? '-'} • Lulus:{' '}
              {ujian.nilai_ambang_lulus ?? '-'}
            </div>
          </Card>
          <Card className="p-4">
            <div className="text-xs font-medium text-slate-500">Soal Ditampilkan Periode Ini</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">
              {ujian.soal_count ?? 0}{' '}
              <span className="text-xs font-normal text-slate-500">soal aktif</span>
            </div>
          </Card>
          <Card className="p-4">
            <div className="text-xs font-medium text-slate-500">Peserta & Attempt</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">
              {ujian.attempts_count ?? 0}{' '}
              <span className="text-xs font-normal text-slate-500">
                attempt ({ujian.peserta_count ?? 0} undangan)
              </span>
            </div>
          </Card>
        </div>
      )}

      {/* Tab Navigation */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('soal')}
          className={`inline-flex items-center gap-2 rounded-t-lg border-b-2 px-4 py-2 text-sm font-semibold transition ${
            activeTab === 'soal'
              ? 'border-[var(--module-primary)] bg-[var(--module-primary-subtle)] text-[var(--module-primary)]'
              : 'border-transparent text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <ListChecks className="h-4 w-4" />
          Batch Soal ({batchIds.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('peserta')}
          className={`inline-flex items-center gap-2 rounded-t-lg border-b-2 px-4 py-2 text-sm font-semibold transition ${
            activeTab === 'peserta'
              ? 'border-[var(--module-primary)] bg-[var(--module-primary-subtle)] text-[var(--module-primary)]'
              : 'border-transparent text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <Users className="h-4 w-4" />
          Daftar Pendaftar ({pesertaMeta.total})
        </button>
      </div>

      {/* TAB 1: BATCH SOAL */}
      {activeTab === 'soal' && (
        <div className="space-y-3">
          {Boolean(ujian?.attempts_count) && (
            <p className="text-xs text-amber-700">
              Periode sudah dikerjakan peserta, sehingga pilihan batch tidak dapat diubah.
            </p>
          )}
          <CbtBatchPicker
            value={batchIds}
            onChange={setBatchIds}
            disabled={!canManage || Boolean(ujian?.attempts_count)}
          />
          {canManage && !ujian?.attempts_count && (
            <div className="flex justify-end">
              <Button size="sm" onClick={handleSaveBatch} disabled={savingBatch || loading}>
                <Save className="mr-1.5 h-4 w-4" />
                {savingBatch ? 'Menyimpan...' : 'Simpan Batch Periode'}
              </Button>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: DAFTAR PENDAFTAR */}
      {activeTab === 'peserta' && (
        <>
          {ujian && (
            <Card className="p-4 text-xs text-slate-700">
              {ujian.mode_peserta === 'terpilih'
                ? 'Mode peserta adalah "Peserta Terpilih / Undangan". Centang pendaftar yang akan diundang; hanya peserta yang diundang dapat membuka ujian ini.'
                : 'Mode peserta adalah "Semua Pendaftar Eligible". Semua pendaftar yang memenuhi gelombang/jalur/prodi periode ini otomatis berhak mengikuti ujian tanpa wajib diundang satu per satu.'}
            </Card>
          )}

          <Card className="overflow-hidden p-0">
            <DataTable
              columns={calonPesertaColumns}
              data={calonPesertaList}
              isLoading={pesertaLoading}
              meta={pesertaMeta}
              onPageChange={(page) => {
                setPickedIds([]);
                setPesertaPage(page);
              }}
              onLimitChange={(limit) => {
                setPickedIds([]);
                setPesertaPage(1);
                setPesertaPerPage(limit);
              }}
              keyExtractor={(row) => row.id}
              emptyMessage="Tidak ada pendaftar yang sesuai dengan scope dan filter periode ini."
            />
          </Card>
        </>
      )}

      {/* Modal Undang Pendaftar */}
      <Modal
        isOpen={inviteOpen}
        onClose={() => {
          setInviteOpen(false);
          inviteForm.reset();
        }}
        title="Konfirmasi Undangan CBT"
        size="md"
      >
        <form
          className="space-y-4"
          onSubmit={inviteForm.handleSubmit(handleAssignPeserta)}
        >
          <p className="text-sm text-slate-600">
            Anda akan mengundang <strong>{pickedIds.length} pendaftar</strong> yang dicentang pada
            daftar sesuai scope ujian.
          </p>

          <Input
            label="Catatan Undangan (Opsional)"
            {...inviteForm.register('catatan')}
            error={inviteForm.formState.errors.catatan?.message}
            placeholder="Misal: Seleksi Beasiswa Prestasi Gelombang 1"
          />

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setInviteOpen(false);
                inviteForm.reset();
              }}
            >
              Batal
            </Button>
            <Button type="submit" disabled={inviting || pickedIds.length === 0}>
              <UserPlus className="mr-1.5 h-4 w-4" />
              {inviting ? 'Menambahkan...' : `Undang (${pickedIds.length}) Peserta`}
            </Button>
          </div>
        </form>
      </Modal>

      <Drawer
        open={showPesertaFilter}
        onClose={() => setShowPesertaFilter(false)}
        title="Filter Pendaftar CBT"
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={resetPesertaFilters}>
              Reset
            </Button>
            <Button onClick={applyPesertaFilters}>Terapkan</Button>
          </div>
        }
      >
        <div className="flex flex-col gap-5">
          <Input
            label="Pencarian"
            placeholder="Nama atau no. pendaftaran..."
            value={searchDraft}
            onChange={(event) => setSearchDraft(event.target.value)}
          />
          <Select
            label="Riwayat CBT"
            value={attemptDraft}
            onChange={(value) => setAttemptDraft(String(value ?? ''))}
            options={CBT_HAS_ATTEMPT_FILTER_OPTIONS}
            placeholder="Pilih status CBT"
          />
          <Select
            label="Status Pendaftaran"
            value={statusDraft}
            onChange={(value) => setStatusDraft(String(value ?? ''))}
            options={CBT_PENDAFTARAN_STATUS_FILTER_OPTIONS}
          />
          <Select
            label="Status Undangan"
            value={invitedDraft}
            onChange={(value) => setInvitedDraft(String(value ?? ''))}
            options={CBT_IS_INVITED_FILTER_OPTIONS}
          />
          <AsyncSelect
            label="Gelombang"
            loadOptions={loadGelombangOptions}
            value={gelombangDraft}
            onChange={(value) => setGelombangDraft(extractVal(value))}
            placeholder="Semua gelombang..."
            isClearable
          />
          <AsyncSelect
            label="Program Studi"
            loadOptions={loadProdiOptions}
            value={prodiDraft}
            onChange={(value) => setProdiDraft(extractVal(value))}
            placeholder="Semua program studi..."
            isClearable
          />
          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Urutkan Berdasarkan"
              options={CBT_CALON_PESERTA_SORT_OPTIONS}
              value={pesertaSortByDraft}
              onChange={(value) => {
                const sortBy = String(value);
                if (isCalonPesertaSortBy(sortBy)) setPesertaSortByDraft(sortBy);
              }}
            />
            <Select
              label="Arah"
              options={SORT_ORDER_OPTIONS}
              value={pesertaSortOrderDraft}
              onChange={(value) => setPesertaSortOrderDraft(value === 'asc' ? 'asc' : 'desc')}
            />
          </div>
        </div>
      </Drawer>


      <ConfirmDialog
        isOpen={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        onConfirm={confirmRemovePeserta}
        title="Hapus Peserta Undangan"
        message={`Keluarkan ${removeTarget?.nama_lengkap || 'peserta ini'} dari daftar undangan ujian CBT?`}
        confirmText="Ya, Keluarkan"
        isLoading={removing}
      />
    </div>
  );
}
