'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import toast from 'react-hot-toast';

import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { KompetensiFormView, type KompetensiTabType } from '@/components/simpeg/KompetensiFormView';
import { simpegKompetensiService } from '@/services/simpeg.kompetensi.service';
import { getApiErrorMessage } from '@/lib/utils';
import type {
  SertifikasiDosen,
  RiwayatTes,
  RiwayatPelatihan,
} from '@/types/simpeg.kompetensi.types';

function isValidType(value: unknown): value is KompetensiTabType {
  return value === 'sertifikasi' || value === 'tes' || value === 'pelatihan';
}

export default function EditKompetensiPage() {
  const params = useParams();
  const router = useRouter();
  const rawType = Array.isArray(params?.type) ? params.type[0] : params?.type;
  const rawId = Array.isArray(params?.id) ? params.id[0] : params?.id;

  const validType: KompetensiTabType = isValidType(rawType) ? rawType : 'sertifikasi';

  const [item, setItem] = useState<SertifikasiDosen | RiwayatTes | RiwayatPelatihan | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!isValidType(rawType) || !rawId) {
      toast.error('Parameter jenis kompetensi tidak valid.');
      router.push('/simpeg/kompetensi');
      return;
    }

    const fetchDetail = async () => {
      setIsLoading(true);
      try {
        if (rawType === 'sertifikasi') {
          const res = await simpegKompetensiService.getSertifikasiById(rawId);
          setItem(res.data || null);
        } else if (rawType === 'tes') {
          const res = await simpegKompetensiService.getTesById(rawId);
          setItem(res.data || null);
        } else {
          const res = await simpegKompetensiService.getPelatihanById(rawId);
          setItem(res.data || null);
        }
      } catch (err: any) {
        toast.error(getApiErrorMessage(err, 'Gagal memuat data kompetensi untuk diubah.'));
        router.push(`/simpeg/kompetensi?tab=${validType}`);
      } finally {
        setIsLoading(false);
      }
    };

    fetchDetail();
  }, [rawType, rawId, validType, router]);

  const titleByTab: Record<KompetensiTabType, string> = {
    sertifikasi: 'Edit Sertifikasi Dosen',
    tes: 'Edit Riwayat Tes Kemampuan',
    pelatihan: 'Edit Riwayat Pelatihan & Workshop',
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title={titleByTab[validType]}
        description="Perbarui informasi data kompetensi beserta berkas pendukungnya."
        action={
          <Button
            variant="outline"
            onClick={() => router.push(`/simpeg/kompetensi?tab=${validType}`)}
            style={{ borderColor: 'var(--module-primary)', color: 'var(--module-primary)' }}
          >
            <ArrowLeft size={16} className="mr-2" /> Kembali
          </Button>
        }
      />

      {isLoading ? (
        <div className="card">
          <div className="card-body">
            <div className="h-64 bg-slate-100 rounded-xl animate-pulse" />
          </div>
        </div>
      ) : (
        <KompetensiFormView tab={validType} mode="edit" initialData={item} />
      )}
    </div>
  );
}
