'use client';

import { useEffect, useMemo, useState } from 'react';
import { Award, BookOpen, Check, Download, Eye, Filter, GraduationCap, RotateCcw, TrendingUp } from 'lucide-react';
import toast from 'react-hot-toast';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Drawer';
import { Select } from '@/components/ui/Select';
import { DataTable, type ColumnDef } from '@/components/ui/DataTable';
import { DropdownMenu } from '@/components/ui/DropdownMenu';
import { siakadService } from '@/services/siakad.service';
import { DetailPenilaianModal, PenilaianBerlangsung, hurufVariant, type MataKuliahDinilai } from './PenilaianDetail';

/** Sentinel filter "semua semester" (bukan entitas master). */
const SEMESTER_ALL = 'all';

interface TranskripItem {
  krs_detail_id?: number;
  semester_label?: string;
  semester?: number | null;
  tahun_akademik_id?: number | null;
  kode_mk: string;
  nama_mk: string;
  sks: number;
  nilai_huruf?: string | null;
  bobot_mutu?: number | null;
  mutu_x_sks?: number | null;
  is_transfer?: boolean;
}

interface TranskripRingkasan {
  total_sks?: number;
  total_sks_lulus?: number;
  ipk?: number;
  predikat?: string;
}

interface SemesterGroup {
  key: string;
  label: string;
  semester: number;
  items: TranskripItem[];
  sks: number;
  ips: number;
}


const columns: ColumnDef<TranskripItem>[] = [
  {
    key: 'mk',
    label: 'MATA KULIAH',
    render: (row) => (
      <div>
        <span className="text-xs font-bold text-slate-900 block">{row.nama_mk || '-'}</span>
        <span className="font-mono text-2xs text-slate-500">
          {row.kode_mk || '-'}
          {row.is_transfer ? ' • Konversi' : ''}
        </span>
      </div>
    ),
  },
  { key: 'sks', label: 'SKS', align: 'center', render: (row) => <span className="font-mono text-xs font-bold">{row.sks ?? 0}</span> },
  {
    key: 'huruf',
    label: 'NILAI',
    align: 'center',
    render: (row) => (
      <Badge variant={hurufVariant(row.nilai_huruf)} className="text-2xs font-mono font-bold">
        {row.nilai_huruf || '-'}
      </Badge>
    ),
  },
  {
    key: 'status',
    label: 'STATUS',
    align: 'center',
    render: () => (
      <Badge variant="green" className="text-2xs font-bold" dot>
        Final
      </Badge>
    ),
  },
  { key: 'mutu', label: 'MUTU', align: 'center', render: (row) => <span className="font-mono text-xs">{Number(row.bobot_mutu ?? 0).toFixed(2)}</span> },
  { key: 'mutu_sks', label: 'MUTU × SKS', align: 'center', render: (row) => <span className="font-mono text-xs">{Number(row.mutu_x_sks ?? 0).toFixed(2)}</span> },
];

/** Tampilan nilai untuk mahasiswa: ringkasan IPK dan KHS per semester dari transkrip miliknya sendiri. */
export function NilaiMahasiswaView() {
  const [items, setItems] = useState<TranskripItem[]>([]);
  const [ringkasan, setRingkasan] = useState<TranskripRingkasan>({});
  const [isLoading, setIsLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [semesterFilter, setSemesterFilter] = useState<string>(SEMESTER_ALL); // filter yang diterapkan
  const [draftSemester, setDraftSemester] = useState<string>(SEMESTER_ALL); // pilihan di dalam drawer
  const [showFilter, setShowFilter] = useState(false);

  const [dipilih, setDipilih] = useState<TranskripItem | null>(null);
  const [berlangsung, setBerlangsung] = useState<MataKuliahDinilai[]>([]);

  const kolomNilai: ColumnDef<TranskripItem>[] = [
    ...columns,
    {
      key: 'aksi',
      label: 'AKSI',
      align: 'center',
      render: (row) =>
        row.krs_detail_id ? (
          <DropdownMenu items={[{ label: 'Detail', icon: <Eye size={14} />, onClick: () => setDipilih(row) }]} />
        ) : (
          '-'
        ),
    },
  ];

  useEffect(() => {
    let active = true;
    siakadService
      .getTranskrip()
      .then((res) => {
        if (!active) return;
        setItems(Array.isArray(res?.data?.items) ? res.data.items : []);
        setRingkasan(res?.data?.ringkasan || {});
        setBerlangsung(res?.data?.berlangsung || []);
      })
      .catch(() => toast.error('Gagal memuat nilai Anda'))
      .finally(() => active && setIsLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const handleDownloadTranskrip = async () => {
    try {
      setDownloading(true);
      const blob = await siakadService.downloadTranskripPdf();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'Transkrip.pdf');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Transkrip berhasil diunduh');
    } catch {
      toast.error('Gagal mengunduh transkrip');
    } finally {
      setDownloading(false);
    }
  };

  const groups = useMemo<SemesterGroup[]>(() => {
    const map = new Map<string, SemesterGroup>();
    for (const item of items) {
      const key = `${item.tahun_akademik_id ?? 'x'}|${item.semester_label ?? ''}`;
      const group = map.get(key) ?? { key, label: item.semester_label || 'Tanpa semester', semester: item.semester ?? 999, items: [], sks: 0, ips: 0 };
      group.items.push(item);
      map.set(key, group);
    }
    return Array.from(map.values())
      .map((g) => {
        const sks = g.items.reduce((sum, i) => sum + Number(i.sks || 0), 0);
        const mutu = g.items.reduce((sum, i) => sum + Number(i.mutu_x_sks || 0), 0);
        return { ...g, sks, ips: sks > 0 ? mutu / sks : 0 };
      })
      .sort((a, b) => a.semester - b.semester);
  }, [items]);

  const semesterOptions = useMemo(
    () => [
      { value: SEMESTER_ALL, label: 'Semua Semester' },
      ...groups.map((g) => ({ value: g.key, label: `${g.semester !== 999 ? `Semester ${g.semester} • ` : ''}${g.label}` })),
    ],
    [groups],
  );
  const visibleGroups = useMemo(
    () => (semesterFilter === SEMESTER_ALL ? groups : groups.filter((g) => g.key === semesterFilter)),
    [groups, semesterFilter],
  );

  const stat = [
    { label: 'IPK', value: Number(ringkasan.ipk ?? 0).toFixed(2), icon: <TrendingUp size={18} />, hint: ringkasan.predikat || '' },
    { label: 'Total SKS', value: String(ringkasan.total_sks ?? 0), icon: <BookOpen size={18} />, hint: 'SKS ditempuh' },
    { label: 'SKS Lulus', value: String(ringkasan.total_sks_lulus ?? 0), icon: <GraduationCap size={18} />, hint: 'Tanpa nilai D/E' },
    { label: 'Mata Kuliah', value: String(items.length), icon: <Award size={18} />, hint: `${groups.length} semester` },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Nilai Saya"
        description="Riwayat nilai per semester beserta IPS dan IPK Anda."
        breadcrumbs={[{ label: 'SIAKAD', href: '/siakad' }, { label: 'Nilai' }]}
        action={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              icon={<Filter size={16} />}
              onClick={() => {
                setDraftSemester(semesterFilter);
                setShowFilter(true);
              }}
            >
              Filter
            </Button>
            <Button variant="primary" icon={<Download size={16} />} onClick={handleDownloadTranskrip} loading={downloading}>
            Download Transkrip
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stat.map((s) => (
          <Card key={s.label}>
            <CardBody className="p-4 flex items-center justify-between">
              <div>
                <p className="text-2xs font-semibold text-slate-500 uppercase tracking-wider">{s.label}</p>
                <p className="text-base font-black text-slate-900 mt-1 font-mono">{s.value}</p>
                <span className="text-2xs text-slate-400">{s.hint}</span>
              </div>
              <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-[var(--module-primary-subtle)] text-[var(--module-primary)]">{s.icon}</div>
            </CardBody>
          </Card>
        ))}
      </div>

      {isLoading && <p className="text-xs text-slate-400 text-center py-6">Memuat nilai...</p>}
      {!isLoading && groups.length === 0 && berlangsung.length === 0 && (
        <Card>
          <CardBody className="p-6 text-center text-xs text-slate-500">Belum ada nilai yang tercatat untuk Anda.</CardBody>
        </Card>
      )}

      <PenilaianBerlangsung items={berlangsung} />

      {visibleGroups.map((group) => (
        <Card key={group.key}>
          <CardHeader className="p-4 flex flex-row items-center justify-between border-b border-slate-200">
            <div>
              <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                {group.semester !== 999 ? `Semester ${group.semester} • ` : ''}
                {group.label}
              </h2>
              <p className="text-2xs text-slate-500">{group.items.length} mata kuliah • {group.sks} SKS</p>
            </div>
            <Badge variant="blue" className="text-2xs font-bold">IPS {group.ips.toFixed(2)}</Badge>
          </CardHeader>
          <CardBody className="p-0">
            <DataTable columns={kolomNilai} data={group.items} emptyMessage="Tidak ada nilai." />
          </CardBody>
        </Card>
      ))}
      <DetailPenilaianModal item={dipilih} onClose={() => setDipilih(null)} />
      <Drawer
        position="right"
        open={showFilter}
        onClose={() => setShowFilter(false)}
        title="Filter Nilai"
        width="400px"
        footer={
          <div className="flex justify-end gap-2 w-full">
            <Button
              variant="outline"
              className="w-1/2"
              icon={<RotateCcw size={16} />}
              onClick={() => {
                setDraftSemester(SEMESTER_ALL);
                setSemesterFilter(SEMESTER_ALL);
                setShowFilter(false);
              }}
            >
              Reset
            </Button>
            <Button
              variant="primary"
              className="w-1/2 font-bold"
              icon={<Check size={16} />}
              onClick={() => {
                setSemesterFilter(draftSemester);
                setShowFilter(false);
              }}
            >
              Terapkan
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Select
            label="Semester"
            options={semesterOptions}
            value={draftSemester}
            onChange={(v) => setDraftSemester(v || SEMESTER_ALL)}
          />
        </div>
      </Drawer>
    </div>
  );
}
