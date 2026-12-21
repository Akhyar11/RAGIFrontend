'use client';

import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, BookOpen, CheckCircle2, ClipboardList, Download, Filter, Loader2, PieChart, Save, Trash2, Upload, type LucideIcon } from 'lucide-react';
import toast from 'react-hot-toast';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Card, CardBody } from '@/components/ui/Card';
import { DataTable, type ColumnDef } from '@/components/ui/DataTable';
import { Input } from '@/components/ui/Input';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Drawer } from '@/components/ui/Drawer';
import { siakadService } from '@/services/siakad.service';

type Komponen = {
  id: number;
  cpmk_id: number;
  kode_cpmk: string;
  kode_cpl: string;
  nama_komponen: string;
  uraian: string | null;
  bobot: number;
  minggu_ke: number;
};

const persen = (v: number) => `${Number(v.toFixed(2))}%`;

// Gaya sel kepala tabel, sama dengan tabel sesi di halaman edit RPS.
const TH = 'px-3 py-2 text-xs font-bold uppercase text-slate-700 text-center align-middle whitespace-normal! border-r border-slate-200';
const TABEL_RAPAT = '[&_th]:px-2! [&_td]:px-2! [&_td]:py-1.5! [&_td]:border-r [&_td]:border-slate-100';
// Kolom No, NIM, dan Nama dibekukan saat tabel digeser.
const KOLOM_BEKU = [
  '[&_thead_tr:first-child_th:nth-child(1)]:sticky [&_thead_tr:first-child_th:nth-child(1)]:left-0 [&_thead_tr:first-child_th:nth-child(1)]:z-20 [&_thead_tr:first-child_th:nth-child(1)]:w-[48px] [&_thead_tr:first-child_th:nth-child(1)]:min-w-[48px] [&_thead_tr:first-child_th:nth-child(1)]:max-w-[48px] [&_thead_tr:first-child_th:nth-child(1)]:bg-slate-50!',
  '[&_tbody_td:nth-child(1):not([colspan])]:sticky [&_tbody_td:nth-child(1):not([colspan])]:left-0 [&_tbody_td:nth-child(1):not([colspan])]:z-10 [&_tbody_td:nth-child(1):not([colspan])]:w-[48px] [&_tbody_td:nth-child(1):not([colspan])]:min-w-[48px] [&_tbody_td:nth-child(1):not([colspan])]:max-w-[48px]',
  '[&_thead_tr:first-child_th:nth-child(2)]:sticky [&_thead_tr:first-child_th:nth-child(2)]:left-[48px] [&_thead_tr:first-child_th:nth-child(2)]:z-20 [&_thead_tr:first-child_th:nth-child(2)]:w-[112px] [&_thead_tr:first-child_th:nth-child(2)]:min-w-[112px] [&_thead_tr:first-child_th:nth-child(2)]:max-w-[112px] [&_thead_tr:first-child_th:nth-child(2)]:bg-slate-50!',
  '[&_tbody_td:nth-child(2):not([colspan])]:sticky [&_tbody_td:nth-child(2):not([colspan])]:left-[48px] [&_tbody_td:nth-child(2):not([colspan])]:z-10 [&_tbody_td:nth-child(2):not([colspan])]:w-[112px] [&_tbody_td:nth-child(2):not([colspan])]:min-w-[112px] [&_tbody_td:nth-child(2):not([colspan])]:max-w-[112px]',
  '[&_thead_tr:first-child_th:nth-child(3)]:sticky [&_thead_tr:first-child_th:nth-child(3)]:left-[160px] [&_thead_tr:first-child_th:nth-child(3)]:z-20 [&_thead_tr:first-child_th:nth-child(3)]:bg-slate-50! [&_thead_tr:first-child_th:nth-child(3)]:shadow-[2px_0_4px_rgba(15,23,42,0.08)]',
  '[&_tbody_td:nth-child(3):not([colspan])]:sticky [&_tbody_td:nth-child(3):not([colspan])]:left-[160px] [&_tbody_td:nth-child(3):not([colspan])]:z-10 [&_tbody_td:nth-child(3):not([colspan])]:shadow-[2px_0_4px_rgba(15,23,42,0.08)]',
].join(' ');

export default function InputNilaiDosenPage() {
  const router = useRouter();
  const params = useParams();
  const distribusiId = Number(params?.distribusiId);
  const kelasId = Number(params?.kelasId);

  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [ubahan, setUbahan] = useState<Record<string, Record<string, string>>>({});
  const [cari, setCari] = useState('');
  const [bukaFilter, setBukaFilter] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [fileKey, setFileKey] = useState(0);
  const [konfirmasi, setKonfirmasi] = useState<'final' | 'kosongkan' | null>(null);

  const muat = useCallback(async () => {
    try {
      const res = await siakadService.getNilaiDosen(distribusiId, kelasId);
      setData(res.data);
      setUbahan({});
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal memuat halaman nilai');
    } finally {
      setLoading(false);
    }
  }, [distribusiId, kelasId]);

  useEffect(() => {
    muat();
  }, [muat]);

  const komponen: Komponen[] = useMemo(() => data?.komponen || [], [data]);

  // Kolom dikelompokkan per CPMK (urutan dari server)
  const grupCpmk = useMemo(() => {
    const map = new Map<number, { id: number; kode: string; cpl: string; kolom: Komponen[] }>();
    komponen.forEach((k) => {
      const g = map.get(k.cpmk_id) ?? { id: k.cpmk_id, kode: k.kode_cpmk, cpl: k.kode_cpl, kolom: [] };
      g.kolom.push(k);
      map.set(k.cpmk_id, g);
    });
    return Array.from(map.values());
  }, [komponen]);

  const namaKomponen = useMemo(() => Array.from(new Set(komponen.map((k) => k.nama_komponen).filter((n) => n !== '-'))), [komponen]);

  const peserta = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return (data?.peserta || []).filter((p: any) => !q || `${p.nim} ${p.nama}`.toLowerCase().includes(q));
  }, [data, cari]);

  const jumlahUbahan = Object.keys(ubahan).length;

  const setSel = (krsDetailId: number, komponenId: number, nilai: string) => {
    if (nilai !== '' && !(Number(nilai) >= 0 && Number(nilai) <= 100)) return;
    setUbahan((prev) => ({ ...prev, [krsDetailId]: { ...prev[krsDetailId], [komponenId]: nilai } }));
  };

  const jalankan = async (aksi: () => Promise<{ message?: string } | void>, gagal: string) => {
    try {
      setBusy(true);
      const res = await aksi();
      if (res?.message) toast.success(res.message);
      await muat();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || gagal);
    } finally {
      setBusy(false);
      setKonfirmasi(null);
    }
  };

  const simpan = (isFinal: boolean) =>
    jalankan(
      () =>
        siakadService.saveNilaiDosen(distribusiId, kelasId, {
          is_final: isFinal,
          grades: Object.entries(ubahan).map(([id, skor]) => ({
            krs_detail_id: Number(id),
            scores: Object.fromEntries(Object.entries(skor).map(([k, v]) => [k, v === '' ? null : Number(v)])),
          })),
        }),
      'Gagal menyimpan nilai'
    );

  const unduh = async (jenis: 'template' | 'export') => {
    try {
      const blob = await siakadService.downloadNilaiDosen(distribusiId, kelasId, jenis);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${jenis === 'template' ? 'template_nilai' : 'nilai'}_${data.mata_kuliah.kode_mk}_${data.mata_kuliah.kelas}.xlsx`;
      link.click();
      window.URL.revokeObjectURL(url);
    } catch {
      toast.error('Gagal mengunduh berkas');
    }
  };

  const upload = () => {
    if (!file) return toast.error('Pilih berkas xlsx terlebih dahulu');
    jalankan(async () => {
      const res = await siakadService.uploadNilaiDosen(distribusiId, kelasId, file);
      setFile(null);
      setFileKey((k) => k + 1);
      return res;
    }, 'Gagal mengupload nilai');
  };

  const breadcrumbs = (label: string) => [
    { label: 'Portal SSO', href: '/dashboard' },
    { label: 'SIAKAD', href: '/siakad' },
    { label: 'Input Nilai', href: '/siakad/dosen/nilai' },
    { label },
  ];
  const tombolKembali = (
    <Button
      variant="outline"
      icon={<ArrowLeft size={16} />}
      onClick={() => router.push('/siakad/dosen/nilai')}
      style={{ borderColor: 'var(--module-primary)', color: 'var(--module-primary)' }}
    >
      Kembali
    </Button>
  );

  if (loading || !data) {
    return (
      <div className="space-y-4">
        <PageHeader
          title="Input Nilai"
          description={loading ? 'Memuat data kelas...' : 'Data kelas tidak ditemukan atau tidak dapat diakses.'}
          breadcrumbs={breadcrumbs('Nilai Kelas')}
          action={tombolKembali}
        />
        {loading && (
          <Card>
            <CardBody className="flex items-center gap-3">
              <Loader2 size={16} className="animate-spin text-slate-400" />
              <span className="text-xs text-slate-500">Memuat halaman nilai...</span>
            </CardBody>
          </Card>
        )}
      </div>
    );
  }

  const mk = data.mata_kuliah;
  const totalSemua = grupCpmk.reduce((a, g) => a + g.kolom.reduce((b, k) => b + k.bobot, 0), 0);

  // Baris terakhir (tanpa grup) adalah jumlah seluruh bobot.
  type BarisCpmk = { id: number; grup?: (typeof grupCpmk)[number] };
  const barisCpmk: BarisCpmk[] = [...grupCpmk.map((g) => ({ id: g.id, grup: g })), { id: 0 }];
  const kolomCpmk: ColumnDef<BarisCpmk>[] = [
    { key: 'cpl', label: 'CPL', render: (r) => r.grup?.cpl },
    { key: 'cpmk', label: 'CPMK', render: (r) => r.grup && <span className="font-mono font-bold">{r.grup.kode}</span> },
    ...namaKomponen.map((n): ColumnDef<BarisCpmk> => ({
      key: `komponen-${n}`,
      label: <span className="block whitespace-normal">{n}</span>,
      align: 'center',
      render: (r) => r.grup && persen(r.grup.kolom.filter((k) => k.nama_komponen === n).reduce((a, k) => a + k.bobot, 0)),
    })),
    {
      key: 'total',
      label: 'Total',
      align: 'center',
      render: (r) => (
        <span className="font-mono font-bold">{persen(r.grup ? r.grup.kolom.reduce((a, k) => a + k.bobot, 0) : totalSemua)}</span>
      ),
    },
  ];

  const kolomNilai: ColumnDef<any>[] = [
    { key: 'no', label: 'No', align: 'center', render: (_, i) => i + 1 },
    { key: 'nim', label: 'NIM', render: (p) => <span className="font-mono">{p.nim}</span> },
    {
      key: 'nama',
      label: 'Nama',
      render: (p) => (
        <span className="whitespace-nowrap font-semibold text-slate-800">
          {p.nama}
          {p.is_final && <span className="badge badge-green ml-2">Final</span>}
        </span>
      ),
    },
    ...grupCpmk.flatMap((g): ColumnDef<any>[] => [
      ...g.kolom.map((k): ColumnDef<any> => ({
        key: `nilai-${k.id}`,
        label: k.uraian,
        align: 'center',
        render: (p) => (
          <Input
            type="number"
            min={0}
            max={100}
            aria-label={`Nilai ${p.nim} minggu ${k.minggu_ke}`}
            className="w-16! h-7! px-1! py-0! text-xs! mx-auto text-center font-mono [appearance:textfield]"
            placeholder="-"
            disabled={p.is_final}
            value={ubahan[p.krs_detail_id]?.[k.id] ?? p.skor?.[k.id] ?? ''}
            onChange={(e) => setSel(p.krs_detail_id, k.id, e.target.value)}
          />
        ),
      })),
      {
        key: `total-${g.id}`,
        label: `Total ${g.kode}`,
        align: 'center',
        render: (p) => <span className="font-mono font-bold">{p.rekap?.[g.id]?.total ?? '-'}</span>,
      },
      { key: `ket-${g.id}`, label: 'Keterangan', align: 'center', render: (p) => p.rekap?.[g.id]?.keterangan ?? '-' },
    ]),
    { key: 'angka', label: 'Nilai Angka', align: 'center', render: (p) => <span className="font-mono font-bold">{p.nilai_angka ?? '-'}</span> },
    { key: 'huruf', label: 'Nilai Huruf', align: 'center', render: (p) => <span className="font-bold">{p.nilai_huruf ?? '-'}</span> },
  ];

  const kepalaNilai = (
    <>
      <tr className="border-b border-slate-200">
        <th rowSpan={4} className={TH}>No</th>
        <th rowSpan={4} className={TH}>NIM</th>
        <th rowSpan={4} className={TH}>Nama</th>
        {grupCpmk.map((g) => (
          <Fragment key={g.id}>
            <th colSpan={g.kolom.length} className={`${TH} text-left! bg-slate-100/70`}>{g.kode}</th>
            <th rowSpan={4} className={TH}>Total Nilai {g.kode}</th>
            <th rowSpan={4} className={TH}>Keterangan</th>
          </Fragment>
        ))}
        <th rowSpan={4} className={TH}>Nilai Angka</th>
        <th rowSpan={4} className={TH}>Nilai Huruf</th>
      </tr>
      <tr className="border-b border-slate-200">
        {komponen.map((k) => <th key={k.id} className={TH}>{k.nama_komponen === '-' ? '' : k.nama_komponen}</th>)}
      </tr>
      <tr className="border-b border-slate-200">
        {komponen.map((k) => (
          <th key={k.id} className={`${TH} align-bottom! normal-case! tracking-normal! leading-snug min-w-32 text-slate-600`}>{k.uraian}</th>
        ))}
      </tr>
      <tr>{komponen.map((k) => <th key={k.id} className={`${TH} font-mono`}>{persen(k.bobot)}</th>)}</tr>
    </>
  );

  return (
    <div className="space-y-4 animate-fade-in">
      <PageHeader
        title={`Nilai ${mk.nama}`}
        description="Input, unggah, dan publikasi nilai mahasiswa per komponen penilaian CPMK."
        breadcrumbs={breadcrumbs(`${mk.kode_mk} (${mk.kelas})`)}
        action={tombolKembali}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-8 space-y-4 min-w-0">
          <Card>
            <CardBody className="space-y-4">
              <JudulSeksi icon={PieChart} judul="Penilaian CPMK" deskripsi="Bobot tiap komponen penilaian per CPMK." />
              <DataTable columns={kolomCpmk} data={barisCpmk} />
            </CardBody>
          </Card>

          {data.bobot_lengkap && (
            <Card>
              <CardBody className="space-y-4">
                <JudulSeksi
                  icon={Upload}
                  judul="Upload Nilai Lengkap dengan CPMK"
                  deskripsi="Gunakan bila sudah punya nilai lengkap sampai nilai CPMK. Hanya menerima berkas xlsx."
                  aksi={
                    <Button
                      variant="outline"
                      icon={<Download size={14} />}
                      onClick={() => unduh('template')}
                      style={{ borderColor: 'var(--module-primary)', color: 'var(--module-primary)' }}
                    >
                      Download Template
                    </Button>
                  }
                />
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex-1 min-w-60">
                    <Input
                      key={fileKey}
                      aria-label="File Nilai"
                      type="file"
                      accept=".xlsx"
                      className="text-xs!"
                      onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                    />
                  </div>
                  <Button variant="primary" icon={<Upload size={14} />} onClick={upload} disabled={busy}>
                    Kirim
                  </Button>
                </div>
              </CardBody>
            </Card>
          )}
        </div>

        <div className="lg:col-span-4">
          <Card>
            <CardBody className="space-y-3">
              <JudulSeksi icon={BookOpen} judul="Identitas Mata Kuliah" deskripsi="Hanya baca." />
              <dl className="space-y-2 text-xs">
                {[
                  ['Kode', mk.kode_mk],
                  ['Mata Kuliah', mk.nama],
                  ['Kategori', mk.kategori || '-'],
                  ['Kelas', mk.kelas],
                  ['SKS', `${mk.sks} (Teori ${mk.sks_teori}, Praktik ${mk.sks_praktik})`],
                  ['Semester', mk.semester],
                  ['Tahun Akademik', mk.tahun_akademik],
                ].map(([label, isi]) => (
                  <div key={String(label)} className="flex justify-between gap-3">
                    <dt className="text-slate-500">{label}</dt>
                    <dd className="font-semibold text-slate-800 text-right">{isi}</dd>
                  </div>
                ))}
              </dl>
            </CardBody>
          </Card>
        </div>
      </div>

      {!data.bobot_lengkap ? (
        <Card>
          <CardBody className="text-xs text-amber-800">
            {data.ada_rps
              ? `Total Bobot CPMK belum 100% (saat ini: ${persen(data.total_bobot)}), sehingga template, upload, dan input nilai belum dapat dipakai. Sesuaikan RPS terlebih dahulu.`
              : 'Belum ada RPS di mata kuliah ini untuk tahun akademik tersebut.'}
          </CardBody>
        </Card>
      ) : (
        <Card>
          <CardBody className="space-y-4">
            <JudulSeksi
              icon={ClipboardList}
              judul="Lihat Nilai"
              deskripsi="Isi nilai 0-100. Sel kosong berarti belum dinilai."
              aksi={
                <div className="flex items-center gap-2">
                  <Button variant="outline" icon={<Filter size={14} />} onClick={() => setBukaFilter(true)}>
                    Filter
                  </Button>
                  <Button
                    variant="outline"
                    icon={<Download size={14} />}
                    onClick={() => unduh('export')}
                    style={{ borderColor: 'var(--module-primary)', color: 'var(--module-primary)' }}
                  >
                    Export DAAK
                  </Button>
                  <Button variant="danger" icon={<Trash2 size={14} />} onClick={() => setKonfirmasi('kosongkan')} disabled={busy}>
                    Kosongkan
                  </Button>
                </div>
              }
            />

            <div className={`${TABEL_RAPAT} ${KOLOM_BEKU}`}>
              <DataTable
                columns={kolomNilai}
                data={peserta}
                customHeader={kepalaNilai}
                keyExtractor={(p: any) => p.krs_detail_id}
                emptyMessage="Belum ada mahasiswa pada kelas ini."
              />
            </div>

            <div className="sticky bottom-0 z-30 -mx-6 -mb-6 flex flex-wrap items-center justify-end gap-2 rounded-b-[var(--radius-xl)] border-t border-slate-200 bg-white px-6 py-3 shadow-[0_-4px_8px_rgba(15,23,42,0.06)]">
              {jumlahUbahan > 0 && <span className="text-xs text-amber-700">{jumlahUbahan} mahasiswa belum disimpan</span>}
              <Button variant="secondary" icon={<Save size={14} />} onClick={() => simpan(false)} disabled={busy || jumlahUbahan === 0}>
                Simpan
              </Button>
              <Button variant="primary" icon={<CheckCircle2 size={14} />} onClick={() => setKonfirmasi('final')} disabled={busy}>
                Publikasikan Final
              </Button>
            </div>
          </CardBody>
        </Card>
      )}

      <Drawer position="right" open={bukaFilter} onClose={() => setBukaFilter(false)} title="Filter Mahasiswa" width="400px">
        <div className="space-y-4">
          <Input label="NIM atau Nama" placeholder="Cari NIM atau nama..." value={cari} onChange={(e) => setCari(e.target.value)} />
          <Button variant="outline" onClick={() => setCari('')}>
            Reset
          </Button>
        </div>
      </Drawer>

      <ConfirmDialog
        isOpen={konfirmasi === 'final'}
        onClose={() => setKonfirmasi(null)}
        onConfirm={() => simpan(true)}
        title="Publikasikan nilai final?"
        message="Nilai semua mahasiswa yang sudah terisi masuk ke KHS dan tidak bisa diubah atau dikosongkan dari halaman ini. Sel kosong dihitung 0."
        confirmText="Ya, Publikasikan"
      />
      <ConfirmDialog
        isOpen={konfirmasi === 'kosongkan'}
        onClose={() => setKonfirmasi(null)}
        onConfirm={() => jalankan(() => siakadService.clearNilaiDosen(distribusiId, kelasId), 'Gagal mengosongkan nilai')}
        title="Kosongkan nilai?"
        message="Apakah Anda yakin mau mengosongkan nilai kelas ini? Nilai yang sudah final tidak ikut dihapus."
        confirmText="Ya, Kosongkan"
      />
    </div>
  );
}

function JudulSeksi({
  icon: Icon,
  judul,
  deskripsi,
  aksi,
}: {
  icon: LucideIcon;
  judul: string;
  deskripsi: string;
  aksi?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pb-2.5 border-b border-slate-100">
      <div className="flex items-center gap-2">
        <Icon size={16} style={{ color: 'var(--module-primary)' }} />
        <div>
          <h3 className="text-xs font-bold text-slate-900">{judul}</h3>
          <p className="text-2xs text-slate-500">{deskripsi}</p>
        </div>
      </div>
      {aksi}
    </div>
  );
}
