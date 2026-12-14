'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select, type SelectOption } from '@/components/ui/Select';
import { AsyncSelect } from '@/components/ui/AsyncSelect';
import { DataTable, type ColumnDef } from '@/components/ui/DataTable';
import { Drawer } from '@/components/ui/Drawer';
import { DropdownMenu } from '@/components/ui/DropdownMenu';
import { Plus, Filter, Eye, Copy, Edit2, FileText, Trash2, CheckCircle, XCircle } from 'lucide-react';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Modal } from '@/components/ui/Modal';
import { Textarea } from '@/components/ui/Textarea';
import { siakadService } from '@/services/siakad.service';
import { useAuth } from '@/hooks/useAuth';
import { useObeFilterContext } from '@/lib/obe-settings';
import toast from 'react-hot-toast';

const STATUS_IZIN_EDIT_OPTIONS: SelectOption[] = [
  { value: 'ya', label: 'Ya' },
  { value: 'tidak', label: 'Tidak' },
];

const SORT_BY_OPTIONS: SelectOption[] = [
  { value: 'created_at', label: 'Waktu Dibuat' },
  { value: 'semester', label: 'Semester' },
  { value: 'kode_rps', label: 'Kode RPS' },
  { value: 'id', label: 'ID' },
];

const SEMESTER_FILTER_OPTIONS: SelectOption[] = [
  { value: '', label: 'Semua Semester' },
  { value: '1', label: 'Semester 1' },
  { value: '2', label: 'Semester 2' },
  { value: '3', label: 'Semester 3' },
  { value: '4', label: 'Semester 4' },
  { value: '5', label: 'Semester 5' },
  { value: '6', label: 'Semester 6' },
  { value: '7', label: 'Semester 7' },
  { value: '8', label: 'Semester 8' },
];

const SORT_DIR_OPTIONS: SelectOption[] = [
  { value: 'asc', label: 'Menaik (A-Z)' },
  { value: 'desc', label: 'Menurun (Z-A)' },
];

export default function RpsKelolaPage() {
  const router = useRouter();
  const { user, hasPermission, isSuperAdmin } = useAuth();
  const isAdminObe = Boolean(
    isSuperAdmin ||
    (((user as any)?.siakad_admin_prodis || (user as any)?.siakadAdminProdis || []).filter((p: any) => p.is_active !== false).length > 0)
  );
  const canManageObeSettings = hasPermission('siakad.kurikulum.manage') || isAdminObe;

  const {
    settings: obeSettings,
    setTaLabels,
    setKurikulumLabels,
    loadTahunAkademikOptions,
    loadKurikulumOptions,
    recordLabelsFromItems,
    getActiveTaLabel,
    getActiveKurikulumLabel,
  } = useObeFilterContext();

  const [items, setItems] = useState<any[]>([]);
  const [meta, setMeta] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);

  const [filterSearch, setFilterSearch] = useState('');
  const [filterTahunAkademikId, setFilterTahunAkademikId] = useState('');
  const [filterKurikulumId, setFilterKurikulumId] = useState('');
  const [filterSemester, setFilterSemester] = useState('');
  const [filterDosenId, setFilterDosenId] = useState('');
  const [filterSortBy, setFilterSortBy] = useState('created_at');
  const [filterSortDir, setFilterSortDir] = useState<'asc' | 'desc'>('desc');
  const [appliedFilters, setAppliedFilters] = useState({
    search: '',
    tahunAkademikId: '',
    kurikulumId: '',
    semester: '',
    dosenId: '',
    sortBy: 'created_at',
    sortDir: 'desc' as 'asc' | 'desc',
  });
  const [showFilter, setShowFilter] = useState(false);
  const [deletingRpsId, setDeletingRpsId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Approval & Rejection states
  const [approvingRps, setApprovingRps] = useState<any | null>(null);
  const [approving, setApproving] = useState(false);
  const [rejectingRps, setRejectingRps] = useState<any | null>(null);
  const [catatanRevisi, setCatatanRevisi] = useState('');
  const [rejecting, setRejecting] = useState(false);

  const loadDosenOptions = useCallback(async (keyword: string) => {
    try {
      const res = await siakadService.getDosens({ search: keyword || undefined, per_page: 50 });
      const raw = res?.data;
      const list: any[] = Array.isArray(raw) ? raw : (raw?.items || raw?.data || []);
      return list.map((d: any) => ({
        value: d.id,
        label: `${d.nama || d.nama_lengkap || d.name}${d.nidn ? ` (${d.nidn})` : ''}`,
        raw: d,
      }));
    } catch {
      return [];
    }
  }, []);

  // Sinkronisasi otomatis konteks filter awal dari Pengaturan OBE
  useEffect(() => {
    if (obeSettings) {
      const taId = obeSettings.tahun_akademik_id ? String(obeSettings.tahun_akademik_id) : '';
      const kurId = obeSettings.kurikulum_id ? String(obeSettings.kurikulum_id) : '';

      setFilterTahunAkademikId(taId);
      if (kurId && !filterKurikulumId) {
        setFilterKurikulumId(kurId);
      }

      setAppliedFilters((prev) => ({
        ...prev,
        tahunAkademikId: prev.tahunAkademikId || taId,
        kurikulumId: prev.kurikulumId || kurId,
      }));
    }
  }, [obeSettings]);

  // Ekstrak label dari relasi data yang dimuat ke tabel
  useEffect(() => {
    recordLabelsFromItems(items);
  }, [items, recordLabelsFromItems]);

  const activeTaLabel = useMemo(
    () => getActiveTaLabel(appliedFilters.tahunAkademikId),
    [getActiveTaLabel, appliedFilters.tahunAkademikId]
  );

  const activeKurikulumLabel = useMemo(
    () => getActiveKurikulumLabel(appliedFilters.kurikulumId),
    [getActiveKurikulumLabel, appliedFilters.kurikulumId]
  );

  // Lazy fetch opsi jika label belum tersedia di dictionary
  useEffect(() => {
    if (appliedFilters.tahunAkademikId && !activeTaLabel) {
      loadTahunAkademikOptions('');
    }
  }, [appliedFilters.tahunAkademikId, activeTaLabel, loadTahunAkademikOptions]);

  useEffect(() => {
    if (appliedFilters.kurikulumId && !activeKurikulumLabel) {
      loadKurikulumOptions('');
    }
  }, [appliedFilters.kurikulumId, activeKurikulumLabel, loadKurikulumOptions]);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await siakadService.getRps({
        search: appliedFilters.search || undefined,
        tahun_akademik_id: appliedFilters.tahunAkademikId ? Number(appliedFilters.tahunAkademikId) : undefined,
        kurikulum_id: appliedFilters.kurikulumId ? Number(appliedFilters.kurikulumId) : undefined,
        semester: appliedFilters.semester ? Number(appliedFilters.semester) : undefined,
        dosen_id: appliedFilters.dosenId ? Number(appliedFilters.dosenId) : undefined,
        sort_by: appliedFilters.sortBy,
        sort_order: appliedFilters.sortDir,
        page,
        per_page: limit,
      });
      const raw = res?.data;
      setItems(Array.isArray(raw) ? raw : (raw?.items || raw?.data || []));
      setMeta(res?.meta || null);
    } catch {
      toast.error('Gagal memuat daftar dokumen RPS');
    } finally {
      setLoading(false);
    }
  }, [appliedFilters, page, limit]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleToggleDosenEdit = async (rpsId: number, currentVal: boolean) => {
    const nextVal = !currentVal;
    try {
      await siakadService.toggleDosenBisaEditRps(rpsId, nextVal);
      setItems((prev) =>
        prev.map((item) =>
          item.id === rpsId ? { ...item, dosen_bisa_edit: nextVal } : item
        )
      );
      toast.success(nextVal ? 'Dosen diizinkan mengedit RPS' : 'Izin edit dosen dinonaktifkan');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal mengubah izin edit dosen');
    }
  };

  const handleApplyFilter = () => {
    setAppliedFilters({
      search: filterSearch,
      tahunAkademikId: filterTahunAkademikId,
      kurikulumId: filterKurikulumId,
      semester: filterSemester,
      dosenId: filterDosenId,
      sortBy: filterSortBy,
      sortDir: filterSortDir,
    });
    setPage(1);
    setShowFilter(false);
  };

  const handleResetFilter = () => {
    const defaultTa = obeSettings?.tahun_akademik_id ? String(obeSettings.tahun_akademik_id) : '';
    const defaultKur = obeSettings?.kurikulum_id ? String(obeSettings.kurikulum_id) : '';

    setFilterSearch('');
    setFilterTahunAkademikId(defaultTa);
    setFilterKurikulumId(defaultKur);
    setFilterSemester('');
    setFilterDosenId('');
    setFilterSortBy('created_at');
    setFilterSortDir('desc');
    setAppliedFilters({
      search: '',
      tahunAkademikId: defaultTa,
      kurikulumId: defaultKur,
      semester: '',
      dosenId: '',
      sortBy: 'created_at',
      sortDir: 'desc',
    });
    setPage(1);
    setShowFilter(false);
  };

  const handleApprove = async () => {
    if (!approvingRps) return;
    try {
      setApproving(true);
      await siakadService.approveRps(approvingRps.id, { status: 'disetujui' });
      toast.success('Dokumen RPS berhasil disetujui (Approved)');
      setApprovingRps(null);
      fetchData();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal menyetujui dokumen RPS');
    } finally {
      setApproving(false);
    }
  };

  const handleReject = async () => {
    if (!rejectingRps) return;
    if (!catatanRevisi.trim()) {
      toast.error('Catatan revisi wajib diisi');
      return;
    }
    try {
      setRejecting(true);
      await siakadService.approveRps(rejectingRps.id, {
        status: 'revisi',
        catatan_revisi: catatanRevisi.trim(),
      });
      toast.success('RPS berhasil dikembalikan dengan catatan revisi');
      setRejectingRps(null);
      setCatatanRevisi('');
      fetchData();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal mengembalikan dokumen RPS');
    } finally {
      setRejecting(false);
    }
  };

  const columns: ColumnDef<any>[] = [
    {
      key: 'mata_kuliah',
      label: 'Mata Kuliah',
      sortable: true,
      render: (row) => {
        const mk = row.mata_kuliah || row.mataKuliah;
        return (
          <div className="leading-snug">
            <span className="font-mono font-bold text-slate-900 block text-xs">
              {mk?.kode_mk || '-'}
            </span>
            <span className="text-xs text-slate-700 block uppercase font-medium">
              {mk?.nama || 'Tanpa Nama MK'}
            </span>
          </div>
        );
      },
    },
    {
      key: 'kurikulum',
      label: 'Kurikulum',
      render: (row) => {
        const kur = row.mata_kuliah?.kurikulum || row.kurikulum;
        return (
          <span className="text-xs font-semibold text-slate-700 block">
            {kur?.kode || kur?.nama || '-'}
          </span>
        );
      },
    },
    {
      key: 'semester',
      label: 'Semester',
      align: 'center',
      sortable: true,
      render: (row) => (
        <span className="text-xs font-bold text-slate-800 text-center block">
          {row.semester || row.mata_kuliah?.semester_anjuran || 1}
        </span>
      ),
    },
    {
      key: 'dosen_pengampu',
      label: 'Dosen Koordinator / Anggota',
      render: (row) => {
        const koordinator = row.dosen_koordinator || row.koordinator_rmk || row.koordinatorRmk;
        const anggotas: any[] = Array.isArray(row.dosen_anggota_details) && row.dosen_anggota_details.length > 0
          ? row.dosen_anggota_details
          : Array.isArray(row.dosen_anggotas) ? row.dosen_anggotas : [];
        const kaprodi = row.kaprodi;

        return (
          <div className="space-y-1.5 text-2xs leading-snug">
            {koordinator && (
              <div>
                <span style={{ color: 'var(--module-primary)' }} className="font-bold block">Koordinator:</span>
                <span className="text-slate-800 font-semibold">{koordinator.nama_lengkap || koordinator.nama || koordinator.name}</span>
              </div>
            )}
            {anggotas.length > 0 && (
              <div>
                <span className="text-slate-500 font-bold block">Anggota:</span>
                <div className="space-y-1 mt-0.5">
                  {anggotas.map((a: any, idx: number) => {
                    const aName = a.nama_lengkap || a.nama || a.name || a.dosen_nama || '-';
                    const aKelasList: string[] = Array.isArray(a.kelas_list) ? a.kelas_list : [];
                    return (
                      <div key={a.id || a.dosen_id || idx} className="text-slate-700">
                        <span className="font-semibold">{aName}</span>
                        {a.sks && <span className="text-slate-400 font-mono text-2xs"> ({a.sks} SKS)</span>}
                        {aKelasList.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-0.5">
                            {aKelasList.map((kName, kIdx) => (
                              <span
                                key={kIdx}
                                className="px-1.5 py-0.5 rounded text-2xs font-mono font-medium bg-slate-100 text-slate-700 border border-slate-200"
                              >
                                {kName}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
            {kaprodi && (
              <div className="pt-0.5 border-t border-slate-100">
                <span className="text-slate-400 font-semibold block">Penugasan (Ka Prodi):</span>
                <span style={{ color: 'var(--module-primary)' }} className="font-medium">{kaprodi.nama_lengkap || kaprodi.nama || kaprodi.name}</span>
              </div>
            )}
            {!koordinator && anggotas.length === 0 && !kaprodi && (
              <span className="text-slate-300 italic">Belum ditentukan</span>
            )}
          </div>
        );
      },
    },
    {
      key: 'koor_boleh_edit',
      label: 'Koor Boleh Edit RPS?',
      align: 'center',
      render: (row) => {
        const canEdit = row.dosen_bisa_edit ?? true;
        return (
          <div className="w-24 mx-auto">
            <Select
              options={STATUS_IZIN_EDIT_OPTIONS}
              value={canEdit ? 'ya' : 'tidak'}
              onChange={(opt: any) => {
                const val = typeof opt === 'object' ? opt?.value : opt;
                handleToggleDosenEdit(row.id, val === 'tidak');
              }}
            />
          </div>
        );
      },
    },
    {
      key: 'kelas',
      label: 'Kelas',
      render: (row) => {
        const mk = row.mata_kuliah || row.mataKuliah;
        let allKelasNames: string[] = [];
        if (Array.isArray(row.dosen_anggota_details) && row.dosen_anggota_details.length > 0) {
          allKelasNames = Array.from(new Set(
            row.dosen_anggota_details.flatMap((d: any) => d.kelas_list || []).filter(Boolean)
          ));
        }
        if (allKelasNames.length === 0 && Array.isArray(row.distribusi_kelas_list)) {
          allKelasNames = row.distribusi_kelas_list.filter(Boolean);
        }
        if (allKelasNames.length === 0 && row.distribusi_kelas_formatted) {
          allKelasNames = row.distribusi_kelas_formatted.split(',').map((s: string) => s.trim()).filter(Boolean);
        }

        if (allKelasNames.length > 0) {
          return (
            <div>
              <span className="font-mono text-2xs font-bold text-slate-900 block">
                {mk?.kode_mk ? `${mk.kode_mk} (${allKelasNames.join(', ')})` : allKelasNames.join(', ')}
              </span>
              <span className="text-2xs text-slate-500 block">
                {allKelasNames.length} kelas dibuka
              </span>
            </div>
          );
        }

        const kelasList = mk?.kelas || [];
        return kelasList.length > 0 ? (
          <div className="space-y-0.5 font-mono text-2xs text-slate-800">
            {kelasList.map((k: any) => (
              <span key={k.id} className="block">
                {k.kode_kelas || `${mk.kode_mk} (${k.nama_kelas || 'Kelas'})`}
              </span>
            ))}
          </div>
        ) : (
          <span className="text-2xs text-slate-400 italic block">
            Belum ada kelas
          </span>
        );
      },
    },
    {
      key: 'status_rps',
      label: 'Status',
      align: 'center',
      sortable: true,
      render: (row) => {
        if (!row.has_rps) return <span className="text-2xs text-slate-400 italic block">Belum dibuat</span>;
        
        const status = row.status || 'draft';
        let bgClass = 'bg-slate-100 text-slate-700';
        let label = 'Draft';

        if (status === 'revisi') {
          bgClass = 'bg-amber-100 text-amber-700';
          label = 'Revisi';
        } else if (status === 'approve' || status === 'approved' || status === 'disetujui') {
          bgClass = 'bg-emerald-100 text-emerald-700';
          label = 'Approve';
        } else if (status === 'diajukan') {
          bgClass = 'bg-blue-100 text-blue-700';
          label = 'Diajukan';
        }

        return (
          <span className={`text-2xs font-bold px-2 py-0.5 rounded ${bgClass}`}>
            {label}
          </span>
        );
      },
    },
    {
      key: 'actions',
      label: 'Opsi',
      align: 'center',
      render: (row) => {
        // 1. Cek Permission Global
        let canApprove = hasPermission
          ? hasPermission('siakad.obe.rps.approve') ||
            hasPermission('siakad.obe.rps.review') ||
            hasPermission('siakad.master.manage') ||
            hasPermission('siakad.kurikulum.manage')
          : false;

        // 2. Cek Role Khusus (jika belum dapet permission global)
        if (!canApprove) {
          const mkProdiId =
            row.mata_kuliah?.kurikulum?.program_studi_id ||
            row.kurikulum?.program_studi_id ||
            row.mata_kuliah?.program_studi_id;

          // A. Role admin OBE yg ditugaskan (tabel siakad_admin_prodis)
          const adminProdis =
            (user as any)?.siakad_admin_prodis || (user as any)?.siakadAdminProdis || [];
          if (adminProdis.length > 0 && mkProdiId) {
            const assigned = adminProdis.find(
              (ap: any) =>
                Number(ap.program_studi_id) === Number(mkProdiId) &&
                (ap.can_approve_rps === true || ap.can_approve_rps === 1)
            );
            if (assigned) canApprove = true;
          }

          // B. Cek akses scope kaprodi
          if (!canApprove) {
            const kaprodi = row.kaprodi;
            if (
              kaprodi &&
              (kaprodi.id === user?.id ||
                kaprodi.user_id === user?.id ||
                (user as any)?.dosen?.id === kaprodi.id)
            ) {
              canApprove = true;
            }
          }
        }

        if (!row.has_rps) {
          return (
            <DropdownMenu
              items={[
                {
                  label: 'Buat RPS',
                  icon: <Plus size={14} />,
                  onClick: () =>
                    router.push(`/siakad/obe/rps/kelola/create?mata_kuliah_id=${row.mata_kuliah_id}`),
                },
              ]}
            />
          );
        }

        const items: any[] = [
          {
            label: 'Edit RPS',
            icon: <Edit2 size={14} />,
            onClick: () => {
              router.push(`/siakad/obe/rps/${row.id}/edit`);
            },
          },
          {
            label: 'Detail RPS',
            icon: <Eye size={14} />,
            onClick: () => {
              router.push(`/siakad/obe/rps/${row.id}`);
            },
          },
          {
            label: 'Cetak RPS',
            icon: <FileText size={14} />,
            onClick: () => {
              window.open(`/siakad/obe/rps/${row.id}/cetak`, '_blank');
            },
          },
        ];

        if (canApprove) {
          items.push(
            {
              label: 'Revisi RPS',
              icon: <XCircle size={14} className="text-amber-600" />,
              onClick: () => {
                setRejectingRps(row);
                setCatatanRevisi(row.catatan_revisi || '');
              },
            },
            {
              label: 'Approve RPS',
              icon: <CheckCircle size={14} className="text-emerald-600" />,
              onClick: () => {
                setApprovingRps(row);
              },
            }
          );
        }

        items.push({
          label: 'Hapus RPS',
          icon: <Trash2 size={14} />,
          variant: 'danger',
          onClick: () => {
            setDeletingRpsId(row.id);
          },
        });

        return <DropdownMenu items={items} />;
      },
    },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Kelola Dokumen RPS"
        description="Manajemen dokumen Rencana Pembelajaran Semester (RPS) mata kuliah, evaluasi mingguan, dan verifikasi silabus."
        breadcrumbs={[
          { label: 'Portal SSO', href: '/dashboard' },
          { label: 'SIAKAD', href: '/siakad' },
          { label: 'RPS' },
          { label: 'Kelola RPS' },
        ]}
        action={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              icon={<Filter size={16} />}
              onClick={() => setShowFilter(true)}
              style={{ borderColor: 'var(--module-primary)', color: 'var(--module-primary)' }}
            >
              Filter
            </Button>
            <Button
              variant="primary"
              icon={<Plus size={16} />}
              onClick={() => router.push('/siakad/obe/rps/kelola/create')}
            >
              Buat RPS
            </Button>
          </div>
        }
      />

      {appliedFilters.tahunAkademikId && (
        <div className="flex items-center justify-between gap-3 px-3 py-2 bg-slate-50 border border-slate-200/80 rounded-lg text-xs text-slate-600">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-slate-700">Filter Aktif Pengaturan OBE:</span>
            <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-800 font-medium">
              Tahun Akademik: {activeTaLabel || 'Memuat...'}
            </span>
            {appliedFilters.kurikulumId && (
              <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-800 font-medium">
                Kurikulum: {activeKurikulumLabel || 'Memuat...'}
              </span>
            )}
          </div>
          {canManageObeSettings && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.push('/siakad/obe/settings')}
              className="text-xs font-semibold text-[var(--module-primary)] hover:opacity-80 p-0 h-auto shrink-0"
            >
              Ubah Pengaturan →
            </Button>
          )}
        </div>
      )}

      <DataTable
        columns={columns}
        data={items}
        isLoading={loading}
        // Satu baris = satu distribusi mengajar; beberapa distribusi bisa berbagi RPS yang sama.
        keyExtractor={(row) => row.distribusi_id}
        meta={meta}
        onPageChange={setPage}
        onLimitChange={(l) => {
          setLimit(l);
          setPage(1);
        }}
        emptyMessage="Belum ada dokumen RPS yang terdaftar. Klik 'Buat RPS' untuk menambahkan dokumen baru."
      />

      {/* Drawer Filter */}
      <Drawer open={showFilter} onClose={() => setShowFilter(false)} title="Filter Dokumen RPS" width="400px">
        <div className="space-y-4">
          <Input
            label="Kata Kunci"
            placeholder="Cari kode MK, nama MK..."
            value={filterSearch}
            onChange={(e) => setFilterSearch(e.target.value)}
          />

          <AsyncSelect
            label="Tahun Akademik"
            placeholder="Semua tahun akademik..."
            loadOptions={loadTahunAkademikOptions}
            value={filterTahunAkademikId ? Number(filterTahunAkademikId) : null}
            onChange={(opt: any) => {
              const val = opt?.value ? String(opt.value) : '';
              setFilterTahunAkademikId(val);
              if (val && (opt?.cleanLabel || opt?.label)) {
                setTaLabels((prev) => ({ ...prev, [val]: opt.cleanLabel || opt.label }));
              }
            }}
            isClearable
          />

          <AsyncSelect
            label="Kurikulum"
            placeholder="Semua kurikulum..."
            loadOptions={loadKurikulumOptions}
            value={filterKurikulumId ? Number(filterKurikulumId) : null}
            onChange={(opt: any) => {
              const val = opt?.value ? String(opt.value) : '';
              setFilterKurikulumId(val);
              if (val && (opt?.cleanLabel || opt?.label)) {
                setKurikulumLabels((prev) => ({ ...prev, [val]: opt.cleanLabel || opt.label }));
              }
            }}
            isClearable
          />

          <Select
            label="Semester"
            options={SEMESTER_FILTER_OPTIONS}
            value={filterSemester}
            onChange={(v) => setFilterSemester(String(v || ''))}
          />

          <AsyncSelect
            label="Dosen Pengampu / RMK"
            placeholder="Semua dosen..."
            loadOptions={loadDosenOptions}
            value={filterDosenId ? Number(filterDosenId) : null}
            onChange={(opt: any) => setFilterDosenId(opt?.value ? String(opt.value) : '')}
            isClearable
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Urutkan Berdasarkan"
              options={SORT_BY_OPTIONS}
              value={filterSortBy}
              onChange={(v) => setFilterSortBy(String(v || 'created_at'))}
            />
            <Select
              label="Arah Urutan"
              options={SORT_DIR_OPTIONS}
              value={filterSortDir}
              onChange={(v) => setFilterSortDir((v as 'asc' | 'desc') || 'desc')}
            />
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
            <Button variant="secondary" onClick={handleResetFilter}>
              Reset
            </Button>
            <Button variant="primary" onClick={handleApplyFilter}>
              Terapkan
            </Button>
          </div>
        </div>
      </Drawer>

      <ConfirmDialog
        isOpen={Boolean(deletingRpsId)}
        onClose={() => setDeletingRpsId(null)}
        onConfirm={async () => {
          if (!deletingRpsId) return;
          try {
            setDeleting(true);
            await siakadService.deleteRps(deletingRpsId);
            toast.success('Dokumen RPS berhasil dihapus');
            setDeletingRpsId(null);
            fetchData();
          } catch {
            toast.error('Gagal menghapus dokumen RPS');
          } finally {
            setDeleting(false);
          }
        }}
        title="Hapus Dokumen RPS?"
        message="Apakah Anda yakin ingin menghapus dokumen RPS ini? Aksi ini tidak dapat dibatalkan."
        isLoading={deleting}
      />

      {/* Modal Konfirmasi Approve RPS */}
      <ConfirmDialog
        isOpen={Boolean(approvingRps)}
        onClose={() => setApprovingRps(null)}
        onConfirm={handleApprove}
        title="Setujui Dokumen RPS?"
        message={`Apakah Anda yakin ingin menyetujui (Approve) dokumen RPS untuk mata kuliah ${approvingRps?.mata_kuliah?.nama || ''} (${approvingRps?.mata_kuliah?.kode_mk || ''})? Dokumen yang disetujui akan menjadi silabus perkuliahan aktif.`}
        confirmText="Setujui (Approve)"
        cancelText="Batal"
        isLoading={approving}
      />

      {/* Modal Input Catatan Revisi RPS */}
      <Modal
        isOpen={Boolean(rejectingRps)}
        onClose={() => {
          setRejectingRps(null);
          setCatatanRevisi('');
        }}
        title="Kembalikan RPS untuk Revisi"
        size="md"
        footer={
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                setRejectingRps(null);
                setCatatanRevisi('');
              }}
              disabled={rejecting}
            >
              Batal
            </Button>
            <Button
              variant="danger"
              onClick={handleReject}
              isLoading={rejecting}
            >
              Kirim Revisi
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-600">
            Berikan catatan atau poin perbaikan untuk mata kuliah{' '}
            <strong className="text-slate-800">
              {rejectingRps?.mata_kuliah?.nama} ({rejectingRps?.mata_kuliah?.kode_mk})
            </strong>
            . Dokumen akan dikembalikan ke Dosen Pengembang dengan status Revisi.
          </p>
          <Textarea
            label="Catatan Revisi RPS *"
            placeholder="Tuliskan catatan revisi atau bagian yang perlu disesuaikan oleh tim pengembang..."
            value={catatanRevisi}
            onChange={(e) => setCatatanRevisi(e.target.value)}
            rows={4}
          />
        </div>
      </Modal>
    </div>
  );
}
