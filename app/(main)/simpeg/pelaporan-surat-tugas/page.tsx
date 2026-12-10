'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import {
  ClipboardCheck,
  Plus,
  Filter,
  Eye,
  Edit2,
  Trash2,
  CheckCircle,
  ExternalLink,
  Users,
  ShieldAlert,
  RotateCcw,
} from 'lucide-react';
import toast from 'react-hot-toast';

import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { Drawer } from '@/components/ui/Drawer';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable, type ColumnDef } from '@/components/ui/DataTable';
import { Badge } from '@/components/ui/Badge';
import { DropdownMenu, type DropdownMenuItem } from '@/components/ui/DropdownMenu';
import { simpegPelaporanSuratTugasService } from '@/services/simpeg.pelaporan-surat-tugas.service';
import { simpegSuratTugasService } from '@/services/simpeg.surat-tugas.service';
import { useAuth } from '@/hooks/useAuth';
import { formatDate, getApiErrorMessage } from '@/lib/utils';
import {
  isPelaporanEditableStatus,
  PELAPORAN_SORT_BY_OPTIONS,
  PELAPORAN_SORT_ORDER_OPTIONS,
  PELAPORAN_STATUS_FILTER_OPTIONS,
  PELAPORAN_VERIFY_DECISION_OPTIONS,
  type SuratTugas,
  type SuratTugasMasters,
  type SuratTugasStatus,
} from '@/types/simpeg.surat-tugas.types';
import type { PaginationMeta } from '@/types/api.types';

const verifySchema = z
  .object({
    status: z.enum(['selesai', 'ditolak'], {
      message: 'Keputusan verifikasi wajib dipilih',
    }),
    catatan_approval: z.string().max(1000, 'Catatan maksimal 1000 karakter').optional(),
  })
  .refine(
    (data) => {
      if (data.status === 'ditolak') {
        return Boolean(data.catatan_approval && data.catatan_approval.trim().length > 0);
      }
      return true;
    },
    {
      message: 'Catatan alasan penolakan wajib diisi agar pelapor dapat merevisi LPJ',
      path: ['catatan_approval'],
    }
  );

type VerifyFormValues = z.infer<typeof verifySchema>;

export default function PelaporanSuratTugasListPage() {
  const router = useRouter();
  const { user, isAdmin, hasPermission } = useAuth();

  const canRead = isAdmin || hasPermission('simpeg.surat_tugas.read') || hasPermission('simpeg.surat_tugas.manage');
  const canCreate = isAdmin || hasPermission('simpeg.surat_tugas.create') || hasPermission('simpeg.surat_tugas.manage');
  const canVerify = isAdmin || hasPermission('simpeg.surat_tugas.approve') || hasPermission('simpeg.surat_tugas.manage');
  const canDeletePerm = isAdmin || hasPermission('simpeg.surat_tugas.delete') || hasPermission('simpeg.surat_tugas.manage');

  const [items, setItems] = useState<SuratTugas[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [isLoading, setIsLoading] = useState(true);
  const [masters, setMasters] = useState<SuratTugasMasters | null>(null);

  // Filter Drawer state
  const [showFilter, setShowFilter] = useState(false);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterKategori, setFilterKategori] = useState('');
  const [filterTahun, setFilterTahun] = useState('');
  const [sortBy, setSortBy] = useState('created_at');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);

  // Verifikasi Admin Modal
  const [verifyModalOpen, setVerifyModalOpen] = useState(false);
  const [selectedForVerify, setSelectedForVerify] = useState<SuratTugas | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  const {
    register: registerVerify,
    handleSubmit: handleSubmitVerify,
    control: controlVerify,
    reset: resetVerify,
    formState: { errors: errorsVerify },
  } = useForm<VerifyFormValues>({
    resolver: zodResolver(verifySchema),
    defaultValues: {
      status: 'selesai',
      catatan_approval: '',
    },
  });

  // Delete Confirm Dialog
  const [deleteTarget, setDeleteTarget] = useState<SuratTugas | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    simpegSuratTugasService
      .getMasters()
      .then((res) => {
        if (res.status === 'success' && res.data) {
          setMasters(res.data);
        }
      })
      .catch((err) => console.error('Gagal memuat master surat tugas:', err));
  }, []);

  const fetchData = useCallback(async () => {
    if (!canRead) return;
    setIsLoading(true);
    try {
      const params: Record<string, unknown> = {
        page,
        per_page: limit,
        sort_by: sortBy,
        sort_order: sortOrder,
      };
      if (search) params.search = search;
      if (filterStatus) params.status = filterStatus;
      if (filterKategori) params.kategori_kegiatan_id = filterKategori;
      if (filterTahun) params.tahun = filterTahun;

      const res = await simpegPelaporanSuratTugasService.getList(params);
      if (res.status === 'success') {
        setItems(res.data || []);
        if (res.meta) setMeta(res.meta);
      }
    } catch (err: any) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat daftar pelaporan surat tugas.'));
    } finally {
      setIsLoading(false);
    }
  }, [canRead, page, limit, search, filterStatus, filterKategori, filterTahun, sortBy, sortOrder]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const currentPegawaiId = (user as any)?.pegawai?.id;

  const renderStatusBadge = (status: SuratTugasStatus) => {
    switch (status) {
      case 'selesai':
        return (
          <Badge variant="green" className="text-2xs">
            Terverifikasi
          </Badge>
        );
      case 'ditolak':
        return (
          <Badge variant="red" className="text-2xs">
            Ditolak / Revisi
          </Badge>
        );
      case 'menunggu_verifikasi':
      default:
        return (
          <Badge variant="yellow" className="text-2xs">
            Menunggu Verifikasi
          </Badge>
        );
    }
  };

  const onSubmitVerify = async (values: VerifyFormValues) => {
    if (!selectedForVerify) return;
    setIsVerifying(true);
    try {
      await simpegPelaporanSuratTugasService.verify(selectedForVerify.id, {
        status: values.status,
        catatan_approval: values.catatan_approval || '',
      });
      toast.success(
        values.status === 'selesai'
          ? 'Pelaporan surat tugas dan LPJ berhasil diverifikasi.'
          : 'Pelaporan dikembalikan kepada pelapor untuk direvisi.'
      );
      setVerifyModalOpen(false);
      setSelectedForVerify(null);
      fetchData();
    } catch (err: any) {
      toast.error(getApiErrorMessage(err, 'Gagal memproses verifikasi pelaporan.'));
    } finally {
      setIsVerifying(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await simpegPelaporanSuratTugasService.delete(deleteTarget.id);
      toast.success('Pelaporan surat tugas berhasil dihapus.');
      setDeleteTarget(null);
      fetchData();
    } catch (err: any) {
      toast.error(getApiErrorMessage(err, 'Gagal menghapus pelaporan surat tugas.'));
    } finally {
      setIsDeleting(false);
    }
  };

  const columns: ColumnDef<SuratTugas>[] = [
    {
      key: 'nama_kegiatan',
      label: 'Nomor & Kegiatan',
      render: (row) => (
        <div>
          <div className="font-bold text-slate-900 text-xs">{row.nama_kegiatan}</div>
          <div className="text-2xs text-slate-500 font-mono">
            No. ST: {row.nomor_surat || '-'}
            {row.kategori_kegiatan?.nama ? ` • ${row.kategori_kegiatan.nama}` : ''}
          </div>
        </div>
      ),
    },
    {
      key: 'pegawai',
      label: 'Pelapor & Anggota Tim',
      render: (row) => (
        <div>
          <div className="font-semibold text-slate-800 text-xs">
            {row.pegawai?.nama_lengkap || `Pegawai ID ${row.pegawai_id}`}
          </div>
          <div className="text-2xs text-slate-500 flex items-center gap-1">
            {row.anggota && row.anggota.length > 0 ? (
              <span className="inline-flex items-center gap-1 text-slate-600 font-medium">
                <Users size={12} /> +{row.anggota.length} Anggota Tim
              </span>
            ) : (
              <span>Perorangan</span>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'tanggal_mulai',
      label: 'Lokasi & Pelaksanaan',
      render: (row) => (
        <div>
          <div className="text-xs font-medium text-slate-800">{row.lokasi_tujuan}</div>
          <div className="text-2xs text-slate-500">
            {formatDate(row.tanggal_mulai)} s/d {formatDate(row.tanggal_selesai)}
          </div>
        </div>
      ),
    },
    {
      key: 'berkas',
      label: 'Berkas LPJ & ST',
      render: (row) => (
        <div className="flex flex-wrap gap-1.5">
          {row.file_lpj_url ? (
            <a
              href={row.file_lpj_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-2xs font-semibold hover:bg-emerald-100"
            >
              <ExternalLink size={12} /> LPJ
            </a>
          ) : (
            <span className="text-2xs text-slate-400">-</span>
          )}
          {row.file_surat_tugas_url && (
            <a
              href={row.file_surat_tugas_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-50 text-sky-700 text-2xs font-semibold hover:bg-sky-100"
            >
              <ExternalLink size={12} /> Scan ST
            </a>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => renderStatusBadge(row.status),
    },
    {
      key: 'aksi',
      label: 'Aksi',
      align: 'right',
      render: (row) => {
        const isOwner = Boolean(currentPegawaiId && row.pegawai_id === currentPegawaiId);
        const canEditRow = canVerify || (isOwner && isPelaporanEditableStatus(row.status));
        const canDeleteRow = canDeletePerm || (isOwner && isPelaporanEditableStatus(row.status));

        const menuItems: DropdownMenuItem[] = [
          {
            label: 'Lihat Detail',
            icon: <Eye size={14} />,
            onClick: () => router.push(`/simpeg/pelaporan-surat-tugas/${row.id}`),
          },
        ];

        if (canEditRow) {
          menuItems.push({
            label: row.status === 'ditolak' ? 'Revisi & Ajukan Ulang' : 'Edit Pelaporan',
            icon: <Edit2 size={14} />,
            onClick: () => router.push(`/simpeg/pelaporan-surat-tugas/${row.id}/edit`),
          });
        }

        if (canVerify && row.status === 'menunggu_verifikasi') {
          menuItems.push({
            label: 'Verifikasi Admin SIMPEG',
            icon: <CheckCircle size={14} />,
            onClick: () => {
              setSelectedForVerify(row);
              resetVerify({ status: 'selesai', catatan_approval: '' });
              setVerifyModalOpen(true);
            },
          });
        }

        if (canDeleteRow) {
          menuItems.push({
            label: 'Hapus Pelaporan',
            icon: <Trash2 size={14} />,
            variant: 'danger',
            onClick: () => setDeleteTarget(row),
          });
        }

        return (
          <div className="flex justify-end">
            <DropdownMenu items={menuItems} align="right" />
          </div>
        );
      },
    },
  ];

  if (!canRead) {
    return (
      <div className="animate-fade-in space-y-6">
        <PageHeader
          title="Pelaporan Surat Tugas"
          description="Pelaporan kegiatan surat tugas yang sudah selesai, pencatatan anggota tim, dan verifikasi LPJ oleh Admin SIMPEG"
        />
        <div className="card p-6 text-center">
          <ShieldAlert size={48} className="mx-auto mb-3 text-rose-500" />
          <h2 className="text-lg font-bold text-slate-800 mb-1">Akses Ditolak</h2>
          <p className="text-xs text-slate-500">
            Peran Anda saat ini tidak memiliki izin untuk melihat data Pelaporan Surat Tugas.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader
        title="Pelaporan Surat Tugas"
        description="Pelaporan kegiatan dosen/pegawai yang sudah selesai beserta dokumen LPJ dan daftar anggota tim (dosen maupun tendik)."
        action={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              icon={<Filter size={16} />}
              onClick={() => setShowFilter(true)}
            >
              Filter
            </Button>
            {canCreate && (
              <Button
                icon={<Plus size={16} />}
                onClick={() => router.push('/simpeg/pelaporan-surat-tugas/create')}
                style={{ backgroundColor: 'var(--module-primary)' }}
              >
                Laporkan Kegiatan
              </Button>
            )}
          </div>
        }
      />

      <DataTable
        columns={columns}
        data={items}
        isLoading={isLoading}
        meta={meta}
        onPageChange={(newPage) => setPage(newPage)}
        onLimitChange={(newLimit) => {
          setLimit(newLimit);
          setPage(1);
        }}
        emptyMessage={
          <div className="py-8 text-center text-slate-400">
            <ClipboardCheck size={44} className="mx-auto mb-3 opacity-40" />
            <p className="text-xs">Belum ada pelaporan kegiatan surat tugas yang tercatat.</p>
          </div>
        }
      />

      {/* Filter Drawer Slide Right-to-Left */}
      <Drawer
        open={showFilter}
        onClose={() => setShowFilter(false)}
        title="Filter & Urutkan Pelaporan"
        footer={
          <div className="flex justify-between gap-3">
            <Button
              variant="outline"
              icon={<RotateCcw size={16} />}
              onClick={() => {
                setSearch('');
                setFilterKategori('');
                setFilterStatus('');
                setFilterTahun('');
                setSortBy('created_at');
                setSortOrder('desc');
                setPage(1);
              }}
            >
              Reset
            </Button>
            <Button onClick={() => setShowFilter(false)}>
              Terapkan Filter
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <Input
            label="Pencarian"
            placeholder="Cari nomor surat, kegiatan, pelapor/anggota..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />

          <Select
            label="Kategori Kegiatan"
            value={filterKategori}
            onChange={(val) => {
              setFilterKategori(val);
              setPage(1);
            }}
            options={[
              { value: '', label: 'Semua Kategori' },
              ...(masters?.kategori_kegiatan || []).map((k) => ({
                value: String(k.id),
                label: k.nama,
              })),
            ]}
          />

          <Select
            label="Status Verifikasi"
            value={filterStatus}
            onChange={(val) => {
              setFilterStatus(val);
              setPage(1);
            }}
            options={PELAPORAN_STATUS_FILTER_OPTIONS}
          />

          <Input
            label="Tahun Pelaksanaan"
            type="number"
            placeholder="Contoh: 2026"
            value={filterTahun}
            onChange={(e) => {
              setFilterTahun(e.target.value);
              setPage(1);
            }}
          />

          <hr className="border-t border-slate-200 my-2" />

          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Urut Berdasarkan"
              value={sortBy}
              onChange={(val) => setSortBy(val)}
              options={PELAPORAN_SORT_BY_OPTIONS}
            />
            <Select
              label="Arah"
              value={sortOrder}
              onChange={(val) => setSortOrder(val as 'asc' | 'desc')}
              options={PELAPORAN_SORT_ORDER_OPTIONS}
            />
          </div>
        </div>
      </Drawer>

      {/* Modal Verifikasi Admin SIMPEG */}
      <Modal
        open={verifyModalOpen}
        onClose={() => setVerifyModalOpen(false)}
        title="Verifikasi Pelaporan Surat Tugas"
        footer={
          <div className="flex justify-end gap-2 w-full">
            <Button variant="outline" onClick={() => setVerifyModalOpen(false)} disabled={isVerifying}>
              Batal
            </Button>
            <Button
              type="submit"
              form="verify-pelaporan-form"
              loading={isVerifying}
              disabled={isVerifying}
              style={{ backgroundColor: 'var(--module-primary)' }}
            >
              Simpan Verifikasi
            </Button>
          </div>
        }
      >
        <form id="verify-pelaporan-form" onSubmit={handleSubmitVerify(onSubmitVerify)} className="space-y-4">
          {selectedForVerify && (
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
              <div className="font-bold text-slate-900">{selectedForVerify.nama_kegiatan}</div>
              <div className="text-slate-600">
                Pelapor: {selectedForVerify.pegawai?.nama_lengkap} • No. ST: {selectedForVerify.nomor_surat}
              </div>
              {selectedForVerify.file_lpj_url && (
                <a
                  href={selectedForVerify.file_lpj_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-emerald-700 font-semibold hover:underline pt-1"
                >
                  <ExternalLink size={12} /> Buka Berkas LPJ untuk Diperiksa
                </a>
              )}
            </div>
          )}

          <Controller
            name="status"
            control={controlVerify}
            render={({ field }) => (
              <Select
                label="Keputusan Verifikasi"
                required
                value={field.value}
                onChange={field.onChange}
                error={errorsVerify.status?.message}
                options={PELAPORAN_VERIFY_DECISION_OPTIONS}
              />
            )}
          />

          <Textarea
            label="Catatan Verifikasi Admin SIMPEG"
            rows={3}
            placeholder="Catatan pemeriksaan LPJ (wajib diisi jika ditolak)..."
            error={errorsVerify.catatan_approval?.message}
            {...registerVerify('catatan_approval')}
          />
        </form>
      </Modal>

      {/* Confirm Delete */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Hapus Pelaporan Surat Tugas"
        message={`Apakah Anda yakin ingin menghapus pelaporan "${deleteTarget?.nama_kegiatan}"? Berkas LPJ terkait juga akan dihapus.`}
        confirmText="Hapus Pelaporan"
        cancelText="Batal"
        variant="danger"
        isLoading={isDeleting}
      />
    </div>
  );
}
