'use client';

import { use, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { MasterAsalPengadaanForm } from '@/components/sinapra/MasterAsalPengadaanForm';
import { sinapraService } from '@/services/sinapra.service';
import { getApiErrorMessage } from '@/lib/utils';
import type { MasterAsalPengadaan } from '@/types/sinapra.types';

export default function EditMasterAsalPengadaanPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolved = use(params);
  const id = Number(resolved.id);
  const router = useRouter();
  const [item, setItem] = useState<MasterAsalPengadaan | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id || Number.isNaN(id)) return;
    let active = true;
    const load = async () => {
      try {
        setLoading(true);
        const res = await sinapraService.getMasterAsalPengadaanDetail(id);
        if (active) setItem(res.data || null);
      } catch (err: unknown) {
        if (active) {
          toast.error(getApiErrorMessage(err, 'Gagal memuat data master asal pengadaan.'));
          router.push('/sinapra/master/asal-pengadaan');
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [id, router]);

  if (loading) {
    return <div className="p-8 text-center text-xs text-slate-500">Memuat data asal pengadaan...</div>;
  }

  return <MasterAsalPengadaanForm mode="edit" initialData={item} />;
}
