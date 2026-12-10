'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Eye } from 'lucide-react';
import toast from 'react-hot-toast';
import { Card, CardHeader, CardBody } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { DataTable, type ColumnDef } from '@/components/ui/DataTable';
import { DropdownMenu } from '@/components/ui/DropdownMenu';
import { siakadService } from '@/services/siakad.service';
import { formatTahunAkademikLabel } from '@/lib/obe-settings';
import { KRS_STATUS_BADGE } from './KrsAdminList';
import type { PaginationMeta } from '@/types/api.types';

interface KrsRiwayatRow {
  id: number;
  status?: string;
  total_sks_diambil?: number;
  krs_details?: unknown[];
  tahun_akademik?: { kode?: string; [key: string]: unknown };
}

/** Riwayat seluruh KRS milik mahasiswa yang login (semester lampau maupun berjalan), dengan tautan ke detail. */
export function KrsRiwayatMahasiswa() {
  const router = useRouter();
  const [rows, setRows] = useState<KrsRiwayatRow[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>(undefined);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    siakadService
      .getKrs({ page, per_page: limit, sort_by: 'tahun_akademik_id', sort_order: 'desc' })
      .then((res) => {
        if (!active) return;
        setRows(Array.isArray(res?.data) ? res.data : []);
        setMeta(res?.meta as PaginationMeta | undefined);
      })
      .catch(() => toast.error('Gagal memuat riwayat KRS'))
      .finally(() => active && setIsLoading(false));
    return () => {
      active = false;
    };
  }, [page, limit]);

  const columns: ColumnDef<KrsRiwayatRow>[] = [
    {
      key: 'periode',
      label: 'SEMESTER',
      render: (row) => (
        <div>
          <span className="text-xs font-bold text-slate-900 block">{formatTahunAkademikLabel(row.tahun_akademik) || '-'}</span>
          <span className="font-mono text-2xs text-slate-500">{row.tahun_akademik?.kode || ''}</span>
        </div>
      ),
    },
    {
      key: 'sks',
      label: 'SKS',
      align: 'center',
      render: (row) => (
        <div>
          <span className="font-mono font-bold text-xs block">{row.total_sks_diambil ?? 0}</span>
          <span className="text-2xs text-slate-500">{(row.krs_details || []).length} MK</span>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'STATUS',
      align: 'center',
      render: (row) => {
        const badge = KRS_STATUS_BADGE[row.status || ''] || { label: row.status || '-', variant: 'gray' as const };
        return <Badge variant={badge.variant} className="text-2xs font-semibold">{badge.label}</Badge>;
      },
    },
    {
      key: 'aksi',
      label: 'AKSI',
      align: 'right',
      render: (row) => (
        <DropdownMenu
          items={[{ label: 'Lihat Detail', icon: <Eye size={14} />, onClick: () => router.push(`/siakad/krs/${row.id}`) }]}
        />
      ),
    },
  ];

  return (
    <Card>
      <CardHeader className="p-4 border-b border-slate-200">
        <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wide">Riwayat KRS</h2>
        <p className="text-2xs text-slate-500">Seluruh KRS Anda dari semester lampau hingga semester berjalan.</p>
      </CardHeader>
      <CardBody className="p-0">
        <DataTable
          columns={columns}
          data={rows}
          isLoading={isLoading}
          meta={meta}
          onPageChange={setPage}
          onLimitChange={(next: number) => {
            setLimit(next);
            setPage(1);
          }}
          emptyMessage="Belum ada riwayat KRS."
        />
      </CardBody>
    </Card>
  );
}
