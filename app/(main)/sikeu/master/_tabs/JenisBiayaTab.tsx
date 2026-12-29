'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Edit, Trash2, Filter, Loader2, Save, CheckCircle2, XCircle, Layers, ArrowRight, DollarSign, Calculator, Info, Sparkles } from 'lucide-react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { sikeuService } from '@/services/sikeu.service';
import { moduleService, AppModule } from '@/services/module.service';
import { getCurrentDomainContext } from '@/lib/domain';
import { DataTable, type ColumnDef } from '@/components/ui/DataTable';
import { Drawer } from '@/components/ui/Drawer';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { Checkbox } from '@/components/ui/Checkbox';
import { DropdownMenu } from '@/components/ui/DropdownMenu';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { BulkDeleteBanner } from '@/components/sikeu/BulkDeleteBanner';
import { useForm } from 'react-hook-form';
import { formatRupiah } from '@/lib/utils';

interface JenisBiaya {
  id: number;
  kode: string;
  nama: string;
  tipe: string;
  skema_tarif?: 'dinamis' | 'flat';
  nominal_standar: number;
  deskripsi?: string;
  is_active?: boolean;
  is_recurring?: boolean;
  module_codes?: string[];
}

interface FormValues {
  kode: string;
  nama: string;
  tipe: string;
  skema_tarif: 'dinamis' | 'flat';
  nominal_standar: number;
  deskripsi: string;
  is_active: boolean;
  is_recurring: boolean;
}

const TIPE_OPTIONS = [
  { value: 'ukt', label: '[P] UKT / SPP Tetap Semester (Pendidikan - Dinamis)' },
  { value: 'spp', label: '[P] SPP Perkuliahan Reguler (Dinamis)' },
  { value: 'sks', label: '[P] Biaya SKS Tambahan / Remedial (Dinamis)' },
  { value: 'spmb_adm', label: '[D] Biaya Pendaftaran SPMB (Flat Institusi)' },
  { value: 'daftar_ulang', label: '[D] Biaya Registrasi & Daftar Ulang Mhs Baru (Flat)' },
  { value: 'praktikum', label: '[L] Biaya Praktikum / Laboratorium (Dinamis per Prodi)' },
  { value: 'wisuda', label: '[L] Biaya Kelulusan & Wisuda (Flat)' },
  { value: 'kemahasiswaan', label: '[L] Iuran Kegiatan Mahasiswa / BEM (Flat)' },
  { value: 'sertifikasi', label: '[L] Uji Kompetensi & Sertifikasi Profesi (Flat)' },
  { value: 'cuti', label: '[L] Biaya Administrasi Cuti Kuliah (Flat)' },
  { value: 'lainnya', label: '[L] Biaya Insidental / Lain-Lain' },
];

const DYNAMIC_FEE_TYPES = ['ukt', 'spp', 'sks', 'praktikum'];

export function JenisBiayaTab() {
  const router = useRouter();
  const [data, setData] = useState<JenisBiaya[]>([]);
  const [loading, setLoading] = useState(false);
  const [appModules, setAppModules] = useState<AppModule[]>([]);

  // Modul konteks saat ini (dinamis dari domain/route, tanpa hardcode slug).
  const resolveCurrentModuleCode = (modules: AppModule[] = appModules): string => {
    if (typeof window !== 'undefined') {
      const ctx = getCurrentDomainContext();
      if (ctx.moduleSlug) return ctx.moduleSlug.toLowerCase();
      const seg = window.location.pathname.split('/').filter(Boolean)[0]?.toLowerCase();
      const matched = modules.find((m) => m.code?.toLowerCase() === seg);
      if (matched?.code) return matched.code.toLowerCase();
      if (seg) return seg;
    }
    return modules[0]?.code?.toLowerCase() ?? '';
  };

  // Selected module codes for multi-selection form
  const [selectedModuleCodes, setSelectedModuleCodes] = useState<string[]>([]);

  // Filter Drawer — 2-stage
  const [showFilter, setShowFilter] = useState(false);
  const [filterSearch, setFilterSearch] = useState('');
  const [filterTipe, setFilterTipe] = useState('');
  const [filterModule, setFilterModule] = useState('');
  const [filterOrderBy, setFilterOrderBy] = useState('nama');
  const [filterOrderDir, setFilterOrderDir] = useState<'asc' | 'desc'>('asc');
  const [appliedFilters, setAppliedFilters] = useState({ search: '', tipe: '', module: '', orderBy: 'nama', orderDir: 'asc' as 'asc' | 'desc' });

  // Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<JenisBiaya | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const { register, handleSubmit, reset, setValue, watch, formState: { errors } } = useForm<FormValues>({
    defaultValues: {
      kode: '',
      nama: '',
      tipe: 'ukt',
      skema_tarif: 'dinamis',
      nominal_standar: 0,
      deskripsi: '',
      is_active: true,
      is_recurring: true
    },
  });

  const tipeValue = watch('tipe');
  const skemaTarifValue = watch('skema_tarif');
  const isActiveValue = watch('is_active');

  // Auto-switch skema_tarif when tipe changes
  useEffect(() => {
    if (DYNAMIC_FEE_TYPES.includes(tipeValue)) {
      setValue('skema_tarif', 'dinamis');
    } else if (tipeValue === 'spmb_adm' || tipeValue === 'wisuda' || tipeValue === 'cuti') {
      setValue('skema_tarif', 'flat');
    }
  }, [tipeValue, setValue]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const res = await sikeuService.getJenisBiayaList();
      setData(Array.isArray(res.data) ? res.data : []);
      setSelectedIds([]);
    } catch {
      setData([]);
      toast.error('Gagal memuat data komponen biaya');
    } finally {
      setLoading(false);
    }
  };

  const fetchModules = async () => {
    try {
      const modules = await moduleService.getAllModules();
      const list = Array.isArray(modules) ? modules : [];
      setAppModules(list);
      if (list.length > 0) {
        const current = resolveCurrentModuleCode(list);
        if (current) setSelectedModuleCodes((prev) => (prev.length === 0 ? [current] : prev));
      }
    } catch {
      setAppModules([]);
    }
  };

  useEffect(() => {
    fetchData();
    fetchModules();
  }, []);

  const handleOpenAdd = () => {
    router.push('/sikeu/master/jenis-biaya/create');
  };

  const handleOpenEdit = (item: JenisBiaya) => {
    setEditingItem(item);
    const fallback = resolveCurrentModuleCode();
    setSelectedModuleCodes(item.module_codes && item.module_codes.length > 0 ? item.module_codes : (fallback ? [fallback] : []));
    const isDynamic = item.skema_tarif ? item.skema_tarif === 'dinamis' : (DYNAMIC_FEE_TYPES.includes(item.tipe) || !item.nominal_standar || item.nominal_standar === 0);
    reset({
      kode: item.kode,
      nama: item.nama,
      tipe: item.tipe,
      skema_tarif: item.skema_tarif || (isDynamic ? 'dinamis' : 'flat'),
      nominal_standar: item.nominal_standar || 0,
      deskripsi: item.deskripsi || '',
      is_active: item.is_active !== false,
      is_recurring: item.is_recurring !== false,
    });
    setIsModalOpen(true);
  };

  const toggleModuleSelection = (code: string) => {
    setSelectedModuleCodes((prev) => {
      if (prev.includes(code)) {
        if (prev.length === 1) return prev; // Keep at least one
        return prev.filter((c) => c !== code);
      } else {
        return [...prev, code];
      }
    });
  };

  const [deleteModal, setDeleteModal] = useState<{ isOpen: boolean; id: number | null; label?: string }>({ isOpen: false, id: null, label: '' });
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [showBatchDelete, setShowBatchDelete] = useState(false);

  const handleOpenDelete = (id: number, nama: string) => {
    setDeleteModal({ isOpen: true, id, label: nama });
  };

  const handleConfirmDelete = async () => {
    if (!deleteModal.id) return;
    try {
      setDeleteLoading(true);
      await sikeuService.deleteJenisBiaya(deleteModal.id);
      toast.success('Komponen biaya berhasil dihapus');
      setDeleteModal({ isOpen: false, id: null, label: '' });
      fetchData();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Gagal menghapus komponen biaya');
    } finally {
      setDeleteLoading(false);
    }
  };

  const onSubmit = async (formData: FormValues) => {
    setSubmitting(true);
    try {
      const payload = {
        kode: formData.kode,
        nama: formData.nama,
        tipe: formData.tipe,
        skema_tarif: formData.skema_tarif,
        nominal_standar: formData.skema_tarif === 'dinamis' ? 0 : Number(formData.nominal_standar || 0),
        deskripsi: formData.deskripsi,
        is_active: Boolean(formData.is_active),
        is_recurring: Boolean(formData.is_recurring),
        module_codes: selectedModuleCodes,
      };

      if (editingItem) {
        await sikeuService.updateJenisBiaya(editingItem.id, payload);
        toast.success('Komponen biaya & delegasi modul berhasil diperbarui');
      } else {
        await sikeuService.storeJenisBiaya(payload);
        toast.success('Komponen biaya baru berhasil ditambahkan');
      }
      setIsModalOpen(false);
      fetchData();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Gagal menyimpan komponen biaya');
    } finally {
      setSubmitting(false);
    }
  };

  const handleApplyFilter = () => {
    setAppliedFilters({ search: filterSearch, tipe: filterTipe, module: filterModule, orderBy: filterOrderBy, orderDir: filterOrderDir });
    setShowFilter(false);
  };

  const handleResetFilter = () => {
    setFilterSearch('');
    setFilterTipe('');
    setFilterModule('');
    setFilterOrderBy('nama');
    setFilterOrderDir('asc');
    setAppliedFilters({ search: '', tipe: '', module: '', orderBy: 'nama', orderDir: 'asc' });
    setShowFilter(false);
  };

  const filteredData = useMemo(() => {
    const list = data.filter((item) => {
      if (appliedFilters.search) {
        const q = appliedFilters.search.toLowerCase();
        if (!item.nama?.toLowerCase().includes(q) && !item.kode?.toLowerCase().includes(q) && !item.deskripsi?.toLowerCase().includes(q)) return false;
      }
      if (appliedFilters.tipe && item.tipe !== appliedFilters.tipe) return false;
      if (appliedFilters.module) {
        const codes = item.module_codes || (resolveCurrentModuleCode() ? [resolveCurrentModuleCode()] : []);
        if (!codes.includes(appliedFilters.module)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      let valA: any = a[appliedFilters.orderBy as keyof JenisBiaya] ?? '';
      let valB: any = b[appliedFilters.orderBy as keyof JenisBiaya] ?? '';
      if (typeof valA === 'string') valA = valA.toLowerCase();
      if (typeof valB === 'string') valB = valB.toLowerCase();
      if (valA < valB) return appliedFilters.orderDir === 'asc' ? -1 : 1;
      if (valA > valB) return appliedFilters.orderDir === 'asc' ? 1 : -1;
      return 0;
    });
  }, [data, appliedFilters]);

  const handleBatchDelete = async () => {
    if (selectedIds.length === 0) return;
    try {
      setDeleteLoading(true);
      const res = await sikeuService.batchDeleteJenisBiaya(selectedIds);
      toast.success(res?.message || `${selectedIds.length} komponen biaya berhasil dihapus`);
      setShowBatchDelete(false);
      setSelectedIds([]);
      fetchData();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Gagal menghapus komponen biaya terpilih');
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleToggleSelectAll = () => {
    setSelectedIds(filteredData.length > 0 && selectedIds.length === filteredData.length ? [] : filteredData.map((row) => row.id));
  };

  const handleToggleSelect = (id: number) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const columns: ColumnDef<JenisBiaya>[] = [
    {
      key: 'select',
      label: '',
      align: 'center',
      headerRender: () => (
        <div className="flex items-center justify-center">
          <Checkbox
            onChange={handleToggleSelectAll}
            checked={filteredData.length > 0 && selectedIds.length === filteredData.length}
            disabled={filteredData.length === 0}
            className="rounded text-primary-600 focus:ring-primary-500 cursor-pointer h-4 w-4 disabled:opacity-40"
            aria-label="Pilih semua komponen biaya"
          />
        </div>
      ),
      render: (row) => (
        <div className="flex items-center justify-center">
          <Checkbox
            checked={selectedIds.includes(row.id)}
            onChange={() => handleToggleSelect(row.id)}
            className="rounded text-primary-600 focus:ring-primary-500 cursor-pointer h-4 w-4"
            aria-label={`Pilih komponen biaya ${row.nama}`}
          />
        </div>
      ),
    },
    {
      key: 'kode',
      label: 'KODE',
      render: (row) => (
        <span className="font-mono text-xs font-bold px-2 py-1 bg-slate-100 text-slate-700 rounded-md uppercase tracking-wide">
          {row.kode}
        </span>
      ),
    },
    {
      key: 'nama',
      label: 'NAMA KOMPONEN BIAYA',
      render: (row) => (
        <div>
          <p className="font-bold text-slate-900 text-sm">{row.nama}</p>
          {row.deskripsi && <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">{row.deskripsi}</p>}
        </div>
      ),
    },
    {
      key: 'modules',
      label: 'MODUL TERDELEGASI',
      render: (row) => {
        const fallback = resolveCurrentModuleCode();
        const codes = row.module_codes && row.module_codes.length > 0 ? row.module_codes : (fallback ? [fallback] : []);
        return (
          <div className="flex flex-wrap gap-1">
            {codes.map((c) => (
              <Badge key={c} variant="blue" className="text-2xs font-extrabold uppercase px-2 py-0.5">
                {c}
              </Badge>
            ))}
          </div>
        );
      },
    },
    {
      key: 'tipe',
      label: 'TIPE',
      render: (row) => {
        const label = TIPE_OPTIONS.find(t => t.value === row.tipe)?.label || row.tipe;
        return <span className="badge badge-purple text-xs font-semibold">{label}</span>;
      },
    },
    {
      key: 'nominal_standar',
      label: 'SKEMA & NOMINAL TARIF',
      render: (row) => {
        const isDynamic = row.skema_tarif === 'dinamis' || (row.skema_tarif !== 'flat' && (DYNAMIC_FEE_TYPES.includes(row.tipe) || !row.nominal_standar || row.nominal_standar === 0));

        if (isDynamic) {
          return (
            <div className="space-y-1">
              <Link
                href="/sikeu/pembayaran-mahasiswa/tarif"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-primary-50 hover:bg-primary-100 text-primary-800 border border-primary-200/80 text-xs font-bold transition-colors group"
              >
                <Calculator size={13} className="text-primary-600" />
                <span>Matriks Angkatan & Prodi</span>
                <ArrowRight size={11} className="group-hover:translate-x-0.5 transition-transform" />
              </Link>
              <span className="text-[10px] text-slate-400 block font-normal">Tarif fleksibel per angkatan & prodi</span>
            </div>
          );
        }

        return (
          <div>
            <span className="font-bold text-slate-900 tabular-nums text-sm">
              {formatRupiah(row.nominal_standar || 0)}
            </span>
            <span className="text-[10px] text-emerald-600 block font-semibold">Flat Institusi</span>
          </div>
        );
      },
    },
    {
      key: 'is_active',
      label: 'STATUS',
      render: (row) =>
        row.is_active !== false ? (
          <span className="badge badge-green text-xs font-bold inline-flex items-center gap-1">
            <CheckCircle2 size={12} /> Aktif
          </span>
        ) : (
          <span className="badge badge-red text-xs font-bold inline-flex items-center gap-1">
            <XCircle size={12} /> Non-Aktif
          </span>
        ),
    },
    {
      key: 'actions',
      label: 'AKSI',
      align: 'right',
      render: (row) => (
        <DropdownMenu
          items={[
            {
              label: 'Edit Komponen Biaya',
              icon: <Edit size={14} />,
              onClick: () => handleOpenEdit(row),
            },
            {
              label: 'Hapus',
              icon: <Trash2 size={14} />,
              variant: 'danger',
              onClick: () => handleOpenDelete(row.id, row.nama),
            },
          ]}
        />
      ),
    },
  ];

  return (
    <>
      <div className="flex items-center justify-end gap-2 flex-wrap mb-4">
        <Link
          href="/sikeu/pembayaran-mahasiswa/tarif"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-primary-700 bg-primary-50 border border-primary-200/80 hover:bg-primary-100 transition-all shadow-2xs"
        >
          <Calculator size={14} />
          Ke Matriks Tarif <ArrowRight size={13} />
        </Link>
        <Button variant="outline" onClick={() => setShowFilter(true)} icon={<Filter size={16} />} className="font-bold min-h-[38px] text-xs">
          Filter
        </Button>
        <Button variant="primary" onClick={handleOpenAdd} icon={<Plus size={16} />} className="font-bold min-h-[38px] text-xs px-3.5 shadow-sm">
          Tambah Komponen Biaya
        </Button>
      </div>

      <BulkDeleteBanner
        count={selectedIds.length}
        entityLabel="komponen biaya"
        onClear={() => setSelectedIds([])}
        onConfirm={() => setShowBatchDelete(true)}
      />

      <DataTable data={filteredData} isLoading={loading} columns={columns} emptyMessage="Belum ada data komponen biaya." />

      {/* Modal Create / Edit */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)}
        title={editingItem ? 'Edit Komponen Biaya & Delegasi' : 'Tambah Komponen Biaya Baru'}>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input label="Kode Biaya *" placeholder="Contoh: UKT_REG"
              {...register('kode', { required: 'Kode wajib diisi' })}
              error={errors.kode?.message}
              hint="Kode unik komponen biaya (misal: UKT_REG, SPMB_ADM, WISUDA_FEE)" />
            <Input label="Nama Komponen Biaya *" placeholder="Contoh: Uang Kuliah Tunggal (UKT) Reguler"
              {...register('nama', { required: 'Nama wajib diisi' })}
              error={errors.nama?.message} />
          </div>

          {/* Multi-Module Delegation Selection Checkboxes */}
          <div className="space-y-2.5 p-4 bg-slate-50 border border-slate-200/80 rounded-xl">
            <div className="flex items-center gap-2">
              <Layers size={16} className="text-primary-600" />
              <span className="text-xs font-bold text-slate-900">Delegasi ke Modul Aplikasi (Bisa Lebih dari 1) *</span>
            </div>
            <p className="text-2xs text-slate-500">Pilih modul aplikasi yang berhak mengonsumsi dan menerbitkan komponen biaya ini.</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1">
              {appModules.map((m) => {
                const isChecked = selectedModuleCodes.includes(m.code);
                return (
                  <div
                    key={m.code}
                    className={`p-2.5 rounded-lg border text-xs font-semibold cursor-pointer transition-all ${
                      isChecked
                        ? 'bg-primary-50/80 border-primary-300 text-primary-900 shadow-2xs'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <Checkbox
                      label={m.code.toUpperCase()}
                      checked={isChecked}
                      onChange={() => toggleModuleSelection(m.code)}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Select label="Tipe / Kategori Biaya *"
              options={TIPE_OPTIONS}
              value={tipeValue}
              onChange={(val) => setValue('tipe', val as string)} />

            <Select label="Skema Penetapan Tarif *"
              options={[
                { value: 'dinamis', label: 'Tarif Matriks Dinamis (per Angkatan & Prodi)' },
                { value: 'flat', label: 'Tarif Flat Institusi (Nominal Tetap Sama)' },
              ]}
              value={skemaTarifValue}
              onChange={(val) => setValue('skema_tarif', val as 'dinamis' | 'flat')} />
          </div>

          {/* Skema Penjelasan */}
          {skemaTarifValue === 'dinamis' ? (
            <div className="p-3.5 bg-primary-50 border border-primary-200 rounded-xl text-xs text-primary-900 space-y-1">
              <div className="flex items-center gap-2 font-bold text-primary-800">
                <Calculator size={15} />
                <span>Skema Tarif Dinamis Aktif</span>
              </div>
              <p className="text-2xs text-primary-800 leading-relaxed">
                Nominal tagihan riil komponen ini akan diatur secara fleksibel per kombinasi <strong>Tahun Angkatan</strong> dan <strong>Program Studi</strong> di menu <Link href="/sikeu/pembayaran-mahasiswa/tarif" className="underline font-bold">Pengaturan Tarif Mahasiswa</Link>. Field nominal di bawah diset 0.
              </p>
            </div>
          ) : (
            <Input type="number" label="Nominal Standar Flat (Rp) *" placeholder="350000"
              {...register('nominal_standar', { valueAsNumber: true, min: { value: 0, message: 'Nominal tidak boleh negatif' } })}
              error={errors.nominal_standar?.message}
              hint="Nominal seragam yang berlaku untuk seluruh mahasiswa/pendaftar" />
          )}

          <Input label="Deskripsi / Catatan" placeholder="Penjelasan singkat mengenai komponen biaya ini..."
            {...register('deskripsi')} />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Select label="Status *"
              options={[
                { value: 'true', label: 'Aktif' },
                { value: 'false', label: 'Non-Aktif' },
              ]}
              value={isActiveValue ? 'true' : 'false'}
              onChange={(val) => setValue('is_active', val === 'true')} />
            <Select label="Recurring (Berulang) *"
              options={[
                { value: 'true', label: 'Ya (Tagihan Berulang Per-Semester)' },
                { value: 'false', label: 'Tidak (Sekali Bayar)' },
              ]}
              value={watch('is_recurring') ? 'true' : 'false'}
              onChange={(val) => setValue('is_recurring', val === 'true')} />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <Button type="button" variant="ghost" onClick={() => setIsModalOpen(false)} disabled={submitting} className="font-bold text-slate-600">
              Batal
            </Button>
            <Button type="submit" variant="primary" disabled={submitting}
              icon={submitting ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
              className="font-bold shadow-md">
              {submitting ? 'Menyimpan...' : editingItem ? 'Perbarui' : 'Simpan'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Filter Drawer */}
      <Drawer isOpen={showFilter} onClose={() => setShowFilter(false)} title="Filter Komponen Biaya" width="420px"
        footer={
          <div className="flex items-center justify-between gap-3">
            <Button type="button" variant="outline" onClick={handleResetFilter} className="font-bold text-slate-600 min-h-[42px] px-4">
              Reset
            </Button>
            <Button type="button" variant="primary" onClick={handleApplyFilter} className="font-bold min-h-[42px] px-5 shadow-md">
              Terapkan Filter
            </Button>
          </div>
        }>
        <div className="space-y-5">
          <Input label="Cari Kode atau Nama Biaya" placeholder="Ketik kata kunci..."
            value={filterSearch} onChange={(e) => setFilterSearch(e.target.value)} />
          <Select label="Tipe Biaya"
            value={filterTipe}
            onChange={(val) => setFilterTipe(val as string)}
            options={[{ value: '', label: 'Semua Tipe' }, ...TIPE_OPTIONS]} />
          <Select label="Filter Modul Terdelegasi"
            value={filterModule}
            onChange={(val) => setFilterModule(val as string)}
            options={[
              { value: '', label: 'Semua Modul' },
              ...appModules.map((m) => ({ value: m.code, label: `${m.code.toUpperCase()} (${m.name})` })),
            ]} />

          <div className="pt-3 border-t border-slate-100">
            <p className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Urutan Tampilan</p>
            <div className="grid grid-cols-2 gap-3">
              <Select
                label="Urutkan Berdasarkan"
                value={filterOrderBy}
                onChange={(val) => setFilterOrderBy(val as string)}
                options={[
                  { value: 'nama', label: 'Nama Komponen' },
                  { value: 'kode', label: 'Kode Biaya' },
                  { value: 'tipe', label: 'Tipe Biaya' },
                  { value: 'nominal_standar', label: 'Nominal Tarif' },
                ]}
              />
              <Select
                label="Arah Urutan"
                value={filterOrderDir}
                onChange={(val) => setFilterOrderDir(val as 'asc' | 'desc')}
                options={[
                  { value: 'asc', label: 'Menaik (A-Z)' },
                  { value: 'desc', label: 'Menurun (Z-A)' },
                ]}
              />
            </div>
          </div>
        </div>
      </Drawer>

      <ConfirmDialog
        isOpen={deleteModal.isOpen}
        onClose={() => !deleteLoading && setDeleteModal({ isOpen: false, id: null, label: '' })}
        onConfirm={handleConfirmDelete}
        isLoading={deleteLoading}
        title="Hapus Komponen Biaya"
        message={
          <span>
            Apakah Anda yakin ingin menghapus komponen biaya <strong>&quot;{deleteModal.label}&quot;</strong>?
            Tindakan ini tidak dapat dibatalkan.
          </span>
        }
        confirmText="Ya, Hapus"
        cancelText="Batal"
      />

      <ConfirmDialog
        isOpen={showBatchDelete}
        onClose={() => !deleteLoading && setShowBatchDelete(false)}
        onConfirm={handleBatchDelete}
        isLoading={deleteLoading}
        title="Hapus Komponen Biaya Terpilih"
        message={`${selectedIds.length} komponen biaya terpilih akan dihapus. Penghapusan ditolak bila sudah digunakan dalam tagihan mahasiswa.`}
        confirmText="Ya, Hapus Semua"
        cancelText="Batal"
        variant="danger"
      />
    </>
  );
}
