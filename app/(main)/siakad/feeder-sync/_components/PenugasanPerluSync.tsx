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
import { DataTable, type ColumnDef } from '@/components/ui/DataTable';
import { Drawer } from '@/components/ui/Drawer';
import { Input } from '@/components/ui/Input';
import { getApiErrorMessage } from '@/lib/utils';
import { feederService, type SyncProgress, type PenugasanPerluSync as Penugasan } from '@/services/feeder.service';
import type { PaginationMeta } from '@/types/api.types';
import { FEEDER_MANAGE_PERMISSION, PENUGASAN_ALASAN, HOMEBASE, KESIAPAN } from '@/lib/siakad/feeder-sync';
import { useAuth } from '@/hooks/useAuth';
import { duaBaris, HasilSync, KonfirmasiSync, muatProdi } from './SyncBersama';

const BATAS = 50;

const columns: ColumnDef<Penugasan>[] = [
  { key: 'nama_dosen', label: 'DOSEN', render: (r) => duaBaris(r.nama_dosen, `NIDN ${r.nidn || '-'}`) },
  { key: 'program_studi', label: 'PRODI', render: (r) => duaBaris(r.program_studi || '-', r.is_homebase ? 'Homebase' : 'Bukan homebase') },
  { key: 'nomor_surat_tugas', label: 'SURAT TUGAS', render: (r) => duaBaris(r.nomor_surat_tugas || '-', `Tgl ${r.tanggal_surat_tugas || '-'} · TMT ${r.tmt_surat_tugas || '-'}`) },
  { key: 'alasan', label: 'STATUS', render: (r) => <Badge variant={r.halangan ? 'rose' : r.alasan === 'Baru' ? 'blue' : 'amber'}>{r.alasan}</Badge> },
  {
    key: 'perubahan',
    label: 'PERUBAHAN',
    render: (r) => (
      <div className="flex flex-col items-start gap-2">
        {r.perubahan.map((p) => (
          <div key={p.field} className="text-2xs text-slate-600">
            {p.field}: <span className="text-slate-400">{p.lokal || '-'}</span> → <span className="font-semibold">{p.feeder || '-'}</span>
          </div>
        ))}
        {r.halangan && <div className="text-2xs text-rose-600">{r.halangan}</div>}
      </div>
    ),
  },
];

const skema = z.object({
  surat_dari: z.string().optional(),
  surat_sampai: z.string().optional(),
  tmt_dari: z.string().optional(),
  tmt_sampai: z.string().optional(),
  search: z.string().trim().max(100, 'Pencarian maksimal 100 karakter.'),
  tahun: z.number().optional(),
  batch: z.number().optional(),
  program_studi_id: z.number().optional(),
  homebase: z.string().optional(),
  alasan: z.string().optional(),
  kesiapan: z.string().optional(),
})
  .refine((f) => !f.surat_dari || !f.surat_sampai || f.surat_dari <= f.surat_sampai, { path: ['surat_sampai'], message: 'Tanggal akhir tidak boleh sebelum tanggal awal.' })
  .refine((f) => !f.tmt_dari || !f.tmt_sampai || f.tmt_dari <= f.tmt_sampai, { path: ['tmt_sampai'], message: 'Tanggal akhir tidak boleh sebelum tanggal awal.' });

type FilterData = z.infer<typeof skema>;

const KOSONG: FilterData = { search: '' };

export function PenugasanPerluSync() {
  const [rows, setRows] = useState<Penugasan[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>();
  const [page, setPage] = useState(1);
  const [tahun, setTahun] = useState<number>();
  const [tahunList, setTahunList] = useState<number[]>([]);
  const [batchTotal, setBatchTotal] = useState(1);
  const [filter, setFilter] = useState<FilterData>(KOSONG);
  const [showFilter, setShowFilter] = useState(false);
  const form = useForm<FilterData>({ resolver: zodResolver(skema), defaultValues: KOSONG });
  const muatPrasyarat = useCallback(() => feederService.getSyncPrerequisites('penugasan', tahun), [tahun]);
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [progres, setProgres] = useState('');
  const [hasil, setHasil] = useState<SyncProgress['result']>();
  const [konfirmasi, setKonfirmasi] = useState(false);
  const bolehSync = useAuth().hasPermission(FEEDER_MANAGE_PERMISSION);

  const load = useCallback(async () => {
    try {
      const res = await feederService.getPenugasanPerluSync({ ...filter, search: filter.search || undefined, page, per_page: BATAS });
      const m = res.meta;
      setTahun(m.tahun);
      setTahunList(m.tahun_list);
      setBatchTotal(m.batch_total ?? 1);
      setRows(res.data || []);
      setMeta({ ...m, from: m.from ?? 0, to: m.to ?? 0 });
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat penugasan dari Feeder.'));
    } finally {
      setLoading(false);
    }
  }, [page, filter]);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  const applyFilter = (next: FilterData) => {
    setFilter({ ...next });
    setPage(1);
    setSelected([]);
    setLoading(true);
    setShowFilter(false);
  };

  // Baris yang tertahan tidak ikut dikirim, walau dicentang.
  const ids = rows.filter((r) => !r.halangan && (!selected.length || selected.includes(r.id))).map((r) => r.id);

  const sync = async () => {
    if (!tahun) return;
    setSyncing(true);
    try {
      const res = await feederService.syncPenugasan(tahun, ids);
      const akhir = await feederService.tungguSync(res.data!.progress_id, (p) => setProgres(p.message));
      setHasil(akhir.result);
      const berhasil = akhir.result?.berhasil ?? 0;
      const pesan = `${berhasil} penugasan tersinkron, ${akhir.result?.gagal ?? 0} perlu diperiksa.`;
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-600">{tahun ? `Tahun ajaran ${tahun}/${tahun + 1}` : ''}</p>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" icon={<Filter size={16} />} onClick={() => setShowFilter(true)}>
            Filter
          </Button>
          {bolehSync && (
            <Button icon={<Send size={16} />} loading={syncing} disabled={loading || !ids.length} onClick={() => setKonfirmasi(true)}>
              {selected.length ? `Sync ${ids.length} terpilih` : `Sync ${ids.length} data`}
            </Button>
          )}
        </div>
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
        nama="penugasan"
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
        emptyMessage="Penugasan sudah sama dengan Feeder."
      />
      <p className="text-2xs text-slate-500">Maksimal {BATAS} penugasan per proses.</p>
      <Drawer isOpen={showFilter} onClose={() => setShowFilter(false)} title="Filter Penugasan">
        <form className="space-y-4" onSubmit={form.handleSubmit(applyFilter)}>
          <Controller
            control={form.control}
            name="tahun"
            render={({ field }) => (
              <AsyncSelect
                label="Tahun Ajaran"
                isClearable
                defaultOptions={tahunList.map((t) => ({ value: t, label: `${t}/${t + 1}` }))}
                loadOptions={async () => tahunList.map((t) => ({ value: t, label: `${t}/${t + 1}` }))}
                value={field.value ?? null}
                onChange={(v) => field.onChange(v?.value ?? v ?? undefined)}
              />
            )}
          />
          {batchTotal > 1 && (
            <Controller
              control={form.control}
              name="batch"
              render={({ field }) => (
                <AsyncSelect
                  label="Bagian data Feeder (per 500)"
                  isClearable
                  defaultOptions={Array.from({ length: batchTotal }, (_, i) => ({ value: i + 1, label: `${i + 1} dari ${batchTotal}` }))}
                  loadOptions={async () => Array.from({ length: batchTotal }, (_, i) => ({ value: i + 1, label: `${i + 1} dari ${batchTotal}` }))}
                  value={field.value ?? null}
                  onChange={(v) => field.onChange(v?.value ?? v ?? undefined)}
                />
              )}
            />
          )}
          <Input label="Nama, NIDN, nomor surat, atau catatan" error={form.formState.errors.search?.message} {...form.register('search')} />
          <Controller
            control={form.control}
            name="program_studi_id"
            render={({ field }) => (
              <AsyncSelect label="Program Studi" isClearable defaultOptions loadOptions={muatProdi} value={field.value ?? null} onChange={(v) => field.onChange(v?.value ?? v ?? undefined)} />
            )}
          />
          <Controller
            control={form.control}
            name="homebase"
            render={({ field }) => (
              <AsyncSelect
                label="Homebase"
                isClearable
                defaultOptions={HOMEBASE}
                loadOptions={async () => HOMEBASE}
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
                label="Status"
                isClearable
                defaultOptions={PENUGASAN_ALASAN}
                loadOptions={async () => PENUGASAN_ALASAN}
                value={field.value ?? null}
                onChange={(v) => field.onChange(v?.value ?? v ?? undefined)}
              />
            )}
          />
          <Controller
            control={form.control}
            name="kesiapan"
            render={({ field }) => (
              <AsyncSelect
                label="Kesiapan"
                isClearable
                defaultOptions={KESIAPAN}
                loadOptions={async () => KESIAPAN}
                value={field.value ?? null}
                onChange={(v) => field.onChange(v?.value ?? v ?? undefined)}
              />
            )}
          />
          <Input type="date" label="Tanggal surat dari" {...form.register('surat_dari')} />
          <Input type="date" label="Tanggal surat sampai" error={form.formState.errors.surat_sampai?.message} {...form.register('surat_sampai')} />
          <Input type="date" label="TMT dari" {...form.register('tmt_dari')} />
          <Input type="date" label="TMT sampai" error={form.formState.errors.tmt_sampai?.message} {...form.register('tmt_sampai')} />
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
