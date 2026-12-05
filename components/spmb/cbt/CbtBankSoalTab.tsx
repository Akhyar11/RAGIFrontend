'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AsyncSelect } from '@/components/ui/AsyncSelect';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable, type ColumnDef } from '@/components/ui/DataTable';
import { Drawer } from '@/components/ui/Drawer';
import { DropdownMenu } from '@/components/ui/DropdownMenu';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { SORT_ORDER_OPTIONS } from '@/lib/constants';
import { getApiErrorMessage } from '@/lib/utils';
import { spmbCbtService } from '@/services/spmbCbt.service';
import type { PaginationMeta } from '@/types/api.types';
import {
  CBT_AKTIF_FILTER_OPTIONS,
  CBT_SORT_BY_OPTIONS,
  CBT_TINGKAT_FILTER_OPTIONS,
  CBT_TINGKAT_LABEL,
  CBT_TIPE_SOAL_LABEL,
  CBT_TIPE_SOAL_FILTER_OPTIONS,
  type CbtTipeSoal,
  type SpmbCbtSoal,
} from '@/types/spmb-cbt.types';
import { Check, Filter, FolderPlus, Pencil, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';

const kategoriSchema = z.object({
  kode: z.string().trim().max(30, 'Kode maksimal 30 karakter.').optional().default(''),
  nama: z.string().trim().min(1, 'Nama kategori wajib diisi.').max(100, 'Maksimal 100 karakter.'),
  deskripsi: z.string().max(1000, 'Maksimal 1000 karakter.').optional().default(''),
});

type KategoriFormInput = z.input<typeof kategoriSchema>;
type KategoriFormValues = z.output<typeof kategoriSchema>;

function extractVal(val: unknown): string {
  if (val === null || val === undefined || val === '') return '';
  if (typeof val === 'object' && val !== null && 'value' in (val as Record<string, unknown>)) {
    const v = (val as { value: unknown }).value;
    return v === null || v === undefined ? '' : String(v);
  }
  return String(val);
}

export default function CbtBankSoalTab({ canManage }: { canManage: boolean }) {
  const router = useRouter();
  const [rows, setRows] = useState<SpmbCbtSoal[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    current_page: 1,
    last_page: 1,
    per_page: 15,
    total: 0,
  });
  const [isLoading, setIsLoading] = useState(true);

  const [showFilter, setShowFilter] = useState(false);
  const [draftFilter, setDraftFilter] = useState({
    search: '',
    kategori_id: '',
    tipe_soal: '',
    tingkat_kesulitan: '',
    is_active: '',
    sort_by: 'id',
    sort_order: 'desc' as 'asc' | 'desc',
  });
  const [applied, setApplied] = useState(draftFilter);

  const [kategoriKey, setKategoriKey] = useState(0);
  const [createdKategoris, setCreatedKategoris] = useState<Array<{ value: string; label: string }>>(
    []
  );
  const [kategoriModalOpen, setKategoriModalOpen] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<SpmbCbtSoal | null>(null);
  const [deleting, setDeleting] = useState(false);

  const kategoriForm = useForm<KategoriFormInput, unknown, KategoriFormValues>({
    resolver: zodResolver(kategoriSchema),
    defaultValues: { kode: '', nama: '', deskripsi: '' },
  });

  const loadKategoriOptions = useCallback(
    async (search: string) => {
      try {
        const res = await spmbCbtService.getKategoriList({
          search: search || undefined,
          per_page: 50,
        });
        const list = (res.data || []).map((k) => ({
          value: String(k.id),
          label: k.kode ? `${k.kode} — ${k.nama}` : k.nama,
        }));
        const q = search.trim().toLowerCase();
        const extra = createdKategoris.filter(
          (c) => (!q || c.label.toLowerCase().includes(q)) && !list.some((i) => i.value === c.value)
        );
        return [...extra, ...list];
      } catch {
        return createdKategoris;
      }
    },
    [createdKategoris]
  );

  const fetchSoal = useCallback(
    async (page = 1, perPage = meta.per_page) => {
      setIsLoading(true);
      try {
        const res = await spmbCbtService.getSoalList({
          page,
          per_page: perPage,
          search: applied.search || undefined,
          kategori_id: applied.kategori_id || undefined,
          tipe_soal: applied.tipe_soal || undefined,
          tingkat_kesulitan: applied.tingkat_kesulitan || undefined,
          is_active: applied.is_active || undefined,
          sort_by: applied.sort_by,
          sort_order: applied.sort_order,
        });
        setRows(res.data || []);
        if (res.meta) setMeta(res.meta);
      } catch (err) {
        toast.error(getApiErrorMessage(err, 'Gagal memuat bank soal CBT.'));
      } finally {
        setIsLoading(false);
      }
    },
    [applied, meta.per_page]
  );

  useEffect(() => {
    void Promise.resolve().then(() => fetchSoal(1, meta.per_page));
  }, [fetchSoal, meta.per_page]);

  const onSaveKategori = async (values: KategoriFormValues) => {
    try {
      const res = await spmbCbtService.createKategori({
        kode: values.kode?.trim() || null,
        nama: values.nama.trim(),
        deskripsi: values.deskripsi?.trim() || null,
      });
      const created = res.data;
      if (created?.id) {
        const option = {
          value: String(created.id),
          label: created.kode ? `${created.kode} — ${created.nama}` : created.nama,
        };
        setCreatedKategoris((prev) => [option, ...prev.filter((o) => o.value !== option.value)]);
        setKategoriKey((k) => k + 1);
      }
      toast.success('Kategori soal CBT berhasil dibuat.');
      kategoriForm.reset({ kode: '', nama: '', deskripsi: '' });
      setKategoriModalOpen(false);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal menyimpan kategori soal CBT.'));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await spmbCbtService.deleteSoal(deleteTarget.id);
      toast.success('Soal CBT berhasil dihapus.');
      setDeleteTarget(null);
      fetchSoal(meta.current_page, meta.per_page);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal menghapus soal CBT.'));
    } finally {
      setDeleting(false);
    }
  };

  const columns: ColumnDef<SpmbCbtSoal>[] = [
    {
      key: 'pertanyaan',
      label: 'PERTANYAAN',
      render: (row) => (
        <div className="space-y-0.5">
          <span className="line-clamp-2 block text-xs font-semibold text-slate-900">
            {row.pertanyaan}
          </span>
          <span className="block text-2xs text-slate-500">
            {row.kategori?.nama || 'Tanpa Kategori'} • Bobot {Number(row.bobot)}
          </span>
        </div>
      ),
    },
    {
      key: 'tipe_soal',
      label: 'TIPE',
      align: 'center',
      render: (row) => (
        <Badge variant="gray">
          {CBT_TIPE_SOAL_LABEL[row.tipe_soal as CbtTipeSoal] || row.tipe_soal}
        </Badge>
      ),
    },
    {
      key: 'tingkat_kesulitan',
      label: 'KESULITAN',
      align: 'center',
      render: (row) => (
        <Badge
          variant={
            row.tingkat_kesulitan === 'sukar'
              ? 'red'
              : row.tingkat_kesulitan === 'sedang'
                ? 'yellow'
                : 'green'
          }
        >
          {CBT_TINGKAT_LABEL[row.tingkat_kesulitan]}
        </Badge>
      ),
    },
    {
      key: 'opsi',
      label: 'KUNCI / OPSI',
      render: (row) =>
        row.tipe_soal === 'pilihan_ganda' ? (
          <span className="text-2xs text-slate-600">
            {row.opsi?.length ?? 0} opsi • {row.opsi?.filter((o) => o.is_benar).length ?? 0} benar
          </span>
        ) : (
          <span className="line-clamp-2 text-2xs text-slate-600">
            {row.kunci_jawaban || 'Penilaian Manual'}
          </span>
        ),
    },
    {
      key: 'status',
      label: 'STATUS',
      align: 'center',
      render: (row) => (
        <Badge variant={row.is_active ? 'green' : 'gray'}>
          {row.is_active ? 'Aktif' : 'Nonaktif'}
        </Badge>
      ),
    },
    {
      key: 'aksi',
      label: 'AKSI',
      align: 'right',
      render: (row) =>
        canManage ? (
          <DropdownMenu
            items={[
              {
                label: 'Ubah Soal',
                icon: <Pencil size={15} />,
                onClick: () => router.push(`/spmb/cbt/kelola/soal/${row.id}/edit`),
              },
              {
                label: 'Hapus',
                icon: <Trash2 size={15} />,
                variant: 'danger',
                onClick: () => setDeleteTarget(row),
              },
            ]}
          />
        ) : (
          <span className="text-2xs text-slate-400">Read-only</span>
        ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500">
          Kelola bank soal seleksi dan kategori kemampuan calon mahasiswa baru sebelum ditautkan ke
          periode ujian.
        </p>
        <div className="flex items-center gap-2">
          {canManage && (
            <Button
              variant="outline"
              icon={<FolderPlus size={16} />}
              onClick={() => {
                kategoriForm.reset({ kode: '', nama: '', deskripsi: '' });
                setKategoriModalOpen(true);
              }}
            >
              Kategori Baru
            </Button>
          )}
          <Button
            variant="outline"
            icon={<Filter size={16} />}
            style={{ borderColor: 'var(--module-primary)', color: 'var(--module-primary)' }}
            onClick={() => setShowFilter(true)}
          >
            Filter
          </Button>
          {canManage && (
            <Button
              variant="primary"
              icon={<Plus size={16} />}
              onClick={() => router.push('/spmb/cbt/kelola/soal/create')}
            >
              Tambah Soal
            </Button>
          )}
        </div>
      </div>

      <DataTable
        columns={columns}
        data={rows}
        isLoading={isLoading}
        meta={meta}
        onPageChange={(p) => fetchSoal(p, meta.per_page)}
        onLimitChange={(lim) => fetchSoal(1, lim)}
        emptyMessage="Belum ada soal CBT yang terdaftar."
      />

      <Drawer
        open={showFilter}
        onClose={() => setShowFilter(false)}
        title="Filter Bank Soal CBT"
        footer={
          <div className="grid w-full grid-cols-2 gap-2">
            <Button
              variant="outline"
              icon={<RotateCcw size={16} />}
              onClick={() => {
                const empty = {
                  search: '',
                  kategori_id: '',
                  tipe_soal: '',
                  tingkat_kesulitan: '',
                  is_active: '',
                  sort_by: 'id',
                  sort_order: 'desc' as const,
                };
                setDraftFilter(empty);
                setApplied(empty);
                setShowFilter(false);
              }}
            >
              Reset
            </Button>
            <Button
              icon={<Check size={16} />}
              onClick={() => {
                setApplied(draftFilter);
                setShowFilter(false);
              }}
            >
              Terapkan
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Input
            label="Cari Pertanyaan"
            placeholder="Kata kunci soal..."
            value={draftFilter.search}
            onChange={(e) => setDraftFilter((prev) => ({ ...prev, search: e.target.value }))}
          />
          <AsyncSelect
            label="Kategori Kemampuan"
            key={`filter-kat-${kategoriKey}`}
            loadOptions={loadKategoriOptions}
            value={draftFilter.kategori_id}
            onChange={(v) => setDraftFilter((prev) => ({ ...prev, kategori_id: extractVal(v) }))}
            placeholder="Semua kategori..."
          />
          <Select
            label="Tipe Soal"
            options={CBT_TIPE_SOAL_FILTER_OPTIONS}
            value={draftFilter.tipe_soal}
            onChange={(v) => setDraftFilter((prev) => ({ ...prev, tipe_soal: String(v) }))}
          />
          <Select
            label="Tingkat Kesulitan"
            options={CBT_TINGKAT_FILTER_OPTIONS}
            value={draftFilter.tingkat_kesulitan}
            onChange={(v) =>
              setDraftFilter((prev) => ({ ...prev, tingkat_kesulitan: String(v) }))
            }
          />
          <Select
            label="Status Aktif"
            options={CBT_AKTIF_FILTER_OPTIONS}
            value={draftFilter.is_active}
            onChange={(v) => setDraftFilter((prev) => ({ ...prev, is_active: String(v) }))}
          />
          <Select
            label="Urutkan Berdasarkan"
            options={CBT_SORT_BY_OPTIONS}
            value={draftFilter.sort_by}
            onChange={(v) => setDraftFilter((prev) => ({ ...prev, sort_by: String(v) }))}
          />
          <Select
            label="Arah Urutan"
            options={SORT_ORDER_OPTIONS}
            value={draftFilter.sort_order}
            onChange={(v) =>
              setDraftFilter((prev) => ({ ...prev, sort_order: v === 'asc' ? 'asc' : 'desc' }))
            }
          />
        </div>
      </Drawer>

      {/* Modal <= 5 input (3 input) untuk Kategori Baru */}
      <Modal
        open={kategoriModalOpen}
        onClose={() => setKategoriModalOpen(false)}
        title="Tambah Kategori Soal CBT"
        size="md"
        footer={
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setKategoriModalOpen(false)}>
              Batal
            </Button>
            <Button
              type="submit"
              form="form-cbt-kategori"
              icon={<Save size={16} />}
              loading={kategoriForm.formState.isSubmitting}
              disabled={kategoriForm.formState.isSubmitting}
            >
              Simpan
            </Button>
          </div>
        }
      >
        <form
          id="form-cbt-kategori"
          onSubmit={kategoriForm.handleSubmit(onSaveKategori)}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 items-start">
            <Input
              label="Kode (Opsional)"
              placeholder="cth: TPA"
              error={kategoriForm.formState.errors.kode?.message}
              {...kategoriForm.register('kode')}
            />
            <Input
              label="Nama Kategori"
              required
              placeholder="cth: Tes Potensi Akademik"
              error={kategoriForm.formState.errors.nama?.message}
              {...kategoriForm.register('nama')}
            />
          </div>
          <Textarea
            label="Deskripsi (Opsional)"
            rows={2}
            error={kategoriForm.formState.errors.deskripsi?.message}
            {...kategoriForm.register('deskripsi')}
          />
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        isLoading={deleting}
        title="Hapus Soal CBT"
        message={<span>Yakin menghapus soal ini dari bank soal CBT?</span>}
        confirmText="Hapus"
        cancelText="Batal"
        variant="danger"
      />
    </div>
  );
}
