'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { AsyncSelect } from '@/components/ui/AsyncSelect';
import { Badge } from '@/components/ui/Badge';
import { Checkbox } from '@/components/ui/Checkbox';
import { Drawer } from '@/components/ui/Drawer';
import { Modal } from '@/components/ui/Modal';
import { DataTable, type ColumnDef } from '@/components/ui/DataTable';
import { DropdownMenu } from '@/components/ui/DropdownMenu';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { siakadService } from '@/services/siakad.service';
import { useAuth } from '@/hooks/useAuth';
import { useTenantConfig } from '@/components/tenant-config-provider';
import { getModuleUrl } from '@/lib/domain';
import { SORT_ORDER_OPTIONS } from '@/lib/constants';
import { getApiErrorMessage } from '@/lib/utils';
import type { PaginationMeta } from '@/types/api.types';
import {
  Check,
  ExternalLink,
  Filter,
  Layers,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';

interface KelasGabunganRow {
  id: number;
  tahun_akademik_id: number;
  kode_grup: string;
  nama_grup: string;
  catatan?: string | null;
  tahun_akademik?: { id: number; nama: string; kode?: string; is_active?: boolean } | null;
  items?: Array<{
    id: number;
    kelas_id: number;
    is_primary: boolean;
    kelas?: {
      id: number;
      kode_kelas: string;
      nama_kelas: string;
      hari?: string;
      jam_mulai?: string;
      jam_selesai?: string;
      mata_kuliah?: { id: number; kode_mk: string; nama: string } | null;
      program_studi?: { id: number; kode_prodi: string; nama: string } | null;
    } | null;
  }>;
}

const SORT_BY_OPTIONS = [
  { value: 'created_at', label: 'Tanggal Dibuat' },
  { value: 'kode_grup', label: 'Kode Grup' },
  { value: 'nama_grup', label: 'Nama Grup' },
];

const kelasGabunganSchema = z.object({
  tahun_akademik_id: z.string().min(1, 'Tahun akademik wajib dipilih.'),
  kode_grup: z.string().trim().min(1, 'Kode grup wajib diisi.').max(50, 'Kode grup maksimal 50 karakter.'),
  nama_grup: z.string().trim().min(1, 'Nama grup wajib diisi.').max(150, 'Nama grup maksimal 150 karakter.'),
  catatan: z.string().max(500, 'Catatan maksimal 500 karakter.').optional().default(''),
  kelas_ids: z.array(z.number()).min(2, 'Pilih minimal 2 kelas untuk digabungkan.'),
  primary_kelas_id: z.number().nullable().default(null),
});

type KelasGabunganFormValues = z.infer<typeof kelasGabunganSchema>;

export default function KelasGabunganPage() {
  const { hasPermission } = useAuth();
  const tenantConfig = useTenantConfig();
  const canManage = hasPermission('siakad.kelas.manage');

  const [rows, setRows] = useState<KelasGabunganRow[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({ current_page: 1, last_page: 1, per_page: 15, total: 0 });
  const [loading, setLoading] = useState(true);

  const [showFilter, setShowFilter] = useState(false);
  const [activeTaId, setActiveTaId] = useState('');
  const [draftSearch, setDraftSearch] = useState('');
  const [draftTaId, setDraftTaId] = useState('');
  const [draftSortBy, setDraftSortBy] = useState('created_at');
  const [draftSortOrder, setDraftSortOrder] = useState<'asc' | 'desc'>('desc');
  const [appliedFilters, setAppliedFilters] = useState({
    search: '',
    tahun_akademik_id: '',
    sort_by: 'created_at',
    sort_order: 'desc' as 'asc' | 'desc',
  });

  const [tahunAkademiks, setTahunAkademiks] = useState<any[]>([]);
  const [kelasOptions, setKelasOptions] = useState<any[]>([]);
  const [loadingKelasOptions, setLoadingKelasOptions] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<KelasGabunganRow | null>(null);
  const [kelasSearch, setKelasSearch] = useState('');

  const [deleteTarget, setDeleteTarget] = useState<KelasGabunganRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const form = useForm<KelasGabunganFormValues>({
    resolver: zodResolver(kelasGabunganSchema) as any,
    defaultValues: {
      tahun_akademik_id: '',
      kode_grup: '',
      nama_grup: '',
      catatan: '',
      kelas_ids: [],
      primary_kelas_id: null,
    },
  });
  const selectedKelasIds = form.watch('kelas_ids');
  const primaryKelasId = form.watch('primary_kelas_id');

  useEffect(() => {
    siakadService
      .getTahunAkademiks()
      .then((res) => {
        const list = res.data || [];
        setTahunAkademiks(list);
        const active = list.find((t: any) => t.is_active) || list[0];
        if (active) {
          const taId = String(active.id);
          setActiveTaId(taId);
          setDraftTaId(taId);
          setAppliedFilters((prev) => ({ ...prev, tahun_akademik_id: taId }));
        }
      })
      .catch(() => {});
  }, []);

  const fetchGroups = useCallback(
    async (page = 1, perPage = meta.per_page) => {
      setLoading(true);
      try {
        const res = await siakadService.getKelasGabungan({
          page,
          per_page: perPage,
          search: appliedFilters.search || undefined,
          tahun_akademik_id: appliedFilters.tahun_akademik_id || undefined,
          sort_by: appliedFilters.sort_by,
          sort_order: appliedFilters.sort_order,
        });
        setRows(res.data || []);
        if (res.meta) setMeta(res.meta);
      } catch (err) {
        toast.error(getApiErrorMessage(err, 'Gagal memuat daftar kelas gabungan'));
      } finally {
        setLoading(false);
      }
    },
    [meta.per_page, appliedFilters]
  );

  useEffect(() => {
    fetchGroups(1, meta.per_page);
  }, [fetchGroups, meta.per_page]);

  const handleApplyFilter = () => {
    setAppliedFilters({
      search: draftSearch.trim(),
      tahun_akademik_id: draftTaId,
      sort_by: draftSortBy,
      sort_order: draftSortOrder,
    });
    setShowFilter(false);
  };

  const handleResetFilter = () => {
    setDraftSearch('');
    setDraftTaId(activeTaId);
    setDraftSortBy('created_at');
    setDraftSortOrder('desc');
    setAppliedFilters({
      search: '',
      tahun_akademik_id: activeTaId,
      sort_by: 'created_at',
      sort_order: 'desc',
    });
    setShowFilter(false);
  };

  const loadKelasForPeriod = useCallback(async (taId: string) => {
    if (!taId) {
      setKelasOptions([]);
      return;
    }
    setLoadingKelasOptions(true);
    try {
      const res = await siakadService.getKelas({
        tahun_akademik_id: taId,
        per_page: 200,
      });
      const list = Array.isArray(res.data) ? res.data : (res.data as any)?.data || [];
      setKelasOptions(list);
    } catch {
      setKelasOptions([]);
    } finally {
      setLoadingKelasOptions(false);
    }
  }, []);

  const openCreateModal = () => {
    const defaultTa =
      appliedFilters.tahun_akademik_id || (tahunAkademiks[0]?.id ? String(tahunAkademiks[0].id) : '');
    setEditingGroup(null);
    form.reset({
      tahun_akademik_id: defaultTa,
      kode_grup: '',
      nama_grup: '',
      catatan: '',
      kelas_ids: [],
      primary_kelas_id: null,
    });
    setKelasSearch('');
    setModalOpen(true);
    loadKelasForPeriod(defaultTa);
  };

  const openEditModal = (group: KelasGabunganRow) => {
    const taId = String(group.tahun_akademik_id);
    const ids = (group.items || []).map((i) => i.kelas_id);
    const primary = group.items?.find((i) => i.is_primary)?.kelas_id ?? ids[0] ?? null;

    setEditingGroup(group);
    form.reset({
      tahun_akademik_id: taId,
      kode_grup: group.kode_grup,
      nama_grup: group.nama_grup,
      catatan: group.catatan || '',
      kelas_ids: ids,
      primary_kelas_id: primary,
    });
    setKelasSearch('');
    setModalOpen(true);
    loadKelasForPeriod(taId);
  };

  const toggleKelasMember = (id: number) => {
    const current = form.getValues('kelas_ids');
    const currentPrimary = form.getValues('primary_kelas_id');
    if (current.includes(id)) {
      const next = current.filter((item) => item !== id);
      form.setValue('kelas_ids', next, { shouldValidate: true });
      if (currentPrimary === id) {
        form.setValue('primary_kelas_id', next[0] ?? null);
      }
      return;
    }
    const next = [...current, id];
    form.setValue('kelas_ids', next, { shouldValidate: true });
    if (!currentPrimary) {
      form.setValue('primary_kelas_id', id);
    }
  };

  const onSubmitGroup = async (values: KelasGabunganFormValues) => {
    try {
      const payload = {
        tahun_akademik_id: Number(values.tahun_akademik_id),
        kode_grup: values.kode_grup.trim(),
        nama_grup: values.nama_grup.trim(),
        catatan: values.catatan?.trim() || undefined,
        kelas_ids: values.kelas_ids,
        primary_kelas_id: values.primary_kelas_id ?? values.kelas_ids[0],
      };

      if (editingGroup) {
        await siakadService.updateKelasGabungan(editingGroup.id, payload);
        toast.success('Grup kelas gabungan berhasil diperbarui.');
      } else {
        await siakadService.createKelasGabungan(payload);
        toast.success('Grup kelas gabungan berhasil dibuat.');
      }
      setModalOpen(false);
      fetchGroups(meta.current_page, meta.per_page);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal menyimpan grup kelas gabungan.'));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await siakadService.deleteKelasGabungan(deleteTarget.id);
      toast.success('Grup kelas gabungan berhasil dihapus.');
      setDeleteTarget(null);
      fetchGroups(meta.current_page, meta.per_page);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal menghapus grup kelas gabungan.'));
    } finally {
      setDeleting(false);
    }
  };

  const filteredKelasOptions = useMemo(() => {
    const q = kelasSearch.trim().toLowerCase();
    if (!q) return kelasOptions;
    return kelasOptions.filter((k) => {
      const text = `${k.kode_kelas || ''} ${k.nama_kelas || ''} ${k.mata_kuliah?.nama || ''} ${k.program_studi?.nama || ''}`.toLowerCase();
      return text.includes(q);
    });
  }, [kelasOptions, kelasSearch]);

  const columns: ColumnDef<KelasGabunganRow>[] = [
    {
      key: 'kode_grup',
      label: 'Grup Gabungan',
      render: (row) => (
        <div className="space-y-0.5">
          <div className="font-bold text-slate-900 text-xs">{row.kode_grup}</div>
          <div className="text-xs text-slate-700">{row.nama_grup}</div>
          {row.tahun_akademik && (
            <div className="text-2xs text-slate-500">{row.tahun_akademik.nama}</div>
          )}
        </div>
      ),
    },
    {
      key: 'anggota',
      label: 'Kelas Tergabung',
      render: (row) => (
        <div className="flex flex-wrap gap-1.5">
          {(row.items || []).map((item) => (
            <a
              key={item.id}
              href={getModuleUrl('lms', `/${item.kelas_id}`, undefined, tenantConfig)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-50 border border-slate-200 text-2xs text-slate-700 hover:bg-slate-100"
            >
              <span className="font-semibold">{item.kelas?.kode_kelas || `#${item.kelas_id}`}</span>
              {item.kelas?.mata_kuliah?.nama && (
                <span className="text-slate-500">({item.kelas.mata_kuliah.nama})</span>
              )}
              {item.is_primary && <Badge variant="blue">Utama</Badge>}
              <ExternalLink size={11} className="text-slate-400" />
            </a>
          ))}
        </div>
      ),
    },
    {
      key: 'aksi',
      label: 'Aksi',
      align: 'right',
      render: (row) =>
        canManage ? (
          <DropdownMenu
            items={[
              { label: 'Edit Grup', icon: <Pencil size={15} />, onClick: () => openEditModal(row) },
              {
                label: 'Hapus Grup',
                icon: <Trash2 size={15} />,
                variant: 'danger',
                onClick: () => setDeleteTarget(row),
              },
            ]}
          />
        ) : (
          <span className="text-2xs text-slate-400">Read-only</span>
        ),
    },
  ];

  const loadTahunAkademikOptions = useCallback(async (search: string) => {
    try {
      const res = await siakadService.getTahunAkademiks({ search: search || undefined, per_page: 30 });
      const raw = res?.data;
      const list: any[] = Array.isArray(res.data) ? res.data : (raw?.items || raw?.data || []);
      return list.map((t: any) => ({
        value: String(t.id),
        label: `${t.nama}${t.is_active ? ' (Aktif)' : ''}`,
      }));
    } catch {
      return [];
    }
  }, []);

  const taSelectOptions = useMemo(
    () =>
      tahunAkademiks.map((t) => ({
        value: String(t.id),
        label: `${t.nama}${t.is_active ? ' (Aktif)' : ''}`,
      })),
    [tahunAkademiks]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kelas Gabungan Operasional"
        description="Gabungkan 2+ jadwal kelas untuk menyelaraskan jurnal perkuliahan, sesi presensi, dan QR scan mahasiswa lintas kelas secara otomatis."
        breadcrumbs={[
          { label: 'Portal SSO', href: '/dashboard' },
          { label: 'SIAKAD', href: '/siakad' },
          { label: 'Jadwal Kelas', href: '/siakad/perkuliahan/kelas' },
          { label: 'Kelas Gabungan' },
        ]}
        backUrl="/siakad/perkuliahan/kelas"
        action={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              icon={<Filter size={16} />}
              style={{ borderColor: 'var(--module-primary)', color: 'var(--module-primary)' }}
              onClick={() => setShowFilter(true)}
            >
              Filter
            </Button>
            {canManage && (
              <Button icon={<Plus size={16} />} onClick={openCreateModal}>
                Buat Grup Gabungan
              </Button>
            )}
          </div>
        }
      />

      <DataTable
        columns={columns}
        data={rows}
        isLoading={loading}
        meta={meta}
        onPageChange={(page) => fetchGroups(page, meta.per_page)}
        onLimitChange={(limit) => fetchGroups(1, limit)}
        emptyMessage="Belum ada grup kelas gabungan pada periode yang dipilih."
      />

      <Drawer
        open={showFilter}
        onClose={() => setShowFilter(false)}
        title="Filter Kelas Gabungan"
        footer={
          <div className="grid grid-cols-2 gap-2 w-full">
            <Button variant="outline" icon={<RotateCcw size={16} />} onClick={handleResetFilter}>
              Reset
            </Button>
            <Button icon={<Check size={16} />} onClick={handleApplyFilter}>
              Terapkan
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Input
            label="Pencarian"
            placeholder="Ketik kode grup atau kode kelas..."
            value={draftSearch}
            onChange={(e) => setDraftSearch(e.target.value)}
          />
          <AsyncSelect
            label="Periode Akademik"
            placeholder="Semua periode..."
            defaultOptions={taSelectOptions}
            loadOptions={loadTahunAkademikOptions}
            value={draftTaId}
            onChange={(val) => {
              const nextVal = val && typeof val === 'object' ? String(val.value ?? '') : String(val ?? '');
              setDraftTaId(nextVal);
            }}
            isClearable
          />
          <Select
            label="Urutkan Berdasarkan"
            options={SORT_BY_OPTIONS}
            value={draftSortBy}
            onChange={(val) => setDraftSortBy(String(val))}
          />
          <Select
            label="Arah Urutan"
            options={SORT_ORDER_OPTIONS}
            value={draftSortOrder}
            onChange={(val) => setDraftSortOrder(val === 'asc' ? 'asc' : 'desc')}
          />
        </div>
      </Drawer>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingGroup ? `Edit Kelas Gabungan: ${editingGroup.kode_grup}` : 'Buat Grup Kelas Gabungan'}
        size="lg"
        footer={
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              icon={<X size={16} />}
              onClick={() => setModalOpen(false)}
              disabled={form.formState.isSubmitting}
            >
              Batal
            </Button>
            <Button
              type="submit"
              form="form-kelas-gabungan"
              icon={<Save size={16} />}
              loading={form.formState.isSubmitting}
              disabled={form.formState.isSubmitting}
            >
              Simpan Grup
            </Button>
          </div>
        }
      >
        <form
          id="form-kelas-gabungan"
          onSubmit={form.handleSubmit(onSubmitGroup)}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Controller
              name="tahun_akademik_id"
              control={form.control}
              render={({ field }) => (
                <AsyncSelect
                  label="Tahun Akademik"
                  required
                  placeholder="Pilih tahun akademik..."
                  value={field.value}
                  defaultOptions={taSelectOptions}
                  loadOptions={loadTahunAkademikOptions}
                  onChange={(val) => {
                    const nextTa = val && typeof val === 'object' ? String(val.value ?? '') : String(val ?? '');
                    field.onChange(nextTa);
                    form.setValue('kelas_ids', []);
                    form.setValue('primary_kelas_id', null);
                    loadKelasForPeriod(nextTa);
                  }}
                  error={form.formState.errors.tahun_akademik_id?.message}
                />
              )}
            />
            <Input
              label="Kode Grup"
              required
              placeholder="cth. GAB-IF2-ALGO"
              error={form.formState.errors.kode_grup?.message}
              {...form.register('kode_grup')}
            />
            <Input
              label="Nama Grup"
              required
              placeholder="cth. Gabungan Algoritma IF-A & SI-B"
              error={form.formState.errors.nama_grup?.message}
              {...form.register('nama_grup')}
            />
          </div>

          <Input
            label="Catatan (Opsional)"
            placeholder="Keterangan ruang gabungan atau jadwal..."
            error={form.formState.errors.catatan?.message}
            {...form.register('catatan')}
          />

          <div className="space-y-2">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <Layers size={14} /> Pilih Minimal 2 Kelas Anggota ({selectedKelasIds.length} terpilih)
              </label>
              <div className="w-64">
                <Input
                  placeholder="Cari kelas pada daftar..."
                  value={kelasSearch}
                  onChange={(e) => setKelasSearch(e.target.value)}
                />
              </div>
            </div>
            {form.formState.errors.kelas_ids?.message && (
              <p className="text-xs text-red-500">{form.formState.errors.kelas_ids.message}</p>
            )}

            <div className="max-h-64 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
              {loadingKelasOptions ? (
                <p className="p-4 text-xs text-slate-500">Memuat daftar kelas dari database...</p>
              ) : filteredKelasOptions.length === 0 ? (
                <p className="p-4 text-xs text-slate-500">Tidak ada kelas pada periode ini.</p>
              ) : (
                filteredKelasOptions.map((k) => {
                  const checked = selectedKelasIds.includes(k.id);
                  const isPrimary = primaryKelasId === k.id;
                  return (
                    <div
                      key={k.id}
                      className={`p-3 flex items-center justify-between gap-3 text-xs ${
                        checked ? 'bg-slate-50' : 'bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 flex-1 min-w-0">
                        <Checkbox
                          checked={checked}
                          onChange={() => toggleKelasMember(k.id)}
                          aria-label={`Pilih ${k.kode_kelas}`}
                        />
                        <div
                          className="min-w-0 cursor-pointer flex-1"
                          onClick={() => toggleKelasMember(k.id)}
                        >
                          <div className="font-semibold text-slate-800">
                            {k.kode_kelas} — {k.nama_kelas}
                          </div>
                          <div className="text-2xs text-slate-500 truncate">
                            {k.mata_kuliah?.nama || '-'} • {k.program_studi?.nama || '-'} ({k.hari || '-'} {k.jam_mulai || ''})
                          </div>
                        </div>
                      </div>
                      {checked && (
                        <button
                          type="button"
                          onClick={() => form.setValue('primary_kelas_id', k.id)}
                          className={`px-2 py-1 rounded text-2xs font-semibold border ${
                            isPrimary
                              ? 'text-white'
                              : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                          }`}
                          style={
                            isPrimary
                              ? { backgroundColor: 'var(--module-primary)', borderColor: 'var(--module-primary)' }
                              : undefined
                          }
                        >
                          {isPrimary ? 'Kelas Utama' : 'Jadikan Utama'}
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        isLoading={deleting}
        title="Hapus Grup Kelas Gabungan"
        message={
          <span>
            Yakin menghapus grup <strong>{deleteTarget?.kode_grup}</strong>? Kelas anggota akan kembali berjalan terpisah.
          </span>
        }
        confirmText="Hapus"
        cancelText="Batal"
        variant="danger"
      />
    </div>
  );
}
