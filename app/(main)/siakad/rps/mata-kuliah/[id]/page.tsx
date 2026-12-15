'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { AlertTriangle, ArrowLeft, BookOpen, FileText, Library, ListChecks } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { DataTable, type ColumnDef } from '@/components/ui/DataTable';
import { siakadService } from '@/services/siakad.service';

interface Mingguan {
  minggu_ke: number;
  jenis_pertemuan?: string | null;
  kemampuan_akhir?: string | null;
  bahan_kajian?: string | null;
  topik_materi?: string | null;
  sub_topik_materi?: string | null;
  bentuk_metode?: string | null;
  estimasi_waktu?: string | null;
  pengalaman_belajar?: string | null;
  penugasan_mahasiswa?: string | null;
  indikator_penilaian?: string | null;
  teknik_penilaian?: string | null;
  bobot_penilaian?: string | number | null;
}

interface RpsDetail {
  mata_kuliah: { id: number; kode_mk: string; nama: string; total_sks: number; semester_anjuran?: number | null };
  rps: {
    id: number;
    status?: string | null;
    kode_rps?: string | null;
    tahun_ajaran?: string | null;
    semester?: number | null;
    disetujui_at?: string | null;
    dosen_pengembang?: string | null;
    deskripsi_singkat?: string | null;
    bahan_kajian_mk?: string | null;
    mata_kuliah_syarat?: string | null;
    jenis_pembelajaran?: string | null;
    pustaka_utama?: string | null;
    pustaka_pendukung?: string | null;
  } | null;
  cpmk: { kode_cpmk: string; deskripsi: string }[];
  mingguan: Mingguan[];
}

const teksAtauStrip = (value?: string | number | null) => (value === null || value === undefined || value === '' ? '-' : String(value));

const columns: ColumnDef<Mingguan>[] = [
  {
    key: 'minggu',
    label: 'MINGGU',
    align: 'center',
    render: (row) => <span className="font-mono text-xs font-bold">{row.minggu_ke}</span>,
  },
  {
    key: 'materi',
    label: 'TOPIK & MATERI',
    render: (row) => (
      <div className="max-w-[320px]">
        <span className="text-xs font-bold text-slate-900 block">{teksAtauStrip(row.topik_materi)}</span>
        {row.sub_topik_materi && <span className="text-2xs text-slate-500 block">{row.sub_topik_materi}</span>}
        {row.bahan_kajian && <span className="text-2xs text-slate-400 block">Bahan kajian: {row.bahan_kajian}</span>}
      </div>
    ),
  },
  {
    key: 'kemampuan',
    label: 'KEMAMPUAN AKHIR',
    render: (row) => <span className="text-xs text-slate-700 block max-w-[280px]">{teksAtauStrip(row.kemampuan_akhir)}</span>,
  },
  {
    key: 'metode',
    label: 'METODE & WAKTU',
    render: (row) => (
      <div>
        <span className="text-xs text-slate-800 block">{teksAtauStrip(row.bentuk_metode)}</span>
        <span className="text-2xs text-slate-500">{teksAtauStrip(row.estimasi_waktu)}</span>
      </div>
    ),
  },
  {
    key: 'penilaian',
    label: 'PENILAIAN',
    render: (row) => (
      <div className="max-w-[220px]">
        <span className="text-xs text-slate-800 block">{teksAtauStrip(row.teknik_penilaian)}</span>
        {row.indikator_penilaian && <span className="text-2xs text-slate-500 block">{row.indikator_penilaian}</span>}
      </div>
    ),
  },
  {
    key: 'bobot',
    label: 'BOBOT',
    align: 'center',
    render: (row) => <span className="font-mono text-xs">{row.bobot_penilaian !== null && row.bobot_penilaian !== undefined ? `${Number(row.bobot_penilaian)}%` : '-'}</span>,
  },
];

export default function RpsMahasiswaDetailPage() {
  const params = useParams();
  const router = useRouter();
  const mataKuliahId = Number(params?.id);
  const [data, setData] = useState<RpsDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    siakadService
      .getRpsSayaDetail(mataKuliahId)
      .then((res) => {
        if (active) setData(res.data as RpsDetail);
      })
      .catch((err: { response?: { data?: { message?: string } } }) => {
        if (active) setError(err?.response?.data?.message || 'RPS tidak dapat dimuat.');
      })
      .finally(() => active && setIsLoading(false));
    return () => {
      active = false;
    };
  }, [mataKuliahId]);

  const kembali = (
    <Button
      variant="outline"
      icon={<ArrowLeft size={16} />}
      onClick={() => router.push('/siakad/rps')}
      className="text-xs font-bold border-[var(--module-primary)] text-[var(--module-primary)] hover:bg-[var(--module-primary-subtle)]"
    >
      Kembali
    </Button>
  );

  if (isLoading) {
    return <p className="text-xs text-slate-400 text-center py-12">Memuat RPS...</p>;
  }

  if (error || !data) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Rencana Pembelajaran Semester"
          breadcrumbs={[{ label: 'SIAKAD', href: '/siakad' }, { label: 'RPS', href: '/siakad/rps' }, { label: 'Detail' }]}
          action={kembali}
        />
        <Card>
          <CardBody className="p-6 text-center text-xs text-slate-500">{error || 'RPS tidak ditemukan.'}</CardBody>
        </Card>
      </div>
    );
  }

  const { mata_kuliah: mk, rps } = data;
  if (!rps) {
    return (
      <div className="space-y-6">
        <PageHeader
          title={mk.nama}
          description={`${mk.kode_mk} • ${mk.total_sks} SKS`}
          breadcrumbs={[{ label: 'SIAKAD', href: '/siakad' }, { label: 'RPS', href: '/siakad/rps' }, { label: mk.nama }]}
          action={kembali}
        />
        <Card>
          <CardBody className="p-6 text-center text-xs text-slate-500">RPS mata kuliah ini belum disusun oleh dosen.</CardBody>
        </Card>
      </div>
    );
  }

  const info = [
    { label: 'Kode RPS', value: rps.kode_rps },
    { label: 'Tahun Ajaran', value: rps.tahun_ajaran },
    { label: 'Dosen Pengembang', value: rps.dosen_pengembang },
    { label: 'Jenis Pembelajaran', value: rps.jenis_pembelajaran },
    { label: 'Mata Kuliah Syarat', value: rps.mata_kuliah_syarat },
    { label: 'Bahan Kajian', value: rps.bahan_kajian_mk },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={mk.nama}
        description={`${mk.kode_mk} • ${mk.total_sks} SKS`}
        breadcrumbs={[{ label: 'SIAKAD', href: '/siakad' }, { label: 'RPS', href: '/siakad/rps' }, { label: mk.nama }]}
        action={kembali}
      />

      {rps.status !== 'disetujui' && (
        <div role="alert" className="flex items-center gap-2.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2">
          <AlertTriangle size={18} className="shrink-0 text-amber-600" />
          <p className="text-xs sm:text-sm text-amber-900">
            <strong className="font-bold">RPS masih draft.</strong> Isi dan bobot penilaian masih dapat berubah.
          </p>
        </div>
      )}

      <Card>
        <CardHeader className="p-4 border-b border-slate-200 flex flex-row items-center gap-2">
          <FileText size={16} className="text-[var(--module-primary)]" />
          <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wide">Identitas & Deskripsi</h2>
          {rps.status === 'disetujui' && (
            <Badge variant="green" className="text-2xs font-semibold ml-auto">Disetujui</Badge>
          )}
        </CardHeader>
        <CardBody className="p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {info.map((item) => (
              <div key={item.label}>
                <span className="text-2xs uppercase tracking-wide text-slate-500 block">{item.label}</span>
                <span className="text-xs font-semibold text-slate-900">{teksAtauStrip(item.value)}</span>
              </div>
            ))}
          </div>
          <div>
            <span className="text-2xs uppercase tracking-wide text-slate-500 block">Deskripsi Singkat</span>
            <p className="text-xs text-slate-700 whitespace-pre-line">{teksAtauStrip(rps.deskripsi_singkat)}</p>
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader className="p-4 border-b border-slate-200 flex flex-row items-center gap-2">
          <ListChecks size={16} className="text-[var(--module-primary)]" />
          <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wide">Capaian Pembelajaran Mata Kuliah (CPMK)</h2>
        </CardHeader>
        <CardBody className="p-4">
          {data.cpmk.length === 0 ? (
            <p className="text-xs text-slate-500">Belum ada CPMK yang tercatat.</p>
          ) : (
            <ul className="space-y-2">
              {data.cpmk.map((cpmk) => (
                <li key={cpmk.kode_cpmk} className="flex gap-3 text-xs">
                  <Badge variant="blue" className="text-2xs font-mono font-bold h-fit">{cpmk.kode_cpmk}</Badge>
                  <span className="text-slate-700">{cpmk.deskripsi}</span>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader className="p-4 border-b border-slate-200 flex flex-row items-center gap-2">
          <BookOpen size={16} className="text-[var(--module-primary)]" />
          <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wide">Rencana Pembelajaran Mingguan</h2>
        </CardHeader>
        <CardBody className="p-0">
          <DataTable columns={columns} data={data.mingguan} emptyMessage="Rencana mingguan belum diisi." />
        </CardBody>
      </Card>

      <Card>
        <CardHeader className="p-4 border-b border-slate-200 flex flex-row items-center gap-2">
          <Library size={16} className="text-[var(--module-primary)]" />
          <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wide">Pustaka</h2>
        </CardHeader>
        <CardBody className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <span className="text-2xs uppercase tracking-wide text-slate-500 block">Utama</span>
            <p className="text-xs text-slate-700 whitespace-pre-line">{teksAtauStrip(rps.pustaka_utama)}</p>
          </div>
          <div>
            <span className="text-2xs uppercase tracking-wide text-slate-500 block">Pendukung</span>
            <p className="text-xs text-slate-700 whitespace-pre-line">{teksAtauStrip(rps.pustaka_pendukung)}</p>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
