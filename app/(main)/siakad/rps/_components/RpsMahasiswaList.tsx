'use client';

import { useCallback, useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useRouter } from 'next/navigation';
import { Eye, Filter, RotateCcw } from 'lucide-react';
import toast from 'react-hot-toast';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Select, type SelectOption } from '@/components/ui/Select';
import { AsyncSelect } from '@/components/ui/AsyncSelect';
import { Drawer } from '@/components/ui/Drawer';
import { DataTable, type ColumnDef } from '@/components/ui/DataTable';
import { DropdownMenu } from '@/components/ui/DropdownMenu';
import { siakadService } from '@/services/siakad.service';
import { formatTahunAkademikLabel } from '@/lib/obe-settings';
import type { PaginationMeta } from '@/types/api.types';

interface RpsMahasiswaRow {
  tahun_akademik_id: number;
  tahun_akademik: { id: number; kode?: string; nama?: string };
  semester_anjuran?: number | null;
  mata_kuliah: { id: number; kode_mk: string; nama: string; total_sks: number };
  kurikulum?: { kode?: string; nama?: string } | null;
  rps: { id: number; kode_rps?: string | null; tahun_ajaran?: string | null; status?: string; dosen_pengembang?: string | null; koordinator?: string | null } | null;
}

interface SemesterOption {
  value: number;
  label: string;
}

// Himpunan nilai tetap bawaan domain endpoint (bukan data entitas master).
const STATUS_RPS_OPTIONS: SelectOption[] = [
  { value: '', label: 'Semua status' },
  { value: 'tersedia', label: 'Tersedia (disetujui)' },
  { value: 'belum', label: 'Belum tersedia' },
];
const SORT_BY_OPTIONS: SelectOption[] = [
  { value: 'semester', label: 'Semester' },
  { value: 'nama', label: 'Nama Mata Kuliah' },
  { value: 'kode', label: 'Kode Mata Kuliah' },
];
const SORT_ORDER_OPTIONS: SelectOption[] = [
  { value: 'desc', label: 'Terbaru / Z-A' },
  { value: 'asc', label: 'Terlama / A-Z' },
];

const filterSchema = z.object({
  semester: z.object({ value: z.number(), label: z.string() }).nullable(),
  search: z.string().max(150, 'Maksimal 150 karakter'),
  kurikulum: z.string().max(100, 'Maksimal 100 karakter'),
  dosen: z.string().max(150, 'Maksimal 150 karakter'),
  status_rps: z.enum(['', 'tersedia', 'belum'], { message: 'Status tidak valid' }),
  sort_by: z.enum(['semester', 'nama', 'kode'], { message: 'Kolom urut tidak valid' }),
  sort_order: z.enum(['asc', 'desc'], { message: 'Arah urutan tidak valid' }),
});
type FilterForm = z.infer<typeof filterSchema>;

const DEFAULT_FILTER: FilterForm = { semester: null, search: '', kurikulum: '', dosen: '', status_rps: '', sort_by: 'nama', sort_order: 'asc' };

/** Daftar mata kuliah pada KRS mahasiswa beserta akses baca RPS-nya, dengan filter semester. */
export function RpsMahasiswaList() {
  const router = useRouter();
  const [rows, setRows] = useState<RpsMahasiswaRow[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>(undefined);
  const [isLoading, setIsLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);

  const [filter, setFilter] = useState<FilterForm>(DEFAULT_FILTER);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FilterForm>({ resolver: zodResolver(filterSchema), defaultValues: DEFAULT_FILTER });

  useEffect(() => {
    let active = true;
    siakadService
      .getRpsSaya({
        page,
        per_page: limit,
        tahun_akademik_id: filter.semester?.value,
        search: filter.search || undefined,
        kurikulum: filter.kurikulum || undefined,
        dosen: filter.dosen || undefined,
        status_rps: filter.status_rps || undefined,
        sort_by: filter.sort_by,
        sort_order: filter.sort_order,
      })
      .then((res) => {
        if (!active) return;
        setRows(Array.isArray(res?.data) ? res.data : []);
        setMeta(res?.meta as PaginationMeta | undefined);
      })
      .catch(() => active && toast.error('Gagal memuat daftar RPS'))
      .finally(() => active && setIsLoading(false));
    return () => {
      active = false;
    };
  }, [page, limit, filter]);

  const loadSemesterOptions = useCallback(async (keyword: string): Promise<SemesterOption[]> => {
    try {
      const res = await siakadService.getTahunAkademiks({ search: keyword || undefined, per_page: 50 });
      const list: { id: number; nama?: string; kode?: string; tahun_mulai?: number; tahun_selesai?: number }[] = Array.isArray(res?.data) ? res.data : res?.data?.items || [];
      return list.map((ta) => ({ value: Number(ta.id), label: formatTahunAkademikLabel(ta) }));
    } catch {
      return [];
    }
  }, []);

  const openDrawer = () => {
    reset(filter);
    setDrawerOpen(true);
  };

  const applyFilter = handleSubmit((values) => {
    setFilter(values);
    setPage(1);
    setDrawerOpen(false);
  });

  const resetFilter = () => {
    reset(DEFAULT_FILTER);
    setFilter(DEFAULT_FILTER);
    setPage(1);
    setDrawerOpen(false);
  };

  const columns: ColumnDef<RpsMahasiswaRow>[] = [
    {
      key: 'mata_kuliah',
      label: 'Mata Kuliah',
      render: (row) => (
        <div className="leading-snug">
          <span className="font-mono font-bold text-slate-900 block text-xs">{row.mata_kuliah.kode_mk || '-'}</span>
          <span className="text-xs text-slate-700 block uppercase font-medium">{row.mata_kuliah.nama || 'Tanpa Nama MK'}</span>
        </div>
      ),
    },
    {
      key: 'kurikulum',
      label: 'Kurikulum',
      render: (row) => (
        <span className="text-xs font-semibold text-slate-700 block">{row.kurikulum?.kode || row.kurikulum?.nama || '-'}</span>
      ),
    },
    {
      key: 'semester',
      label: 'Semester',
      align: 'center',
      render: (row) => (
        <div className="text-center">
          <span className="text-xs font-bold text-slate-800 block">{formatTahunAkademikLabel(row.tahun_akademik) || '-'}</span>
          <span className="font-mono text-2xs text-slate-500">{row.mata_kuliah.total_sks ?? 0} SKS</span>
        </div>
      ),
    },
    {
      key: 'dosen',
      label: 'Dosen Koordinator / Pengembang',
      render: (row) => {
        if (!row.rps || (!row.rps.koordinator && !row.rps.dosen_pengembang)) {
          return <span className="text-2xs text-slate-300 italic">Belum ditentukan</span>;
        }
        return (
          <div className="space-y-1.5 text-2xs leading-snug">
            {row.rps.koordinator && (
              <div>
                <span style={{ color: 'var(--module-primary)' }} className="font-bold block">Koordinator:</span>
                <span className="text-slate-800 font-semibold">{row.rps.koordinator}</span>
              </div>
            )}
            {row.rps.dosen_pengembang && (
              <div>
                <span className="text-slate-500 font-bold block">Pengembang:</span>
                <span className="text-slate-700 font-semibold">{row.rps.dosen_pengembang}</span>
              </div>
            )}
          </div>
        );
      },
    },
    {
      key: 'status_rps',
      label: 'Status',
      align: 'center',
      render: (row) =>
        row.rps ? (
          <Badge variant="green" className="text-2xs font-semibold">Disetujui</Badge>
        ) : (
          <span className="text-2xs text-slate-400 italic block">Belum tersedia</span>
        ),
    },
    {
      key: 'actions',
      label: 'Opsi',
      align: 'center',
      render: (row) => (
        <DropdownMenu
          items={[
            {
              label: 'Detail RPS',
              icon: <Eye size={14} />,
              disabled: !row.rps,
              onClick: () => router.push(`/siakad/rps/mata-kuliah/${row.mata_kuliah.id}`),
            },
          ]}
        />
      ),
    },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Rencana Pembelajaran Semester"
        description="RPS dari mata kuliah yang tercatat pada KRS Anda. Hanya RPS yang sudah disetujui yang dapat dibuka."
        breadcrumbs={[{ label: 'Portal SSO', href: '/dashboard' }, { label: 'SIAKAD', href: '/siakad' }, { label: 'RPS' }]}
        action={
          <Button
            variant="outline"
            icon={<Filter size={16} />}
            onClick={openDrawer}
            style={{ borderColor: 'var(--module-primary)', color: 'var(--module-primary)' }}
          >
            Filter
          </Button>
        }
      />

      <DataTable
        columns={columns}
        data={rows}
        isLoading={isLoading}
        meta={meta}
        onPageChange={setPage}
        onLimitChange={(next) => {
          setLimit(next);
          setPage(1);
        }}
        emptyMessage="Belum ada mata kuliah pada KRS Anda untuk filter ini."
      />

      <Drawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Filter RPS"
        footer={
          <div className="flex items-center justify-between gap-3 w-full">
            <Button variant="outline" size="sm" icon={<RotateCcw size={14} />} onClick={resetFilter} className="text-xs">
              Reset
            </Button>
            <Button variant="primary" size="sm" onClick={() => applyFilter()} className="text-xs font-bold">
              Terapkan
            </Button>
          </div>
        }
      >
        <form onSubmit={applyFilter} className="space-y-4 text-xs">
          <Controller
            control={control}
            name="semester"
            render={({ field }) => (
              <AsyncSelect
                label="Semester"
                placeholder="Semua semester..."
                loadOptions={loadSemesterOptions}
                value={field.value}
                onChange={(opt: { value?: number | string; label?: string } | null) =>
                  field.onChange(opt?.value ? { value: Number(opt.value), label: String(opt.label ?? '') } : null)
                }
                isClearable
                defaultOptions
              />
            )}
          />
          <Input label="Mata Kuliah" placeholder="Cari nama atau kode mata kuliah..." error={errors.search?.message} {...register('search')} />
          <Input label="Kurikulum" placeholder="Cari kode atau nama kurikulum..." error={errors.kurikulum?.message} {...register('kurikulum')} />
          <Input label="Dosen Koordinator / Pengembang" placeholder="Cari nama dosen..." error={errors.dosen?.message} {...register('dosen')} />
          <Controller
            control={control}
            name="status_rps"
            render={({ field }) => (
              <Select label="Status" options={STATUS_RPS_OPTIONS} value={field.value} onChange={field.onChange} error={errors.status_rps?.message} />
            )}
          />
          <div className="grid grid-cols-2 gap-4">
            <Controller
              control={control}
              name="sort_by"
              render={({ field }) => (
                <Select label="Urutkan Berdasarkan" options={SORT_BY_OPTIONS} value={field.value} onChange={field.onChange} error={errors.sort_by?.message} />
              )}
            />
            <Controller
              control={control}
              name="sort_order"
              render={({ field }) => (
                <Select label="Arah Urutan" options={SORT_ORDER_OPTIONS} value={field.value} onChange={field.onChange} error={errors.sort_order?.message} />
              )}
            />
          </div>
        </form>
      </Drawer>
    </div>
  );
}
