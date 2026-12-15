'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { AsyncSelect } from '@/components/ui/AsyncSelect';
import { Drawer } from '@/components/ui/Drawer';
import { DataTable, type ColumnDef } from '@/components/ui/DataTable';
import { DropdownMenu } from '@/components/ui/DropdownMenu';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { siakadService } from '@/services/siakad.service';
import { useAuth } from '@/hooks/useAuth';
import { useObeFilterContext } from '@/lib/obe-settings';
import {
  HARI_KELAS_FILTER_OPTIONS,
  MODE_PENILAIAN_LABEL,
  MODE_PENILAIAN_OPTIONS,
  NILAI_HURUF_OPTIONS,
  NILAI_KELAS_SORT_BY_OPTIONS,
  SORT_DIRECTION_OPTIONS,
  SUMBER_NILAI_BADGE,
  SUMBER_NILAI_OPTIONS,
  type ModePenilaianKelas,
  type SumberNilai,
} from '@/lib/constants/siakad.constant';
import {
  Award,
  Filter,
  Download,
  Users,
  CalendarCheck,
  CheckCircle2,
  Clock,
  ExternalLink,
  BookOpen,
  GraduationCap,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { NilaiMahasiswaView } from './_components/NilaiMahasiswaView';
import { RpsDosenList } from '../rps/_components/RpsDosenList';

function SiakadNilaiPengelolaView() {
  const router = useRouter();
  const { user, isSuperAdmin, hasPermission } = useAuth();
  const isPrivileged = useMemo(
    () =>
      isSuperAdmin ||
      hasPermission('siakad.nilai.koreksi.approve') ||
      Boolean((user as { siakad_admin_prodis?: unknown[] } | null)?.siakad_admin_prodis?.length),
    [isSuperAdmin, hasPermission, user]
  );

  const {
    settings: obeSettings,
    loadTahunAkademikOptions,
    getActiveTaLabel,
  } = useObeFilterContext();

  const [activeTab, setActiveTab] = useState<'rekap' | 'kelas'>('rekap');

  const [kelasItems, setKelasItems] = useState<any[]>([]);
  const [meta, setMeta] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);

  const [nilaiItems, setNilaiItems] = useState<any[]>([]);
  const [nilaiMeta, setNilaiMeta] = useState<any>(null);
  const [nilaiLoading, setNilaiLoading] = useState(true);
  const [nilaiPage, setNilaiPage] = useState(1);
  const [nilaiLimit, setNilaiLimit] = useState(25);

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);

  const [showFilter, setShowFilter] = useState(false);
  const [filterSearch, setFilterSearch] = useState('');
  const [filterTahunAkademikId, setFilterTahunAkademikId] = useState('');
  const [filterAngkatan, setFilterAngkatan] = useState('');
  const [filterProdiId, setFilterProdiId] = useState('');
  const [filterSumber, setFilterSumber] = useState('');
  const [filterNilaiHuruf, setFilterNilaiHuruf] = useState('');
  const [filterNilaiMin, setFilterNilaiMin] = useState('');
  const [filterNilaiMax, setFilterNilaiMax] = useState('');
  const [filterHari, setFilterHari] = useState('');
  const [filterModePenilaian, setFilterModePenilaian] = useState('');
  const [filterSortBy, setFilterSortBy] = useState('nama_kelas');
  const [filterSortDir, setFilterSortDir] = useState<'asc' | 'desc'>('asc');

  const [appliedFilters, setAppliedFilters] = useState({
    search: '',
    tahunAkademikId: '',
    angkatan: '',
    prodiId: '',
    sumber: '',
    nilaiHuruf: '',
    nilaiMin: '',
    nilaiMax: '',
    hari: '',
    modePenilaian: '',
    sortBy: 'nama_kelas',
    sortDir: 'asc' as 'asc' | 'desc',
  });

  // Set default tab sesuai hak akses: pengampu murni fokus ke kelas ajar, pengelola prodi/admin melihat rekap semua angkatan
  useEffect(() => {
    if (user && !isPrivileged && !hasPermission('siakad.nilai.read')) {
      setActiveTab('kelas');
    } else if (user && !isPrivileged) {
      setActiveTab('kelas');
    }
  }, [user, isPrivileged, hasPermission]);

  const loadProdiOptions = async (keyword: string) => {
    try {
      const res = await siakadService.getProdi({ search: keyword || undefined, per_page: 50 });
      const list: any[] = res?.data || [];
      return list.map((p: any) => ({ value: String(p.id), label: `${p.nama} (${p.jenjang || '-'})` }));
    } catch {
      return [];
    }
  };

  // Sinkronkan default Tahun Akademik hanya pada tab Kelas agar tab Rekap tetap menampilkan semua angkatan secara default
  useEffect(() => {
    if (activeTab === 'kelas' && obeSettings?.tahun_akademik_id && !appliedFilters.tahunAkademikId) {
      const taIdStr = String(obeSettings.tahun_akademik_id);
      setFilterTahunAkademikId(taIdStr);
      setAppliedFilters((prev) => ({
        ...prev,
        tahunAkademikId: taIdStr,
      }));
    }
  }, [activeTab, obeSettings?.tahun_akademik_id, appliedFilters.tahunAkademikId]);

  const fetchKelasData = useCallback(async () => {
    try {
      setLoading(true);
      const params: Record<string, any> = {
        page,
        per_page: limit,
        sort_by: appliedFilters.sortBy,
        sort_order: appliedFilters.sortDir,
      };
      if (!isPrivileged) {
        params.my_teaching_only = 1;
      }

      if (appliedFilters.tahunAkademikId) {
        params.tahun_akademik_id = Number(appliedFilters.tahunAkademikId);
      }
      if (appliedFilters.prodiId) {
        params.program_studi_id = Number(appliedFilters.prodiId);
      }
      if (appliedFilters.search) {
        params.search = appliedFilters.search;
      }
      if (appliedFilters.hari) {
        params.hari = appliedFilters.hari;
      }
      if (appliedFilters.modePenilaian) {
        params.mode_penilaian = appliedFilters.modePenilaian;
      }

      const res = await siakadService.getKelas(params);
      const raw = res?.data;
      const list: any[] = Array.isArray(raw) ? raw : (raw?.items || raw?.data || []);
      setKelasItems(list);
      setMeta(res?.meta || (raw?.meta ?? null));
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal memuat jadwal kelas');
      setKelasItems([]);
      setMeta(null);
    } finally {
      setLoading(false);
    }
  }, [page, limit, appliedFilters, isPrivileged]);

  const fetchNilaiData = useCallback(async () => {
    try {
      setNilaiLoading(true);
      const params: Record<string, any> = {
        page: nilaiPage,
        per_page: nilaiLimit,
      };
      if (!isPrivileged) {
        params.my_classes_only = 1;
      }
      if (appliedFilters.tahunAkademikId) {
        params.tahun_akademik_id = Number(appliedFilters.tahunAkademikId);
      }
      if (appliedFilters.angkatan) {
        params.angkatan = Number(appliedFilters.angkatan);
      }
      if (appliedFilters.prodiId) {
        params.program_studi_id = Number(appliedFilters.prodiId);
      }
      if (appliedFilters.sumber) {
        params.sumber = appliedFilters.sumber;
      }
      if (appliedFilters.nilaiHuruf) {
        params.nilai_huruf = appliedFilters.nilaiHuruf;
      }
      if (appliedFilters.nilaiMin !== '') {
        params.nilai_min = Number(appliedFilters.nilaiMin);
      }
      if (appliedFilters.nilaiMax !== '') {
        params.nilai_max = Number(appliedFilters.nilaiMax);
      }
      if (appliedFilters.search) {
        params.search = appliedFilters.search;
      }

      const res = await siakadService.getNilai(params);
      setNilaiItems(Array.isArray(res?.data) ? res.data : []);
      setNilaiMeta(res?.meta || null);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal memuat rekap nilai mahasiswa');
      setNilaiItems([]);
      setNilaiMeta(null);
    } finally {
      setNilaiLoading(false);
    }
  }, [nilaiPage, nilaiLimit, appliedFilters, isPrivileged]);

  useEffect(() => {
    if (activeTab === 'kelas') {
      fetchKelasData();
    } else {
      fetchNilaiData();
    }
  }, [activeTab, fetchKelasData, fetchNilaiData]);

  const extractSelectValue = (opt: any): string => {
    if (opt === null || opt === undefined || opt === '') return '';
    if (typeof opt === 'object') {
      return opt.value !== undefined && opt.value !== null ? String(opt.value) : '';
    }
    return String(opt);
  };

  const [filterTahunAkademikLabel, setFilterTahunAkademikLabel] = useState('');

  const handleApplyFilter = () => {
    setAppliedFilters({
      search: filterSearch,
      tahunAkademikId: extractSelectValue(filterTahunAkademikId),
      angkatan: filterAngkatan.trim(),
      prodiId: extractSelectValue(filterProdiId),
      sumber: filterSumber,
      nilaiHuruf: filterNilaiHuruf,
      nilaiMin: filterNilaiMin.trim(),
      nilaiMax: filterNilaiMax.trim(),
      hari: filterHari,
      modePenilaian: filterModePenilaian,
      sortBy: filterSortBy,
      sortDir: filterSortDir,
    });
    setPage(1);
    setNilaiPage(1);
    setShowFilter(false);
  };

  const handleResetFilter = () => {
    setFilterSearch('');
    setFilterTahunAkademikId('');
    setFilterTahunAkademikLabel('');
    setFilterAngkatan('');
    setFilterProdiId('');
    setFilterSumber('');
    setFilterNilaiHuruf('');
    setFilterNilaiMin('');
    setFilterNilaiMax('');
    setFilterHari('');
    setFilterModePenilaian('');
    setFilterSortBy('nama_kelas');
    setFilterSortDir('asc');
    setAppliedFilters({
      search: '',
      tahunAkademikId: '',
      angkatan: '',
      prodiId: '',
      sumber: '',
      nilaiHuruf: '',
      nilaiMin: '',
      nilaiMax: '',
      hari: '',
      modePenilaian: '',
      sortBy: 'nama_kelas',
      sortDir: 'asc',
    });
    setPage(1);
    setNilaiPage(1);
    setShowFilter(false);
  };

  const handleDownloadRekap = async (kelasItem: any) => {
    try {
      setDownloadingId(kelasItem.id);
      const blob = await siakadService.downloadRekapXlsx(kelasItem.id);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const filename = `rekap_nilai_${kelasItem.kode_kelas || kelasItem.id}.xlsx`;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Rekap nilai kelas berhasil diunduh (XLSX)');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Gagal mengunduh berkas rekap nilai');
    } finally {
      setDownloadingId(null);
    }
  };

  const activeTaDisplay =
    appliedFilters.tahunAkademikId
      ? filterTahunAkademikLabel ||
        getActiveTaLabel(appliedFilters.tahunAkademikId) ||
        `Tahun Akademik #${appliedFilters.tahunAkademikId}`
      : 'Semua Periode Akademik (Lintas Angkatan)';

  const nilaiColumns: ColumnDef<any>[] = useMemo(
    () => [
      {
        key: 'no',
        label: '#',
        align: 'center',
        render: (_, index) => {
          const from = nilaiMeta?.from ?? (nilaiPage - 1) * nilaiLimit + 1;
          return <span className="text-2xs font-mono font-bold text-slate-500">{from + index}</span>;
        },
      },
      {
        key: 'mahasiswa',
        label: 'Mahasiswa & Angkatan',
        render: (row) => {
          const m = row.krs_detail?.krs?.mahasiswa;
          return (
            <div className="space-y-0.5 max-w-[230px]">
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-xs font-black text-slate-900">{m?.nim || '-'}</span>
                {m?.angkatan && (
                  <Badge variant="gray" className="text-2xs font-mono font-bold">
                    {m.angkatan}
                  </Badge>
                )}
              </div>
              <p className="text-2xs font-semibold text-slate-700 truncate" title={m?.nama_lengkap}>
                {m?.nama_lengkap || '-'}
              </p>
              <p className="text-2xs text-slate-400 truncate">{m?.program_studi?.nama || '-'}</p>
            </div>
          );
        },
      },
      {
        key: 'ta',
        label: 'Periode',
        align: 'center',
        render: (row) => {
          const ta = row.krs_detail?.krs?.tahun_akademik;
          return (
            <div className="text-center">
              <span className="font-mono text-xs font-bold text-slate-800 block">{ta?.kode || '-'}</span>
              <span className="text-2xs text-slate-400">{ta?.nama || ''}</span>
            </div>
          );
        },
      },
      {
        key: 'mk',
        label: 'Mata Kuliah & Kelas',
        render: (row) => {
          const mk = row.krs_detail?.kelas?.mata_kuliah || row.krs_detail?.mata_kuliah;
          const kls = row.krs_detail?.kelas;
          return (
            <div className="space-y-0.5 max-w-[240px]">
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-xs font-bold text-slate-900">{mk?.kode_mk || '-'}</span>
                {kls?.nama_kelas && (
                  <span className="text-2xs font-bold text-slate-500">• {kls.nama_kelas}</span>
                )}
              </div>
              <p className="text-2xs font-semibold text-slate-600 truncate" title={mk?.nama}>
                {mk?.nama || '-'}
              </p>
            </div>
          );
        },
      },
      {
        key: 'komponen',
        label: 'Harian / UTS / UAS',
        align: 'center',
        render: (row) => (
          <span className="font-mono text-2xs text-slate-600">
            {Number(row.nilai_harian ?? 0).toFixed(0)} / {Number(row.nilai_uts ?? 0).toFixed(0)} / {Number(row.nilai_uas ?? 0).toFixed(0)}
          </span>
        ),
      },
      {
        key: 'nilai_akhir',
        label: 'Akhir',
        align: 'center',
        render: (row) => (
          <span className="font-mono text-xs font-black text-slate-900">
            {Number(row.nilai_akhir ?? 0).toFixed(2)}
          </span>
        ),
      },
      {
        key: 'huruf',
        label: 'Huruf (Mutu)',
        align: 'center',
        render: (row) => {
          const h = String(row.nilai_huruf || '-');
          const variant = h.startsWith('A') ? 'green' : h.startsWith('B') ? 'blue' : h.startsWith('C') ? 'amber' : 'red';
          return (
            <div className="flex items-center justify-center gap-1.5">
              <Badge variant={variant} className="text-2xs font-mono font-black">
                {h}
              </Badge>
              <span className="font-mono text-2xs text-slate-500">({Number(row.bobot_mutu ?? 0).toFixed(2)})</span>
            </div>
          );
        },
      },
      {
        key: 'sumber',
        label: 'Sumber',
        align: 'center',
        render: (row) => {
          const src = String(row.sumber || 'lokal');
          return (
            <Badge variant={SUMBER_NILAI_BADGE[src as SumberNilai] ?? 'gray'} className="text-2xs font-bold uppercase">
              {src}
            </Badge>
          );
        },
      },
      {
        key: 'aksi',
        label: 'Aksi',
        align: 'right',
        render: (row) => {
          const mhsId = row.krs_detail?.krs?.mahasiswa_id;
          const kelasId = row.krs_detail?.kelas_id;
          const items: any[] = [];
          if (mhsId) {
            items.push({
              label: 'Lihat Transkrip Mahasiswa',
              icon: <GraduationCap size={14} />,
              onClick: () => router.push(`/siakad/transkrip?mahasiswa_id=${mhsId}`),
            });
          }
          if (kelasId) {
            items.push({
              label: 'Buka Nilai Kelas',
              icon: <Award size={14} />,
              onClick: () => router.push(`/siakad/nilai/input/${kelasId}`),
            });
          }
          return items.length > 0 ? <DropdownMenu items={items} /> : null;
        },
      },
    ],
    [nilaiMeta, nilaiPage, nilaiLimit, router]
  );

  const columns: ColumnDef<any>[] = useMemo(
    () => [
      {
        key: 'no',
        label: '#',
        align: 'center',
        render: (_, index) => {
          const from = meta?.from ?? (page - 1) * limit + 1;
          return <span className="text-2xs font-mono font-bold text-slate-500">{from + index}</span>;
        },
      },
      {
        key: 'mata_kuliah',
        label: 'Mata Kuliah & Kelas',
        render: (row) => {
          const mk = row.mata_kuliah;
          const kodeMk = mk?.kode_mk || '-';
          const namaMk = mk?.nama || 'Mata Kuliah';
          const prodiName = row.program_studi?.nama || mk?.kurikulum?.program_studi?.nama || '-';

          return (
            <div className="space-y-0.5 max-w-[280px]">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-mono text-xs font-black text-slate-900">{kodeMk}</span>
                <span className="text-xs font-bold text-slate-800">• {row.nama_kelas || row.kode_kelas}</span>
                <span className="px-1.5 py-0.5 bg-slate-100 border border-slate-200 text-slate-600 rounded text-2xs font-bold">
                  {mk?.total_sks || 0} SKS
                </span>
              </div>
              <p className="text-2xs font-semibold text-slate-600 truncate" title={namaMk}>
                {namaMk}
              </p>
              <p className="text-2xs text-slate-400 font-medium">Prodi: {prodiName}</p>
            </div>
          );
        },
      },
      {
        key: 'jadwal',
        label: 'Jadwal & Ruang',
        render: (row) => (
          <div className="space-y-0.5">
            <div className="flex items-center gap-1 text-2xs font-bold text-slate-800">
              <Clock size={12} className="text-[var(--module-primary)] shrink-0" />
              <span>{row.hari || '-'}, {row.jam_mulai || '--:--'} - {row.jam_selesai || '--:--'}</span>
            </div>
            <p className="text-2xs text-slate-500 font-medium">
              Ruang: {row.ruangan?.nama || row.ruangan?.kode || 'Online / Virtual'}
            </p>
          </div>
        ),
      },
      {
        key: 'peserta',
        label: 'Peserta KRS',
        align: 'center',
        render: (row) => {
          const count = row.krs_details_aktif_count ?? row.krs_details_count ?? 0;
          const kapasitas = row.kapasitas || 0;
          return (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-50 border border-slate-200">
              <Users size={12} className="text-slate-500" />
              <span className="text-xs font-bold font-mono text-slate-800">
                {count} / {kapasitas}
              </span>
            </div>
          );
        },
      },
      {
        key: 'status_penilaian',
        label: 'Status Penilaian',
        align: 'center',
        render: (row) => {
          const mode = String(row.tahun_akademik?.mode_penilaian || 'semi_obe') as ModePenilaianKelas;
          return (
            <div className="flex flex-col items-center gap-1">
              <Badge variant="purple" className="text-2xs font-black uppercase">
                {MODE_PENILAIAN_LABEL[mode] || 'Konvensional'}
              </Badge>
              <span className="text-2xs text-slate-400 font-medium flex items-center gap-1">
                <CheckCircle2 size={10} className="text-emerald-500" />
                Matriks Siap
              </span>
            </div>
          );
        },
      },
      {
        key: 'opsi',
        label: 'Opsi / Penilaian',
        align: 'right',
        render: (row) => {
          const isDownloading = downloadingId === row.id;
          return (
            <div className="flex items-center justify-end">
              <DropdownMenu
                items={[
                  {
                    label: 'Input Nilai OBE (Matriks)',
                    icon: <Award size={14} />,
                    onClick: () => router.push(`/siakad/nilai/input/${row.id}`),
                  },
                  {
                    label: isDownloading ? 'Mengunduh...' : 'Unduh Rekap Nilai (XLSX)',
                    icon: <Download size={14} />,
                    disabled: isDownloading,
                    onClick: () => handleDownloadRekap(row),
                  },
                  {
                    label: 'Jadwal & Absensi Kelas',
                    icon: <CalendarCheck size={14} />,
                    onClick: () => router.push(`/siakad/perkuliahan/kelas/${row.id}/absensi`),
                  },
                  {
                    label: 'Dokumen RPS Kelas',
                    icon: <ExternalLink size={14} />,
                    onClick: () => router.push(`/siakad/perkuliahan/kelas/${row.id}/rps`),
                  },
                ]}
              />
            </div>
          );
        },
      },
    ],
    [meta, page, limit, downloadingId, router]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Penilaian Perkuliahan & Asesmen OBE"
        description="Portal terpadu dosen pengampu untuk input nilai instrumen CPMK, kalkulasi otomatis nilai akhir KHS, dan unduh rekap nilai perkuliahan."
        breadcrumbs={[
          { label: 'SIAKAD', href: '/siakad' },
          { label: 'Penilaian Perkuliahan' },
        ]}
        action={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              icon={<Filter size={16} />}
              onClick={() => setShowFilter(true)}
              className="text-xs font-bold"
              style={{ borderColor: 'var(--module-primary)', color: 'var(--module-primary)' }}
            >
              Filter
            </Button>
          </div>
        }
      />

      {/* Banner Konteks Tahun Akademik & Tab Mode */}
      <Card className="p-4 bg-white border rounded-2xl shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[var(--module-primary-subtle)] text-[var(--module-primary)]">
              <CalendarCheck size={20} />
            </div>
            <div>
              <p className="text-2xs uppercase tracking-wider font-extrabold text-slate-400">Cakupan Data Penilaian</p>
              <h3 className="text-sm font-extrabold text-slate-900">
                {activeTab === 'rekap'
                  ? (appliedFilters.angkatan ? `Angkatan ${appliedFilters.angkatan} • ` : 'Semua Angkatan • ') + activeTaDisplay
                  : activeTaDisplay}
              </h3>
              <p className="text-2xs text-slate-500 mt-0.5">
                {activeTab === 'rekap'
                  ? 'Menampilkan seluruh rekaman nilai mahasiswa lintas angkatan (termasuk hasil migrasi Legacy & PDDikti).'
                  : isPrivileged
                  ? 'Menampilkan daftar kelas perkuliahan pada periode terpilih.'
                  : 'Menampilkan daftar mata kuliah dan kelas yang Anda ampu pada periode ini.'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <Button
              variant="outline"
              icon={<GraduationCap size={13} />}
              className="text-2xs font-bold py-1 px-3 h-8"
              onClick={() => router.push('/siakad/transkrip')}
            >
              Transkrip Mahasiswa
            </Button>
            <Button
              variant="outline"
              icon={<Award size={13} />}
              className="text-2xs font-bold py-1 px-3 h-8"
              onClick={() => router.push('/siakad/khs')}
            >
              Monitoring Pengesahan KHS
            </Button>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <div className="inline-flex rounded-xl bg-slate-100 p-1 gap-1 self-start">
            <button
              type="button"
              onClick={() => setActiveTab('rekap')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                activeTab === 'rekap'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <GraduationCap size={14} className={activeTab === 'rekap' ? 'text-[var(--module-primary)]' : 'text-slate-400'} />
              Rekap Nilai Semua Angkatan
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('kelas')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                activeTab === 'kelas'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BookOpen size={14} className={activeTab === 'kelas' ? 'text-[var(--module-primary)]' : 'text-slate-400'} />
              Daftar Kelas Perkuliahan
            </button>
          </div>
        </div>
      </Card>

      {activeTab === 'rekap' ? (
        <Card className="p-0 bg-white border border-slate-200 rounded-2xl shadow-2xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between flex-wrap gap-2">
            <div>
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                <Award size={15} className="text-[var(--module-primary)]" />
                Direktori Nilai Mahasiswa (Semua Angkatan)
              </h4>
              <p className="text-2xs text-slate-500 mt-0.5">
                Gunakan tombol Filter untuk menyaring Angkatan, Tahun Akademik, Program Studi, Rentang Nilai, Nilai Huruf, atau Sumber Data.
              </p>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {appliedFilters.angkatan && (
                <Badge variant="purple" className="text-2xs">Angkatan {appliedFilters.angkatan}</Badge>
              )}
              {appliedFilters.nilaiHuruf && (
                <Badge variant="green" className="text-2xs">Huruf: {appliedFilters.nilaiHuruf}</Badge>
              )}
              {(appliedFilters.nilaiMin !== '' || appliedFilters.nilaiMax !== '') && (
                <Badge variant="blue" className="text-2xs">
                  Nilai: {appliedFilters.nilaiMin || '0'}–{appliedFilters.nilaiMax || '100'}
                </Badge>
              )}
              {appliedFilters.sumber && (
                <Badge variant="amber" className="text-2xs uppercase">Sumber: {appliedFilters.sumber}</Badge>
              )}
              {appliedFilters.search && (
                <Badge variant="blue" className="text-2xs">
                  Pencarian: &quot;{appliedFilters.search}&quot;
                </Badge>
              )}
            </div>
          </div>

          <DataTable
            columns={nilaiColumns}
            data={nilaiItems}
            isLoading={nilaiLoading}
            meta={nilaiMeta}
            onPageChange={setNilaiPage}
            onLimitChange={(newLimit) => {
              setNilaiLimit(newLimit);
              setNilaiPage(1);
            }}
            emptyMessage="Belum ada data nilai yang cocok dengan filter saat ini."
          />
        </Card>
      ) : (
        <Card className="p-0 bg-white border border-slate-200 rounded-2xl shadow-2xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                <BookOpen size={15} className="text-[var(--module-primary)]" />
                {isPrivileged ? 'Daftar Kelas Perkuliahan' : 'Daftar Kelas Perkuliahan Anda'}
              </h4>
              <p className="text-2xs text-slate-500 mt-0.5">
                Pilih kelas untuk melihat rincian nilai mahasiswa atau menginputkan nilai komponen.
              </p>
            </div>
            {appliedFilters.search && (
              <Badge variant="blue" className="text-2xs">
                Pencarian: &quot;{appliedFilters.search}&quot;
              </Badge>
            )}
          </div>

          <DataTable
            columns={columns}
            data={kelasItems}
            isLoading={loading}
            meta={meta}
            onPageChange={setPage}
            onLimitChange={setLimit}
            emptyMessage="Tidak ada jadwal kelas yang ditemukan pada filter saat ini."
          />
        </Card>
      )}

      {/* Filter Drawer */}
      <Drawer
        open={showFilter}
        onClose={() => setShowFilter(false)}
        title={activeTab === 'rekap' ? 'Filter Rekap Nilai Semua Angkatan' : 'Filter Kelas Penilaian'}
        footer={
          <div className="flex items-center justify-between gap-3 w-full">
            <Button variant="secondary" onClick={handleResetFilter} className="w-1/2 text-xs font-bold">
              Reset Filter
            </Button>
            <Button variant="primary" onClick={handleApplyFilter} className="w-1/2 text-xs font-bold">
              Terapkan
            </Button>
          </div>
        }
      >
        <div className="space-y-4 text-xs">
          <Input
            label={activeTab === 'rekap' ? 'Cari NIM / Nama Mahasiswa / Mata Kuliah' : 'Cari Nama Kelas / Mata Kuliah'}
            placeholder="Ketik NIM, nama, atau kode MK..."
            value={filterSearch}
            onChange={(e) => setFilterSearch(e.target.value)}
          />

          <AsyncSelect
            label="Tahun Akademik"
            placeholder="Semua Periode..."
            loadOptions={loadTahunAkademikOptions}
            value={filterTahunAkademikId}
            onChange={(opt: any) => {
              const val = extractSelectValue(opt);
              setFilterTahunAkademikId(val);
              setFilterTahunAkademikLabel(val ? String(opt?.cleanLabel || opt?.label || '') : '');
            }}
            isClearable
            defaultOptions
          />

          <AsyncSelect
            label="Program Studi"
            placeholder="Semua Program Studi..."
            loadOptions={loadProdiOptions}
            value={filterProdiId}
            onChange={(opt: any) => setFilterProdiId(extractSelectValue(opt))}
            isClearable
            defaultOptions
          />

          {activeTab === 'rekap' && (
            <>
              <Input
                label="Angkatan Mahasiswa"
                type="number"
                placeholder="Contoh: 2022 (kosong = semua)"
                value={filterAngkatan}
                onChange={(e) => setFilterAngkatan(e.target.value)}
              />

              <Select
                label="Nilai Huruf"
                value={filterNilaiHuruf}
                options={NILAI_HURUF_OPTIONS}
                onChange={(val) => setFilterNilaiHuruf(extractSelectValue(val))}
              />

              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Nilai Akhir Min"
                  type="number"
                  step="0.01"
                  placeholder="0"
                  value={filterNilaiMin}
                  onChange={(e) => setFilterNilaiMin(e.target.value)}
                />
                <Input
                  label="Nilai Akhir Max"
                  type="number"
                  step="0.01"
                  placeholder="100"
                  value={filterNilaiMax}
                  onChange={(e) => setFilterNilaiMax(e.target.value)}
                />
              </div>

              <Select
                label="Sumber Data Nilai"
                value={filterSumber}
                options={SUMBER_NILAI_OPTIONS}
                onChange={(val) => setFilterSumber(extractSelectValue(val))}
              />
            </>
          )}

          {activeTab === 'kelas' && (
            <>
              <Select
                label="Hari Perkuliahan"
                value={filterHari}
                options={HARI_KELAS_FILTER_OPTIONS}
                onChange={(val) => setFilterHari(extractSelectValue(val))}
              />

              <Select
                label="Status Penilaian"
                value={filterModePenilaian}
                options={MODE_PENILAIAN_OPTIONS}
                onChange={(val) => setFilterModePenilaian(extractSelectValue(val))}
              />

              <div className="grid grid-cols-2 gap-3">
                <Select
                  label="Urutkan Berdasarkan"
                  value={filterSortBy}
                  options={NILAI_KELAS_SORT_BY_OPTIONS}
                  onChange={(val) => setFilterSortBy(extractSelectValue(val) || 'nama_kelas')}
                />
                <Select
                  label="Arah Urutan"
                  value={filterSortDir}
                  options={SORT_DIRECTION_OPTIONS}
                  onChange={(val) => setFilterSortDir((extractSelectValue(val) as 'asc' | 'desc') || 'asc')}
                />
              </div>
            </>
          )}
        </div>
      </Drawer>
    </div>
  );
}

// Satu alamat, dua tampilan: mahasiswa melihat nilainya sendiri per semester;
// dosen pengampu dan pengelola memakai portal penilaian kelas/rekap.
export default function SiakadNilaiPortalPage() {
  const { hasRole, isSuperAdmin, hasPermission } = useAuth();
  const isMahasiswa = hasRole('mahasiswa') && !isSuperAdmin && !hasPermission('siakad.nilai.koreksi.approve');
  if (isMahasiswa) return <NilaiMahasiswaView />;
  const isDosen = hasRole('dosen') && !isSuperAdmin && !hasPermission('siakad.nilai.koreksi.approve');
  return isDosen ? <RpsDosenList mode="nilai" /> : <SiakadNilaiPengelolaView />;
}
