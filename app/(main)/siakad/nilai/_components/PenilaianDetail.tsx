'use client';

import { useEffect, useState } from 'react';
import { Eye } from 'lucide-react';
import toast from 'react-hot-toast';
import { Badge } from '@/components/ui/Badge';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { DataTable, type ColumnDef } from '@/components/ui/DataTable';
import { DropdownMenu } from '@/components/ui/DropdownMenu';
import { Modal } from '@/components/ui/Modal';
import { siakadService } from '@/services/siakad.service';

export interface MataKuliahDinilai {
  krs_detail_id?: number;
  semester_label?: string;
  kode_mk: string;
  nama_mk: string;
  sks: number;
  ada_nilai?: boolean;
}

interface RincianIndikator {
  minggu_ke: number;
  kode_cpmk: string | null;
  indikator: string | null;
  teknik: string | null;
  bobot: number;
  nilai: number | null;
}

interface DetailNilai {
  final: boolean;
  nilai_angka: number | null;
  nilai_huruf: string | null;
  rincian: RincianIndikator[];
}

export const hurufVariant = (huruf?: string | null): 'green' | 'blue' | 'yellow' | 'red' | 'gray' => {
  const h = String(huruf || '');
  if (h.startsWith('A')) return 'green';
  if (h.startsWith('B')) return 'blue';
  if (h.startsWith('C')) return 'yellow';
  if (h) return 'red';
  return 'gray';
};

/** Isi jendela detail: ringkasan nilai, lalu indikator tiap pertemuan dikelompokkan per CPMK. */
function RincianPenilaian({ detail }: { detail: DetailNilai }) {
  const grup = new Map<string, RincianIndikator[]>();
  detail.rincian.forEach((r) => {
    const kode = r.kode_cpmk || 'Tanpa CPMK';
    grup.set(kode, [...(grup.get(kode) ?? []), r]);
  });

  return (
    <div className="space-y-4">
      {!detail.final && (
        <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          Proses penilaian masih berlangsung dan belum dipublikasikan. Nilai di bawah bersifat sementara dan dapat berubah.
        </p>
      )}

      <div className="flex items-center justify-between gap-3 rounded-xl bg-[var(--module-primary-subtle)] px-4 py-3">
        <div>
          <p className="text-2xs font-semibold uppercase tracking-wider text-slate-500">{detail.final ? 'Nilai Akhir' : 'Nilai Sementara'}</p>
          <p className="font-mono text-2xl font-black text-slate-900">{detail.nilai_angka ?? '-'}</p>
        </div>
        <Badge variant={detail.final ? hurufVariant(detail.nilai_huruf) : 'yellow'} className="font-mono text-sm font-bold">
          {detail.final ? detail.nilai_huruf || '-' : 'Belum publish'}
        </Badge>
      </div>

      {grup.size === 0 && <p className="py-4 text-center text-xs text-slate-500">Indikator penilaian mata kuliah ini belum tersedia.</p>}

      {Array.from(grup, ([kode, baris]) => (
        <section key={kode} className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="font-mono text-xs font-bold text-slate-900">{kode}</h3>
            <span className="text-2xs text-slate-500">
              Bobot {Number(baris.reduce((a, r) => a + r.bobot, 0).toFixed(2))}%
            </span>
          </div>
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            {baris.map((r, i) => (
              <li key={`${r.minggu_ke}-${i}`} className="flex items-start gap-3 px-3 py-3">
                <span
                  title={`Pertemuan ${r.minggu_ke}`}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 font-mono text-2xs font-bold text-slate-600"
                >
                  {r.minggu_ke}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs leading-relaxed text-slate-800">{r.indikator || '-'}</p>
                  <p className="mt-1 text-2xs leading-relaxed text-slate-500">
                    {r.teknik || '-'} • Bobot {r.bobot}%
                  </p>
                </div>
                <div className="w-12 shrink-0 text-right">
                  <p className="font-mono text-sm font-bold text-slate-900">{r.nilai ?? '-'}</p>
                  <p className="text-2xs text-slate-400">Nilai</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** Jendela detail penilaian; terbuka selama `item` terisi. */
export function DetailPenilaianModal({ item, onClose }: { item: MataKuliahDinilai | null; onClose: () => void }) {
  const [hasil, setHasil] = useState<{ id: number; detail: DetailNilai } | null>(null);
  const id = item?.krs_detail_id;
  const detail = hasil && hasil.id === id ? hasil.detail : null;

  useEffect(() => {
    if (!id) return;
    let active = true;
    siakadService
      .getTranskripDetail(id)
      .then((res) => active && setHasil({ id, detail: res.data }))
      .catch(() => {
        if (!active) return;
        toast.error('Gagal memuat detail penilaian');
        onClose();
      });
    return () => {
      active = false;
      setHasil(null);
    };
    // onClose sengaja tidak dipantau agar detail tidak dimuat ulang tiap render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  return (
    <Modal open={item !== null} onClose={onClose} title={`Indikator Penilaian • ${item?.nama_mk ?? ''}`} size="lg">
      {detail ? <RincianPenilaian detail={detail} /> : <p className="py-6 text-center text-xs text-slate-400">Memuat detail penilaian...</p>}
    </Modal>
  );
}

/** Daftar mata kuliah yang nilainya belum dipublikasikan. */
export function PenilaianBerlangsung({ items }: { items: MataKuliahDinilai[] }) {
  const [dipilih, setDipilih] = useState<MataKuliahDinilai | null>(null);
  if (items.length === 0) return null;

  const kolom: ColumnDef<MataKuliahDinilai>[] = [
    {
      key: 'mk',
      label: 'MATA KULIAH',
      render: (row) => (
        <div>
          <span className="text-xs font-bold text-slate-900 block">{row.nama_mk || '-'}</span>
          <span className="font-mono text-2xs text-slate-500">
            {row.kode_mk || '-'}
            {row.semester_label ? ` • ${row.semester_label}` : ''}
          </span>
        </div>
      ),
    },
    { key: 'sks', label: 'SKS', align: 'center', render: (row) => <span className="font-mono text-xs font-bold">{row.sks}</span> },
    { key: 'status', label: 'STATUS', align: 'center', render: (row) => (
      <Badge variant={row.ada_nilai ? 'yellow' : 'gray'} className="text-2xs font-bold" dot>
        {row.ada_nilai ? 'Sedang dinilai' : 'Belum dinilai'}
      </Badge>
    ) },
    {
      key: 'aksi',
      label: 'AKSI',
      align: 'center',
      render: (row) => (
        <DropdownMenu items={[{ label: 'Detail', icon: <Eye size={14} />, onClick: () => setDipilih(row) }]} />
      ),
    },
  ];

  return (
    <Card>
      <CardHeader className="p-4 border-b border-slate-200">
        <div>
          <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wide">Penilaian Berlangsung</h2>
          <p className="text-2xs text-slate-500">
            Proses penilaian masih berlangsung dan belum dipublikasikan. Belum dihitung ke IPS, IPK, maupun transkrip.
          </p>
        </div>
      </CardHeader>
      <CardBody className="p-0">
        <DataTable columns={kolom} data={items} keyExtractor={(r: MataKuliahDinilai) => r.krs_detail_id ?? r.kode_mk} />
      </CardBody>
      <DetailPenilaianModal item={dipilih} onClose={() => setDipilih(null)} />
    </Card>
  );
}
