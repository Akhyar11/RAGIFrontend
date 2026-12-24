'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { PageHeader } from '@/components/layout/PageHeader';
import CbtAnulirSoal from '@/components/spmb/cbt/CbtAnulirSoal';
import CbtBatchPicker from '@/components/spmb/cbt/CbtBatchPicker';
import CbtKodeAkses from '@/components/spmb/cbt/CbtKodeAkses';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { useAuth } from '@/hooks/useAuth';
import { getApiErrorMessage } from '@/lib/utils';
import { spmbCbtService } from '@/services/spmbCbt.service';
import { CBT_STATUS_UJIAN_LABEL, type SpmbCbtUjian } from '@/types/spmb-cbt.types';
import { CalendarClock, ListChecks, Save, ShieldAlert } from 'lucide-react';
import toast from 'react-hot-toast';
import { SpmbBackButton } from '@/components/spmb/SpmbBackButton';

export default function SpmbCbtUjianDetailPage() {
  const params = useParams<{ ujianId: string }>();
  const ujianId = Number(params?.ujianId || 0);
  const { hasPermission, is_loading: authLoading } = useAuth();

  const canRead =
    hasPermission('spmb.cbt.read') ||
    hasPermission('spmb.cbt.manage') ||
    hasPermission('spmb.manage');
  const canManage = hasPermission('spmb.cbt.manage') || hasPermission('spmb.manage');
  const [ujian, setUjian] = useState<SpmbCbtUjian | null>(null);
  const [loading, setLoading] = useState(true);

  // Bank soal pool + selection map
  const [batchIds, setBatchIds] = useState<number[]>([]);
  const [savingBatch, setSavingBatch] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!ujianId) return;
    try {
      setLoading(true);
      const res = await spmbCbtService.getUjianDetail(ujianId);
      setUjian(res?.data || null);
      setBatchIds((res?.data?.batches || []).map((b) => b.id));
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat detail periode ujian CBT.'));
    } finally {
      setLoading(false);
    }
  }, [ujianId]);

  useEffect(() => {
    if (canRead && ujianId) {
      void Promise.resolve().then(loadDetail);
    }
  }, [canRead, ujianId, loadDetail]);

  const handleSaveBatch = async () => {
    if (!ujianId) return;
    try {
      setSavingBatch(true);
      await spmbCbtService.setUjianBatch(ujianId, batchIds);
      toast.success('Batch soal periode berhasil disimpan.');
      await loadDetail();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal menyimpan batch soal periode.'));
    } finally {
      setSavingBatch(false);
    }
  };

  if (!authLoading && !canRead) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Detail Periode Ujian CBT"
          breadcrumbs={[
            { label: 'SPMB', href: '/spmb' },
            { label: 'Manajemen CBT', href: '/spmb/cbt/kelola' },
            { label: 'Detail Periode' },
          ]}
          action={<SpmbBackButton href="/spmb/cbt/kelola" />}
        />
        <Card className="p-4 md:p-6">
          <EmptyState
            icon={<ShieldAlert className="h-10 w-10 text-slate-400" />}
            title="Akses Ditolak"
            description="Anda tidak memiliki hak akses (spmb.cbt.read) untuk membuka detail periode ujian CBT."
          />
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={ujian ? ujian.judul : 'Memuat Periode Ujian CBT...'}
        description={
          ujian ? `Kode ${ujian.kode_ujian} • Durasi ${ujian.durasi_menit} menit` : undefined
        }
        breadcrumbs={[
          { label: 'SPMB', href: '/spmb' },
          { label: 'Manajemen CBT', href: '/spmb/cbt/kelola' },
          { label: ujian?.kode_ujian || 'Detail' },
        ]}
        action={<>
          <SpmbBackButton href="/spmb/cbt/kelola" />
          <div className="flex flex-wrap items-center gap-2">
            {ujian && (
              <Badge variant={ujian.status === 'aktif' ? 'success' : 'gray'}>
                {CBT_STATUS_UJIAN_LABEL[ujian.status] || ujian.status}
              </Badge>
            )}
          </div>
        </>}
      />

      {ujian && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          <Card className="p-4">
            <div className="text-xs font-medium text-slate-500">Kode Ujian untuk Peserta</div>
            <div className="mt-1">
              <CbtKodeAkses kode={ujian.kode_akses} />
            </div>
            <div className="mt-0.5 text-xs text-slate-500">
              {ujian.status === 'aktif'
                ? 'Bagikan kode ini ke peserta.'
                : 'Kode baru berlaku setelah status Aktif.'}
            </div>
          </Card>
          <Card className="p-4">
            <div className="text-xs font-medium text-slate-500">Jadwal Pelaksanaan</div>
            <div className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-slate-900">
              <CalendarClock className="h-4 w-4 text-slate-400" />
              <span>
                {ujian.dibuka_at
                  ? new Date(ujian.dibuka_at).toLocaleDateString('id-ID')
                  : 'Fleksibel'}{' '}
                –{' '}
                {ujian.ditutup_at
                  ? new Date(ujian.ditutup_at).toLocaleDateString('id-ID')
                  : 'Fleksibel'}
              </span>
            </div>
            <div className="mt-0.5 text-xs text-slate-500">
              Ambang Beasiswa: {ujian.nilai_ambang_beasiswa ?? '-'} • Lulus:{' '}
              {ujian.nilai_ambang_lulus ?? '-'}
            </div>
          </Card>
          <Card className="p-4">
            <div className="text-xs font-medium text-slate-500">Soal Ditampilkan Periode Ini</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">
              {ujian.soal_count ?? 0}{' '}
              <span className="text-xs font-normal text-slate-500">soal aktif</span>
            </div>
          </Card>
          <Card className="p-4">
            <div className="text-xs font-medium text-slate-500">Peserta & Attempt</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">
              {ujian.attempts_count ?? 0}{' '}
              <span className="text-xs font-normal text-slate-500">
                attempt ({ujian.peserta_count ?? 0} peserta masuk)
              </span>
            </div>
          </Card>
        </div>
      )}

      <div className="space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <ListChecks className="h-4 w-4" />
          Batch Soal ({batchIds.length})
        </h2>
        {Boolean(ujian?.attempts_count) && (
          <p className="text-xs text-amber-700">
            Periode sudah dikerjakan peserta, sehingga pilihan batch tidak dapat diubah.
          </p>
        )}
        <CbtBatchPicker
          value={batchIds}
          onChange={setBatchIds}
          disabled={!canManage || Boolean(ujian?.attempts_count)}
        />
        {canManage && !ujian?.attempts_count && (
          <div className="flex justify-end">
            <Button size="sm" onClick={handleSaveBatch} disabled={savingBatch || loading}>
              <Save className="mr-1.5 h-4 w-4" />
              {savingBatch ? 'Menyimpan...' : 'Simpan Batch Periode'}
            </Button>
          </div>
        )}
      </div>

      {ujian && (
        <CbtAnulirSoal
          key={`${ujian.id}-${ujian.soal_count}-${(ujian.batches || []).map((b) => b.id).join('.')}`}
          ujianId={ujian.id}
          canManage={canManage}
        />
      )}
    </div>
  );
}
