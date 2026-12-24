'use client';

import { useEffect, useState } from 'react';
import { ExternalLink, Filter } from 'lucide-react';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { DataTable, type ColumnDef } from '@/components/ui/DataTable';
import { Drawer } from '@/components/ui/Drawer';
import { DropdownMenu } from '@/components/ui/DropdownMenu';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { getApiErrorMessage } from '@/lib/utils';
import { spmbPaymentService } from '@/services/spmb-payment.service';
import type { PaginationMeta } from '@/types/api.types';
import type { SpmbPaymentHistory, SpmbPaymentHistoryFilter } from '@/types/spmb-payment.types';

const rupiah = (amount: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(amount);

const STATUS_VARIANT: Record<SpmbPaymentHistory['status'], BadgeVariant> = {
  success: 'green',
  pending: 'yellow',
  menunggu: 'yellow',
  failed: 'red',
  rejected: 'red',
  reversed: 'red',
  expired: 'gray',
};

const EMPTY_FILTER: SpmbPaymentHistoryFilter = {
  search: '', tahap: '', status: '', metode: '', tanggal_dari: '', tanggal_sampai: '',
  nominal_min: '', nominal_max: '', sort_by: 'waktu', sort_order: 'desc',
};

const TAHAP_OPTIONS = [
  { value: '', label: 'Semua Tahap' },
  { value: 'pendaftaran', label: 'Pendaftaran' },
  { value: 'daftar_ulang', label: 'Daftar Ulang' },
];

const STATUS_OPTIONS = [
  { value: '', label: 'Semua Status' },
  { value: 'success', label: 'Berhasil' },
  { value: 'menunggu', label: 'Menunggu pembayaran' },
  { value: 'pending', label: 'Menunggu verifikasi' },
  { value: 'expired', label: 'Kedaluwarsa' },
  { value: 'failed', label: 'Gagal' },
  { value: 'rejected', label: 'Ditolak' },
  { value: 'reversed', label: 'Dibatalkan' },
];

const columns: ColumnDef<SpmbPaymentHistory>[] = [
  {
    key: 'waktu',
    label: 'Tanggal',
    render: (row) => (row.waktu ? new Date(row.waktu).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : '–'),
  },
  {
    key: 'tahap',
    label: 'Untuk',
    render: (row) => (
      <div>
        <p className="font-semibold">{row.tahap === 'daftar_ulang' ? 'Daftar Ulang' : 'Pendaftaran'}</p>
        <p className="font-mono text-2xs text-slate-500">{row.nomor_tagihan}</p>
      </div>
    ),
  },
  { key: 'metode', label: 'Metode', render: (row) => row.metode?.replaceAll('_', ' ') || '–' },
  {
    key: 'nominal',
    label: 'Nominal',
    align: 'right',
    render: (row) => (
      <div>
        <p className="whitespace-nowrap font-mono">{rupiah(row.nominal)}</p>
        {row.biaya_bank > 0 && <p className="text-2xs text-slate-500">Biaya admin {rupiah(row.biaya_bank)}</p>}
      </div>
    ),
  },
  { key: 'status', label: 'Status', render: (row) => <Badge variant={STATUS_VARIANT[row.status]}>{row.status_label}</Badge> },
  {
    key: 'aksi',
    label: 'Aksi',
    align: 'right',
    render: (row) => (row.punya_kwitansi ? (
      <div className="flex justify-end">
        <DropdownMenu
          items={[{
            label: 'Lihat Kwitansi',
            icon: <ExternalLink size={16} />,
            onClick: () => {
              window.open(`/validasi-pembayaran/${encodeURIComponent(row.kode_transaksi)}`, '_blank', 'noopener,noreferrer');
            },
          }]}
        />
      </div>
    ) : '–'),
  },
];

/** `refreshKey` berubah saat posisi tagihan berubah, agar riwayat dimuat ulang. */
export function SpmbRiwayatPembayaran({ refreshKey }: { refreshKey: string }) {
  const [rows, setRows] = useState<SpmbPaymentHistory[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>();
  const [filter, setFilter] = useState(EMPTY_FILTER);
  const [draft, setDraft] = useState(EMPTY_FILTER);
  const [showFilter, setShowFilter] = useState(false);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const params = Object.fromEntries(Object.entries(filter).filter(([, value]) => value !== ''));
    spmbPaymentService
        .history({ ...params, page, per_page: perPage })
        .then((response) => {
          if (!active) return;
          setRows(response.data ?? []);
          setMeta(response.meta);
          setError(null);
        })
        .catch((cause: unknown) => {
          if (active) setError(getApiErrorMessage(cause, 'Gagal memuat riwayat transaksi.'));
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    return () => {
      active = false;
    };
  }, [filter, page, perPage, refreshKey]);

  const applyFilter = (next: SpmbPaymentHistoryFilter) => {
    setDraft(next);
    setFilter(next);
    setPage(1);
    setShowFilter(false);
  };
  const change = (key: keyof SpmbPaymentHistoryFilter) => (value: string) => setDraft((previous) => ({ ...previous, [key]: value }));

  return (
    <section className="space-y-4" aria-labelledby="riwayat-transaksi">
      <div className="flex items-center justify-between gap-4">
        <h2 id="riwayat-transaksi" className="text-sm font-bold text-slate-900">Riwayat Transaksi</h2>
        <Button
          type="button"
          variant="outline"
          icon={<Filter size={16} />}
          onClick={() => {
            setDraft(filter);
            setShowFilter(true);
          }}
          style={{ borderColor: 'var(--module-primary)', color: 'var(--module-primary)' }}
        >
          Filter
        </Button>
      </div>
      <Drawer
        open={showFilter}
        onClose={() => setShowFilter(false)}
        title="Filter Riwayat Transaksi"
        footer={(
          <div className="flex gap-2">
            <Button type="button" variant="outline" className="flex-1" onClick={() => applyFilter(EMPTY_FILTER)}>Reset</Button>
            <Button type="button" className="flex-1" onClick={() => applyFilter(draft)}>Terapkan</Button>
          </div>
        )}
      >
        <div className="space-y-4">
          <Input label="Cari Invoice atau Kode Transaksi" value={draft.search} onChange={(event) => change('search')(event.target.value)} />
          <Select label="Untuk" value={draft.tahap} onChange={change('tahap')} options={TAHAP_OPTIONS} />
          <Select label="Status" value={draft.status} onChange={change('status')} options={STATUS_OPTIONS} />
          <Input label="Metode" value={draft.metode} onChange={(event) => change('metode')(event.target.value)} />
          <Input type="date" label="Tanggal Dari" value={draft.tanggal_dari} onChange={(event) => change('tanggal_dari')(event.target.value)} />
          <Input type="date" label="Tanggal Sampai" value={draft.tanggal_sampai} onChange={(event) => change('tanggal_sampai')(event.target.value)} />
          <Input type="number" label="Nominal Minimal" value={draft.nominal_min} onChange={(event) => change('nominal_min')(event.target.value)} />
          <Input type="number" label="Nominal Maksimal" value={draft.nominal_max} onChange={(event) => change('nominal_max')(event.target.value)} />
          <div className="grid grid-cols-2 gap-4">
            <Select label="Urutkan" value={draft.sort_by} onChange={change('sort_by')} options={[{ value: 'waktu', label: 'Tanggal' }, { value: 'nominal', label: 'Nominal' }]} />
            <Select label="Arah" value={draft.sort_order} onChange={change('sort_order')} options={[{ value: 'desc', label: 'Menurun' }, { value: 'asc', label: 'Menaik' }]} />
          </div>
        </div>
      </Drawer>
      {error && <Card role="alert" className="p-4 text-xs" style={{ color: 'var(--danger)' }}>{error}</Card>}
      <DataTable
        data={rows}
        columns={columns}
        meta={meta}
        isLoading={loading}
        keyExtractor={(row) => row.id}
        onPageChange={setPage}
        onLimitChange={(limit) => {
          setPerPage(limit);
          setPage(1);
        }}
        emptyMessage="Belum ada transaksi pembayaran."
      />
    </section>
  );
}
