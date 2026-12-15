'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { MessageCircle, X } from 'lucide-react';
import { RuangChat } from './RuangChat';
import { useRealtimeChat } from './useRealtimeChat';
import { useAuth } from '@/hooks/useAuth';
import { helpdeskService, SALURAN_PETUGAS, type RingkasanChat } from '@/services/helpdesk.service';
import { NOTIFICATION_CHANGED_EVENT } from '@/types/notification.types';

/** Tombol chat di pojok kanan bawah seluruh layar setelah login. */
export function HelpdeskWidget() {
  const pathname = usePathname();
  const router = useRouter();
  // Klik notifikasi membawa ?chat=1 sehingga jendela chat langsung terbuka.
  const dariNotifikasi = useSearchParams().get('chat') === '1';
  const [dibuka, setDibuka] = useState(false);
  const terbuka = dibuka || dariNotifikasi;
  const sebelumnya = useRef<{ jumlah: number; terakhir: string } | null>(null);
  const [ringkasan, setRingkasan] = useState<RingkasanChat | null>(null);

  // Mengambil ringkasan sekaligus menandai pesan masuk sebagai diterima (centang dua).
  const cek = useCallback(() => {
    helpdeskService
      .getRingkasan()
      .then((res) => {
        if (!res.data) return;
        setRingkasan(res.data);
        const baru = { jumlah: res.data.notifikasi_belum_dibaca, terakhir: res.data.notifikasi_terakhir_at ?? '' };
        const lama = sebelumnya.current;
        sebelumnya.current = baru;
        if (lama?.jumlah !== baru.jumlah || lama?.terakhir !== baru.terakhir) window.dispatchEvent(new Event(NOTIFICATION_CHANGED_EVENT));
        if (lama && baru.terakhir > lama.terakhir) toast('Anda menerima pesan baru', { icon: '💬', id: 'helpdesk-baru' });
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    cek();
  }, [cek, terbuka]);

  const { hasPermission, isSuperAdmin } = useAuth();
  useRealtimeChat(ringkasan?.saluran_pengguna ?? null, cek);
  useRealtimeChat(isSuperAdmin || hasPermission('iam.helpdesk.read') ? SALURAN_PETUGAS : null, cek);

  // Di portal petugas widget disembunyikan agar tidak menutupi kolom balas.
  if (!ringkasan || pathname.startsWith('/admin/helpdesk')) return null;

  const belumDibaca = terbuka ? 0 : ringkasan.belum_dibaca;

  return (
    <div className="fixed bottom-4 right-4 z-[60] flex flex-col items-end gap-3 print:hidden">
      {terbuka && (
        <div className="w-[calc(100vw-2rem)] sm:w-[360px] h-[min(520px,70vh)] flex flex-col bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden">
          <div className="px-4 py-3 bg-[var(--module-primary)] text-white">
            <p className="text-sm font-bold">Pengaduan ke {ringkasan.label_balasan}</p>
            <p className="text-2xs opacity-80">Sampaikan kendala Anda, balasan muncul di sini.</p>
          </div>
          <div className="flex-1 min-h-0">
            <RuangChat
              muat={helpdeskService.getPercakapanSaya}
              saluran={ringkasan.saluran_pengguna}
              kirim={helpdeskService.kirimPesanSaya}
              aturan={ringkasan}
              pesanKosong="Belum ada pesan. Tulis kendala Anda di bawah."
            />
          </div>
        </div>
      )}
      <button
        type="button"
        onClick={() => {
          setDibuka(!terbuka);
          if (dariNotifikasi) router.replace(pathname);
        }}
        aria-label={terbuka ? 'Tutup chat' : 'Buka chat pengaduan'}
        className="relative h-14 w-14 rounded-full bg-[var(--module-primary)] text-white shadow-lg flex items-center justify-center cursor-pointer"
      >
        {terbuka ? <X size={24} /> : <MessageCircle size={24} />}
        {belumDibaca > 0 && (
          <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-rose-600 text-2xs font-bold flex items-center justify-center">
            {belumDibaca}
          </span>
        )}
      </button>
    </div>
  );
}
