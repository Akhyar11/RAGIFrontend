'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, Filter, Inbox, MessagesSquare, RotateCcw } from 'lucide-react';
import toast from 'react-hot-toast';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Drawer } from '@/components/ui/Drawer';
import { Input } from '@/components/ui/Input';
import { Pagination } from '@/components/ui/Pagination';
import { Select, type SelectOption } from '@/components/ui/Select';
import { RuangChat } from '@/components/helpdesk/RuangChat';
import { useRealtimeChat } from '@/components/helpdesk/useRealtimeChat';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';
import { helpdeskService, SALURAN_PETUGAS, type PercakapanRingkas, type RingkasanChat } from '@/services/helpdesk.service';

const STATUS: SelectOption[] = [
  { value: '', label: 'Semua percakapan' },
  { value: 'belum_dibaca', label: 'Belum dibaca' },
];
const URUTAN: SelectOption[] = [
  { value: 'desc', label: 'Terbaru' },
  { value: 'asc', label: 'Terlama' },
];
const skema = z.object({
  search: z.string().max(150, 'Maksimal 150 karakter'),
  status: z.enum(['', 'belum_dibaca']),
  sort_order: z.enum(['asc', 'desc']),
});
type FilterForm = z.infer<typeof skema>;
const AWAL: FilterForm = { search: '', status: '', sort_order: 'desc' };

const inisial = (nama?: string | null) => (nama || '?').trim().split(/\s+/).slice(0, 2).map((k) => k[0]).join('').toUpperCase();

/** Jam bila hari ini, selain itu tanggal singkat. */
const waktuSingkat = (iso: string | null) => {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toDateString() === new Date().toDateString()
    ? d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
};

function Avatar({ nama }: { nama?: string | null }) {
  return (
    <span className="h-10 w-10 shrink-0 rounded-full bg-[var(--module-primary)] text-white text-xs font-bold flex items-center justify-center">
      {inisial(nama)}
    </span>
  );
}

export default function PusatPengaduanPage() {
  return (
    <Suspense fallback={null}>
      <PusatPengaduan />
    </Suspense>
  );
}

function PusatPengaduan() {
  const router = useRouter();
  // Percakapan terpilih disimpan di URL agar notifikasi bisa langsung membukanya.
  const aktifId = Number(useSearchParams().get('percakapan')) || null;
  const setAktifId = (id: number | null) => router.replace(id ? `/admin/helpdesk?percakapan=${id}` : '/admin/helpdesk');
  const { hasPermission, isSuperAdmin } = useAuth();
  const bolehBalas = isSuperAdmin || hasPermission('iam.helpdesk.manage');
  const [rows, setRows] = useState<PercakapanRingkas[]>([]);
  const [lastPage, setLastPage] = useState(1);
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<FilterForm>(AWAL);
  const [aturan, setAturan] = useState<RingkasanChat | null>(null);
  const [drawer, setDrawer] = useState(false);
  const { control, register, handleSubmit, reset, formState: { errors } } = useForm<FilterForm>({
    resolver: zodResolver(skema),
    defaultValues: AWAL,
  });

  useEffect(() => {
    helpdeskService.getRingkasan().then((res) => setAturan(res.data ?? null)).catch(() => undefined);
  }, []);

  const muatDaftar = useCallback(() => {
    helpdeskService
      .getDaftarPercakapan({ page, search: filter.search || undefined, status: filter.status || undefined, sort_order: filter.sort_order })
      .then((res) => {
        setRows(res.data ?? []);
        setLastPage(res.meta?.last_page ?? 1);
      })
      .catch(() => toast.error('Gagal memuat percakapan', { id: 'helpdesk' }));
  }, [page, filter]);

  useEffect(() => {
    muatDaftar();
  }, [muatDaftar, aktifId]);
  useRealtimeChat(SALURAN_PETUGAS, muatDaftar);

  const muat = useCallback(() => helpdeskService.getPercakapan(aktifId as number), [aktifId]);
  const balas = useCallback((isi: string, file: File | null) => helpdeskService.balas(aktifId as number, isi, file), [aktifId]);
  const aktif = rows.find((r) => r.id === aktifId);

  const terapkan = handleSubmit((nilai) => {
    setFilter(nilai);
    setPage(1);
    setDrawer(false);
  });

  return (
    <div className="space-y-4">
      <PageHeader
        title="Pusat Pengaduan"
        description={aturan ? `Pesan dari pengguna. Balasan tampil sebagai ${aturan.label_balasan}.` : 'Pesan dari pengguna.'}
        breadcrumbs={[{ label: 'Portal SSO', href: '/dashboard' }, { label: 'Pusat Pengaduan' }]}
        action={
          <Button variant="outline" size="sm" icon={<Filter size={16} />} onClick={() => { reset(filter); setDrawer(true); }}>
            Filter
          </Button>
        }
      />

      <Card className="overflow-hidden flex h-[calc(100vh-240px)] min-h-[480px]">
        <aside className={cn('w-full lg:w-[340px] shrink-0 flex-col border-r border-slate-200', aktifId ? 'hidden lg:flex' : 'flex')}>
          <div className="flex gap-2 p-3 border-b border-slate-200">
            {STATUS.map((s) => (
              <button
                key={s.value}
                type="button"
                onClick={() => {
                  setFilter((f) => ({ ...f, status: s.value as FilterForm['status'] }));
                  setPage(1);
                }}
                className={cn(
                  'px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition',
                  filter.status === s.value ? 'bg-[var(--module-primary)] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200',
                )}
              >
                {s.value ? s.label : 'Semua'}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto">
            {rows.length === 0 && (
              <div className="flex flex-col items-center gap-2 py-12 text-slate-400">
                <Inbox size={28} />
                <p className="text-xs">Belum ada percakapan.</p>
              </div>
            )}
            {rows.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setAktifId(r.id)}
                className={cn(
                  'w-full flex items-center gap-3 px-3 py-3 text-left border-b border-slate-100 border-l-4 cursor-pointer transition hover:bg-slate-50',
                  r.id === aktifId ? 'border-l-[var(--module-primary)] bg-slate-100' : 'border-l-transparent',
                )}
              >
                <Avatar nama={r.pengguna.nama} />
                <span className="flex-1 min-w-0">
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900 truncate">{r.pengguna.nama}</span>
                    <span className="text-2xs text-slate-400 shrink-0">{waktuSingkat(r.pesan_terakhir_at)}</span>
                  </span>
                  <span className="flex items-center justify-between gap-2 mt-0.5">
                    <span className={cn('text-xs truncate', r.belum_dibaca > 0 ? 'text-slate-900 font-semibold' : 'text-slate-500')}>{r.cuplikan}</span>
                    {r.belum_dibaca > 0 && (
                      <span className="shrink-0 min-w-5 h-5 px-1.5 rounded-full bg-rose-600 text-white text-2xs font-bold flex items-center justify-center">
                        {r.belum_dibaca}
                      </span>
                    )}
                  </span>
                </span>
              </button>
            ))}
          </div>
          {lastPage > 1 && <Pagination currentPage={page} totalPages={lastPage} onPageChange={setPage} />}
        </aside>

        <section className={cn('flex-1 min-w-0 flex-col', aktifId ? 'flex' : 'hidden lg:flex')}>
          {aktifId ? (
            <>
              <div className="flex items-center gap-3 px-4 py-2.5 border-b border-slate-200">
                <Button variant="ghost" size="sm" className="lg:hidden!" aria-label="Kembali" icon={<ArrowLeft size={16} />} onClick={() => setAktifId(null)} />
                <Avatar nama={aktif?.pengguna.nama} />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 truncate">{aktif?.pengguna.nama}</p>
                  <p className="text-2xs text-slate-500 truncate">
                    {aktif?.pengguna.username} • {aktif?.pengguna.email}
                  </p>
                </div>
              </div>
              <div className="flex-1 min-h-0">
                <RuangChat key={aktifId} muat={muat} kirim={bolehBalas ? balas : undefined} sisiPetugas saluran={SALURAN_PETUGAS} aturan={aturan} pesanKosong="Belum ada pesan." />
              </div>
            </>
          ) : (
            <div className="m-auto flex flex-col items-center gap-3 text-center px-6">
              <span className="h-16 w-16 rounded-full bg-slate-100 text-[var(--module-primary)] flex items-center justify-center">
                <MessagesSquare size={30} />
              </span>
              <p className="text-sm font-bold text-slate-800">Pilih percakapan</p>
              <p className="text-xs text-slate-500">Pesan dan lampiran dari pengguna akan tampil di sini.</p>
            </div>
          )}
        </section>
      </Card>

      <Drawer
        isOpen={drawer}
        onClose={() => setDrawer(false)}
        title="Filter Percakapan"
        footer={
          <div className="flex justify-between gap-3 w-full">
            <Button variant="outline" size="sm" icon={<RotateCcw size={14} />} onClick={() => { reset(AWAL); setFilter(AWAL); setPage(1); setDrawer(false); }}>
              Reset
            </Button>
            <Button variant="primary" size="sm" onClick={() => terapkan()}>
              Terapkan
            </Button>
          </div>
        }
      >
        <form onSubmit={terapkan} className="space-y-4">
          <Input label="Pengguna" placeholder="Cari nama pengguna atau email..." error={errors.search?.message} {...register('search')} />
          <Controller control={control} name="status" render={({ field }) => <Select label="Status" options={STATUS} value={field.value} onChange={field.onChange} />} />
          <Controller control={control} name="sort_order" render={({ field }) => <Select label="Urutan" options={URUTAN} value={field.value} onChange={field.onChange} />} />
        </form>
      </Drawer>
    </div>
  );
}
