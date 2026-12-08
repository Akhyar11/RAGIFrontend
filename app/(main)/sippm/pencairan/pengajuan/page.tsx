'use client';

import { Suspense, useEffect, useState, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, Send, Trash2, Layers, AlertCircle, ShieldAlert } from 'lucide-react';
import toast from 'react-hot-toast';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { Badge } from '@/components/ui/Badge';
import { Alert } from '@/components/ui/Alert';
import { sippmService } from '@/services/sippm.service';
import type { KontrakKegiatan } from '@/types/sippm.types';
import { useAuth } from '@/hooks/useAuth';

interface EditableProposalRow {
  kontrak: KontrakKegiatan;
  periode_id: number;
  periode_label: string;
  termin_ke: 1 | 2;
  persen_pencairan: number;
  nominal: number;
  catatan: string;
  disabled_reason?: string;
}

const TERMIN_OPTIONS = [
  { value: '1', label: 'Termin 1 (70%)' },
  { value: '2', label: 'Termin 2 (30%)' },
];

function formatRupiah(val: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(val || 0);
}

function PengajuanPencairanContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { hasPermission } = useAuth();
  const canCreateBundle =
    hasPermission('sippm.pencairan.verify') ||
    hasPermission('sippm.kontrak.update') ||
    hasPermission('sippm.proposal.finalize');

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [rows, setRows] = useState<EditableProposalRow[]>([]);
  const [catatanBundle, setCatatanBundle] = useState('');

  const filterParams = useMemo(() => {
    return {
      periode_id: searchParams.get('periode_id') || undefined,
      jenis_kegiatan: searchParams.get('jenis_kegiatan') || undefined,
      status_pencairan: searchParams.get('status_pencairan') || undefined,
      search: searchParams.get('search') || undefined,
      sort_by: searchParams.get('sort_by') || 'created_at',
      sort_dir: searchParams.get('sort_dir') || 'desc',
    };
  }, [searchParams]);

  useEffect(() => {
    if (!canCreateBundle) return;
    let active = true;
    const loadFiltered = async () => {
      try {
        setLoading(true);
        const res = await sippmService.indexPencairan({
          ...filterParams,
          per_page: 200,
        });
        if (!active) return;

        const list: KontrakKegiatan[] = Array.isArray(res.data)
          ? res.data
          : (res.data as any)?.data || [];

        const mapped: EditableProposalRow[] = list.map((kontrak) => {
          const t1 = kontrak.pencairan_dana?.find((p) => p.termin_ke === 1);
          const t2 = kontrak.pencairan_dana?.find((p) => p.termin_ke === 2);

          const t1Done = Boolean(
            t1 && (t1.status === 'cair' || t1.status_termin === 'already_disburse' || t1.sikeu_pengajuan_id)
          );
          const t2Done = Boolean(
            t2 && (t2.status === 'cair' || t2.status_termin === 'already_disburse' || t2.sikeu_pengajuan_id)
          );
          const t2Ready = Boolean(
            (t2 && t2.status_termin === 'waiting_disburse' && !t2.sikeu_pengajuan_id)
            || kontrak.monev?.status_monev === 'selesai'
          );

          const defaultTermin: 1 | 2 = t1Done ? 2 : 1;
          const defaultPersen = defaultTermin === 1 ? 70 : 30;
          const danaDisetujui = Number(kontrak.dana_disetujui || kontrak.nominal_dana || 0);
          const existingRow = defaultTermin === 1 ? t1 : t2;
          const defaultNominal = existingRow?.nominal
            ? Number(existingRow.nominal)
            : Math.round((danaDisetujui * defaultPersen) / 100);

          let disabledReason: string | undefined;
          if (t1Done && t2Done) {
            disabledReason = 'Termin 1 & Termin 2 sudah dikirim/dicairkan';
          } else if (t1Done && !t2Ready) {
            disabledReason = 'Menunggu Pelaksanaan Monev Hibah sebelum Termin 2 siap dicairkan';
          }

          return {
            kontrak,
            periode_id: Number(kontrak.proposal?.periode_id || 0),
            periode_label: kontrak.proposal?.periode
              ? `${kontrak.proposal.periode.nama_periode}${kontrak.proposal.periode.tahun_anggaran ? ` (${kontrak.proposal.periode.tahun_anggaran})` : ''}`
              : 'Tanpa Periode Hibah',
            termin_ke: defaultTermin,
            persen_pencairan: defaultPersen,
            nominal: defaultNominal,
            catatan: '',
            disabled_reason: disabledReason,
          };
        });

        setRows(mapped.filter((r) => !r.disabled_reason));
      } catch {
        toast.error('Gagal memuat daftar proposal hasil filter.');
      } finally {
        if (active) setLoading(false);
      }
    };

    loadFiltered();
    return () => {
      active = false;
    };
  }, [canCreateBundle, filterParams]);

  if (!canCreateBundle) {
    return (
      <div className="animate-fade-in space-y-6 w-full">
        <PageHeader
          title="Pengajuan Bundle Pencairan Dana ke SIKEU"
          action={
            <Button
              variant="outline"
              icon={<ArrowLeft size={16} />}
              onClick={() => router.push('/sippm/pencairan')}
              style={{ borderColor: 'var(--module-primary, #0d9488)', color: 'var(--module-primary, #0d9488)' }}
            >
              Kembali
            </Button>
          }
        />
        <div className="card p-6 text-center">
          <ShieldAlert size={56} className="mx-auto mb-4 opacity-40 text-rose-500" />
          <h2 className="text-xl font-bold mb-2">Akses Ditolak / Dibatasi</h2>
          <p className="max-w-[500px] mx-auto opacity-70">
            Hanya Admin LPPM atau Pengelola Pencairan yang berwenang mengajukan bundle pencairan dana ke SIKEU.
          </p>
        </div>
      </div>
    );
  }

  const handleUpdateTermin = (kontrakId: number, terminStr: string) => {
    const termin = Number(terminStr) === 2 ? 2 : 1;
    const persen = termin === 1 ? 70 : 30;
    setRows((prev) =>
      prev.map((row) => {
        if (row.kontrak.id !== kontrakId) return row;
        const dana = Number(row.kontrak.dana_disetujui || row.kontrak.nominal_dana || 0);
        return {
          ...row,
          termin_ke: termin,
          persen_pencairan: persen,
          nominal: Math.round((dana * persen) / 100),
        };
      })
    );
  };

  const handleUpdateNominal = (kontrakId: number, valStr: string) => {
    const parsed = Number(valStr.replace(/[^0-9]/g, '')) || 0;
    setRows((prev) =>
      prev.map((row) => (row.kontrak.id === kontrakId ? { ...row, nominal: parsed } : row))
    );
  };

  const handleUpdateCatatan = (kontrakId: number, catatan: string) => {
    setRows((prev) =>
      prev.map((row) => (row.kontrak.id === kontrakId ? { ...row, catatan } : row))
    );
  };

  const handleRemoveRow = (kontrakId: number) => {
    setRows((prev) => prev.filter((row) => row.kontrak.id !== kontrakId));
  };

  const bundleSummary = useMemo(() => {
    const groups = new Map<number, { periodeLabel: string; count: number; total: number }>();
    rows.forEach((r) => {
      const curr = groups.get(r.periode_id) || { periodeLabel: r.periode_label, count: 0, total: 0 };
      curr.count += 1;
      curr.total += Number(r.nominal) || 0;
      groups.set(r.periode_id, curr);
    });
    return Array.from(groups.entries()).map(([periodeId, info]) => ({
      periodeId,
      ...info,
    }));
  }, [rows]);

  const grandTotal = useMemo(
    () => rows.reduce((sum, r) => sum + (Number(r.nominal) || 0), 0),
    [rows]
  );

  const handleSubmitBundle = async () => {
    if (rows.length === 0) {
      toast.error('Tidak ada proposal yang dapat diajukan ke SIKEU.');
      return;
    }

    const invalidNominal = rows.find((r) => !r.nominal || r.nominal <= 0);
    if (invalidNominal) {
      toast.error(`Nominal pencairan untuk kontrak ${invalidNominal.kontrak.nomor_kontrak} harus lebih dari Rp 0.`);
      return;
    }

    try {
      setSubmitting(true);
      const res = await sippmService.kirimBundlePencairan({
        catatan_bundle: catatanBundle.trim() || undefined,
        items: rows.map((r) => ({
          kontrak_id: r.kontrak.id,
          termin_ke: r.termin_ke,
          nominal: r.nominal,
          persen_pencairan: r.persen_pencairan,
          catatan: r.catatan.trim() || undefined,
        })),
      });
      toast.success(res.message || 'Pengajuan pencairan berhasil dikirim ke SIKEU!');
      router.push('/sippm/pencairan');
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Gagal mengirim pengajuan pencairan ke SIKEU.';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full space-y-4 md:space-y-6 animate-fade-in">
      <PageHeader
        title="Verifikasi & Kirim Pengajuan Pencairan ke SIKEU"
        description="Periksa dan sesuaikan nominal termin sebelum mengirim pengajuan bundle per Periode Hibah ke modul SIKEU."
        breadcrumbs={[
          { label: 'Portal SSO', href: '/dashboard' },
          { label: 'SIPPM', href: '/sippm' },
          { label: 'Pencairan Dana', href: '/sippm/pencairan' },
          { label: 'Verifikasi Pengajuan' },
        ]}
        action={
          <Button
            variant="outline"
            icon={<ArrowLeft size={16} />}
            onClick={() => router.push('/sippm/pencairan')}
            style={{ borderColor: 'var(--module-primary, #0d9488)', color: 'var(--module-primary, #0d9488)' }}
          >
            Kembali
          </Button>
        }
      />

      <Alert variant="info">
        <div className="flex items-start gap-2 text-xs">
          <AlertCircle size={16} className="shrink-0 mt-0.5" />
          <div>
            Halaman ini hanya memuat <strong>{rows.length} proposal</strong> sesuai filter aktif di halaman Pencairan Dana. Data akan dikelompokkan otomatis menjadi bundle per <strong>Periode Hibah</strong> saat masuk ke SIKEU tab <strong>Hibah Internal (SIPPM)</strong>.
          </div>
        </div>
      </Alert>

      {/* Ringkasan Bundle Per Periode */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {bundleSummary.map((b) => (
          <Card key={b.periodeId} className="p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-2xs font-semibold text-slate-500 uppercase">
                  <Layers size={14} style={{ color: 'var(--module-primary)' }} />
                  <span>Bundle Periode</span>
                </div>
                <div className="text-xs font-bold text-slate-900">{b.periodeLabel}</div>
                <div className="text-2xs text-slate-500">{b.count} Proposal</div>
              </div>
              <Badge variant="blue" className="text-xs font-bold">
                {formatRupiah(b.total)}
              </Badge>
            </div>
          </Card>
        ))}
      </div>

      {/* Daftar Proposal Editable */}
      <Card className="p-4 md:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-200 pb-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Daftar Proposal dalam Pengajuan</h2>
            <p className="text-2xs text-slate-500">
              Ubah termin atau sesuaikan nominal jika diperlukan, atau hapus baris jika belum siap diajukan.
            </p>
          </div>
          <div className="text-right">
            <div className="text-2xs text-slate-500">Total Pengajuan</div>
            <div className="text-sm font-extrabold text-emerald-700">{formatRupiah(grandTotal)}</div>
          </div>
        </div>

        {loading ? (
          <div className="py-10 text-center text-xs text-slate-500">Memuat proposal hasil filter...</div>
        ) : rows.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500">
            Tidak ada proposal yang siap diajukan pada filter saat ini (atau seluruh termin telah dikirim/dicairkan).
          </div>
        ) : (
          <div className="space-y-4">
            {rows.map((row, index) => (
              <div
                key={row.kontrak.id}
                className="p-4 rounded-lg border border-slate-200 bg-white space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-2xs font-bold text-slate-400">#{index + 1}</span>
                      <span className="font-mono text-xs font-bold text-slate-900">
                        {row.kontrak.nomor_kontrak}
                      </span>
                      <Badge variant="info" className="text-2xs">
                        {row.periode_label}
                      </Badge>
                    </div>
                    <div className="text-xs font-bold text-slate-900">
                      {row.kontrak.proposal?.judul || '-'}
                    </div>
                    <div className="text-2xs text-slate-500">
                      Ketua: {row.kontrak.proposal?.ketua?.nama_lengkap || row.kontrak.proposal?.ketua_pegawai?.nama_lengkap || '-'} · Dana Disetujui: {formatRupiah(Number(row.kontrak.dana_disetujui || 0))}
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    icon={<Trash2 size={14} />}
                    onClick={() => handleRemoveRow(row.kontrak.id)}
                    className="text-rose-600 border-rose-200 hover:bg-rose-50 shrink-0"
                  >
                    Hapus
                  </Button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
                  <Select
                    label="Termin Pencairan"
                    value={String(row.termin_ke)}
                    onChange={(val) => handleUpdateTermin(row.kontrak.id, val)}
                    options={TERMIN_OPTIONS}
                  />
                  <Input
                    label="Nominal Pencairan (Rp)"
                    type="number"
                    value={String(row.nominal)}
                    onChange={(e) => handleUpdateNominal(row.kontrak.id, e.target.value)}
                  />
                  <Input
                    label="Catatan Item (Opsional)"
                    placeholder="Mis. rekening tujuan atau keterangan..."
                    value={row.catatan}
                    onChange={(e) => handleUpdateCatatan(row.kontrak.id, e.target.value)}
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="pt-4 border-t border-slate-200 space-y-4">
          <Textarea
            label="Catatan Bundle Pengajuan ke SIKEU (Opsional)"
            placeholder="Tambahkan catatan umum untuk tim Keuangan SIKEU..."
            rows={2}
            value={catatanBundle}
            onChange={(e) => setCatatanBundle(e.target.value)}
          />

          <div className="flex flex-col sm:flex-row items-center justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.push('/sippm/pencairan')}
              disabled={submitting}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="primary"
              icon={<Send size={16} />}
              onClick={handleSubmitBundle}
              isLoading={submitting}
              disabled={loading || rows.length === 0}
            >
              Kirim Pengajuan Pencairan
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}

export default function PengajuanPencairanPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-slate-500">Memuat halaman verifikasi pengajuan...</div>}>
      <PengajuanPencairanContent />
    </Suspense>
  );
}
