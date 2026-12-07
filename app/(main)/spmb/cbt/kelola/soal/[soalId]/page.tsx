'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { useAuth } from '@/hooks/useAuth';
import { getApiErrorMessage } from '@/lib/utils';
import { spmbCbtService } from '@/services/spmbCbt.service';
import {
  CBT_TINGKAT_LABEL,
  CBT_TIPE_SOAL_LABEL,
  type SpmbCbtSoal,
} from '@/types/spmb-cbt.types';
import { Edit3, ShieldAlert } from 'lucide-react';
import toast from 'react-hot-toast';

export default function SpmbCbtSoalDetailPage() {
  const params = useParams<{ soalId: string }>();
  const router = useRouter();
  const soalId = Number(params?.soalId || 0);
  const { hasPermission, is_loading: authLoading } = useAuth();
  const canRead =
    hasPermission('spmb.cbt.read') ||
    hasPermission('spmb.cbt.manage') ||
    hasPermission('spmb.manage');
  const canManage = hasPermission('spmb.cbt.manage') || hasPermission('spmb.manage');
  const [soal, setSoal] = useState<SpmbCbtSoal | null>(null);
  const [loading, setLoading] = useState(true);

  const loadSoal = useCallback(async () => {
    if (!soalId) return;

    try {
      setLoading(true);
      const response = await spmbCbtService.getSoalDetail(soalId);
      setSoal(response.data ?? null);
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Gagal memuat detail soal CBT.'));
      setSoal(null);
    } finally {
      setLoading(false);
    }
  }, [soalId]);

  useEffect(() => {
    if (canRead && soalId) void Promise.resolve().then(loadSoal);
  }, [canRead, loadSoal, soalId]);

  if (!authLoading && !canRead) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Detail Soal CBT"
          backUrl="/spmb/cbt/kelola"
          breadcrumbs={[
            { label: 'SPMB', href: '/spmb' },
            { label: 'Manajemen CBT', href: '/spmb/cbt/kelola' },
            { label: 'Detail Soal' },
          ]}
        />
        <Card className="p-4 md:p-6">
          <EmptyState
            icon={<ShieldAlert className="h-10 w-10 text-slate-400" />}
            title="Akses Ditolak"
            description="Anda tidak memiliki hak akses untuk membuka detail soal CBT."
          />
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={soal ? `Detail Soal #${soal.id}` : 'Detail Soal CBT'}
        description="Informasi lengkap soal, opsi, kunci jawaban, dan pembahasan."
        backUrl="/spmb/cbt/kelola"
        breadcrumbs={[
          { label: 'SPMB', href: '/spmb' },
          { label: 'Manajemen CBT', href: '/spmb/cbt/kelola' },
          { label: soal ? `Soal #${soal.id}` : 'Detail Soal' },
        ]}
        action={
          soal && canManage ? (
            <Button
              size="sm"
              onClick={() => router.push(`/spmb/cbt/kelola/soal/${soal.id}/edit`)}
            >
              <Edit3 className="mr-1.5 h-4 w-4" />
              Ubah Soal
            </Button>
          ) : undefined
        }
      />

      {loading ? (
        <Card className="p-6 text-sm text-slate-500">Memuat detail soal...</Card>
      ) : soal ? (
        <>
          <Card className="space-y-4 p-4 md:p-6">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="gray">{soal.kategori?.nama || 'Umum'}</Badge>
              <Badge variant="gray">{CBT_TIPE_SOAL_LABEL[soal.tipe_soal]}</Badge>
              <Badge variant="gray">{CBT_TINGKAT_LABEL[soal.tingkat_kesulitan]}</Badge>
              <Badge variant={soal.is_active ? 'success' : 'gray'}>
                {soal.is_active ? 'Aktif' : 'Nonaktif'}
              </Badge>
            </div>

            <div>
              <div className="mb-1 text-xs font-medium text-slate-500">Pertanyaan</div>
              <div className="whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm font-medium text-slate-900">
                {soal.pertanyaan}
              </div>
              {soal.gambar_url && (
                <a
                  className="mt-2 inline-flex text-sm font-medium underline"
                  style={{ color: 'var(--module-primary)' }}
                  href={soal.gambar_url}
                  target="_blank"
                  rel="noreferrer"
                >
                  Buka gambar soal
                </a>
              )}
            </div>

            <div className="text-sm">
              <span className="font-medium text-slate-600">Bobot:</span> {soal.bobot}
            </div>
          </Card>

          {soal.opsi && soal.opsi.length > 0 && (
            <Card className="space-y-3 p-4 md:p-6">
              <h2 className="text-sm font-semibold text-slate-900">Opsi Jawaban</h2>
              {soal.opsi.map((option, index) => (
                <div
                  key={option.id}
                  className={`rounded-lg border px-3 py-2 text-sm ${
                    option.is_benar
                      ? 'border-emerald-300 bg-emerald-50 font-semibold text-emerald-900'
                      : 'border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  {String.fromCharCode(65 + index)}. {option.teks}
                  {option.is_benar && <span className="ml-2">(Benar)</span>}
                  {option.gambar_url && (
                    <a
                      className="ml-2 underline"
                      style={{ color: 'var(--module-primary)' }}
                      href={option.gambar_url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Buka gambar
                    </a>
                  )}
                </div>
              ))}
            </Card>
          )}

          {(soal.kunci_jawaban || soal.pembahasan) && (
            <Card className="space-y-4 p-4 md:p-6">
              {soal.kunci_jawaban && (
                <div>
                  <h2 className="mb-1 text-sm font-semibold text-slate-900">Kunci Jawaban</h2>
                  <p className="whitespace-pre-wrap text-sm text-slate-700">{soal.kunci_jawaban}</p>
                </div>
              )}
              {soal.pembahasan && (
                <div>
                  <h2 className="mb-1 text-sm font-semibold text-slate-900">Pembahasan</h2>
                  <p className="whitespace-pre-wrap text-sm text-slate-700">{soal.pembahasan}</p>
                </div>
              )}
            </Card>
          )}
        </>
      ) : (
        <Card className="p-4 md:p-6">
          <EmptyState title="Soal tidak ditemukan" description="Soal mungkin sudah dihapus." />
        </Card>
      )}
    </div>
  );
}
