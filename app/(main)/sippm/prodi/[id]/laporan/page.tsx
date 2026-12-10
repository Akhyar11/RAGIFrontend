'use client';

import { useState, use, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Award,
  Globe,
  Printer,
  ExternalLink,
  CheckCircle2,
  User,
  TrendingUp,
  FileCheck,
  Filter,
  RotateCcw,
  Loader2,
} from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Drawer } from '@/components/ui/Drawer';
import { DataTable, ColumnDef } from '@/components/ui/DataTable';
import { Badge } from '@/components/ui/Badge';
import { DropdownMenu } from '@/components/ui/DropdownMenu';
import { Hero } from '@/components/ui/Hero';
import { simpegService } from '@/services/simpeg.service';
import { sippmService } from '@/services/sippm.service';
import type { PaginationMeta } from '@/types/api.types';
import toast from 'react-hot-toast';

interface ProdiDetail {
  id: string | number;
  nama_prodi: string;
  kode: string;
  fakultas: string;
  kaprodi: string;
  dosen_pengusul: number;
  scopus: number;
  sinta: number;
  dikti: number;
  internal: number;
  hki_paten: number;
  total_dana: number;
  target_iku: number;
  capaian_iku: number;
}

interface PublikasiItem {
  id: number;
  dosen: string;
  nidn: string;
  judul: string;
  jurnal: string;
  tanggal: string;
  kategori: string;
  link: string;
}

interface HibahItem {
  id: number;
  ketua: string;
  judul: string;
  skema: string;
  sumber: string;
  dana: number;
  status: string;
}

interface HkiItem {
  id: number;
  inventor: string;
  judul: string;
  jenis: string;
  no_cipta: string;
  tanggal: string;
}

export default function LaporanProdiDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const router = useRouter();
  const prodiId = resolvedParams.id;

  const [loading, setLoading] = useState(true);
  const [prodi, setProdi] = useState<ProdiDetail>({
    id: prodiId,
    nama_prodi: 'Memuat...',
    kode: '-',
    fakultas: '-',
    kaprodi: '-',
    dosen_pengusul: 0,
    scopus: 0,
    sinta: 0,
    dikti: 0,
    internal: 0,
    hki_paten: 0,
    total_dana: 0,
    target_iku: 0,
    capaian_iku: 0,
  });

  const [publikasiList, setPublikasiList] = useState<PublikasiItem[]>([]);
  const [hibahList, setHibahList] = useState<HibahItem[]>([]);
  const [hkiList, setHkiList] = useState<HkiItem[]>([]);
  const [activeTab, setActiveTab] = useState<'publikasi' | 'hibah' | 'hki'>('publikasi');

  // Filter & Search State
  const [showFilter, setShowFilter] = useState(false);
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');

  const formatRupiah = (val: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(val);
  };

  const fetchDetail = useCallback(async () => {
    try {
      setLoading(true);

      const [resUnitKerja, resDosen, resIku, resPublikasi, resProposal, resHki] =
        await Promise.allSettled([
          simpegService.getUnitKerjaList({ per_page: 100 }),
          simpegService.getPegawaiList({ per_page: 200, jenis_pegawai: 'dosen' }),
          sippmService.indexIku5Standards({ per_page: 100 } as any),
          sippmService.indexPublikasi({ per_page: 200 }),
          sippmService.getProposals({ per_page: 200 }),
          sippmService.indexHki({ per_page: 200 }),
        ]);

      const units: any[] =
        resUnitKerja.status === 'fulfilled' && resUnitKerja.value?.data
          ? Array.isArray(resUnitKerja.value.data)
            ? resUnitKerja.value.data
            : (resUnitKerja.value.data as any)?.data || []
          : [];

      // Find matching unit by id or kode
      const currentUnit =
        units.find(
          (u) =>
            String(u.id) === String(prodiId) ||
            String(u.kode).toLowerCase() === String(prodiId).toLowerCase()
        ) || units[0];

      const allDosen: any[] =
        resDosen.status === 'fulfilled' && resDosen.value?.data
          ? Array.isArray(resDosen.value.data)
            ? resDosen.value.data
            : (resDosen.value.data as any)?.data || []
          : [];

      const unitId = currentUnit?.id;
      const prodiDosen = allDosen.filter(
        (d) =>
          Number(d.unit_kerja_id) === Number(unitId) ||
          Number(d.unit_kerja?.id) === Number(unitId)
      );
      const dosenIds = new Set(prodiDosen.map((d) => Number(d.id)));

      const ikuStandards: any[] =
        resIku.status === 'fulfilled' && resIku.value?.data
          ? Array.isArray(resIku.value.data)
            ? resIku.value.data
            : (resIku.value.data as any)?.data || []
          : [];

      const std = ikuStandards.find(
        (s) => Number(s.unit_kerja_id) === Number(unitId) || String(s.prodi_id) === String(unitId)
      );

      const allPublikasi: any[] =
        resPublikasi.status === 'fulfilled' && resPublikasi.value?.data
          ? Array.isArray(resPublikasi.value.data)
            ? resPublikasi.value.data
            : (resPublikasi.value.data as any)?.data || []
          : [];

      const allProposals: any[] =
        resProposal.status === 'fulfilled' && resProposal.value?.data
          ? Array.isArray(resProposal.value.data)
            ? resProposal.value.data
            : (resProposal.value.data as any)?.data || []
          : [];

      const allHki: any[] =
        resHki.status === 'fulfilled' && resHki.value?.data
          ? Array.isArray(resHki.value.data)
            ? resHki.value.data
            : (resHki.value.data as any)?.data || []
          : [];

      // Filter data strictly by dosen homebase of this prodi
      const prodiPub = allPublikasi.filter(
        (p) =>
          dosenIds.has(Number(p.pegawai_id)) ||
          (p.pegawai?.id && dosenIds.has(Number(p.pegawai.id)))
      );
      const prodiHib = allProposals.filter(
        (pr) =>
          dosenIds.has(Number(pr.ketua_pegawai_id)) ||
          (pr.ketua?.id && dosenIds.has(Number(pr.ketua.id)))
      );
      const prodiHkiList = allHki.filter(
        (h) =>
          dosenIds.has(Number(h.pegawai_id)) ||
          (h.pegawai?.id && dosenIds.has(Number(h.pegawai.id)))
      );

      // Map Publikasi items
      const mappedPublikasi: PublikasiItem[] = prodiPub.map((p) => {
        const dosenObj = prodiDosen.find((d) => Number(d.id) === Number(p.pegawai_id)) || p.pegawai;
        return {
          id: p.id,
          dosen: dosenObj?.nama_lengkap || p.pegawai?.nama_lengkap || 'Dosen Pengusul',
          nidn: dosenObj?.nidn || dosenObj?.nip || p.pegawai?.nidn || '-',
          judul: p.judul_artikel || '-',
          jurnal: p.nama_jurnal_prosiding || p.nama_jurnal || '-',
          tanggal: p.created_at
            ? new Date(p.created_at).toLocaleDateString('id-ID', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })
            : '-',
          kategori: p.indexing
            ? p.indexing.toUpperCase().replace('_', ' ')
            : p.jenis_publikasi
            ? p.jenis_publikasi.replace(/_/g, ' ')
            : 'Publikasi',
          link: p.doi
            ? p.doi.startsWith('http')
              ? p.doi
              : `https://doi.org/${p.doi}`
            : p.url_artikel || '#',
        };
      });

      // Map Hibah items
      const mappedHibah: HibahItem[] = prodiHib.map((pr) => {
        const dosenObj =
          prodiDosen.find((d) => Number(d.id) === Number(pr.ketua_pegawai_id)) || pr.ketua;
        const dana = Number(
          pr.anggaran_disetujui ||
            pr.dana_disetujui ||
            pr.anggaran_diajukan ||
            pr.dana_diusulkan ||
            0
        );
        return {
          id: pr.id,
          ketua: dosenObj?.nama_lengkap || pr.ketua?.nama_lengkap || 'Ketua Peneliti',
          judul: pr.judul || '-',
          skema: pr.skema?.nama_skema || pr.skema?.nama || 'Hibah Riset',
          sumber: pr.skema?.sumber_dana
            ? pr.skema.sumber_dana.toUpperCase().replace('_', ' ')
            : 'Internal LPPM',
          dana,
          status: pr.status ? pr.status.replace(/_/g, ' ').toUpperCase() : 'PROPOSAL',
        };
      });

      // Map Hki items
      const mappedHki: HkiItem[] = prodiHkiList.map((h) => {
        const dosenObj =
          prodiDosen.find((d) => Number(d.id) === Number(h.pegawai_id)) || h.pegawai;
        return {
          id: h.id,
          inventor: dosenObj?.nama_lengkap || h.pegawai?.nama_lengkap || 'Inventor',
          judul: h.judul || h.judul_hki || '-',
          jenis: h.jenis_luaran ? h.jenis_luaran.replace(/_/g, ' ').toUpperCase() : 'HAK CIPTA',
          no_cipta: h.nomor_pencatatan_isbn || h.nomor_pendaftaran || '-',
          tanggal:
            h.tgl_terbit_catat ||
            (h.created_at
              ? new Date(h.created_at).toLocaleDateString('id-ID', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                })
              : '-'),
        };
      });

      setPublikasiList(mappedPublikasi);
      setHibahList(mappedHibah);
      setHkiList(mappedHki);

      // Calculate statistics
      const scopusCount = prodiPub.filter((p) => {
        const idx = (p.indexing || '').toLowerCase();
        return (
          idx.includes('scopus') ||
          idx.includes('wos') ||
          (p.jenis_publikasi || '').includes('internasional')
        );
      }).length;
      const sintaCount = prodiPub.filter((p) => {
        const idx = (p.indexing || '').toLowerCase();
        return idx.includes('sinta') || (p.jenis_publikasi || '').includes('nasional');
      }).length;
      const diktiCount = prodiHib.filter((pr) => {
        const src = (pr.skema?.sumber_dana || '').toLowerCase();
        return src.includes('dikti');
      }).length;
      const internalCount = prodiHib.filter((pr) => {
        const src = (pr.skema?.sumber_dana || '').toLowerCase();
        return src.includes('internal') || !src.includes('dikti');
      }).length;

      const totalDana = mappedHibah.reduce((acc, curr) => acc + curr.dana, 0);

      const targetScopus = Number(std?.target_publikasi_scopus ?? std?.target_scopus ?? 0);
      const targetSinta = Number(std?.target_publikasi_sinta ?? std?.target_sinta ?? 0);
      const targetHki = Number(std?.target_hki_paten ?? std?.target_hki ?? 0);
      const targetTotal = targetScopus + targetSinta + targetHki;
      const actualTotal = scopusCount + sintaCount + mappedHki.length;

      let capaianIku = 0;
      if (targetTotal > 0) {
        capaianIku = Math.round((actualTotal / targetTotal) * 100);
      } else if (actualTotal > 0) {
        capaianIku = 100;
      }

      setProdi({
        id: currentUnit?.id || prodiId,
        nama_prodi: currentUnit?.nama || `Program Studi #${prodiId}`,
        kode: currentUnit?.kode || '-',
        fakultas: currentUnit?.parent?.nama || '-',
        kaprodi:
          currentUnit?.kepala_pegawai?.nama_lengkap ||
          currentUnit?.kepalaPegawai?.nama_lengkap ||
          '-',
        dosen_pengusul: prodiDosen.length,
        scopus: scopusCount,
        sinta: sintaCount,
        dikti: diktiCount,
        internal: internalCount,
        hki_paten: mappedHki.length,
        total_dana: totalDana,
        target_iku: targetTotal,
        capaian_iku: capaianIku,
      });
    } catch (err) {
      console.error('Failed to fetch prodi report detail', err);
      toast.error('Gagal memuat rincian laporan program studi');
    } finally {
      setLoading(false);
    }
  }, [prodiId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setAppliedSearch(search);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  // Filtered Items
  const filteredPublikasi = publikasiList.filter(
    (p) =>
      p.dosen.toLowerCase().includes(appliedSearch.toLowerCase()) ||
      p.judul.toLowerCase().includes(appliedSearch.toLowerCase())
  );

  const filteredHibah = hibahList.filter(
    (h) =>
      h.ketua.toLowerCase().includes(appliedSearch.toLowerCase()) ||
      h.judul.toLowerCase().includes(appliedSearch.toLowerCase())
  );

  const filteredHki = hkiList.filter(
    (hk) =>
      hk.inventor.toLowerCase().includes(appliedSearch.toLowerCase()) ||
      hk.judul.toLowerCase().includes(appliedSearch.toLowerCase())
  );

  // Column Definitions
  const publikasiColumns: ColumnDef<PublikasiItem>[] = [
    {
      key: 'dosen',
      label: 'Nama Dosen & NIDN',
      render: (pub) => (
        <div className="space-y-0.5">
          <div className="font-extrabold text-slate-900 text-xs">{pub.dosen}</div>
          <div className="text-2xs text-slate-400 font-mono">NIDN: {pub.nidn}</div>
        </div>
      ),
    },
    {
      key: 'judul',
      label: 'Judul Artikel & Nama Jurnal',
      render: (pub) => (
        <div className="space-y-0.5">
          <div className="font-bold text-slate-900 text-xs line-clamp-1">{pub.judul}</div>
          <div className="text-2xs text-primary-700 font-medium">{pub.jurnal}</div>
        </div>
      ),
    },
    {
      key: 'kategori',
      label: 'Kategori & Indexing',
      render: (pub) => (
        <Badge
          variant={pub.kategori.includes('SCOPUS') ? 'purple' : 'blue'}
          className="font-bold text-2xs font-mono"
        >
          {pub.kategori}
        </Badge>
      ),
    },
    {
      key: 'tanggal',
      label: 'Tanggal Terbit',
      render: (pub) => <span className="text-xs text-slate-600 font-medium">{pub.tanggal}</span>,
    },
    {
      key: 'aksi',
      label: 'Aksi',
      align: 'right',
      render: (pub) => (
        <div className="flex justify-end">
          <DropdownMenu
            items={[
              {
                label: 'Buka Link DOI / URL',
                icon: <ExternalLink size={14} className="text-purple-700" />,
                onClick: () => {
                  if (pub.link && pub.link !== '#') {
                    window.open(pub.link, '_blank');
                  }
                },
              },
            ]}
          />
        </div>
      ),
    },
  ];

  const hibahColumns: ColumnDef<HibahItem>[] = [
    {
      key: 'ketua',
      label: 'Ketua Peneliti',
      render: (hib) => (
        <div className="space-y-0.5">
          <div className="font-extrabold text-slate-900 text-xs">{hib.ketua}</div>
          <div className="text-2xs text-slate-500 font-medium">Ketua Pelaksana</div>
        </div>
      ),
    },
    {
      key: 'judul',
      label: 'Judul Proposal Riset',
      render: (hib) => (
        <div className="font-bold text-slate-900 text-xs line-clamp-1">{hib.judul}</div>
      ),
    },
    {
      key: 'skema',
      label: 'Skema & Sumber Hibah',
      render: (hib) => (
        <div className="space-y-0.5">
          <div className="text-xs font-bold text-slate-800">{hib.skema}</div>
          <div className="text-2xs text-primary-700 font-medium">{hib.sumber}</div>
        </div>
      ),
    },
    {
      key: 'dana',
      label: 'Dana Disetujui',
      render: (hib) => (
        <span className="font-mono font-extrabold text-primary-900 text-xs">
          {formatRupiah(hib.dana)}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status Hibah',
      render: (hib) => (
        <Badge variant="green" className="font-bold text-2xs">
          {hib.status}
        </Badge>
      ),
    },
  ];

  const hkiColumns: ColumnDef<HkiItem>[] = [
    {
      key: 'inventor',
      label: 'Inventor / Pemegang Hak',
      render: (hki) => <div className="font-extrabold text-slate-900 text-xs">{hki.inventor}</div>,
    },
    {
      key: 'judul',
      label: 'Judul Ciptaan / Paten',
      render: (hki) => (
        <div className="font-bold text-slate-900 text-xs line-clamp-1">{hki.judul}</div>
      ),
    },
    {
      key: 'jenis',
      label: 'Jenis HKI',
      render: (hki) => (
        <Badge variant="purple" className="font-bold text-2xs">
          {hki.jenis}
        </Badge>
      ),
    },
    {
      key: 'no_cipta',
      label: 'No. Permohonan / Cipta',
      render: (hki) => (
        <span className="font-mono font-bold text-slate-700 text-xs">{hki.no_cipta}</span>
      ),
    },
    {
      key: 'tanggal',
      label: 'Tanggal Terbit',
      render: (hki) => <span className="text-xs text-slate-600 font-medium">{hki.tanggal}</span>,
    },
  ];

  const metaData: PaginationMeta = {
    current_page: 1,
    per_page: 10,
    total:
      activeTab === 'publikasi'
        ? filteredPublikasi.length
        : activeTab === 'hibah'
        ? filteredHibah.length
        : filteredHki.length,
    last_page: 1,
    from: 1,
    to:
      activeTab === 'publikasi'
        ? filteredPublikasi.length
        : activeTab === 'hibah'
        ? filteredHibah.length
        : filteredHki.length,
  };

  return (
    <div className="space-y-6 animate-fade-in pb-16 max-w-7xl mx-auto">
      {/* Page Header (Atomic Standard) */}
      <PageHeader
        title={`Laporan Kinerja Riset & Luaran: ${prodi.nama_prodi}`}
        description={`${prodi.fakultas} • Pimpinan Unit: ${prodi.kaprodi}`}
        breadcrumbs={[
          { label: 'Portal SSO', href: '/dashboard' },
          { label: 'SIPPM', href: '/sippm' },
          { label: 'Monitoring Prodi', href: '/sippm/prodi' },
          { label: `Laporan ${prodi.nama_prodi}` },
        ]}
        action={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              icon={<ArrowLeft size={16} />}
              style={{ borderColor: 'var(--module-primary, #0d9488)', color: 'var(--module-primary, #0d9488)' }}
              onClick={() => router.push('/sippm/prodi')}
            >
              Kembali
            </Button>
            <Button
              variant="primary"
              icon={<Printer size={16} />}
              onClick={() => window.print()}
            >
              Cetak Laporan PDF
            </Button>
          </div>
        }
      />

      {/* TOP EXECUTIVE STATS GRID (4 Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card p-5 bg-white border border-primary-200/80 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-primary-700 text-xs font-semibold">
            <span>DOSEN PENGUSUL</span>
            <User size={18} className="text-primary-600" />
          </div>
          <div className="text-3xl font-black font-mono text-slate-900">
            {loading ? <Loader2 size={24} className="animate-spin text-slate-400" /> : `${prodi.dosen_pengusul} Dosen`}
          </div>
          <div className="text-2xs text-primary-700 font-bold">Partisipasi Aktif Homebase</div>
        </div>

        <div className="card p-5 bg-white border border-purple-200/80 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-purple-700 text-xs font-semibold">
            <span>TOTAL PUBLIKASI</span>
            <Globe size={18} className="text-purple-600" />
          </div>
          <div className="text-3xl font-black font-mono text-slate-900">
            {loading ? (
              <Loader2 size={24} className="animate-spin text-slate-400" />
            ) : (
              <>
                {prodi.scopus + prodi.sinta}{' '}
                <span className="text-sm font-normal text-slate-500">Artikel</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-2 text-2xs font-bold">
            <span className="text-purple-700 font-mono">{prodi.scopus} Scopus</span>
            <span className="text-slate-300">•</span>
            <span className="text-blue-700 font-mono">{prodi.sinta} SINTA</span>
          </div>
        </div>

        <div className="card p-5 bg-white border border-emerald-200/80 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-emerald-700 text-xs font-semibold">
            <span>HIBAH TERDANAI</span>
            <Award size={18} className="text-emerald-600" />
          </div>
          <div className="text-3xl font-black font-mono text-slate-900">
            {loading ? (
              <Loader2 size={24} className="animate-spin text-slate-400" />
            ) : (
              <>
                {prodi.dikti + prodi.internal}{' '}
                <span className="text-sm font-normal text-slate-500">Proposal</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-2 text-2xs font-bold">
            <span className="text-emerald-700 font-mono">{prodi.dikti} DIKTI</span>
            <span className="text-slate-300">•</span>
            <span className="text-amber-700 font-mono">{prodi.internal} Internal</span>
          </div>
        </div>

        <div className="card p-5 bg-white border border-amber-200/80 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-amber-700 text-xs font-semibold">
            <span>ALOKASI PAGU DANA</span>
            <TrendingUp size={18} className="text-amber-600" />
          </div>
          <div className="text-2xl font-black font-mono text-slate-900">
            {loading ? <Loader2 size={24} className="animate-spin text-slate-400" /> : formatRupiah(prodi.total_dana)}
          </div>
          <div className="text-2xs text-emerald-600 font-bold flex items-center gap-1">
            <CheckCircle2 size={13} /> Capaian IKU 5: {prodi.capaian_iku}%
          </div>
        </div>
      </div>

      {/* NAVIGATION TAB CONTROLS (ROUNDED-TOP UNDERLINE STANDARD) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-0">
        <div className="flex gap-1 overflow-x-auto">
          <button
            onClick={() => setActiveTab('publikasi')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-t-lg transition-all border-b-2 cursor-pointer whitespace-nowrap ${
              activeTab === 'publikasi'
                ? 'border-[var(--module-primary)] text-[var(--module-primary)] bg-[var(--module-primary-subtle)]'
                : 'border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
          >
            <Globe size={15} />
            <span>Publikasi Jurnal</span>
            <Badge variant={activeTab === 'publikasi' ? 'blue' : 'gray'} className="text-2xs">
              {publikasiList.length}
            </Badge>
          </button>

          <button
            onClick={() => setActiveTab('hibah')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-t-lg transition-all border-b-2 cursor-pointer whitespace-nowrap ${
              activeTab === 'hibah'
                ? 'border-[var(--module-primary)] text-[var(--module-primary)] bg-[var(--module-primary-subtle)]'
                : 'border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
          >
            <Award size={15} />
            <span>Hibah Riset</span>
            <Badge variant={activeTab === 'hibah' ? 'blue' : 'gray'} className="text-2xs">
              {hibahList.length}
            </Badge>
          </button>

          <button
            onClick={() => setActiveTab('hki')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-t-lg transition-all border-b-2 cursor-pointer whitespace-nowrap ${
              activeTab === 'hki'
                ? 'border-[var(--module-primary)] text-[var(--module-primary)] bg-[var(--module-primary-subtle)]'
                : 'border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
          >
            <FileCheck size={15} />
            <span>HKI &amp; Paten</span>
            <Badge variant={activeTab === 'hki' ? 'blue' : 'gray'} className="text-2xs">
              {hkiList.length}
            </Badge>
          </button>
        </div>

        <div className="pb-2 sm:pb-1">
          <Button
            variant="outline"
            icon={<Filter size={16} />}
            style={{ borderColor: 'var(--module-primary, #0d9488)', color: 'var(--module-primary, #0d9488)' }}
            onClick={() => setShowFilter(true)}
          >
            Filter
          </Button>
        </div>
      </div>

      {/* DATA TABLE DISPLAY */}
      {activeTab === 'publikasi' && (
        <DataTable
          columns={publikasiColumns}
          data={filteredPublikasi}
          meta={metaData}
          isLoading={loading}
          emptyMessage="Belum ada riwayat publikasi ilmiah untuk program studi ini"
        />
      )}
      {activeTab === 'hibah' && (
        <DataTable
          columns={hibahColumns}
          data={filteredHibah}
          meta={metaData}
          isLoading={loading}
          emptyMessage="Belum ada riwayat hibah riset untuk program studi ini"
        />
      )}
      {activeTab === 'hki' && (
        <DataTable
          columns={hkiColumns}
          data={filteredHki}
          meta={metaData}
          isLoading={loading}
          emptyMessage="Belum ada riwayat HKI atau paten untuk program studi ini"
        />
      )}

      {/* FILTER DRAWER SLIDE RIGHT-TO-LEFT */}
      <Drawer
        open={showFilter}
        onClose={() => setShowFilter(false)}
        title="Filter Laporan Kinerja Riset Prodi"
        footer={
          <div className="flex justify-between gap-3">
            <Button
              variant="outline"
              icon={<RotateCcw size={16} />}
              onClick={() => {
                setSearch('');
                setAppliedSearch('');
                setShowFilter(false);
              }}
            >
              Reset
            </Button>
            <Button
              onClick={() => {
                setAppliedSearch(search);
                setShowFilter(false);
              }}
            >
              Terapkan Filter
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <Input
            label="Cari Judul / Nama Dosen"
            placeholder="Ketik judul riset atau nama dosen..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </Drawer>

      {/* FOOTER NOTE / CATATAN EVALUASI UPM */}
      <Hero
        badge={
          <span className="flex items-center gap-2 text-primary-200 font-extrabold text-sm tracking-wide">
            <CheckCircle2 size={20} /> REKOMENDASI PENJAMINAN MUTU UPM
          </span>
        }
        title=""
        description={
          <span className="text-xs md:text-sm text-primary-50 leading-relaxed font-semibold max-w-4xl opacity-95 block">
            Capaian IKU 5 Program Studi <strong>{prodi.nama_prodi}</strong> telah diverifikasi oleh Badan Penjaminan Mutu (UPM) Kampus. Seluruh luaran publikasi Scopus, Sinta, dan HKI telah disinkronkan dengan pangkalan data SIPPM.
          </span>
        }
        actions={
          <div className="text-left md:text-right shrink-0 bg-primary-950/80 p-3.5 rounded-xl border border-primary-700/60">
            <div className="text-2xs text-primary-300 uppercase font-black tracking-wider">
              KODE UNIT KERJA
            </div>
            <div className="text-xl font-black text-emerald-300 font-mono">{prodi.kode}</div>
          </div>
        }
      />
    </div>
  );
}
