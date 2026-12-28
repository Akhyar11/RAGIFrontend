'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, CheckCircle2, Filter, ListChecks, Plus, Search, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { useRouter } from 'next/navigation';
import { formatDateTime, formatRupiah, getApiErrorMessage } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';
import apiClient from '@/lib/axios';
import { sikeuService } from '@/services/sikeu.service';
import type { AdminPaymentMatch, StudentPaymentMatchOptions } from '@/types/sikeu-payment-match.types';
import type { PaginationMeta } from '@/types/api.types';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable, type ColumnDef } from '@/components/ui/DataTable';
import { Drawer } from '@/components/ui/Drawer';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';

const rejectSchema = z.object({
  catatan_keputusan: z.string().trim().min(5, 'Alasan penolakan minimal 5 karakter.').max(2000, 'Maksimal 2000 karakter.'),
});

type RejectFormValues = z.infer<typeof rejectSchema>;

export default function PencocokanPembayaranPage() {
  const router = useRouter();
  const { hasPermission } = useAuth();
  const canReview = hasPermission('sikeu.pembayaran.reconcile');
  const [rows, setRows] = useState<AdminPaymentMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(15);
  const [meta, setMeta] = useState<PaginationMeta>();
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [showFilter, setShowFilter] = useState(false);
  const [showReject, setShowReject] = useState(false);
  const [confirmApprove, setConfirmApprove] = useState(false);
  const [showDirectModal, setShowDirectModal] = useState(false);
  const [studentSearch, setStudentSearch] = useState('');
  const [studentResults, setStudentResults] = useState<Array<{ id: number; nim: string; nama_lengkap: string; angkatan?: number }>>([]);
  const [searchingStudents, setSearchingStudents] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<{ id: number; nim: string; nama_lengkap: string } | null>(null);
  const [studentOptions, setStudentOptions] = useState<StudentPaymentMatchOptions | null>(null);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [directTagihanId, setDirectTagihanId] = useState<string>('');
  const [directPembayaranIds, setDirectPembayaranIds] = useState<number[]>([]);
  const [directNote, setDirectNote] = useState('');
  const [submittingDirect, setSubmittingDirect] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [draft, setDraft] = useState({ search: '', status: 'pending' });
  const [applied, setApplied] = useState({ search: '', status: 'pending' });
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<RejectFormValues>({
    resolver: zodResolver(rejectSchema),
    defaultValues: { catatan_keputusan: '' },
  });

  const fetchData = useCallback(async () => {
    if (!canReview) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setSelectedIds([]);
    try {
      const response = await sikeuService.getPaymentMatchList({
        page,
        per_page: perPage,
        search: applied.search || undefined,
        status: applied.status || undefined,
        sort_by: 'created_at',
        sort_order: 'desc',
      });
      setRows(response.data ?? []);
      setMeta(response.meta);
    } catch (error: unknown) {
      setRows([]);
      setMeta(undefined);
      toast.error(getApiErrorMessage(error, 'Gagal memuat antrean pencocokan pembayaran.'));
    } finally {
      setLoading(false);
    }
  }, [applied, canReview, page, perPage]);

  useEffect(() => {
    if (!canReview) return;

    let active = true;
    sikeuService.getPaymentMatchList({
      page,
      per_page: perPage,
      search: applied.search || undefined,
      status: applied.status || undefined,
      sort_by: 'created_at',
      sort_order: 'desc',
    })
      .then((response) => {
        if (!active) return;
        setRows(response.data ?? []);
        setMeta(response.meta);
        setSelectedIds([]);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setRows([]);
        setMeta(undefined);
        toast.error(getApiErrorMessage(error, 'Gagal memuat antrean pencocokan pembayaran.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [applied, canReview, page, perPage]);

  const toggleSelected = useCallback((id: number) => {
    setSelectedIds((current) => current.includes(id)
      ? current.filter((selectedId) => selectedId !== id)
      : [...current, id]);
  }, []);

  const selectCurrentPage = () => {
    setSelectedIds(rows.filter((row) => row.status === 'pending').map((row) => row.id));
  };

  const runBatch = async (decision: 'approve' | 'reject', note?: string) => {
    if (selectedIds.length === 0) return;
    setProcessing(true);
    try {
      const response = decision === 'approve'
        ? await sikeuService.approvePaymentMatchesBatch({
            request_ids: selectedIds,
            catatan_keputusan: note,
          })
        : await sikeuService.rejectPaymentMatchesBatch({
            request_ids: selectedIds,
            catatan_keputusan: note ?? '',
          });
      const result = response.data;
      if (result?.failed) {
        toast.error(`${result.succeeded} berhasil, ${result.failed} gagal. Periksa kembali status atau kelayakan pengajuan.`);
      } else {
        toast.success(`${result?.succeeded ?? 0} usulan berhasil ${decision === 'approve' ? 'disetujui' : 'ditolak'}.`);
      }
      setShowReject(false);
      setConfirmApprove(false);
      reset({ catatan_keputusan: '' });
      await fetchData();
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error, 'Gagal memproses batch pencocokan pembayaran.'));
    } finally {
      setProcessing(false);
    }
  };

  const submitReject = handleSubmit(async (values) => {
    await runBatch('reject', values.catatan_keputusan);
  });

  const columns: ColumnDef<AdminPaymentMatch>[] = useMemo(() => [
    {
      key: 'select',
      label: 'PILIH',
      render: (row) => (
        <Checkbox
          aria-label={`Pilih usulan ${row.id}`}
          checked={selectedIds.includes(row.id)}
          disabled={row.status !== 'pending'}
          onChange={() => toggleSelected(row.id)}
        />
      ),
    },
    {
      key: 'pembayaran',
      label: 'TRANSAKSI / MAHASISWA',
      render: (row) => (
        <div>
          <p className="font-mono text-xs font-bold text-indigo-800">{row.pembayaran?.kode_transaksi ?? `#${row.pembayaran_id}`}</p>
          <p className="mt-1 text-xs font-bold text-slate-900">{row.mahasiswa?.nama_lengkap ?? '-'}</p>
          <p className="text-2xs text-slate-500">{row.mahasiswa?.nim ?? '-'}</p>
        </div>
      ),
    },
    {
      key: 'source_target',
      label: 'TAGIHAN ASAL → TUJUAN',
      render: (row) => {
        const sourceDetails = row.tagihan_asal?.details ?? [];
        const sourceSummary = sourceDetails.length > 0
          ? sourceDetails.map((d) => d.keterangan || d.master_biaya?.nama).filter(Boolean).join(', ')
          : (row.tagihan_asal?.catatan_approval || row.pembayaran?.catatan || '');

        return (
          <div className="space-y-1 max-w-xs">
            <p className="font-mono text-2xs text-slate-600">{row.tagihan_asal?.nomor_tagihan ?? '-'}</p>
            {sourceSummary && (
              <p className="text-2xs text-amber-800 line-clamp-2">
                Sebelumnya: {sourceSummary}
              </p>
            )}
            <p className="font-mono text-xs font-bold text-emerald-800">→ {row.tagihan_tujuan?.nomor_tagihan ?? '-'}</p>
            <p className="text-2xs text-slate-500">{row.detail_tagihan_tujuan?.master_biaya?.nama ?? 'Komponen biaya'}</p>
          </div>
        );
      },
    },
    {
      key: 'jumlah_bayar',
      label: 'NOMINAL / TANGGAL',
      render: (row) => (
        <div>
          <p className="font-mono text-xs font-bold text-slate-900">{formatRupiah(Number(row.pembayaran?.jumlah_bayar) || 0)}</p>
          <p className="mt-1 text-2xs text-slate-500">{formatDateTime(row.pembayaran?.waktu_bayar ?? row.created_at)}</p>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'STATUS',
      render: (row) => (
        <Badge variant={row.status === 'pending' ? 'warning' : row.status === 'approved' ? 'success' : 'danger'}>
          {row.status === 'pending' ? 'Menunggu' : row.status === 'approved' ? 'Disetujui' : 'Ditolak'}
        </Badge>
      ),
    },
  ], [selectedIds, toggleSelected]);

  const accessDenied = !canReview;

  return (
    <div className="w-full space-y-6 animate-fade-in">
      <PageHeader
        title="Pencocokan Pembayaran Migrasi"
        description="Tinjau usulan mahasiswa dan cocokkan transaksi migrasi ke tagihan serta komponen yang benar."
        breadcrumbs={[
          { label: 'Keuangan', href: '/sikeu' },
          { label: 'Pembayaran Mahasiswa', href: '/sikeu/pembayaran-mahasiswa/tagihan' },
          { label: 'Pencocokan Pembayaran' },
        ]}
        action={
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="outline"
              icon={<ArrowLeft size={16} />}
              onClick={() => router.push('/sikeu/pembayaran-mahasiswa/tagihan')}
              className="font-bold min-h-[38px] text-xs"
            >
              Kembali
            </Button>
            <Button
              variant="outline"
              icon={<ListChecks size={16} />}
              onClick={selectCurrentPage}
              disabled={rows.every((row) => row.status !== 'pending')}
              className="font-bold min-h-[38px] text-xs"
            >
              Pilih halaman
            </Button>
            <Button
              variant="outline"
              icon={<Plus size={16} />}
              onClick={() => router.push('/sikeu/pembayaran-mahasiswa/pencocokan/koreksi')}
              className="font-bold min-h-[38px] text-xs"
            >
              Koreksi Langsung
            </Button>
            <Button
              variant="outline"
              icon={<CheckCircle2 size={16} />}
              onClick={() => setConfirmApprove(true)}
              disabled={!selectedIds.length || processing}
              className="font-bold min-h-[38px] text-xs"
            >
              Setujui ({selectedIds.length})
            </Button>
            <Button
              variant="outline-danger"
              icon={<XCircle size={16} />}
              onClick={() => {
                reset({ catatan_keputusan: '' });
                setShowReject(true);
              }}
              disabled={!selectedIds.length || processing}
              className="font-bold min-h-[38px] text-xs"
            >
              Tolak ({selectedIds.length})
            </Button>
            <Button
              variant="outline"
              icon={<Filter size={16} />}
              onClick={() => setShowFilter(true)}
              className="font-bold min-h-[38px] text-xs"
            >
              Filter
            </Button>
          </div>
        }
      />

      {accessDenied ? (
        <div className="card p-6 text-center text-sm text-rose-700">
          Anda tidak memiliki izin untuk memverifikasi pencocokan pembayaran.
        </div>
      ) : (
        <DataTable
          data={rows}
          isLoading={loading}
          columns={columns}
          meta={meta}
          onPageChange={(nextPage) => {
            setPage(nextPage);
            setLoading(true);
          }}
          onLimitChange={(limit) => {
            setPerPage(limit);
            setPage(1);
            setLoading(true);
          }}
          emptyMessage="Tidak ada usulan pencocokan pada filter ini."
          renderExpandedRow={(row) => (
            <div className="space-y-2 text-xs">
              <p><strong>Alasan mahasiswa:</strong> {row.alasan}</p>
              {row.pembayaran?.catatan && (
                <p><strong>Catatan transaksi asal:</strong> {row.pembayaran.catatan}</p>
              )}
              {(row.tagihan_asal?.details ?? []).length > 0 && (
                <div>
                  <strong>Rincian pembayaran asal:</strong>
                  <ul className="mt-1 ml-4 list-disc space-y-0.5 text-slate-700">
                    {(row.tagihan_asal?.details ?? []).map((d) => (
                      <li key={d.id}>
                        {d.keterangan || d.master_biaya?.nama || 'Komponen Biaya'}
                        {d.terbayar != null ? ` (${formatRupiah(Number(d.terbayar))})` : ''}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {row.catatan_keputusan && <p><strong>Catatan keputusan:</strong> {row.catatan_keputusan}</p>}
              <p><strong>Diajukan:</strong> {formatDateTime(row.created_at)}</p>
            </div>
          )}
        />
      )}

      <Drawer
        open={showFilter}
        onClose={() => setShowFilter(false)}
        title="Filter Pencocokan Pembayaran"
        footer={
          <div className="flex items-center justify-between gap-3 w-full">
            <Button
              variant="outline"
              onClick={() => {
                setDraft({ search: '', status: 'pending' });
                setApplied({ search: '', status: 'pending' });
                setPage(1);
                setLoading(true);
                setShowFilter(false);
              }}
            >
              Reset
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setApplied({ ...draft });
                setPage(1);
                setLoading(true);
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
            label="Cari transaksi, NIM, nama, atau tagihan"
            placeholder="Masukkan kata kunci"
            value={draft.search}
            onChange={(event) => setDraft((current) => ({ ...current, search: event.target.value }))}
          />
          <Select
            label="Status pengajuan"
            value={draft.status}
            onChange={(value: string) => setDraft((current) => ({ ...current, status: value }))}
            options={[
              { value: 'pending', label: 'Menunggu verifikasi' },
              { value: 'approved', label: 'Disetujui' },
              { value: 'rejected', label: 'Ditolak' },
              { value: '', label: 'Semua status' },
            ]}
          />
        </div>
      </Drawer>

      <ConfirmDialog
        isOpen={confirmApprove}
        onClose={() => !processing && setConfirmApprove(false)}
        onConfirm={() => runBatch('approve')}
        title="Setujui pencocokan pembayaran"
        message={`${selectedIds.length} usulan akan diproses satu per satu. Setiap usulan yang tidak lagi valid akan gagal tanpa membatalkan usulan lain.`}
        confirmText={processing ? 'Memproses...' : 'Ya, Setujui'}
        variant="primary"
        isLoading={processing}
      />

      <Modal
        isOpen={showReject}
        onClose={() => !isSubmitting && setShowReject(false)}
        title={`Tolak ${selectedIds.length} Usulan`}
      >
        <form onSubmit={submitReject} noValidate className="space-y-4">
          <Textarea
            label="Alasan penolakan *"
            required
            rows={4}
            placeholder="Jelaskan alasan usulan ditolak."
            {...register('catatan_keputusan')}
            error={errors.catatan_keputusan?.message}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setShowReject(false)} disabled={isSubmitting}>
              Batal
            </Button>
            <Button type="submit" variant="danger" loading={isSubmitting} disabled={processing}>
              Tolak pilihan
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={showDirectModal}
        onClose={() => !submittingDirect && setShowDirectModal(false)}
        title="Koreksi Pencocokan Pembayaran Langsung"
        size="lg"
      >
        <div className="space-y-4">
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <Input
                label="Filter Mahasiswa (NIM / Nama)"
                placeholder="Ketik NIM atau nama mahasiswa..."
              value={studentSearch}
              onChange={(e) => setStudentSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  (async () => {
                    if (!studentSearch.trim()) return;
                    setSearchingStudents(true);
                    try {
                      const res = await apiClient.get('/v1/sikeu/mahasiswa/akses-pembayaran', {
                        params: { search: studentSearch.trim(), per_page: 10 },
                      });
                      setStudentResults(res.data?.data ?? []);
                    } catch (err) {
                      toast.error(getApiErrorMessage(err));
                    } finally {
                      setSearchingStudents(false);
                    }
                  })();
                }
              }}
            />
            </div>
            <Button
              type="button"
              variant="outline"
              icon={<Search size={16} />}
              loading={searchingStudents}
              className="h-[42px]"
                onClick={async () => {
                  if (!studentSearch.trim()) return;
                  setSearchingStudents(true);
                  try {
                    const res = await apiClient.get('/v1/sikeu/mahasiswa/akses-pembayaran', {
                      params: { search: studentSearch.trim(), per_page: 10 },
                    });
                    setStudentResults(res.data?.data ?? []);
                  } catch (err) {
                    toast.error(getApiErrorMessage(err));
                  } finally {
                    setSearchingStudents(false);
                  }
                }}
              >
                Cari
              </Button>
          </div>

          {studentResults.length > 0 && !selectedStudent && (
            <div className="max-h-40 overflow-y-auto rounded-lg border border-slate-200 divide-y divide-slate-100">
              {studentResults.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className="w-full px-3 py-2 text-left text-xs hover:bg-slate-50 flex justify-between items-center"
                  onClick={async () => {
                    setSelectedStudent(m);
                    setLoadingOptions(true);
                    try {
                      const res = await sikeuService.getAdminPaymentMatchStudentOptions(m.id);
                      setStudentOptions(res.data ?? null);
                    } catch (err) {
                      toast.error(getApiErrorMessage(err));
                    } finally {
                      setLoadingOptions(false);
                    }
                  }}
                >
                  <span className="font-semibold text-slate-800">{m.nama_lengkap}</span>
                  <span className="text-slate-500">{m.nim}</span>
                </button>
              ))}
            </div>
          )}

          {selectedStudent && (
            <div className="rounded-lg bg-slate-50 p-3 text-xs flex justify-between items-center">
              <div>
                <p className="font-semibold text-slate-800">{selectedStudent.nama_lengkap}</p>
                <p className="text-slate-500">NIM: {selectedStudent.nim}</p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setSelectedStudent(null);
                  setStudentOptions(null);
                  setDirectTagihanId('');
                  setDirectPembayaranIds([]);
                }}
              >
                Ganti
              </Button>
            </div>
          )}

          {loadingOptions && <p className="text-xs text-slate-500">Memuat transaksi & tagihan mahasiswa...</p>}

          {studentOptions && (
            <>
              <Select
                label="Pilih Tagihan Tujuan *"
                value={directTagihanId}
                onChange={(e) => setDirectTagihanId(e.target.value)}
                options={[
                  { value: '', label: '-- Pilih Tagihan --' },
                  ...(studentOptions.tagihan_tujuan ?? []).map((t: any) => ({
                    value: String(t.id),
                    label: `${t.nomor_tagihan ?? `Tagihan #${t.id}`} — Sisa ${formatRupiah(t.sisa_bayar ?? 0)}`,
                  })),
                ]}
              />

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Pilih Transaksi Pembayaran ({directPembayaranIds.length} dipilih)
                </label>
                <div className="max-h-44 overflow-y-auto rounded-lg border border-slate-200 divide-y divide-slate-100">
                  {(studentOptions.pembayaran ?? []).length === 0 ? (
                    <p className="p-3 text-xs text-slate-500">Tidak ada transaksi pembayaran tersedia.</p>
                  ) : (
                    (studentOptions.pembayaran ?? []).map((p: any) => {
                      const checked = directPembayaranIds.includes(p.id);
                      return (
                        <label key={p.id} className="flex items-center gap-2 px-3 py-2 text-xs hover:bg-slate-50 cursor-pointer">
                          <Checkbox
                            checked={checked}
                            onChange={() =>
                              setDirectPembayaranIds((prev) =>
                                prev.includes(p.id) ? prev.filter((id) => id !== p.id) : [...prev, p.id]
                              )
                            }
                          />
                          <div className="flex-1">
                            <p className="font-semibold text-slate-800">
                              {p.kode_transaksi ?? `TRX-${p.id}`} — {formatRupiah(p.jumlah_bayar ?? 0)}
                            </p>
                            <p className="text-slate-500">
                              {p.channel_bayar ?? '-'} • {p.waktu_bayar ? formatDateTime(p.waktu_bayar) : '-'}
                            </p>
                          </div>
                        </label>
                      );
                    })
                  )}
                </div>
              </div>

              <Textarea
                label="Catatan Koreksi (Opsional)"
                rows={2}
                placeholder="Keterangan koreksi langsung oleh admin..."
                value={directNote}
                onChange={(e) => setDirectNote(e.target.value)}
              />
            </>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setShowDirectModal(false)} disabled={submittingDirect}>
              Batal
            </Button>
            <Button
              type="button"
              loading={submittingDirect}
              disabled={!selectedStudent || !directTagihanId || directPembayaranIds.length === 0}
              onClick={async () => {
                if (!selectedStudent || !directTagihanId || directPembayaranIds.length === 0) return;
                setSubmittingDirect(true);
                try {
                  await sikeuService.directReconcilePaymentMatch({
                    mahasiswa_id: selectedStudent.id,
                    tagihan_id: Number(directTagihanId),
                    pembayaran_ids: directPembayaranIds,
                    catatan_keputusan: directNote.trim() || undefined,
                  });
                  toast.success('Koreksi pencocokan pembayaran berhasil diterapkan.');
                  setShowDirectModal(false);
                  setLoading(true);
                } catch (err) {
                  toast.error(getApiErrorMessage(err));
                } finally {
                  setSubmittingDirect(false);
                }
              }}
            >
              Simpan Koreksi Langsung
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
