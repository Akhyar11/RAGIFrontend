'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import toast from 'react-hot-toast';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { PelaporanSuratTugasForm } from '@/components/simpeg/PelaporanSuratTugasForm';
import { simpegPelaporanSuratTugasService } from '@/services/simpeg.pelaporan-surat-tugas.service';
import { getApiErrorMessage } from '@/lib/utils';
import type { SuratTugas } from '@/types/simpeg.surat-tugas.types';

export default function EditPelaporanSuratTugasPage() {
  const params = useParams();
  const router = useRouter();
  const id = Number(params?.id);

  const [item, setItem] = useState<SuratTugas | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    simpegPelaporanSuratTugasService
      .getById(id)
      .then((res) => {
        if (res.status === 'success' && res.data) {
          setItem(res.data);
        }
      })
      .catch((err) => {
        toast.error(getApiErrorMessage(err, 'Gagal memuat data pelaporan.'));
        router.push('/simpeg/pelaporan-surat-tugas');
      })
      .finally(() => setLoading(false));
  }, [id, router]);

  if (loading || !item) {
    return (
      <div className="space-y-6 animate-fade-in">
        <PageHeader
          title="Edit Pelaporan Surat Tugas"
          action={
            <Link href="/simpeg/pelaporan-surat-tugas">
              <Button
                variant="outline"
                icon={<ArrowLeft size={16} />}
                style={{ borderColor: 'var(--module-primary)', color: 'var(--module-primary)' }}
              >
                Kembali
              </Button>
            </Link>
          }
        />
        <div className="bg-white rounded-xl border border-slate-200 p-6 text-center text-xs text-slate-400">
          Memuat formulir pelaporan...
        </div>
      </div>
    );
  }

  return <PelaporanSuratTugasForm initialData={item} />;
}
