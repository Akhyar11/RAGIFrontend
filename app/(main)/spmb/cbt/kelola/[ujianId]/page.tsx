'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { SORT_ORDER_OPTIONS } from '@/lib/constants';
import { PageHeader } from '@/components/layout/PageHeader';
import { AsyncSelect } from '@/components/ui/AsyncSelect';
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
  CBT_AKTIF_FILTER_OPTIONS,
  CBT_CALON_PESERTA_SORT_OPTIONS,
  CBT_HAS_ATTEMPT_FILTER_OPTIONS,
  CBT_IS_INVITED_FILTER_OPTIONS,
  CBT_PENDAFTARAN_STATUS_FILTER_OPTIONS,
  CBT_STATUS_UJIAN_LABEL,
  CBT_STATUS_PERIODE_FILTER_OPTIONS,
  CBT_SORT_BY_OPTIONS,
  CBT_TINGKAT_LABEL,
  CBT_TINGKAT_FILTER_OPTIONS,
  CBT_TIPE_SOAL_FILTER_OPTIONS,
  CBT_TIPE_SOAL_LABEL,
  type CbtCalonPesertaSortBy,
  type SpmbCbtCalonPeserta,
  type SpmbCbtSoal,
  type SpmbCbtUjian,
} from '@/types/spmb-cbt.types';
import {
  CalendarClock,
  Eye,
  Filter,
  ListChecks,
  Plus,
  Save,
  ShieldAlert,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import toast from 'react-hot-toast';

type DetailTab = 'soal' | 'peserta';

const syncSoalSchema = z.object({
  items: z.array(
    z.object({
      cbt_soal_id: z.number().int().positive(),
      urutan: z.coerce
        .number()
        .int('Urutan harus berupa bilangan bulat.')
        .min(1, 'Urutan minimal 1.'),
      bobot_override: z.union([
        z.literal(''),
        z.coerce
          .number()
          .min(0, 'Bobot minimal 0.')
          .max(100, 'Bobot maksimal 100.'),
      ]),
      is_active: z.boolean(),
    })
  ),
});

type SyncSoalFormInput = z.input<typeof syncSoalSchema>;
type SyncSoalFormValues = z.output<typeof syncSoalSchema>;

const inviteSchema = z.object({
  catatan: z.string().max(255, 'Catatan maksimal 255 karakter.').optional().default(''),
});

type InviteFormValues = z.output<typeof inviteSchema>;

interface SelectedSoalDraft {
  cbt_soal_id: number;
  urutan: string;
  bobot_override: string;
  bobot_default: number;
  is_active: boolean;
}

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
  const router = useRouter();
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
  const syncSoalForm = useForm<SyncSoalFormInput, unknown, SyncSoalFormValues>({
    resolver: zodResolver(syncSoalSchema),
    defaultValues: { items: [] },
  });
  const {
    setValue: setSyncSoalValue,
    formState: { isSubmitted: syncSoalSubmitted },
  } = syncSoalForm;

  const [activeTab, setActiveTab] = useState<DetailTab>('soal');
  const [ujian, setUjian] = useState<SpmbCbtUjian | null>(null);
  const [loading, setLoading] = useState(true);

  // Bank soal pool + selection map
  const [bankSoal, setBankSoal] = useState<SpmbCbtSoal[]>([]);
  const [soalMeta, setSoalMeta] = useState<PaginationMeta>({
    current_page: 1,
    last_page: 1,
    per_page: 15,
    total: 0,
  });
  const [soalPage, setSoalPage] = useState(1);
  const [soalPerPage, setSoalPerPage] = useState(15);
  const [soalLoading, setSoalLoading] = useState(false);
  const [soalSearch, setSoalSearch] = useState('');
  const [soalSearchDraft, setSoalSearchDraft] = useState('');
  const [kategoriFilter, setKategoriFilter] = useState('');
  const [kategoriFilterDraft, setKategoriFilterDraft] = useState('');
  const [soalTipeFilter, setSoalTipeFilter] = useState('');
  const [soalTipeFilterDraft, setSoalTipeFilterDraft] = useState('');
  const [soalTingkatFilter, setSoalTingkatFilter] = useState('');
  const [soalTingkatFilterDraft, setSoalTingkatFilterDraft] = useState('');
  const [soalStatusFilter, setSoalStatusFilter] = useState('true');
  const [soalStatusFilterDraft, setSoalStatusFilterDraft] = useState('true');
  const [soalPeriodeStatus, setSoalPeriodeStatus] = useState('');
  const [soalPeriodeStatusDraft, setSoalPeriodeStatusDraft] = useState('');
  const [soalSortBy, setSoalSortBy] = useState('id');
  const [soalSortByDraft, setSoalSortByDraft] = useState('id');
  const [soalSortOrder, setSoalSortOrder] = useState<'asc' | 'desc'>('desc');
  const [soalSortOrderDraft, setSoalSortOrderDraft] = useState<'asc' | 'desc'>('desc');
  const [showSoalFilter, setShowSoalFilter] = useState(false);
  const [selectedMap, setSelectedMap] = useState<Record<number, SelectedSoalDraft>>({});
  const [savingSync, setSavingSync] = useState(false);

  // Calon peserta and invitation state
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

  const loadKategoriOptions = useCallback(async (q: string) => {
    const res = await spmbCbtService.getKategoriList({ search: q, per_page: 50 });
    const rows = Array.isArray(res?.data) ? res.data : [];
    return rows.map((k) => ({ value: String(k.id), label: k.nama }));
  }, []);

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

  const loadDetailAndSoal = useCallback(async () => {
    if (!ujianId) return;
    try {
      setLoading(true);
      const [ujianRes, mappedRes] = await Promise.all([
        spmbCbtService.getUjianDetail(ujianId),
        spmbCbtService.getUjianSoal(ujianId),
      ]);
      setUjian(ujianRes?.data || null);
      const mappedRows = Array.isArray(mappedRes?.data) ? mappedRes.data : [];
      const nextMap: Record<number, SelectedSoalDraft> = {};
      mappedRows.forEach((row, index) => {
        nextMap[row.cbt_soal_id] = {
          cbt_soal_id: row.cbt_soal_id,
          urutan: String(row.urutan || index + 1),
          bobot_override:
            row.bobot_override !== null && row.bobot_override !== undefined
              ? String(row.bobot_override)
              : '',
          bobot_default: Number(row.soal?.bobot ?? 0),
          is_active: row.is_active ?? true,
        };
      });
      setSelectedMap(nextMap);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat detail periode ujian CBT.'));
    } finally {
      setLoading(false);
    }
  }, [ujianId]);

  const loadBankSoalPool = useCallback(async () => {
    try {
      setSoalLoading(true);
      const res = await spmbCbtService.getSoalList({
        page: soalPage,
        per_page: soalPerPage,
        search: soalSearch || undefined,
        kategori_id: kategoriFilter || undefined,
        tipe_soal: soalTipeFilter || undefined,
        tingkat_kesulitan: soalTingkatFilter || undefined,
        is_active: soalStatusFilter || undefined,
        cbt_ujian_id: ujianId || undefined,
        status_periode: soalPeriodeStatus || undefined,
        sort_by: soalSortBy,
        sort_order: soalSortOrder,
      });
      setBankSoal(Array.isArray(res?.data) ? res.data : []);
      if (res.meta) setSoalMeta(res.meta);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat daftar Bank Soal CBT.'));
    } finally {
      setSoalLoading(false);
    }
  }, [
    soalPage,
    soalPerPage,
    soalSearch,
    kategoriFilter,
    soalTipeFilter,
    soalTingkatFilter,
    soalStatusFilter,
    soalPeriodeStatus,
    soalSortBy,
    soalSortOrder,
    ujianId,
  ]);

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
      void Promise.resolve().then(loadDetailAndSoal);
    }
  }, [canRead, ujianId, loadDetailAndSoal]);

  useEffect(() => {
    if (canRead && activeTab === 'soal') {
      void Promise.resolve().then(loadBankSoalPool);
    }
  }, [canRead, activeTab, loadBankSoalPool]);

  useEffect(() => {
    if (canRead && activeTab === 'peserta' && ujianId) {
      void Promise.resolve().then(loadCalonPeserta);
    }
  }, [canRead, activeTab, ujianId, loadCalonPeserta]);

  useEffect(() => {
    setSyncSoalValue(
      'items',
      Object.values(selectedMap).map(({ cbt_soal_id, urutan, bobot_override, is_active }) => ({
        cbt_soal_id,
        urutan,
        bobot_override,
        is_active,
      })),
      { shouldValidate: syncSoalSubmitted }
    );
  }, [selectedMap, setSyncSoalValue, syncSoalSubmitted]);

  const handleSoalSelectionChange = (keys: string[]) => {
    const selected = new Set(keys);
    setSelectedMap((prev) => {
      const next = { ...prev };
      let maxUrutan = Object.values(next).reduce(
        (max, item) => Math.max(max, Number(item.urutan) || 0),
        0
      );

      bankSoal.forEach((soal) => {
        if (selected.has(String(soal.id))) {
          if (!next[soal.id]) {
            maxUrutan++;
            next[soal.id] = {
              cbt_soal_id: soal.id,
              urutan: String(maxUrutan),
              bobot_override: '',
              bobot_default: Number(soal.bobot),
              is_active: true,
            };
          }
        } else {
          delete next[soal.id];
        }
      });

      return next;
    });
  };

  const handleSaveSyncSoal = async (values: SyncSoalFormValues) => {
    if (!ujianId) return;
    try {
      setSavingSync(true);
      const items = [...values.items]
        .sort((a, b) => a.urutan - b.urutan)
        .map((item) => ({
          cbt_soal_id: item.cbt_soal_id,
          urutan: item.urutan,
          bobot_override: item.bobot_override === '' ? null : item.bobot_override,
          is_active: item.is_active,
        }));

      await spmbCbtService.syncUjianSoal(ujianId, { items });
      toast.success(`Konfigurasi soal periode berhasil disimpan (${items.length} soal).`);
      await loadDetailAndSoal();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal menyimpan konfigurasi soal periode.'));
    } finally {
      setSavingSync(false);
    }
  };

  const submitSyncSoal = syncSoalForm.handleSubmit(handleSaveSyncSoal, () => {
    toast.error('Periksa kembali nilai urutan dan bobot soal yang ditandai.');
  });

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
      await Promise.all([loadCalonPeserta(), loadDetailAndSoal()]);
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
      await Promise.all([loadCalonPeserta(), loadDetailAndSoal()]);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal menghapus peserta dari daftar.'));
    } finally {
      setRemoving(false);
    }
  };

  const summaryStats = useMemo(() => {
    const entries = Object.values(selectedMap);
    const activeCount = entries.filter((item) => item.is_active).length;
    const totalBobot = entries.reduce((sum, item) => {
      if (!item.is_active) return sum;
      const weight = item.bobot_override !== '' ? Number(item.bobot_override) : item.bobot_default;
      return sum + (Number.isFinite(weight) ? weight : 0);
    }, 0);
    return { totalSelected: entries.length, activeCount, totalBobot };
  }, [selectedMap]);

  const resetSoalFilters = () => {
    setSoalSearch('');
    setSoalSearchDraft('');
    setKategoriFilter('');
    setKategoriFilterDraft('');
    setSoalTipeFilter('');
    setSoalTipeFilterDraft('');
    setSoalTingkatFilter('');
    setSoalTingkatFilterDraft('');
    setSoalStatusFilter('true');
    setSoalStatusFilterDraft('true');
    setSoalPeriodeStatus('');
    setSoalPeriodeStatusDraft('');
    setSoalSortBy('id');
    setSoalSortByDraft('id');
    setSoalSortOrder('desc');
    setSoalSortOrderDraft('desc');
    setSoalPage(1);
    setShowSoalFilter(false);
  };

  const applySoalFilters = () => {
    setSoalSearch(soalSearchDraft.trim());
    setKategoriFilter(kategoriFilterDraft);
    setSoalTipeFilter(soalTipeFilterDraft);
    setSoalTingkatFilter(soalTingkatFilterDraft);
    setSoalStatusFilter(soalStatusFilterDraft);
    setSoalPeriodeStatus(soalPeriodeStatusDraft);
    setSoalSortBy(soalSortByDraft);
    setSoalSortOrder(soalSortOrderDraft);
    setSoalPage(1);
    setShowSoalFilter(false);
  };

  const openSoalFilter = () => {
    setSoalSearchDraft(soalSearch);
    setKategoriFilterDraft(kategoriFilter);
    setSoalTipeFilterDraft(soalTipeFilter);
    setSoalTingkatFilterDraft(soalTingkatFilter);
    setSoalStatusFilterDraft(soalStatusFilter);
    setSoalPeriodeStatusDraft(soalPeriodeStatus);
    setSoalSortByDraft(soalSortBy);
    setSoalSortOrderDraft(soalSortOrder);
    setShowSoalFilter(true);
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

  const soalColumns: ColumnDef<SpmbCbtSoal>[] = [
    {
      key: 'pertanyaan',
      label: 'PERTANYAAN & KATEGORI',
      render: (soal) => (
        <div>
          <div className="line-clamp-2 text-xs font-medium text-slate-900">{soal.pertanyaan}</div>
          <div className="mt-0.5 text-2xs text-slate-500">
            {soal.kategori?.nama || 'Umum'} • {soal.opsi?.length ?? 0} opsi
          </div>
        </div>
      ),
    },
    {
      key: 'tipe_soal',
      label: 'TIPE / KESULITAN',
      render: (soal) => (
        <div className="text-xs text-slate-600">
          <div>{CBT_TIPE_SOAL_LABEL[soal.tipe_soal] || soal.tipe_soal}</div>
          <div className="text-2xs text-slate-400">
            {CBT_TINGKAT_LABEL[soal.tingkat_kesulitan] || soal.tingkat_kesulitan}
          </div>
        </div>
      ),
    },
    {
      key: 'is_active',
      label: 'STATUS SOAL',
      render: (soal) => (
        <Badge className="text-2xs" variant={soal.is_active ? 'green' : 'gray'}>
          {soal.is_active ? 'Aktif' : 'Nonaktif'}
        </Badge>
      ),
    },
    {
      key: 'urutan',
      label: 'URUTAN',
      render: (soal) => {
        const selected = selectedMap[soal.id];
        if (!selected) return <span className="text-xs text-slate-400">—</span>;

        const selectedIndex = Object.values(selectedMap).findIndex(
          (item) => item.cbt_soal_id === soal.id
        );
        const field = syncSoalForm.register(`items.${selectedIndex}.urutan`);
        const error = syncSoalForm.formState.errors.items?.[selectedIndex]?.urutan?.message;

        return (
          <Input
            {...field}
            type="number"
            min={1}
            className="w-20 text-xs"
            aria-label={`Urutan soal ${soal.id}`}
            disabled={!canManage}
            value={selected.urutan}
            error={error}
            onChange={(event) => {
              void field.onChange(event);
              setSelectedMap((prev) => ({
                ...prev,
                [soal.id]: { ...prev[soal.id], urutan: event.target.value },
              }));
            }}
          />
        );
      },
    },
    {
      key: 'bobot',
      label: 'BOBOT',
      render: (soal) => {
        const selected = selectedMap[soal.id];
        if (!selected) return <span className="text-xs text-slate-500">{soal.bobot}</span>;

        const selectedIndex = Object.values(selectedMap).findIndex(
          (item) => item.cbt_soal_id === soal.id
        );
        const field = syncSoalForm.register(`items.${selectedIndex}.bobot_override`);
        const error =
          syncSoalForm.formState.errors.items?.[selectedIndex]?.bobot_override?.message;

        return (
          <Input
            {...field}
            type="number"
            step="0.01"
            min={0}
            max={100}
            className="w-24 text-xs"
            aria-label={`Bobot soal ${soal.id}`}
            disabled={!canManage}
            placeholder={String(soal.bobot)}
            value={selected.bobot_override}
            error={error}
            onChange={(event) => {
              void field.onChange(event);
              setSelectedMap((prev) => ({
                ...prev,
                [soal.id]: { ...prev[soal.id], bobot_override: event.target.value },
              }));
            }}
          />
        );
      },
    },
    {
      key: 'status_periode',
      label: 'STATUS PERIODE',
      render: (soal) => {
        const selected = selectedMap[soal.id];
        return (
          <Badge className="text-2xs" variant={selected?.is_active ? 'green' : 'gray'}>
            {selected ? (selected.is_active ? 'Aktif' : 'Pause') : 'Belum ditambahkan'}
          </Badge>
        );
      },
    },
    {
      key: 'aktif_periode',
      label: 'TAMPILKAN',
      render: (soal) => {
        const selected = selectedMap[soal.id];
        return selected ? (
          <Checkbox
            id={`cbt-period-active-${soal.id}`}
            aria-label={`Aktifkan soal ${soal.id} pada periode`}
            checked={selected.is_active}
            disabled={!canManage}
            onChange={(event) =>
              setSelectedMap((prev) => ({
                ...prev,
                [soal.id]: { ...prev[soal.id], is_active: event.target.checked },
              }))
            }
          />
        ) : (
          <span className="text-xs text-slate-400">—</span>
        );
      },
    },
    {
      key: 'actions',
      label: 'AKSI',
      align: 'right',
      render: (soal) => (
        <DropdownMenu
          items={[
            {
              label: 'Lihat Soal',
              icon: <Eye size={14} />,
              onClick: () => router.push(`/spmb/cbt/kelola/soal/${soal.id}`),
            },
          ]}
        />
      ),
    },
  ];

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
            {activeTab === 'soal' && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  style={{ borderColor: 'var(--module-primary)', color: 'var(--module-primary)' }}
                  onClick={openSoalFilter}
                >
                  <Filter size={16} className="mr-1.5" />
                  Filter
                </Button>
                {canManage && (
                  <Button
                    size="sm"
                    onClick={() => router.push('/spmb/cbt/kelola/soal/create')}
                  >
                    <Plus className="mr-1.5 h-4 w-4" />
                    Tambah Soal
                  </Button>
                )}
              </>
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
              {summaryStats.activeCount}{' '}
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
          Pilih Soal Aktif Periode ({summaryStats.activeCount})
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

      {/* TAB 1: KONFIGURASI SOAL AKTIF */}
      {activeTab === 'soal' && (
        <>
          {canManage && (
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-slate-600">
                {Object.keys(selectedMap).length} soal dipilih untuk periode ini
              </span>
              <Button size="sm" onClick={submitSyncSoal} disabled={savingSync || loading}>
                <Save className="mr-1.5 h-4 w-4" />
                {savingSync ? 'Menyimpan...' : 'Simpan Konfigurasi Soal'}
              </Button>
            </div>
          )}
          <DataTable
            columns={soalColumns}
            data={bankSoal}
            isLoading={soalLoading}
            meta={soalMeta}
            onPageChange={setSoalPage}
            onLimitChange={(limit) => {
              setSoalPerPage(limit);
              setSoalPage(1);
            }}
            selectable={canManage}
            selectedKeys={Object.keys(selectedMap)}
            onSelectionChange={handleSoalSelectionChange}
            keyExtractor={(soal) => soal.id}
            emptyMessage="Tidak ada soal aktif yang sesuai dengan filter."
          />
        </>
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

      <Drawer
        open={showSoalFilter}
        onClose={() => setShowSoalFilter(false)}
        title="Filter Bank Soal Periode"
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={resetSoalFilters}>
              Reset
            </Button>
            <Button onClick={applySoalFilters}>Terapkan</Button>
          </div>
        }
      >
        <div className="flex flex-col gap-5">
          <Input
            label="Cari Pertanyaan"
            placeholder="Kata kunci soal..."
            value={soalSearchDraft}
            onChange={(event) => setSoalSearchDraft(event.target.value)}
          />
          <div>
            <AsyncSelect
              label="Kategori"
              loadOptions={loadKategoriOptions}
              value={kategoriFilterDraft}
              onChange={(value) => setKategoriFilterDraft(extractVal(value))}
              placeholder="Semua kategori..."
              isClearable
            />
          </div>
          <Select
            label="Tipe Soal"
            options={CBT_TIPE_SOAL_FILTER_OPTIONS}
            value={soalTipeFilterDraft}
            onChange={(value) => setSoalTipeFilterDraft(String(value ?? ''))}
          />
          <Select
            label="Tingkat Kesulitan"
            options={CBT_TINGKAT_FILTER_OPTIONS}
            value={soalTingkatFilterDraft}
            onChange={(value) => setSoalTingkatFilterDraft(String(value ?? ''))}
          />
          <Select
            label="Status Bank Soal"
            options={CBT_AKTIF_FILTER_OPTIONS}
            value={soalStatusFilterDraft}
            onChange={(value) => setSoalStatusFilterDraft(String(value ?? ''))}
          />
          <Select
            label="Status Periode"
            options={CBT_STATUS_PERIODE_FILTER_OPTIONS}
            value={soalPeriodeStatusDraft}
            onChange={(value) => setSoalPeriodeStatusDraft(String(value ?? ''))}
          />
          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Urutkan Berdasarkan"
              options={CBT_SORT_BY_OPTIONS}
              value={soalSortByDraft}
              onChange={(value) => setSoalSortByDraft(String(value))}
            />
            <Select
              label="Arah"
              options={SORT_ORDER_OPTIONS}
              value={soalSortOrderDraft}
              onChange={(value) => setSoalSortOrderDraft(value === 'asc' ? 'asc' : 'desc')}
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
