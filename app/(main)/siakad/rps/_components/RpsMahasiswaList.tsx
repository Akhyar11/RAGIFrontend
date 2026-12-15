'use client';

import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useRouter } from 'next/navigation';
import { BookOpen, Eye, Filter, RotateCcw } from 'lucide-react';
import toast from 'react-hot-toast';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select, type SelectOption } from '@/components/ui/Select';
import { Drawer } from '@/components/ui/Drawer';
import { DataTable, type ColumnDef } from '@/components/ui/DataTable';
import { DropdownMenu } from '@/components/ui/DropdownMenu';
import { siakadService } from '@/services/siakad.service';
import { formatTahunAkademikLabel } from '@/lib/obe-settings';

interface RpsMahasiswaRow {
  tahun_akademik_id: number;
  tahun_akademik: { id: number; kode?: string; nama?: string };
  semester_anjuran?: number | null;
  mata_kuliah: { id: number; kode_mk: string; nama: string; total_sks: number };
  program_studi_nama?: string | null;
  dosen?: string[];
}

// Himpunan nilai tetap bawaan domain endpoint (bukan data entitas master).
const SORT_BY_OPTIONS: SelectOption[] = [
  { value: 'nama', label: 'Nama Mata Kuliah' },
  { value: 'kode', label: 'Kode Mata Kuliah' },
];
const SORT_ORDER_OPTIONS: SelectOption[] = [
  { value: 'desc', label: 'Terbaru / Z-A' },
  { value: 'asc', label: 'Terlama / A-Z' },
];

const filterSchema = z.object({
  search: z.string().max(150, 'Maksimal 150 karakter'),
  dosen: z.string().max(150, 'Maksimal 150 karakter'),
  sort_by: z.enum(['nama', 'kode'], { message: 'Kolom urut tidak valid' }),
  sort_order: z.enum(['asc', 'desc'], { message: 'Arah urutan tidak valid' }),
});
type FilterForm = z.infer<typeof filterSchema>;

const DEFAULT_FILTER: FilterForm = { search: '', dosen: '', sort_by: 'nama', sort_order: 'asc' };

/** Mata kuliah pada KRS semester aktif beserta akses baca RPS-nya. */
export function RpsMahasiswaList() {
  const router = useRouter();
  const [rows, setRows] = useState<RpsMahasiswaRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);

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
        per_page: 100,
        search: filter.search || undefined,
        dosen: filter.dosen || undefined,
        sort_by: filter.sort_by,
        sort_order: filter.sort_order,
      })
      .then((res) => {
        if (!active) return;
        setRows(Array.isArray(res?.data) ? res.data : []);
      })
      .catch(() => active && toast.error('Gagal memuat daftar RPS'))
      .finally(() => active && setIsLoading(false));
    return () => {
      active = false;
    };
  }, [filter]);

  const openDrawer = () => {
    reset(filter);
    setDrawerOpen(true);
  };

  const applyFilter = handleSubmit((values) => {
    setFilter(values);
    setDrawerOpen(false);
  });

  const resetFilter = () => {
    reset(DEFAULT_FILTER);
    setFilter(DEFAULT_FILTER);
    setDrawerOpen(false);
  };

  const columns: ColumnDef<RpsMahasiswaRow>[] = [
    {
      key: 'mata_kuliah',
      label: 'Mata Kuliah',
      render: (row) => (
        <span className="font-bold text-slate-900 text-xs tracking-tight uppercase block font-mono">
          {row.mata_kuliah.kode_mk || '-'} - {row.mata_kuliah.nama || 'Tanpa Nama Mata Kuliah'}
        </span>
      ),
    },
    {
      key: 'semester',
      label: 'Semester',
      align: 'center',
      render: (row) => <span className="text-xs font-semibold text-slate-800">{row.semester_anjuran ?? '-'}</span>,
    },
    {
      key: 'sks',
      label: 'SKS',
      align: 'center',
      render: (row) => <span className="text-xs font-semibold text-slate-800">{row.mata_kuliah.total_sks ?? 0}</span>,
    },
    {
      key: 'dosen',
      label: 'Dosen',
      render: (row) =>
        row.dosen?.length ? (
          <div className="flex flex-col items-start gap-1.5">
            {row.dosen.map((nama, i) => (
              <span
                key={nama}
                className={`inline-block px-3 py-0.5 rounded-full text-xs font-semibold shadow-2xs text-white ${i === 0 ? 'bg-sky-500' : 'bg-slate-800'}`}
              >
                {nama}
              </span>
            ))}
          </div>
        ) : (
          <span className="text-slate-400 italic text-2xs">Belum ditentukan</span>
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
              onClick: () => router.push(`/siakad/rps/mata-kuliah/${row.mata_kuliah.id}`),
            },
          ]}
        />
      ),
    },
  ];

  const tahunAktif = rows[0] ? formatTahunAkademikLabel(rows[0].tahun_akademik) : null;
  const namaProdi = rows[0]?.program_studi_nama || 'Program Studi';

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Rencana Pembelajaran Semester"
        description="RPS mata kuliah yang Anda ambil di KRS semester aktif."
        breadcrumbs={[{ label: 'SIAKAD', href: '/siakad' }, { label: 'RPS' }]}
        action={
          <Button variant="outline" size="sm" icon={<Filter size={16} />} onClick={openDrawer}>
            Filter
          </Button>
        }
      />

      {tahunAktif && (
        <div className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-2xs flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-primary-50 text-primary-600">
            <BookOpen size={20} />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold text-slate-800">Semester Aktif:</span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-primary-100 text-primary-800 border border-primary-200">
                {tahunAktif}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">Menampilkan mata kuliah sesuai KRS yang Anda ambil.</p>
          </div>
        </div>
      )}

      <section className="bg-white border border-slate-200/90 rounded-xl shadow-2xs overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 border-t-2 border-t-[var(--module-primary)]">
          <h2 className="text-sm font-bold text-slate-800">{namaProdi}</h2>
          <span className="text-2xs font-semibold text-slate-500">{rows.length} mata kuliah</span>
        </div>
        <DataTable
          columns={columns}
          data={rows}
          isLoading={isLoading}
          keyExtractor={(row) => row.mata_kuliah.id}
          emptyMessage="Belum ada mata kuliah pada KRS semester aktif untuk filter ini."
        />
      </section>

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
          <Input label="Mata Kuliah" placeholder="Cari nama atau kode mata kuliah..." error={errors.search?.message} {...register('search')} />
          <Input label="Dosen" placeholder="Cari nama dosen..." error={errors.dosen?.message} {...register('dosen')} />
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
