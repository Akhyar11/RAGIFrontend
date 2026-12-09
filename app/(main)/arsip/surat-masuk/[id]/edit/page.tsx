'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import toast from 'react-hot-toast';

import { Button } from '@/components/ui/Button';
import { SuratMasukForm } from '@/components/arsip/SuratMasukForm';
import { arsipService } from '@/services/arsip.service';
import { getApiErrorMessage } from '@/lib/utils';
import type { SuratMasuk } from '@/types/arsip.types';

export default function EditSuratMasukPage() {
  const params = useParams();
  const id = Number(params?.id);

  const [data, setData] = useState<SuratMasuk | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id || isNaN(id)) return;
    const load = async () => {
      try {
        setLoading(true);
        const res = await arsipService.getSuratMasukDetail(id);
        setData(res.data || null);
      } catch (err: unknown) {
        toast.error(getApiErrorMessage(err, 'Gagal memuat data surat masuk.'));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

  if (loading) {
    return (
      <div className="w-full flex items-center justify-center p-12 text-xs text-slate-500">
        Memuat data surat masuk...
      </div>
    );
  }

  if (!data) {
    return (
      <div className="w-full flex flex-col items-center justify-center p-12 gap-3">
        <p className="text-xs text-slate-600">Data surat masuk tidak ditemukan.</p>
        <Link href="/arsip/surat-masuk">
          <Button variant="outline" size="sm">
            Kembali ke Daftar
          </Button>
        </Link>
      </div>
    );
  }

  return <SuratMasukForm mode="edit" initialData={data} />;
}
