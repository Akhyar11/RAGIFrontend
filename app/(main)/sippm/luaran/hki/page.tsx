'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Award,
  Plus,
  Search,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  FileCheck,
  Filter,
  RotateCcw,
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
import type { HkiDanBuku, StatusVerifikasiLuaran } from '@/types/sippm.types';
import type { PaginationMeta } from '@/types/api.types';
import toast from 'react-hot-toast';

const hkiSchema = z.object({
  judul_hki: z.string().min(5, 'Judul HKI / Buku minimal 5 karakter'),
  kategori_hki: z.enum([
    'hak_cipta',
    'paten',
    'desain_industri',
    'rahasia_dagang',
    'buku_ajar',
    'buku_monograf',
    'book_chapter',
  ] as const),
  nomor_pencatatan_isbn: z.string().min(3, 'Nomor pendaftaran / ISBN wajib diisi'),
  penerbit_lembaga: z.string().min(3, 'Penerbit / Lembaga pencatat wajib diisi'),
  tgl_terbit_catat: z.string().min(1, 'Tanggal terbit / pencatatan wajib diisi'),
  tahun: z.number().min(2000, 'Tahun tidak valid').max(2030, 'Tahun tidak valid'),
});

type HkiFormValues = z.infer<typeof hkiSchema>;

export default function HkiRegistryPage() {
  const router = useRouter();
  const { hasPermission } = useAuth();
  const canPullSister = hasPermission('sippm.luaran.create');
  const [hkiList, setHkiList] = useState<HkiDanBuku[]>([]);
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
  } = useForm<HkiFormValues>({
    resolver: zodResolver(hkiSchema) as any,
    defaultValues: {
      judul_hki: '',
      kategori_hki: 'hak_cipta',
      nomor_pencatatan_isbn: '',
      penerbit_lembaga: 'DJKI Kementerian Hukum dan HAM',
      tgl_terbit_catat: new Date().toISOString().split('T')[0],
      tahun: new Date().getFullYear(),
    },
  });

  const selectedKategori = watch('kategori_hki');

  const fetchHki = useCallback(async () => {
    try {
      setLoading(true);
      const res = await sippmService.indexHki({
        page,
        per_page: limit,
        search: appliedSearch || undefined,
        sort_by: appliedOrderBy,
        sort_order: appliedOrderDir,
      });
      const payload = res?.data as
        | HkiDanBuku[]
        | {
            items?: HkiDanBuku[];
            data?: HkiDanBuku[];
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

      setHkiList(list);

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
      console.error('Failed to fetch HKI list', err);
      toast.error('Gagal memuat data HKI & Paten');
      setHkiList([]);
    } finally {
      setLoading(false);
    }
  }, [page, limit, appliedSearch, appliedOrderBy, appliedOrderDir]);

  useEffect(() => {
    fetchHki();
  }, [fetchHki]);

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

  const onSubmit = async (data: HkiFormValues) => {
    try {
      setSubmitting(true);
      await sippmService.storeHki({
        judul_hki: data.judul_hki,
        judul: data.judul_hki,
        kategori_hki: data.kategori_hki,
        jenis_luaran: data.kategori_hki,
        nomor_pendaftaran: data.nomor_pencatatan_isbn,
        nomor_pencatatan_isbn: data.nomor_pencatatan_isbn,
        penerbit_lembaga: data.penerbit_lembaga,
        tgl_terbit_catat: data.tgl_terbit_catat,
        tahun: data.tahun,
      } as any);
      toast.success('HKI / Buku baru berhasil didaftarkan!');
      setIsModalOpen(false);
      reset();
      fetchHki();
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Gagal mendaftarkan HKI / Buku';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerify = async (id: number, status: 'verified' | 'rejected') => {
    try {
      await sippmService.verifyHki(id, status);
      toast.success(`HKI / Paten berhasil ${status === 'verified' ? 'disetujui' : 'ditolak'}`);
      fetchHki();
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Gagal memverifikasi HKI / Paten';
      toast.error(msg);
    }
  };

  const safeList = Array.isArray(hkiList) ? hkiList : [];

  // DataTable Column Definitions
  const columns: ColumnDef<HkiDanBuku>[] = [
    {
      key: 'judul_hki',
      label: 'Judul HKI / Karya',
      render: (item: HkiDanBuku) => {
        const judulHki = item.judul_hki || (item as any).judul || 'HKI / Karya Terdaftar';
        const authorName = item.pegawai?.nama_lengkap;
        return (
          <div className="space-y-0.5">
            <div className="font-bold text-slate-900 text-xs line-clamp-1">{judulHki}</div>
            {(item.penerbit_lembaga || authorName || item.sumber_sinkronisasi === 'sister') && (
              <div className="text-2xs text-purple-700 font-medium flex flex-wrap items-center gap-1.5">
                {item.penerbit_lembaga && <span>{item.penerbit_lembaga}</span>}
                {authorName && <span className="text-slate-500">· {authorName}</span>}
                {item.sumber_sinkronisasi === 'sister' && (
                  <Badge variant="info" className="text-2xs font-mono">SISTER</Badge>
                )}
              </div>
            )}
          </div>
        );
      },
    },
    {
      key: 'kategori',
      label: 'Kategori HKI',
      render: (item: HkiDanBuku) => {
        const kategoriHki = (item.jenis_luaran || item.kategori_hki || 'hak_cipta').replace(/_/g, ' ');
        return (
          <Badge variant="purple" className="font-mono uppercase text-2xs">
            {kategoriHki}
          </Badge>
        );
      },
    },
    {
      key: 'no_sertifikat',
      label: 'No Pendaftaran / Sertifikat',
      render: (item: HkiDanBuku) => {
        const noSertifikat = item.nomor_pencatatan_isbn || item.nomor_sertifikat || item.nomor_pendaftaran || '-';
        return <span className="font-mono text-xs font-bold text-slate-700">{noSertifikat}</span>;
      },
    },
    {
      key: 'tahun',
      label: 'Tahun',
      render: (item: HkiDanBuku) => {
        const displayTahun =
          item.tahun || (item.tgl_terbit_catat ? new Date(item.tgl_terbit_catat).getFullYear() : '2026');
        return <span className="font-bold text-slate-700 text-xs">{displayTahun}</span>;
      },
    },
    {
      key: 'status',
      label: 'Status Verifikasi',
      render: (item: HkiDanBuku) => {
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
      render: (item: HkiDanBuku) => {
        const isPending = !item.is_verified_lppm && item.status_verifikasi !== 'rejected';
        return (
          <div className="flex justify-end">
            <DropdownMenu
              items={[
                ...(isPending
                  ? [
                      {
                        label: 'Setujui Verifikasi HKI',
                        icon: <Check size={14} className="text-emerald-600" />,
                        onClick: () => handleVerify(item.id, 'verified'),
                      },
                      {
                        label: 'Tolak Verifikasi HKI',
                        icon: <X size={14} className="text-rose-600" />,
                        onClick: () => handleVerify(item.id, 'rejected'),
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
        title="Registry HKI, Paten & Intellectual Property"
        description="Pendataan Kekayaan Intelektual, Hak Cipta, Paten, Merek, Desain Industri & Buku Ajar Dosen."
        breadcrumbs={[
          { label: 'Portal SSO', href: '/dashboard' },
          { label: 'SIPPM', href: '/sippm' },
          { label: 'HKI & Paten' },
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
              Registrasi HKI Baru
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
        title="Filter & Urutkan HKI & Paten"
      >
        <div className="space-y-4">
          <Input
            label="Cari Judul HKI / Paten / Kategori"
            placeholder="Ketik judul HKI atau kategori..."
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
                { value: 'judul', label: 'Judul HKI' },
                { value: 'tgl_terbit_catat', label: 'Tanggal Pencatatan' },
                { value: 'synced_at', label: 'Waktu Sync SISTER' },
                { value: 'id', label: 'ID HKI' },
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

      {/* FORM MODAL REGISTRASI HKI (UI KIT & GRID 2 KOLOM) */}
      <Modal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Registrasi HKI & Buku Baru"
        size="lg"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input
            label="Judul HKI / Ciptaan / Buku"
            required
            placeholder="Ketik judul HKI, paten, atau buku karya ilmiah..."
            error={errors.judul_hki?.message}
            {...register('judul_hki')}
          />

          {/* Grid 2 Kolom per crud-ui-standard */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Select
              label="Kategori Kekayaan Intelektual"
              required
              value={selectedKategori}
              onChange={(val) => setValue('kategori_hki', val as any)}
              options={[
                { value: 'hak_cipta', label: 'Hak Cipta Karya / Software' },
                { value: 'paten', label: 'Paten Terdaftar' },
                { value: 'desain_industri', label: 'Desain Industri' },
                { value: 'rahasia_dagang', label: 'Rahasia Dagang' },
                { value: 'buku_ajar', label: 'Buku Ajar' },
                { value: 'buku_monograf', label: 'Buku Monograf' },
                { value: 'book_chapter', label: 'Book Chapter' },
              ]}
              error={errors.kategori_hki?.message}
            />

            <Input
              label="Nomor Pendaftaran / ISBN"
              required
              placeholder="EC002026xxxx / 978-623-..."
              error={errors.nomor_pencatatan_isbn?.message}
              {...register('nomor_pencatatan_isbn')}
            />

            <Input
              label="Penerbit / Lembaga Pencatat"
              required
              placeholder="DJKI Kemenkumham / Nama Penerbit"
              error={errors.penerbit_lembaga?.message}
              {...register('penerbit_lembaga')}
            />

            <Input
              label="Tanggal Terbit / Pencatatan"
              type="date"
              required
              error={errors.tgl_terbit_catat?.message}
              {...register('tgl_terbit_catat')}
            />

            <Input
              label="Tahun Registrasi"
              type="number"
              required
              placeholder="2026"
              error={errors.tahun?.message}
              {...register('tahun', { valueAsNumber: true })}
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
              Simpan HKI &amp; Paten
            </Button>
          </div>
        </form>
      </Modal>

      <SisterLuaranSyncModal
        open={isSisterModalOpen}
        onClose={() => setIsSisterModalOpen(false)}
        type="hki"
        onSuccess={fetchHki}
      />
    </div>
  );
}
