'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  Building2,
  Filter,
  Eye,
  RotateCcw,
  BookOpen,
  Award,
  Users,
  ShieldAlert,
  FileSpreadsheet,
} from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Drawer } from '@/components/ui/Drawer';
import { DataTable, ColumnDef } from '@/components/ui/DataTable';
import { Badge } from '@/components/ui/Badge';
import { DropdownMenu } from '@/components/ui/DropdownMenu';
import { simpegService } from '@/services/simpeg.service';
import { sippmService } from '@/services/sippm.service';
import { exportSippmExcel } from '@/lib/sippm/export';
import { useAuth } from '@/hooks/useAuth';
import type { PaginationMeta } from '@/types/api.types';
import toast from 'react-hot-toast';

interface ProdiMonitoringRow {
  id: string | number;
  kode: string;
  nama: string;
  fakultas: string;
  pimpinan_unit: string;
  target_scopus: number;
  target_sinta: number;
  target_hki: number;
  capaian_iku: number;
  total_dosen: number;
  status: 'mencapai' | 'dalam_progres' | 'perlu_perhatian';
}

export default function LaporanProdiPage() {
  const router = useRouter();
  const { hasPermission } = useAuth();

  const canRead =
    hasPermission('sippm.iku5.read') ||
    hasPermission('sippm.reviewer.read') ||
    hasPermission('sippm.proposal.finalize');

  const [loading, setLoading] = useState(true);
  const [allFilteredProdi, setAllFilteredProdi] = useState<ProdiMonitoringRow[]>([]);
  const [prodiList, setProdiList] = useState<ProdiMonitoringRow[]>([]);

  // Filter Drawer & Pagination state
  const [showFilter, setShowFilter] = useState(false);
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [appliedStatus, setAppliedStatus] = useState('');
  const [filterOrderBy, setFilterOrderBy] = useState('nama');
  const [filterOrderDir, setFilterOrderDir] = useState<'asc' | 'desc'>('asc');
  const [appliedOrderBy, setAppliedOrderBy] = useState('nama');
  const [appliedOrderDir, setAppliedOrderDir] = useState<'asc' | 'desc'>('asc');
  const [exporting, setExporting] = useState(false);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [meta, setMeta] = useState<PaginationMeta>({
    current_page: 1,
    per_page: 10,
    total: 0,
    last_page: 1,
    from: 0,
    to: 0,
  });

  const fetchData = useCallback(async () => {
    if (!canRead) return;
    try {
      setLoading(true);

      const [resUnitKerja, resIku, resDosen, resPublikasi, resHki] = await Promise.allSettled([
        simpegService.getUnitKerjaList({ per_page: 100 }),
        sippmService.indexIku5Standards({ per_page: 100 } as any),
        simpegService.getPegawaiList({ per_page: 200, jenis_pegawai: 'dosen' }),
        sippmService.indexPublikasi({ per_page: 200 }),
        sippmService.indexHki({ per_page: 200 }),
      ]);

      const units: any[] =
        resUnitKerja.status === 'fulfilled' && resUnitKerja.value?.data
          ? Array.isArray(resUnitKerja.value.data)
            ? resUnitKerja.value.data
            : (resUnitKerja.value.data as any)?.data || []
          : [];

      const ikuStandards: any[] =
        resIku.status === 'fulfilled' && resIku.value?.data
          ? Array.isArray(resIku.value.data)
            ? resIku.value.data
            : (resIku.value.data as any)?.data || []
          : [];

      const allDosen: any[] =
        resDosen.status === 'fulfilled' && resDosen.value?.data
          ? Array.isArray(resDosen.value.data)
            ? resDosen.value.data
            : (resDosen.value.data as any)?.data || []
          : [];

      const allPublikasi: any[] =
        resPublikasi.status === 'fulfilled' && resPublikasi.value?.data
          ? Array.isArray(resPublikasi.value.data)
            ? resPublikasi.value.data
            : (resPublikasi.value.data as any)?.data || []
          : [];

      const allHki: any[] =
        resHki.status === 'fulfilled' && resHki.value?.data
          ? Array.isArray(resHki.value.data)
            ? resHki.value.data
            : (resHki.value.data as any)?.data || []
          : [];

      // Filter only prodi / academic units
      const prodiUnits = units.filter(
        (u) =>
          u.jenis_unit === 'prodi' ||
          u.jenis_unit === 'akademik' ||
          (u.nama || '').toLowerCase().includes('prodi') ||
          (u.nama || '').toLowerCase().includes('jurusan') ||
          (u.nama || '').toLowerCase().includes('teknik') ||
          (u.nama || '').toLowerCase().includes('sistem') ||
          (u.nama || '').toLowerCase().includes('manajemen') ||
          (u.nama || '').toLowerCase().includes('komputer') ||
          (u.nama || '').toLowerCase().includes('informatika')
      );

      const displayUnits = prodiUnits.length > 0 ? prodiUnits : units.slice(0, 10);

      const rows: ProdiMonitoringRow[] = displayUnits.map((u, index) => {
        const std = ikuStandards.find(
          (s) => Number(s.unit_kerja_id) === Number(u.id) || String(s.prodi_id) === String(u.id)
        );

        const targetScopus = Number(std?.target_publikasi_scopus ?? std?.target_scopus ?? 0);
        const targetSinta = Number(std?.target_publikasi_sinta ?? std?.target_sinta ?? 0);
        const targetHki = Number(std?.target_hki_paten ?? std?.target_hki ?? 0);

        // Filter dosen whose homebase unit is this prodi
        const prodiDosen = allDosen.filter(
          (d) => Number(d.unit_kerja_id) === Number(u.id) || Number(d.unit_kerja?.id) === Number(u.id)
        );
        const dosenIds = new Set(prodiDosen.map((d) => Number(d.id)));

        // Real counts of publications & HKI produced by dosen of this prodi
        const prodiPublikasi = allPublikasi.filter(
          (p) => dosenIds.has(Number(p.pegawai_id)) || (p.pegawai?.id && dosenIds.has(Number(p.pegawai.id)))
        );
        const actualScopus = prodiPublikasi.filter((p) => {
          const idx = (p.indexing || '').toLowerCase();
          return idx.includes('scopus') || idx.includes('wos') || (p.jenis_publikasi || '').includes('internasional');
        }).length;
        const actualSinta = prodiPublikasi.filter((p) => {
          const idx = (p.indexing || '').toLowerCase();
          return idx.includes('sinta') || (p.jenis_publikasi || '').includes('nasional');
        }).length;

        const prodiHki = allHki.filter(
          (h) => dosenIds.has(Number(h.pegawai_id)) || (h.pegawai?.id && dosenIds.has(Number(h.pegawai.id)))
        );
        const actualHki = prodiHki.length;

        const totalTarget = targetScopus + targetSinta + targetHki;
        const totalActual = actualScopus + actualSinta + actualHki;

        let capaian = 0;
        if (totalTarget > 0) {
          capaian = Math.round((totalActual / totalTarget) * 100);
        } else if (totalActual > 0) {
          capaian = 100;
        }

        return {
          id: u.id,
          kode: u.kode || `P${String(index + 1).padStart(2, '0')}`,
          nama: u.nama,
          fakultas: u.parent?.nama || '-',
          pimpinan_unit: u.kepala_pegawai?.nama_lengkap || u.kepalaPegawai?.nama_lengkap || '-',
          target_scopus: targetScopus,
          target_sinta: targetSinta,
          target_hki: targetHki,
          capaian_iku: capaian,
          total_dosen: prodiDosen.length,
          status: capaian >= 100 ? 'mencapai' : capaian >= 50 ? 'dalam_progres' : 'perlu_perhatian',
        };
      });

      // Filter by search, status & sort
      const filtered = rows.filter((r) => {
        const matchSearch =
          r.nama.toLowerCase().includes(appliedSearch.toLowerCase()) ||
          r.kode.toLowerCase().includes(appliedSearch.toLowerCase()) ||
          r.fakultas.toLowerCase().includes(appliedSearch.toLowerCase()) ||
          r.pimpinan_unit.toLowerCase().includes(appliedSearch.toLowerCase());
        const matchStatus = !appliedStatus || r.status === appliedStatus;
        return matchSearch && matchStatus;
      });

      filtered.sort((a, b) => {
        const valA = (a as any)[appliedOrderBy] ?? '';
        const valB = (b as any)[appliedOrderBy] ?? '';
        if (typeof valA === 'number' && typeof valB === 'number') {
          return appliedOrderDir === 'asc' ? valA - valB : valB - valA;
        }
        return appliedOrderDir === 'asc'
          ? String(valA).localeCompare(String(valB))
          : String(valB).localeCompare(String(valA));
      });

      setAllFilteredProdi(filtered);
      const total = filtered.length;
      const start = (page - 1) * limit;
      const paginated = filtered.slice(start, start + limit);

      setProdiList(paginated);
      setMeta({
        current_page: page,
        per_page: limit,
        total,
        last_page: Math.ceil(total / limit) || 1,
        from: total > 0 ? start + 1 : 0,
        to: Math.min(start + limit, total),
      });
    } catch (err: any) {
      console.error('Failed to load prodi monitoring list', err);
      toast.error('Gagal memuat daftar monitoring program studi');
    } finally {
      setLoading(false);
    }
  }, [canRead, page, limit, appliedSearch, appliedStatus, appliedOrderBy, appliedOrderDir]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (appliedSearch !== search) {
        setAppliedSearch(search);
        setPage(1);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [search, appliedSearch]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleApplyFilter = () => {
    setAppliedSearch(search);
    setAppliedStatus(filterStatus);
    setAppliedOrderBy(filterOrderBy);
    setAppliedOrderDir(filterOrderDir);
    setPage(1);
    setShowFilter(false);
  };

  const handleResetFilter = () => {
    setSearch('');
    setAppliedSearch('');
    setFilterStatus('');
    setAppliedStatus('');
    setFilterOrderBy('nama');
    setFilterOrderDir('asc');
    setAppliedOrderBy('nama');
    setAppliedOrderDir('asc');
    setPage(1);
    setShowFilter(false);
  };

  const handleExportExcel = async () => {
    if (allFilteredProdi.length === 0) {
      toast.error('Tidak ada data monitoring prodi untuk diekspor');
      return;
    }
    try {
      setExporting(true);
      await exportSippmExcel(
        'monitoring_capaian_iku5_prodi',
        'Monitoring Prodi IKU 5',
        allFilteredProdi.map((row, idx) => ({
          No: idx + 1,
          'Kode Prodi': row.kode,
          'Program Studi': row.nama,
          Fakultas: row.fakultas,
          'Pimpinan Unit': row.pimpinan_unit,
          'Jumlah Dosen': row.total_dosen,
          'Target Scopus': row.target_scopus,
          'Target SINTA': row.target_sinta,
          'Target HKI': row.target_hki,
          'Capaian IKU 5 (%)': row.capaian_iku,
          Status: row.status === 'mencapai' ? 'Target Tercapai' : row.status === 'dalam_progres' ? 'Dalam Progres' : 'Perhatian',
        }))
      );
      toast.success(`Berhasil mengekspor ${allFilteredProdi.length} data monitoring prodi`);
    } catch {
      toast.error('Gagal mengekspor data monitoring prodi');
    } finally {
      setExporting(false);
    }
  };

  const columns: ColumnDef<ProdiMonitoringRow>[] = [
    {
      key: 'nama',
      label: 'PROGRAM STUDI',
      render: (row) => (
        <div className="space-y-0.5">
          <div className="font-bold text-slate-900 text-xs">{row.nama}</div>
          <div className="text-2xs text-slate-500 font-mono">
            {row.kode} • {row.fakultas}
          </div>
        </div>
      ),
    },
    {
      key: 'pimpinan_unit',
      label: 'PIMPINAN & DOSEN',
      render: (row) => (
        <div className="space-y-0.5">
          <div className="font-medium text-slate-800 text-xs">{row.pimpinan_unit}</div>
          <div className="text-2xs text-slate-500 flex items-center gap-1">
            <Users size={12} className="text-slate-400" />
            <span>{row.total_dosen} Dosen Homebase</span>
          </div>
        </div>
      ),
    },
    {
      key: 'targets',
      label: 'TARGET OUTPUT IKU 5',
      render: (row) => (
        <div className="flex items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 text-2xs font-semibold border border-blue-200">
            <BookOpen size={10} /> Scopus: {row.target_scopus}
          </span>
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-2xs font-semibold border border-emerald-200">
            <BookOpen size={10} /> Sinta: {row.target_sinta}
          </span>
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 text-2xs font-semibold border border-purple-200">
            <Award size={10} /> HKI: {row.target_hki}
          </span>
        </div>
      ),
    },
    {
      key: 'capaian_iku',
      label: 'CAPAIAN IKU 5',
      render: (row) => (
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-black text-slate-900">{row.capaian_iku}%</span>
            {row.status === 'mencapai' ? (
              <Badge variant="green" className="text-2xs">
                Target Tercapai
              </Badge>
            ) : row.status === 'dalam_progres' ? (
              <Badge variant="yellow" className="text-2xs">
                Dalam Progres
              </Badge>
            ) : (
              <Badge variant="red" className="text-2xs">
                Perhatian
              </Badge>
            )}
          </div>
          <div className="w-28 bg-slate-100 rounded-full h-1.5 overflow-hidden">
            <div
              className={`h-full rounded-full ${
                row.capaian_iku >= 100
                  ? 'bg-emerald-500'
                  : row.capaian_iku >= 75
                  ? 'bg-amber-500'
                  : 'bg-rose-500'
              }`}
              style={{ width: `${Math.min(100, row.capaian_iku)}%` }}
            />
          </div>
        </div>
      ),
    },
    {
      key: 'aksi',
      label: 'AKSI',
      align: 'right',
      render: (row) => (
        <DropdownMenu
          items={[
            {
              label: 'Detail Laporan Monev',
              icon: <Eye size={14} className="text-primary-600" />,
              onClick: () => router.push(`/sippm/prodi/${row.id}/laporan`),
            },
          ]}
        />
      ),
    },
  ];

  if (!canRead) {
    return (
      <div className="animate-fade-in space-y-6">
        <PageHeader
          title="Laporan & Monitoring Prodi"
          description="Monitoring pelaksanaan riset dan pencapaian IKU 5 di setiap Program Studi"
        />
        <div className="card p-6 text-center">
          <ShieldAlert size={56} className="mx-auto mb-4 opacity-40 text-rose-500" />
          <h2 className="text-xl font-bold mb-2">Akses Ditolak / Dibatasi</h2>
          <p className="max-w-[500px] mx-auto opacity-70">
            Peran Anda saat ini tidak memiliki permission untuk melihat monitoring prodi SIPPM.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader
        title="Laporan & Monitoring Prodi"
        description="Monitoring pelaksanaan riset, publikasi, pengabdian masyarakat, dan IKU 5 per Program Studi"
        action={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              icon={<Filter size={16} />}
              style={{ borderColor: 'var(--module-primary, #0d9488)', color: 'var(--module-primary, #0d9488)' }}
              onClick={() => setShowFilter(true)}
            >
              Filter
            </Button>
          </div>
        }
      />

      <DataTable
        columns={columns}
        data={prodiList}
        isLoading={loading}
        meta={meta}
        onPageChange={(p: number) => setPage(p)}
        onLimitChange={(l: number) => {
          setLimit(l);
          setPage(1);
        }}
        emptyMessage="Belum ada data Program Studi yang terdaftar"
      />

      {/* Filter Drawer */}
      <Drawer
        open={showFilter}
        onClose={() => setShowFilter(false)}
        title="Filter Monitoring Prodi"
        footer={
          <div className="flex justify-between gap-3">
            <Button
              variant="outline"
              icon={<RotateCcw size={16} />}
              onClick={handleResetFilter}
            >
              Reset
            </Button>
            <Button onClick={handleApplyFilter}>
              Terapkan Filter
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <Input
            label="Pencarian"
            placeholder="Cari nama prodi, kode, fakultas, atau pimpinan..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <Select
            label="Status Capaian IKU 5"
            value={filterStatus}
            onChange={(val) => setFilterStatus(val)}
            options={[
              { value: '', label: 'Semua Status' },
              { value: 'mencapai', label: 'Target Tercapai (>= 100%)' },
              { value: 'dalam_progres', label: 'Dalam Progres (50% - 99%)' },
              { value: 'perlu_perhatian', label: 'Perlu Perhatian (< 50%)' },
            ]}
          />

          <hr className="border-t border-slate-200 my-2" />

          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Urutkan Berdasarkan"
              value={filterOrderBy}
              onChange={(val) => setFilterOrderBy(val)}
              options={[
                { value: 'nama', label: 'Nama Prodi' },
                { value: 'kode', label: 'Kode Prodi' },
                { value: 'fakultas', label: 'Fakultas' },
                { value: 'total_dosen', label: 'Jumlah Dosen' },
                { value: 'target_scopus', label: 'Target Scopus' },
                { value: 'target_sinta', label: 'Target SINTA' },
                { value: 'target_hki', label: 'Target HKI' },
                { value: 'capaian_iku', label: 'Capaian IKU' },
              ]}
            />
            <Select
              label="Arah Urutan"
              value={filterOrderDir}
              onChange={(val) => setFilterOrderDir(val as 'asc' | 'desc')}
              options={[
                { value: 'asc', label: 'Naik (A-Z)' },
                { value: 'desc', label: 'Turun (Z-A)' },
              ]}
            />
          </div>

          <div className="pt-2 border-t border-slate-200 space-y-2">
            <Button
              variant="outline"
              className="w-full"
              icon={<FileSpreadsheet size={16} />}
              loading={exporting}
              onClick={() => {
                setShowFilter(false);
                handleExportExcel();
              }}
              style={{
                borderColor: 'var(--module-primary)',
                color: 'var(--module-primary)',
              }}
            >
              Export Excel
            </Button>
          </div>
        </div>
      </Drawer>
    </div>
  );
}
