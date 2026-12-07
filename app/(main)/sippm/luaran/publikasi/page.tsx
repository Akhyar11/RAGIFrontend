'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  BookOpen,
  Plus,
  Search,
  CheckCircle2,
  XCircle,
  ExternalLink,
  Award,
  FileText,
  Filter,
  RotateCcw,
  Eye,
  Check,
  X,
  CloudDownload,
} from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';
import { Drawer } from '@/components/ui/Drawer';
import { DataTable, ColumnDef } from '@/components/ui/DataTable';
import { Badge } from '@/components/ui/Badge';
import { DropdownMenu } from '@/components/ui/DropdownMenu';
import { SisterLuaranSyncModal } from '@/components/sippm/SisterLuaranSyncModal';
import { useAuth } from '@/hooks/useAuth';
import { sippmService } from '@/services/sippm.service';
import type { PublikasiIlmiah, StatusVerifikasiLuaran } from '@/types/sippm.types';
import type { PaginationMeta } from '@/types/api.types';
import toast from 'react-hot-toast';

const publikasiSchema = z.object({
  judul_artikel: z.string().min(5, 'Judul artikel minimal 5 karakter'),
  nama_jurnal: z.string().min(3, 'Nama jurnal / prosiding wajib diisi'),
  jenis_publikasi: z.enum([
    'jurnal_internasional_bereputasi',
    'jurnal_nasional_terakreditasi',
    'prosiding_internasional',
    'prosiding_nasional',
    'jurnal_non_akreditasi',
  ] as const),
  indexing: z.enum([
    'scopus_q1',
    'scopus_q2',
    'scopus_q3',
    'scopus_q4',
    'sinta_1',
    'sinta_2',
    'sinta_3',
    'sinta_4',
    'sinta_5',
    'sinta_6',
    'wos',
    'lainnya',
  ] as const),
  volume_issue_tahun: z.string().min(1, 'Volume / Issue / Tahun wajib diisi'),
  doi: z.string().optional(),
});

type PublikasiFormValues = z.infer<typeof publikasiSchema>;

export default function PublikasiRegistryPage() {
  const router = useRouter();
  const { hasPermission } = useAuth();
  const canPullSister = hasPermission('sippm.luaran.create');
  const [publikasiList, setPublikasiList] = useState<PublikasiIlmiah[]>([]);
  const [loading, setLoading] = useState(true);

  // Pagination Meta State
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

  // Filter & Search State
  const [showFilter, setShowFilter] = useState(false);
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [filterOrderBy, setFilterOrderBy] = useState('created_at');
  const [filterOrderDir, setFilterOrderDir] = useState('desc');
  const [appliedOrderBy, setAppliedOrderBy] = useState('created_at');
  const [appliedOrderDir, setAppliedOrderDir] = useState('desc');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSisterModalOpen, setIsSisterModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<PublikasiFormValues>({
    resolver: zodResolver(publikasiSchema) as any,
    defaultValues: {
      judul_artikel: '',
      nama_jurnal: '',
      jenis_publikasi: 'jurnal_internasional_bereputasi',
      indexing: 'scopus_q1',
      volume_issue_tahun: '',
      doi: '',
    },
  });

  const selectedJenisPublikasi = watch('jenis_publikasi');
  const selectedIndexing = watch('indexing');

  const fetchPublikasi = useCallback(async () => {
    try {
      setLoading(true);
      const res = await sippmService.indexPublikasi({
        page,
        per_page: limit,
        search: appliedSearch || undefined,
        sort_by: appliedOrderBy,
        sort_order: appliedOrderDir,
      });
      const payload = res?.data as
        | PublikasiIlmiah[]
        | {
            items?: PublikasiIlmiah[];
            data?: PublikasiIlmiah[];
            current_page?: number;
            per_page?: number;
            total?: number;
            last_page?: number;
            from?: number;
            to?: number;
          }
        | undefined;
      const list = Array.isArray(payload)
        ? payload
        : payload?.items || payload?.data || [];

      setPublikasiList(list);

      if (!Array.isArray(payload) && typeof payload?.total === 'number') {
        setMeta({
          current_page: payload.current_page ?? page,
          per_page: payload.per_page ?? limit,
          total: payload.total,
          last_page: payload.last_page ?? 1,
          from: payload.from ?? 0,
          to: payload.to ?? 0,
        });
      } else {
        setMeta({
          current_page: page,
          per_page: limit,
          total: list.length,
          last_page: Math.ceil(list.length / limit) || 1,
          from: list.length > 0 ? (page - 1) * limit + 1 : 0,
          to: Math.min(page * limit, list.length),
        });
      }
    } catch (err) {
      console.error('Failed to fetch publikasi list', err);
      toast.error('Gagal memuat daftar publikasi ilmiah');
      setPublikasiList([]);
    } finally {
      setLoading(false);
    }
  }, [page, limit, appliedSearch, appliedOrderBy, appliedOrderDir]);

  useEffect(() => {
    fetchPublikasi();
  }, [fetchPublikasi]);

  // Apply Filter Handler
  const handleApplyFilter = () => {
    setAppliedSearch(search);
    setAppliedOrderBy(filterOrderBy);
    setAppliedOrderDir(filterOrderDir);
    setPage(1);
    setShowFilter(false);
  };

  // Reset Filter Handler
  const handleResetFilter = () => {
    setSearch('');
    setAppliedSearch('');
    setFilterOrderBy('created_at');
    setFilterOrderDir('desc');
    setAppliedOrderBy('created_at');
    setAppliedOrderDir('desc');
    setPage(1);
    setShowFilter(false);
  };

  const onSubmit = async (data: PublikasiFormValues) => {
    try {
      setSubmitting(true);
      await sippmService.storePublikasi({
        judul_artikel: data.judul_artikel,
        nama_jurnal: data.nama_jurnal,
        nama_jurnal_prosiding: data.nama_jurnal,
        jenis_publikasi: data.jenis_publikasi,
        indexing: data.indexing,
        volume_issue_tahun: data.volume_issue_tahun,
        doi: data.doi || undefined,
        url_artikel: data.doi ? (data.doi.startsWith('http') ? data.doi : `https://doi.org/${data.doi}`) : undefined,
      } as any);
      toast.success('Publikasi ilmiah baru berhasil didaftarkan!');
      setIsModalOpen(false);
      reset();
      fetchPublikasi();
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Gagal mendaftarkan publikasi ilmiah';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerify = async (id: number, status: 'verified' | 'rejected') => {
    try {
      await sippmService.verifyPublikasi(id, status);
      toast.success(`Publikasi berhasil ${status === 'verified' ? 'disetujui' : 'ditolak'}`);
      fetchPublikasi();
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Gagal memverifikasi publikasi';
      toast.error(msg);
    }
  };

  const safeList = Array.isArray(publikasiList) ? publikasiList : [];

  // DataTable Column Definitions
  const columns: ColumnDef<PublikasiIlmiah>[] = [
    {
      key: 'judul_artikel',
      label: 'Judul Artikel & Nama Jurnal',
      render: (item: PublikasiIlmiah) => {
        const namaJurnal = item.nama_jurnal_prosiding || item.nama_jurnal || 'Jurnal / Prosiding Kampus';
        const authorName = item.pegawai?.nama_lengkap;
        return (
          <div className="space-y-0.5">
            <div className="font-bold text-slate-900 text-xs line-clamp-1">{item.judul_artikel}</div>
            <div className="text-2xs text-purple-700 font-medium flex flex-wrap items-center gap-1.5">
              <span>{namaJurnal}</span>
              {authorName && <span className="text-slate-500">· {authorName}</span>}
              {item.sumber_sinkronisasi === 'sister' && (
                <Badge variant="info" className="text-2xs font-mono">SISTER</Badge>
              )}
            </div>
          </div>
        );
      },
    },
    {
      key: 'kategori',
      label: 'Kategori Indeks',
      render: (item: PublikasiIlmiah) => {
        const indexingBadge = (item.indexing || item.jenis_publikasi || item.kategori_publikasi || 'scopus').replace(/_/g, ' ');
        return (
          <Badge variant="purple" className="font-mono uppercase text-2xs">
            {indexingBadge}
          </Badge>
        );
      },
    },
    {
      key: 'tahun',
      label: 'Tahun',
      render: (item: PublikasiIlmiah) => {
        const displayTahun =
          item.tahun ||
          (item.volume_issue_tahun
            ? item.volume_issue_tahun.match(/\((20\d\d)\)/)?.[1] || item.volume_issue_tahun
            : '2026');
        return <span className="font-bold text-slate-700 text-xs">{displayTahun}</span>;
      },
    },
    {
      key: 'doi_url',
      label: 'DOI / Link',
      render: (item: PublikasiIlmiah) => {
        const linkUrl = item.url_artikel || item.doi_url || (item.doi ? `https://doi.org/${item.doi}` : null);
        return linkUrl ? (
          <a
            href={linkUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-primary-700 hover:underline inline-flex items-center gap-1 font-mono"
          >
            <ExternalLink size={12} /> Link DOI
          </a>
        ) : (
          <span className="text-xs text-slate-400 font-mono">-</span>
        );
      },
    },
    {
      key: 'status',
      label: 'Status Verifikasi',
      render: (item: PublikasiIlmiah) => {
        const isVerified = item.is_verified_lppm || item.status_verifikasi === 'verified';
        const isRejected = item.status_verifikasi === 'rejected';

        if (isVerified) {
          return (
            <Badge variant="green" className="font-bold text-2xs inline-flex items-center gap-1">
              <CheckCircle2 size={12} /> Terverifikasi LPPM
            </Badge>
          );
        }
        if (isRejected) {
          return (
            <Badge variant="rose" className="font-bold text-2xs inline-flex items-center gap-1">
              <XCircle size={12} /> Ditolak
            </Badge>
          );
        }
        return (
          <Badge variant="amber" className="font-bold text-2xs">
            Menunggu Verifikasi
          </Badge>
        );
      },
    },
    {
      key: 'aksi',
      label: 'Aksi',
      align: 'right',
      render: (item: PublikasiIlmiah) => {
        const isPending = !item.is_verified_lppm && item.status_verifikasi !== 'rejected';
        return (
          <div className="flex justify-end">
            <DropdownMenu
              items={[
                ...(isPending
                  ? [
                      {
                        label: 'Setujui Verifikasi',
                        icon: <Check size={14} className="text-emerald-600" />,
                        onClick: () => handleVerify(item.id, 'verified'),
                      },
                      {
                        label: 'Tolak Verifikasi',
                        icon: <X size={14} className="text-rose-600" />,
                        onClick: () => handleVerify(item.id, 'rejected'),
                      },
                    ]
                  : []),
                ...(item.url_artikel || item.doi_url
                  ? [
                      {
                        label: 'Buka Link DOI Artikel',
                        icon: <ExternalLink size={14} />,
                        onClick: () => {
                          window.open(item.url_artikel || item.doi_url, '_blank');
                        },
                      },
                    ]
                  : []),
              ]}
            />
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page Header (Atomic Standard) */}
      <PageHeader
        title="Registry & Portofolio Publikasi Ilmiah"
        description="Pendataan luaran artikel ilmiah terindeks Scopus, WoS, Sinta, serta verifikasi legal LPPM Kampus."
        breadcrumbs={[
          { label: 'Portal SSO', href: '/dashboard' },
          { label: 'SIPPM', href: '/sippm' },
          { label: 'Publikasi Ilmiah' },
        ]}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {canPullSister && (
              <Button
                variant="outline"
                icon={<CloudDownload size={16} />}
                onClick={() => setIsSisterModalOpen(true)}
                className="font-bold"
              >
                Tarik SISTER
              </Button>
            )}
            <Button
              variant="outline"
              icon={<Filter size={16} />}
              onClick={() => setShowFilter(true)}
              className="font-bold"
            >
              Filter
            </Button>
            <Button
              variant="primary"
              icon={<Plus size={16} />}
              onClick={() => setIsModalOpen(true)}
              className="font-bold"
            >
              Registrasi Publikasi Baru
            </Button>
          </div>
        }
      />

      {/* DataTable Component */}
      <DataTable
        columns={columns}
        data={safeList}
        isLoading={loading}
        meta={meta}
        onPageChange={(newPage) => setPage(newPage)}
        onLimitChange={(newLimit) => {
          setLimit(newLimit);
          setPage(1);
        }}
      />

      {/* FILTER DRAWER SLIDE RIGHT-TO-LEFT */}
      <Drawer
        open={showFilter}
        onClose={() => setShowFilter(false)}
        title="Filter & Urutkan Publikasi Ilmiah"
      >
        <div className="space-y-4">
          <Input
            label="Cari Judul Artikel / Nama Jurnal"
            placeholder="Ketik judul artikel atau nama jurnal..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <hr style={{ borderTop: '1px solid var(--border-light)', margin: '0.5rem 0' }} />

          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Urut Berdasarkan"
              value={filterOrderBy}
              onChange={(val) => setFilterOrderBy(val)}
              options={[
                { value: 'created_at', label: 'Tanggal Input' },
                { value: 'judul_artikel', label: 'Judul Artikel' },
                { value: 'synced_at', label: 'Waktu Sync SISTER' },
                { value: 'id', label: 'ID Publikasi' },
              ]}
            />
            <Select
              label="Arah"
              value={filterOrderDir}
              onChange={(val) => setFilterOrderDir(val)}
              options={[
                { value: 'desc', label: 'Z - A (Terbaru)' },
                { value: 'asc', label: 'A - Z (Terlama)' },
              ]}
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
            <Button
              variant="outline"
              icon={<RotateCcw size={14} />}
              onClick={handleResetFilter}
            >
              Reset
            </Button>
            <Button
              variant="primary"
              icon={<Filter size={14} />}
              onClick={handleApplyFilter}
            >
              Terapkan Filter
            </Button>
          </div>
        </div>
      </Drawer>

      {/* FORM MODAL REGISTRASI PUBLIKASI (UI KIT & GRID 2 KOLOM) */}
      <Modal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Registrasi Publikasi Ilmiah Baru"
        size="lg"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input
            label="Judul Artikel Ilmiah"
            required
            placeholder="Ketik judul artikel ilmiah..."
            error={errors.judul_artikel?.message}
            {...register('judul_artikel')}
          />

          {/* Grid 2 Kolom per crud-ui-standard */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Nama Jurnal / Proceedings"
              required
              placeholder="Misal: IEEE Access / Jurnal Rekayasa Sains"
              error={errors.nama_jurnal?.message}
              {...register('nama_jurnal')}
            />

            <Select
              label="Jenis Publikasi"
              required
              value={selectedJenisPublikasi}
              onChange={(val) => setValue('jenis_publikasi', val as any)}
              options={[
                { value: 'jurnal_internasional_bereputasi', label: 'Jurnal Internasional Bereputasi' },
                { value: 'jurnal_nasional_terakreditasi', label: 'Jurnal Nasional Terakreditasi (SINTA)' },
                { value: 'prosiding_internasional', label: 'Prosiding Internasional' },
                { value: 'prosiding_nasional', label: 'Prosiding Nasional' },
                { value: 'jurnal_non_akreditasi', label: 'Jurnal Ilmiah Non-Akreditasi' },
              ]}
              error={errors.jenis_publikasi?.message}
            />

            <Select
              label="Kategori Pengindeks (Indexing)"
              required
              value={selectedIndexing}
              onChange={(val) => setValue('indexing', val as any)}
              options={[
                { value: 'scopus_q1', label: 'Scopus Q1' },
                { value: 'scopus_q2', label: 'Scopus Q2' },
                { value: 'scopus_q3', label: 'Scopus Q3' },
                { value: 'scopus_q4', label: 'Scopus Q4' },
                { value: 'sinta_1', label: 'SINTA 1' },
                { value: 'sinta_2', label: 'SINTA 2' },
                { value: 'sinta_3', label: 'SINTA 3' },
                { value: 'sinta_4', label: 'SINTA 4' },
                { value: 'sinta_5', label: 'SINTA 5' },
                { value: 'sinta_6', label: 'SINTA 6' },
                { value: 'wos', label: 'Web of Science (WoS)' },
                { value: 'lainnya', label: 'Lainnya / Google Scholar' },
              ]}
              error={errors.indexing?.message}
            />

            <Input
              label="Volume / Issue / Tahun Terbit"
              required
              placeholder="Misal: Vol. 14 No. 2 (2026)"
              error={errors.volume_issue_tahun?.message}
              {...register('volume_issue_tahun')}
            />

            <Input
              label="DOI / URL Artikel"
              placeholder="10.1016/j.xxx atau https://doi.org/..."
              error={errors.doi?.message}
              {...register('doi')}
            />
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsModalOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={submitting}
              className="font-bold"
            >
              Simpan Publikasi
            </Button>
          </div>
        </form>
      </Modal>

      <SisterLuaranSyncModal
        open={isSisterModalOpen}
        onClose={() => setIsSisterModalOpen(false)}
        type="publikasi"
        onSuccess={fetchPublikasi}
      />
    </div>
  );
}
