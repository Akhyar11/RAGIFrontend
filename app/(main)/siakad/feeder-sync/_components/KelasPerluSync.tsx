'use client';

import { useCallback, useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { Download, Filter, Send } from 'lucide-react';
import { AsyncSelect } from '@/components/ui/AsyncSelect';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { DataTable, type ColumnDef } from '@/components/ui/DataTable';
import { Drawer } from '@/components/ui/Drawer';
import { Input } from '@/components/ui/Input';
import { useAuth } from '@/hooks/useAuth';
import { getApiErrorMessage } from '@/lib/utils';
import { FEEDER_MANAGE_PERMISSION, KELAS_ALASAN, KESIAPAN } from '@/lib/siakad/feeder-sync';
import { feederService, type KelasPerluSync as Kelas, type SyncProgress } from '@/services/feeder.service';
import type { PaginationMeta } from '@/types/api.types';
import { duaBaris, HasilSync, KonfirmasiSync, muatProdi } from './SyncBersama';

const BATAS = 50;

type Mode = 'kirim' | 'tarik';

const tgl = (v: string | null) => (v ? new Date(v).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : '-');

const columns: ColumnDef<Kelas>[] = [
  { key: 'nama_kelas', label: 'KELAS', render: (r) => duaBaris(r.nama_kelas, r.kode_kelas) },
  { key: 'mata_kuliah', label: 'MATA KULIAH', render: (r) => duaBaris(r.mata_kuliah || '-', r.kode_mk || '-') },
  { key: 'program_studi', label: 'PRODI', render: (r) => <span className="text-xs">{r.program_studi || '-'}</span> },
  { key: 'nama_feeder', label: 'NAMA DI FEEDER', render: (r) => <span className="text-xs font-semibold">{r.nama_feeder || '-'}</span> },
  { key: 'kapasitas', label: 'KAPASITAS', render: (r) => <span className="text-xs">{r.kapasitas}</span> },
  { key: 'updated_at', label: 'DIUBAH / SYNC', render: (r) => duaBaris(tgl(r.updated_at), `Sync ${tgl(r.last_synced_at)}`) },
  { key: 'alasan', label: 'STATUS', render: (r) => <Badge variant={r.alasan === 'gagal' ? 'rose' : r.alasan === 'baru' ? 'blue' : 'amber'}>{KELAS_ALASAN.find((a) => a.value === r.alasan)?.label}</Badge> },
  { key: 'halangan', label: 'CATATAN', render: (r) => <span className="text-2xs text-rose-600">{r.halangan || r.pesan || '-'}</span> },
];

const angka = z.string().regex(/^\d*$/, 'Isi dengan angka.').optional();

const skema = z
  .object({
    semester: z.string().optional(),
    search: z.string().trim().max(100, 'Pencarian maksimal 100 karakter.'),
    program_studi_id: z.number().optional(),
    alasan: z.string().optional(),
    kesiapan: z.string().optional(),
    kapasitas_dari: angka,
    kapasitas_sampai: angka,
    diubah_dari: z.string().optional(),
    diubah_sampai: z.string().optional(),
    sync_dari: z.string().optional(),
    sync_sampai: z.string().optional(),
  })
  .refine((f) => !f.kapasitas_dari || !f.kapasitas_sampai || Number(f.kapasitas_dari) <= Number(f.kapasitas_sampai), { path: ['kapasitas_sampai'], message: 'Batas atas tidak boleh lebih kecil.' })
  .refine((f) => !f.diubah_dari || !f.diubah_sampai || f.diubah_dari <= f.diubah_sampai, { path: ['diubah_sampai'], message: 'Tanggal akhir tidak boleh sebelum tanggal awal.' })
  .refine((f) => !f.sync_dari || !f.sync_sampai || f.sync_dari <= f.sync_sampai, { path: ['sync_sampai'], message: 'Tanggal akhir tidak boleh sebelum tanggal awal.' });

type FilterData = z.infer<typeof skema>;

const KOSONG: FilterData = { search: '' };

export function KelasPerluSync() {
  const [rows, setRows] = useState<Kelas[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>();
  const [page, setPage] = useState(1);
  const [semester, setSemester] = useState<string>();
  const [semesterList, setSemesterList] = useState<{ value: string; label: string }[]>([]);
  const [filter, setFilter] = useState<FilterData>(KOSONG);
  const [showFilter, setShowFilter] = useState(false);
  const form = useForm<FilterData>({ resolver: zodResolver(skema), defaultValues: KOSONG });
  const [konfirmasi, setKonfirmasi] = useState<Mode | null>(null);
  const muatPrasyarat = useCallback(() => feederService.getSyncPrerequisites('kelas', undefined, semester, konfirmasi ?? 'kirim'), [semester, konfirmasi]);
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [jalan, setJalan] = useState<Mode | null>(null);
  const syncing = jalan !== null;
  const [progres, setProgres] = useState('');
  const [hasil, setHasil] = useState<SyncProgress['result']>();
  const bolehSync = useAuth().hasPermission(FEEDER_MANAGE_PERMISSION);

  const load = useCallback(async () => {
    try {
      const res = await feederService.getKelasPerluSync({
        ...filter,
        search: filter.search || undefined,
        kapasitas_dari: filter.kapasitas_dari || undefined,
        kapasitas_sampai: filter.kapasitas_sampai || undefined,
        page,
        per_page: BATAS,
      });
      const m = res.meta;
      setSemester(m.semester);
      setSemesterList(m.semester_list);
      setRows(res.data || []);
      setMeta({ ...m, from: m.from ?? 0, to: m.to ?? 0 });
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat daftar kelas kuliah.'));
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
  const ids = rows.filter((r) => !r.halangan && (!selected.length || selected.includes(String(r.id)))).map((r) => r.id);

  const sync = async (mode: Mode) => {
    if (!semester) return;
    setJalan(mode);
    try {
      const res = await feederService.syncKelas(semester, ids, mode);
      const akhir = await feederService.tungguSync(res.data!.progress_id, (p) => setProgres(p.message));
      setHasil(akhir.result);
      const berhasil = akhir.result?.berhasil ?? 0;
      const pesan = `${berhasil} ${mode === 'tarik' ? 'ID kelas ditarik' : 'kelas terkirim'}, ${akhir.result?.gagal ?? 0} perlu diperiksa.`;
      if (berhasil === 0 && (akhir.result?.gagal ?? 0) > 0) toast.error(pesan);
      else toast.success(pesan);
      setSelected([]);
      await load();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Sinkronisasi gagal.'));
    } finally {
      setJalan(null);
      setProgres('');
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-slate-200 border-l-4 border-l-[var(--module-primary,var(--primary-600))] bg-slate-50 px-3 py-2 text-xs text-slate-700">
        <p className="font-semibold">Kelas dikirim ke PDDikti asli.</p>
        <ul className="list-disc space-y-0.5 pl-4">
          <li>Nama yang dikirim maksimal 5 karakter, diambil dari rombel kelas (misalnya &quot;25A&quot;). Kelas gabungan menjadi satu kelas Feeder per rombel. Cek kolom Nama di Feeder sebelum mengirim.</li>
          <li>Kelas yang sudah ada di Feeder dengan semester, mata kuliah, dan nama yang sama ditautkan lalu diperbarui, bukan dibuat baru.</li>
          <li>Tarik ID hanya mengambil ID kelas yang sudah ada di Feeder, tanpa mengirim apa pun.</li>
          <li>Yang dikirim hanya kelasnya. Dosen pengajar, peserta, dan nilai belum ikut.</li>
          <li>Kelas yang tertahan (alasan merah di kolom Catatan) tidak ikut dikirim sampai datanya diperbaiki.</li>
        </ul>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-600">{semesterList.find((s) => s.value === semester)?.label || ''}</p>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" icon={<Filter size={16} />} onClick={() => setShowFilter(true)}>
            Filter
          </Button>
          {bolehSync && (
            <Button variant="outline" icon={<Download size={16} />} loading={jalan === 'tarik'} disabled={loading || syncing || !ids.length} onClick={() => setKonfirmasi('tarik')}>
              Tarik ID
            </Button>
          )}
          {bolehSync && (
            <Button icon={<Send size={16} />} loading={jalan === 'kirim'} disabled={loading || syncing || !ids.length} onClick={() => setKonfirmasi('kirim')}>
              {selected.length ? `Kirim ${ids.length} terpilih` : `Kirim ${ids.length} kelas`}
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
        isOpen={konfirmasi !== null}
        jumlah={ids.length}
        nama="kelas kuliah"
        arah={konfirmasi === 'tarik' ? '(hanya mengambil ID dari Neo Feeder, tidak mengirim)' : 'ke Neo Feeder (data PDDikti akan berubah)'}
        aksi={konfirmasi === 'tarik' ? 'Tarik ID' : 'Sync'}
        muatPrasyarat={muatPrasyarat}
        onClose={() => setKonfirmasi(null)}
        onConfirm={() => {
          const mode = konfirmasi;
          setKonfirmasi(null);
          if (mode) void sync(mode);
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
        emptyMessage="Kelas kuliah sudah tersinkron."
      />
      <p className="text-2xs text-slate-500">Maksimal {BATAS} kelas per proses.</p>
      <Drawer isOpen={showFilter} onClose={() => setShowFilter(false)} title="Filter Kelas Kuliah">
        <form className="space-y-4" onSubmit={form.handleSubmit(applyFilter)}>
          <Controller
            control={form.control}
            name="semester"
            render={({ field }) => (
              <AsyncSelect label="Semester" isClearable defaultOptions={semesterList} loadOptions={async () => semesterList} value={field.value ?? null} onChange={(v) => field.onChange(v?.value ?? v ?? undefined)} />
            )}
          />
          <Input label="Kelas, mata kuliah, nama di Feeder, atau catatan" error={form.formState.errors.search?.message} {...form.register('search')} />
          <Controller
            control={form.control}
            name="program_studi_id"
            render={({ field }) => (
              <AsyncSelect label="Program Studi" isClearable defaultOptions loadOptions={muatProdi} value={field.value ?? null} onChange={(v) => field.onChange(v?.value ?? v ?? undefined)} />
            )}
          />
          <Controller
            control={form.control}
            name="alasan"
            render={({ field }) => (
              <AsyncSelect label="Status" isClearable defaultOptions={KELAS_ALASAN} loadOptions={async () => KELAS_ALASAN} value={field.value ?? null} onChange={(v) => field.onChange(v?.value ?? v ?? undefined)} />
            )}
          />
          <Controller
            control={form.control}
            name="kesiapan"
            render={({ field }) => (
              <AsyncSelect label="Kesiapan" isClearable defaultOptions={KESIAPAN} loadOptions={async () => KESIAPAN} value={field.value ?? null} onChange={(v) => field.onChange(v?.value ?? v ?? undefined)} />
            )}
          />
          <Input type="number" label="Kapasitas dari" error={form.formState.errors.kapasitas_dari?.message} {...form.register('kapasitas_dari')} />
          <Input type="number" label="Kapasitas sampai" error={form.formState.errors.kapasitas_sampai?.message} {...form.register('kapasitas_sampai')} />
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
