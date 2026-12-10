'use client';

import { Suspense, useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Award,
  FileCheck,
  GraduationCap,
  Plus,
  Filter,
  ExternalLink,
  Edit2,
  Trash2,
  Calendar,
  Building,
  RotateCcw,
} from 'lucide-react';
import toast from 'react-hot-toast';

import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Drawer } from '@/components/ui/Drawer';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable, type ColumnDef } from '@/components/ui/DataTable';
import { Badge } from '@/components/ui/Badge';
import { DropdownMenu } from '@/components/ui/DropdownMenu';
import { simpegKompetensiService } from '@/services/simpeg.kompetensi.service';
import { useAuth } from '@/hooks/useAuth';
import { getApiErrorMessage } from '@/lib/utils';
import type { KompetensiTabType } from '@/components/simpeg/KompetensiFormView';
import type {
  SertifikasiDosen,
  RiwayatTes,
  RiwayatPelatihan,
} from '@/types/simpeg.kompetensi.types';
import type { PaginationMeta } from '@/types/api.types';

const SORT_OPTIONS_BY_TAB: Record<KompetensiTabType, { value: string; label: string }[]> = {
  sertifikasi: [
    { value: 'created_at', label: 'Tanggal Dibuat' },
    { value: 'tahun_sertifikasi', label: 'Tahun Sertifikasi' },
    { value: 'nama_sertifikat', label: 'Nama Sertifikat' },
  ],
  tes: [
    { value: 'created_at', label: 'Tanggal Dibuat' },
    { value: 'tahun', label: 'Tahun Tes' },
    { value: 'skor', label: 'Skor' },
    { value: 'nama_tes', label: 'Nama Tes' },
  ],
  pelatihan: [
    { value: 'created_at', label: 'Tanggal Dibuat' },
    { value: 'tanggal_mulai', label: 'Tanggal Mulai' },
    { value: 'nama_kegiatan', label: 'Nama Kegiatan' },
  ],
};

const SORT_DIRECTION_OPTIONS = [
  { value: 'desc', label: 'Terbaru / Z - A' },
  { value: 'asc', label: 'Terlama / A - Z' },
];

function resolveTab(param: string | null): KompetensiTabType {
  if (param === 'tes') return 'tes';
  if (param === 'pelatihan') return 'pelatihan';
  return 'sertifikasi';
}

function KompetensiContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isAdmin, hasPermission } = useAuth();
  const isManager = isAdmin || hasPermission('simpeg.kompetensi.manage');

  const [activeTab, setActiveTab] = useState<KompetensiTabType>(() => resolveTab(searchParams.get('tab')));

  // List States
  const [sertifikasiList, setSertifikasiList] = useState<SertifikasiDosen[]>([]);
  const [tesList, setTesList] = useState<RiwayatTes[]>([]);
  const [pelatihanList, setPelatihanList] = useState<RiwayatPelatihan[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showFilter, setShowFilter] = useState(false);
  const [filterOrderBy, setFilterOrderBy] = useState('created_at');
  const [filterOrderDir, setFilterOrderDir] = useState<'asc' | 'desc'>('desc');
  const [meta, setMeta] = useState<PaginationMeta>({
    current_page: 1,
    per_page: 15,
    total: 0,
    last_page: 1,
    from: 0,
    to: 0,
  });

  // Confirm Delete
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    setActiveTab(resolveTab(searchParams.get('tab')));
  }, [searchParams]);

  const handleTabChange = (nextTab: KompetensiTabType) => {
    setActiveTab(nextTab);
    setFilterOrderBy('created_at');
    setFilterOrderDir('desc');
    router.replace(`/simpeg/kompetensi${nextTab === 'sertifikasi' ? '' : `?tab=${nextTab}`}`, { scroll: false });
  };

  // Fetch Tab Data
  const fetchData = useCallback(
    async (page = 1, limit = 15) => {
      setIsLoading(true);
      try {
        const params = {
          page,
          per_page: limit,
          search: search || undefined,
          sort_by: filterOrderBy,
          sort_order: filterOrderDir,
        };

        if (activeTab === 'sertifikasi') {
          const res = await simpegKompetensiService.getSertifikasiList(params);
          setSertifikasiList(res.data || []);
          if (res.meta) setMeta(res.meta);
        } else if (activeTab === 'tes') {
          const res = await simpegKompetensiService.getTesList(params);
          setTesList(res.data || []);
          if (res.meta) setMeta(res.meta);
        } else {
          const res = await simpegKompetensiService.getPelatihanList(params);
          setPelatihanList(res.data || []);
          if (res.meta) setMeta(res.meta);
        }
      } catch (err: any) {
        toast.error(getApiErrorMessage(err, 'Gagal memuat data'));
      } finally {
        setIsLoading(false);
      }
    },
    [activeTab, search, filterOrderBy, filterOrderDir]
  );

  useEffect(() => {
    fetchData(1, meta.per_page);
  }, [fetchData, meta.per_page]);

  const handleGoCreate = () => {
    router.push(`/simpeg/kompetensi/create?tab=${activeTab}`);
  };

  const handleGoEdit = useCallback(
    (id: number) => {
      router.push(`/simpeg/kompetensi/${activeTab}/${id}/edit`);
    },
    [router, activeTab]
  );

  // Delete Handler
  const handleDelete = async () => {
    if (!deleteId) return;
    setIsDeleting(true);
    try {
      if (activeTab === 'sertifikasi') {
        await simpegKompetensiService.deleteSertifikasi(deleteId);
      } else if (activeTab === 'tes') {
        await simpegKompetensiService.deleteTes(deleteId);
      } else {
        await simpegKompetensiService.deletePelatihan(deleteId);
      }
      toast.success('Data berhasil dihapus');
      setDeleteId(null);
      fetchData(meta.current_page, meta.per_page);
    } catch (err: any) {
      toast.error(getApiErrorMessage(err, 'Gagal menghapus data'));
    } finally {
      setIsDeleting(false);
    }
  };

  // ── TABLE COLUMNS ──────────────────────────────────────────
  const columnsSertifikasi = useMemo<ColumnDef<SertifikasiDosen>[]>(
    () => [
      {
        key: 'pegawai',
        label: 'Pegawai / Dosen',
        render: (row) => (
          <div>
            <div className="font-bold text-xs text-slate-900">{row.pegawai?.nama_lengkap}</div>
            <div className="text-2xs text-slate-500 font-mono">
              {row.pegawai?.nidn ? `NIDN: ${row.pegawai.nidn}` : `NIP: ${row.pegawai?.nip || '-'}`}
            </div>
          </div>
        ),
      },
      {
        key: 'nama_sertifikat',
        label: 'Sertifikasi & Bidang',
        render: (row) => (
          <div>
            <div className="font-semibold text-xs text-slate-800">{row.nama_sertifikat}</div>
            <div className="text-2xs text-slate-600 font-medium">{row.bidang_studi}</div>
            {row.nomor_registrasi && (
              <div className="text-2xs text-slate-400 font-mono mt-0.5">No. Reg: {row.nomor_registrasi}</div>
            )}
          </div>
        ),
      },
      {
        key: 'jenis_sertifikasi',
        label: 'Jenis',
        render: (row) => (
          <Badge variant="purple" className="text-2xs">
            {row.jenis_sertifikasi?.nama || 'Sertifikasi'}
          </Badge>
        ),
      },
      {
        key: 'tahun_sertifikasi',
        label: 'Tahun & Masa Berlaku',
        render: (row) => (
          <div>
            <div className="font-bold text-xs text-slate-800">
              {row.tahun_sertifikasi} • {row.penyelenggara}
            </div>
            <div className="text-2xs text-slate-500">
              Terbit: {row.tanggal_terbit ? row.tanggal_terbit.substring(0, 10) : '-'} • Berlaku:{' '}
              {row.masa_berlaku ? row.masa_berlaku.substring(0, 10) : '-'}
            </div>
          </div>
        ),
      },
      {
        key: 'dokumen',
        label: 'Berkas',
        render: (row) => (
          <div className="flex items-center gap-1.5">
            {row.file_path ? (
              <a
                href={`${process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8000'}/${row.file_path}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-2xs font-medium bg-slate-100 text-slate-700 hover:bg-slate-200 px-2 py-1 rounded"
              >
                <ExternalLink size={12} /> Unduh
              </a>
            ) : (
              <span className="text-xs text-slate-400 italic">-</span>
            )}
          </div>
        ),
      },
      {
        key: 'actions',
        label: 'Aksi',
        align: 'right',
        render: (row) => (
          <DropdownMenu
            items={[
              {
                label: 'Edit Data',
                icon: <Edit2 size={14} />,
                onClick: () => handleGoEdit(row.id),
              },
              {
                label: 'Hapus Data',
                icon: <Trash2 size={14} />,
                variant: 'danger',
                onClick: () => setDeleteId(row.id),
              },
            ]}
          />
        ),
      },
    ],
    [handleGoEdit]
  );

  const columnsTes = useMemo<ColumnDef<RiwayatTes>[]>(
    () => [
      {
        key: 'pegawai',
        label: 'Pegawai / Dosen',
        render: (row) => (
          <div>
            <div className="font-bold text-xs text-slate-900">{row.pegawai?.nama_lengkap}</div>
            <div className="text-2xs text-slate-500 font-mono">
              {row.pegawai?.nidn ? `NIDN: ${row.pegawai.nidn}` : `NIP: ${row.pegawai?.nip || '-'}`}
            </div>
          </div>
        ),
      },
      {
        key: 'jenis_tes',
        label: 'Jenis Tes',
        render: (row) => (
          <div>
            <Badge variant="blue" className="text-2xs font-semibold mb-1">
              {row.jenis_tes?.nama || row.nama_tes}
            </Badge>
            <div className="text-xs text-slate-600">{row.nama_tes}</div>
          </div>
        ),
      },
      {
        key: 'skor',
        label: 'Skor / Nilai',
        render: (row) => (
          <div className="font-mono text-xs font-extrabold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-lg inline-block">
            {row.skor}
          </div>
        ),
      },
      {
        key: 'tahun',
        label: 'Tahun & Masa Berlaku',
        render: (row) => (
          <div>
            <div className="font-semibold text-xs text-slate-800">
              {row.tahun} • {row.penyelenggara}
            </div>
            <div className="text-2xs text-slate-500">
              Terbit: {row.tanggal_terbit ? row.tanggal_terbit.substring(0, 10) : '-'} • Berlaku:{' '}
              {row.masa_berlaku ? row.masa_berlaku.substring(0, 10) : '-'}
            </div>
          </div>
        ),
      },
      {
        key: 'dokumen',
        label: 'Berkas',
        render: (row) => (
          <div className="flex items-center gap-1.5">
            {row.file_path ? (
              <a
                href={`${process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8000'}/${row.file_path}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-2xs font-medium bg-slate-100 text-slate-700 hover:bg-slate-200 px-2 py-1 rounded"
              >
                <ExternalLink size={12} /> Unduh
              </a>
            ) : (
              <span className="text-xs text-slate-400 italic">-</span>
            )}
          </div>
        ),
      },
      {
        key: 'actions',
        label: 'Aksi',
        align: 'right',
        render: (row) => (
          <DropdownMenu
            items={[
              {
                label: 'Edit Data',
                icon: <Edit2 size={14} />,
                onClick: () => handleGoEdit(row.id),
              },
              {
                label: 'Hapus Data',
                icon: <Trash2 size={14} />,
                variant: 'danger',
                onClick: () => setDeleteId(row.id),
              },
            ]}
          />
        ),
      },
    ],
    [handleGoEdit]
  );

  const columnsPelatihan = useMemo<ColumnDef<RiwayatPelatihan>[]>(
    () => [
      {
        key: 'pegawai',
        label: 'Pegawai / Dosen',
        render: (row) => (
          <div>
            <div className="font-bold text-xs text-slate-900">{row.pegawai?.nama_lengkap}</div>
            <div className="text-2xs text-slate-500 font-mono">
              {row.pegawai?.nidn ? `NIDN: ${row.pegawai.nidn}` : `NIP: ${row.pegawai?.nip || '-'}`}
            </div>
          </div>
        ),
      },
      {
        key: 'nama_kegiatan',
        label: 'Kegiatan Pelatihan',
        render: (row) => (
          <div>
            <div className="font-bold text-xs text-slate-900">{row.nama_kegiatan}</div>
            <div className="text-2xs text-slate-500 flex items-center gap-1 mt-0.5">
              <Building size={12} /> {row.penyelenggara}
            </div>
          </div>
        ),
      },
      {
        key: 'peran',
        label: 'Peran & Tingkat',
        render: (row) => (
          <div className="flex flex-col gap-1">
            <Badge variant="purple" className="text-2xs w-max">
              {row.peran?.nama || 'Peserta'}
            </Badge>
            {row.tingkat && (
              <span className="text-2xs text-slate-500 font-medium">Tingkat: {row.tingkat.nama}</span>
            )}
          </div>
        ),
      },
      {
        key: 'tanggal',
        label: 'Jadwal & Masa Berlaku',
        render: (row) => (
          <div>
            <div className="text-xs font-semibold text-slate-800 flex items-center gap-1">
              <Calendar size={12} className="text-slate-400" />
              {row.tanggal_mulai ? row.tanggal_mulai.substring(0, 10) : '-'}
              {row.jumlah_jam ? ` (${row.jumlah_jam} JP)` : ''}
            </div>
            <div className="text-2xs text-slate-500 mt-0.5">
              Terbit: {row.tanggal_terbit ? row.tanggal_terbit.substring(0, 10) : '-'} • Berlaku:{' '}
              {row.masa_berlaku ? row.masa_berlaku.substring(0, 10) : '-'}
            </div>
          </div>
        ),
      },
      {
        key: 'dokumen',
        label: 'Berkas',
        render: (row) => (
          <div className="flex items-center gap-1.5">
            {row.file_path ? (
              <a
                href={`${process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8000'}/${row.file_path}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-2xs font-medium bg-slate-100 text-slate-700 hover:bg-slate-200 px-2 py-1 rounded"
              >
                <ExternalLink size={12} /> Unduh
              </a>
            ) : (
              <span className="text-xs text-slate-400 italic">-</span>
            )}
          </div>
        ),
      },
      {
        key: 'actions',
        label: 'Aksi',
        align: 'right',
        render: (row) => (
          <DropdownMenu
            items={[
              {
                label: 'Edit Data',
                icon: <Edit2 size={14} />,
                onClick: () => handleGoEdit(row.id),
              },
              {
                label: 'Hapus Data',
                icon: <Trash2 size={14} />,
                variant: 'danger',
                onClick: () => setDeleteId(row.id),
              },
            ]}
          />
        ),
      },
    ],
    [handleGoEdit]
  );

  const visibleColumnsSertifikasi = useMemo(
    () => (isManager ? columnsSertifikasi : columnsSertifikasi.filter((c) => c.key !== 'pegawai')),
    [isManager, columnsSertifikasi]
  );
  const visibleColumnsTes = useMemo(
    () => (isManager ? columnsTes : columnsTes.filter((c) => c.key !== 'pegawai')),
    [isManager, columnsTes]
  );
  const visibleColumnsPelatihan = useMemo(
    () => (isManager ? columnsPelatihan : columnsPelatihan.filter((c) => c.key !== 'pegawai')),
    [isManager, columnsPelatihan]
  );

  return (
    <div className="flex flex-col gap-6 animate-fade-in">
      <PageHeader
        title="Kompetensi & Pelatihan Dosen"
        description="Rekam jejak keahlian, sertifikasi dosen resmi, skor tes kemampuan bahasa/akademik, serta riwayat pelatihan profesional."
        action={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => setShowFilter(true)}
              style={{ borderColor: 'var(--module-primary)', color: 'var(--module-primary)' }}
            >
              <Filter size={16} className="mr-2" />
              Filter
            </Button>
            <Button icon={<Plus size={16} />} onClick={handleGoCreate}>
              {activeTab === 'sertifikasi'
                ? 'Tambah Sertifikasi'
                : activeTab === 'tes'
                ? 'Tambah Riwayat Tes'
                : 'Tambah Pelatihan'}
            </Button>
          </div>
        }
      />

      {/* Tab Navigation (Mengikuti Format Master Surat Tugas & Presensi) */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 gap-2 overflow-x-auto">
        <Button
          type="button"
          variant="tab"
          onClick={() => handleTabChange('sertifikasi')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-t-lg transition-all border-b-2 cursor-pointer whitespace-nowrap ${
            activeTab === 'sertifikasi'
              ? 'border-[var(--module-primary)] text-[var(--module-primary)] bg-[var(--module-primary-subtle)]'
              : 'border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
          }`}
        >
          <Award size={16} /> Sertifikasi Dosen
        </Button>

        <Button
          type="button"
          variant="tab"
          onClick={() => handleTabChange('tes')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-t-lg transition-all border-b-2 cursor-pointer whitespace-nowrap ${
            activeTab === 'tes'
              ? 'border-[var(--module-primary)] text-[var(--module-primary)] bg-[var(--module-primary-subtle)]'
              : 'border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
          }`}
        >
          <FileCheck size={16} /> Riwayat Tes
        </Button>

        <Button
          type="button"
          variant="tab"
          onClick={() => handleTabChange('pelatihan')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-t-lg transition-all border-b-2 cursor-pointer whitespace-nowrap ${
            activeTab === 'pelatihan'
              ? 'border-[var(--module-primary)] text-[var(--module-primary)] bg-[var(--module-primary-subtle)]'
              : 'border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
          }`}
        >
          <GraduationCap size={16} /> Pelatihan & Workshop
        </Button>
      </div>

      {/* Main Table */}
      <div className="space-y-4">
        {activeTab === 'sertifikasi' && (
          <DataTable
            columns={visibleColumnsSertifikasi}
            data={sertifikasiList}
            isLoading={isLoading}
            meta={meta}
            onPageChange={(p) => fetchData(p, meta.per_page)}
            onLimitChange={(l) => fetchData(1, l)}
            emptyMessage="Belum ada data sertifikasi dosen yang tercatat."
          />
        )}
        {activeTab === 'tes' && (
          <DataTable
            columns={visibleColumnsTes}
            data={tesList}
            isLoading={isLoading}
            meta={meta}
            onPageChange={(p) => fetchData(p, meta.per_page)}
            onLimitChange={(l) => fetchData(1, l)}
            emptyMessage="Belum ada riwayat tes kemampuan yang tercatat."
          />
        )}
        {activeTab === 'pelatihan' && (
          <DataTable
            columns={visibleColumnsPelatihan}
            data={pelatihanList}
            isLoading={isLoading}
            meta={meta}
            onPageChange={(p) => fetchData(p, meta.per_page)}
            onLimitChange={(l) => fetchData(1, l)}
            emptyMessage="Belum ada riwayat pelatihan & workshop yang tercatat."
          />
        )}
      </div>

      {/* Drawer Filter */}
      <Drawer
        open={showFilter}
        onClose={() => setShowFilter(false)}
        title="Filter Data Kompetensi"
        footer={
          <div className="flex justify-between gap-3">
            <Button
              variant="outline"
              icon={<RotateCcw size={16} />}
              onClick={() => {
                setSearch('');
                setFilterOrderBy('created_at');
                setFilterOrderDir('desc');
              }}
            >
              Reset
            </Button>
            <Button
              onClick={() => {
                setShowFilter(false);
                fetchData(1, meta.per_page);
              }}
            >
              Terapkan Filter
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <Input
            label="Cari Kata Kunci"
            placeholder="Cari berdasarkan nama, nomor reg, dll..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <hr className="border-t border-slate-200 my-2" />

          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Urut Berdasarkan"
              value={filterOrderBy}
              onChange={(val) => setFilterOrderBy(val)}
              options={SORT_OPTIONS_BY_TAB[activeTab]}
            />
            <Select
              label="Arah"
              value={filterOrderDir}
              onChange={(val) => setFilterOrderDir(val as 'asc' | 'desc')}
              options={SORT_DIRECTION_OPTIONS}
            />
          </div>
        </div>
      </Drawer>

      {/* CONFIRM DELETE DIALOG */}
      <ConfirmDialog
        isOpen={deleteId !== null}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        title="Hapus Riwayat Kompetensi"
        message="Apakah Anda yakin ingin menghapus data kompetensi ini? Berkas lampiran terkait juga akan terhapus."
        isLoading={isDeleting}
      />
    </div>
  );
}

export default function KompetensiPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6 animate-fade-in">
          <div className="h-16 bg-slate-100 rounded-xl animate-pulse" />
          <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
        </div>
      }
    >
      <KompetensiContent />
    </Suspense>
  );
}
