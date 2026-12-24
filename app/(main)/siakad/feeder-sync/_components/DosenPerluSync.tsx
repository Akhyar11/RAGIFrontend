'use client';

import { useCallback, useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { AsyncSelect } from '@/components/ui/AsyncSelect';
import toast from 'react-hot-toast';
import { Filter, Send } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Drawer';
import { DataTable, type ColumnDef } from '@/components/ui/DataTable';
import { Input } from '@/components/ui/Input';
import { getApiErrorMessage } from '@/lib/utils';
import { feederService, type SyncProgress, type DosenPerluSync as Dosen } from '@/services/feeder.service';
import type { PaginationMeta } from '@/types/api.types';
import { FEEDER_MANAGE_PERMISSION, DOSEN_ALASAN, JENIS_KELAMIN } from '@/lib/siakad/feeder-sync';
import { useAuth } from '@/hooks/useAuth';
import { duaBaris, HasilSync, KonfirmasiSync, muatProdi } from './SyncBersama';

const BATAS = 50;

const skema = z.object({
  lahir_dari: z.string().optional(),
  lahir_sampai: z.string().optional(),
  diubah_dari: z.string().optional(),
  diubah_sampai: z.string().optional(),
  sync_dari: z.string().optional(),
  sync_sampai: z.string().optional(),
  search: z.string().trim().max(100, 'Pencarian maksimal 100 karakter.'),
  program_studi_id: z.number().optional(),
  jenis_kelamin: z.string().optional(),
  status_aktif: z.string().optional(),
  alasan: z.string().optional(),
})
  .refine((f) => !f.lahir_dari || !f.lahir_sampai || f.lahir_dari <= f.lahir_sampai, { path: ['lahir_sampai'], message: 'Tanggal akhir tidak boleh sebelum tanggal awal.' })
  .refine((f) => !f.diubah_dari || !f.diubah_sampai || f.diubah_dari <= f.diubah_sampai, { path: ['diubah_sampai'], message: 'Tanggal akhir tidak boleh sebelum tanggal awal.' })
  .refine((f) => !f.sync_dari || !f.sync_sampai || f.sync_dari <= f.sync_sampai, { path: ['sync_sampai'], message: 'Tanggal akhir tidak boleh sebelum tanggal awal.' });

type FilterData = z.infer<typeof skema>;

const KOSONG: FilterData = { search: '' };

const tanggal = (nilai: string | null) => (nilai ? new Date(nilai).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' }) : '-');

const columns: ColumnDef<Dosen>[] = [
  { key: 'nama_lengkap', label: 'DOSEN', render: (r) => duaBaris(r.nama_lengkap, `${JENIS_KELAMIN.find((j) => j.value === r.jenis_kelamin)?.label || '-'} · ${r.tanggal_lahir || '-'}`) },
  { key: 'nidn', label: 'NIDN / NUPTK', render: (r) => duaBaris(r.nidn || '-', `NUPTK ${r.nuptk || '-'} · NIP ${r.nip || '-'}`) },
  { key: 'program_studi', label: 'PRODI', render: (r) => <span className="text-xs">{r.program_studi || '-'}</span> },
  { key: 'status_aktif', label: 'STATUS DOSEN', render: (r) => <Badge variant={r.status_aktif === 'Aktif' ? 'blue' : 'amber'}>{r.status_aktif || '-'}</Badge> },
  { key: 'updated_at', label: 'DIUBAH / SYNC', render: (r) => duaBaris(tanggal(r.updated_at), `Sync: ${tanggal(r.last_synced_at)}`) },
  { key: 'alasan', label: 'STATUS', render: (r) => <Badge variant={r.alasan === 'Belum pernah sync' ? 'blue' : r.alasan === 'Data berubah' ? 'amber' : 'rose'}>{r.alasan}</Badge> },
  {
    key: 'perubahan',
    label: 'PERUBAHAN',
    render: (r) => (
      <div className="flex flex-col items-start gap-2">
        {r.perubahan.map((p) => (
          <div key={p.field} className="text-2xs text-slate-600">
            {p.field}: <span className="font-semibold">{p.lokal || '-'}</span> · Feeder: {p.feeder || '-'}
          </div>
        ))}
        {r.pesan && <div className="text-2xs text-rose-600">{r.pesan}</div>}
      </div>
    ),
  },
];

export function DosenPerluSync() {
  const [rows, setRows] = useState<Dosen[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>();
  const [page, setPage] = useState(1);
  const [showFilter, setShowFilter] = useState(false);
  const [filter, setFilter] = useState<FilterData>(KOSONG);
  const [statusList, setStatusList] = useState<string[]>([]);
  const form = useForm<FilterData>({ resolver: zodResolver(skema), defaultValues: KOSONG });
  const muatPrasyarat = useCallback(() => feederService.getSyncPrerequisites('dosen'), []);
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [progres, setProgres] = useState('');
  const [hasil, setHasil] = useState<SyncProgress['result']>();
  const [konfirmasi, setKonfirmasi] = useState(false);
  const bolehSync = useAuth().hasPermission(FEEDER_MANAGE_PERMISSION);

  const load = useCallback(async () => {
    try {
      const res = await feederService.getDosenPerluSync({ page, per_page: BATAS, ...filter, search: filter.search || undefined });
      const m = res.meta;
      setStatusList(m.status_list);
      setRows(res.data || []);
      setMeta({ ...m, from: m.from ?? 0, to: m.to ?? 0 });
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat daftar dosen.'));
    } finally {
      setLoading(false);
    }
  }, [page, filter]);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  const applyFilter = (next: FilterData) => {
    setLoading(true);
    setFilter({ ...next });
    setPage(1);
    setSelected([]);
    setShowFilter(false);
  };

  const ids = selected.length ? selected.map(Number) : rows.map((r) => r.id);

  const sync = async () => {
    setSyncing(true);
    try {
      const res = await feederService.syncDosen(ids);
      const akhir = await feederService.tungguSync(res.data!.progress_id, (p) => setProgres(p.message));
      setHasil(akhir.result);
      const berhasil = akhir.result?.berhasil ?? 0;
      const pesan = `${berhasil} dosen tersinkron, ${akhir.result?.gagal ?? 0} perlu diperiksa.`;
      if (berhasil === 0 && (akhir.result?.gagal ?? 0) > 0) toast.error(pesan);
      else toast.success(pesan);
      setSelected([]);
      await load();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Sinkronisasi gagal.'));
    } finally {
      setSyncing(false);
      setProgres('');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button variant="outline" icon={<Filter size={16} />} onClick={() => setShowFilter(true)}>
          Filter
        </Button>
        {bolehSync && (
          <Button icon={<Send size={16} />} loading={syncing} disabled={loading || !ids.length} onClick={() => setKonfirmasi(true)}>
            {selected.length ? `Sync ${selected.length} terpilih` : `Sync ${rows.length} data`}
          </Button>
        )}
      </div>
      {progres && (
        <p role="status" className="text-xs text-slate-600">
          {progres}
        </p>
      )}
      <HasilSync hasil={hasil} />
      <KonfirmasiSync
        isOpen={konfirmasi}
        jumlah={ids.length}
        nama="dosen"
        muatPrasyarat={muatPrasyarat}
        onClose={() => setKonfirmasi(false)}
        onConfirm={() => {
          setKonfirmasi(false);
          void sync();
        }}
      />
      <DataTable
        columns={columns}
        data={rows}
        isLoading={loading}
        meta={meta}
        limitOptions={[BATAS]}
        onPageChange={(p) => {
          setLoading(true);
          setPage(p);
          setSelected([]);
        }}
        selectable
        selectedKeys={selected}
        onSelectionChange={setSelected}
        emptyMessage="Tidak ada perubahan sejak sync terakhir."
      />
      <p className="text-2xs text-slate-500">Maksimal {BATAS} dosen per proses.</p>
      <Drawer isOpen={showFilter} onClose={() => setShowFilter(false)} title="Filter Dosen">
        <form className="space-y-4" onSubmit={form.handleSubmit(applyFilter)}>
          <Input label="Nama, NIDN, NUPTK, NIP, atau catatan" error={form.formState.errors.search?.message} {...form.register('search')} />
          <Controller
            control={form.control}
            name="program_studi_id"
            render={({ field }) => (
              <AsyncSelect label="Program Studi" isClearable defaultOptions loadOptions={muatProdi} value={field.value ?? null} onChange={(v) => field.onChange(v?.value ?? v ?? undefined)} />
            )}
          />
          <Controller
            control={form.control}
            name="jenis_kelamin"
            render={({ field }) => (
              <AsyncSelect
                label="Jenis Kelamin"
                isClearable
                defaultOptions={JENIS_KELAMIN}
                loadOptions={async () => JENIS_KELAMIN}
                value={field.value ?? null}
                onChange={(v) => field.onChange(v?.value ?? v ?? undefined)}
              />
            )}
          />
          <Controller
            control={form.control}
            name="status_aktif"
            render={({ field }) => (
              <AsyncSelect
                label="Status Dosen"
                isClearable
                defaultOptions={statusList.map((v) => ({ value: v, label: v }))}
                loadOptions={async () => statusList.map((v) => ({ value: v, label: v }))}
                value={field.value ?? null}
                onChange={(v) => field.onChange(v?.value ?? v ?? undefined)}
              />
            )}
          />
          <Controller
            control={form.control}
            name="alasan"
            render={({ field }) => (
              <AsyncSelect
                label="Status Sync"
                isClearable
                defaultOptions={DOSEN_ALASAN}
                loadOptions={async () => DOSEN_ALASAN}
                value={field.value ?? null}
                onChange={(v) => field.onChange(v?.value ?? v ?? undefined)}
              />
            )}
          />
          <Input type="date" label="Tanggal lahir dari" {...form.register('lahir_dari')} />
          <Input type="date" label="Tanggal lahir sampai" error={form.formState.errors.lahir_sampai?.message} {...form.register('lahir_sampai')} />
          <Input type="date" label="Diubah dari" {...form.register('diubah_dari')} />
          <Input type="date" label="Diubah sampai" error={form.formState.errors.diubah_sampai?.message} {...form.register('diubah_sampai')} />
          <Input type="date" label="Sync terakhir dari" {...form.register('sync_dari')} />
          <Input type="date" label="Sync terakhir sampai" error={form.formState.errors.sync_sampai?.message} {...form.register('sync_sampai')} />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                form.reset(KOSONG);
                applyFilter(KOSONG);
              }}
            >
              Reset
            </Button>
            <Button type="submit">Terapkan</Button>
          </div>
        </form>
      </Drawer>
    </div>
  );
}
