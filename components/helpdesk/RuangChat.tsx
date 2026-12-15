'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Check, CheckCheck, FileText, Paperclip, Send, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { useRealtimeChat } from './useRealtimeChat';
import { cn } from '@/lib/utils';
import type { ApiResponse } from '@/types/api.types';
import type { PesanChat, RingkasanChat } from '@/services/helpdesk.service';

interface RuangChatProps {
  muat: () => Promise<ApiResponse<PesanChat[]>>;
  kirim?: (isi: string, lampiran: File | null) => Promise<void>;
  /** true bila layar dipakai petugas: balasan berada di sisi kanan. */
  sisiPetugas?: boolean;
  aturan: RingkasanChat | null;
  pesanKosong: string;
  /** Saluran realtime yang memicu muat ulang. */
  saluran: string | null;
}

/** Aturan lampiran mengikuti konfigurasi server (ringkasan chat). */
const skemaPesan = (aturan: RingkasanChat | null) =>
  z
    .object({
      isi: z.string().trim().max(4000, 'Pesan maksimal 4000 karakter'),
      lampiran: z
        .custom<File | null>()
        .refine((f) => !f || !aturan || f.size <= aturan.maks_lampiran_kb * 1024, `Ukuran lampiran maksimal ${Math.round((aturan?.maks_lampiran_kb ?? 0) / 1024)} MB`)
        .refine((f) => !f || !aturan || aturan.tipe_lampiran.some((t) => f.name.toLowerCase().endsWith(`.${t}`)), 'Tipe lampiran tidak didukung'),
    })
    .refine((v) => v.isi || v.lampiran, { path: ['isi'], message: 'Tulis pesan atau pilih lampiran' });

type PesanForm = z.infer<ReturnType<typeof skemaPesan>>;

const waktu = (iso: string) => new Date(iso).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

const LABEL_STATUS = { terkirim: 'Terkirim', diterima: 'Diterima', dibaca: 'Dibaca' } as const;

/** Centang satu = terkirim, dua = diterima, dua biru = dibaca. */
function Centang({ status }: { status: PesanChat['status'] }) {
  const Ikon = status === 'terkirim' ? Check : CheckCheck;
  return (
    <span role="img" aria-label={LABEL_STATUS[status]} title={LABEL_STATUS[status]}>
      <Ikon size={14} className={status === 'dibaca' ? 'text-sky-500' : 'text-slate-400'} />
    </span>
  );
}

/** Gelembung percakapan beserta kolom kirim; dipakai widget pengguna dan portal petugas. */
export function RuangChat({ muat, kirim, sisiPetugas = false, aturan, pesanKosong, saluran }: RuangChatProps) {
  const [pesan, setPesan] = useState<PesanChat[]>([]);
  const skema = useMemo(() => skemaPesan(aturan), [aturan]);
  const { control, handleSubmit, setValue, reset, formState: { errors, isSubmitting } } = useForm<PesanForm>({
    resolver: zodResolver(skema),
    defaultValues: { isi: '', lampiran: null },
  });
  const lampiran = useWatch({ control, name: 'lampiran' });
  const inputFile = useRef<HTMLInputElement>(null);
  const daftar = useRef<HTMLDivElement>(null);
  const idTerakhir = pesan.length ? pesan[pesan.length - 1].id : 0;

  // Pratinjau lokal gambar sebelum dikirim.
  const pratinjau = useMemo(() => (lampiran?.type.startsWith('image/') ? URL.createObjectURL(lampiran) : null), [lampiran]);
  useEffect(() => () => {
    if (pratinjau) URL.revokeObjectURL(pratinjau);
  }, [pratinjau]);

  // Tab yang tersembunyi tidak mengambil pesan, agar tidak tertandai dibaca tanpa dilihat.
  const segarkan = useCallback(async () => {
    if (document.hidden) return;
    await muat()
      .then((res) => setPesan(res.data ?? []))
      .catch(() => undefined);
  }, [muat]);

  useEffect(() => {
    void Promise.resolve().then(segarkan);
  }, [segarkan]);
  useRealtimeChat(saluran, segarkan);

  useEffect(() => {
    daftar.current?.scrollTo({ top: daftar.current.scrollHeight });
  }, [idTerakhir]);

  const pilihFile = (file: File | null) => {
    // Input dikosongkan agar file yang sama bisa dipilih lagi setelah dibatalkan atau ditolak.
    if (inputFile.current) inputFile.current.value = '';
    const hasil = skema.shape.lampiran.safeParse(file);
    if (!hasil.success) {
      toast.error(hasil.error.issues[0].message);
      return;
    }
    setValue('lampiran', file, { shouldValidate: !!errors.isi });
  };

  const submit = handleSubmit(async (nilai) => {
    if (!kirim) return;
    try {
      await kirim(nilai.isi, nilai.lampiran);
      reset();
      await segarkan();
    } catch (err) {
      toast.error((err as { response?: { data?: { message?: string } } }).response?.data?.message || 'Pesan gagal dikirim');
    }
  });

  return (
    <div className="flex flex-col h-full min-h-0">
      <div ref={daftar} className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-100">
        {pesan.length === 0 && <p className="text-xs text-slate-500 text-center py-8">{pesanKosong}</p>}
        {pesan.map((p) => {
          const milikSaya = p.is_balasan === sisiPetugas;
          return (
            <div key={p.id} className={cn('flex', milikSaya ? 'justify-end' : 'justify-start')}>
              <div
                className={cn(
                  'max-w-[75%] rounded-2xl px-3.5 py-2 shadow-xs',
                  milikSaya ? 'bg-[var(--module-primary-subtle)] border border-[var(--module-primary)]/20 text-slate-800 rounded-br-sm' : 'bg-white text-slate-800 rounded-bl-sm',
                )}
              >
                {/* Portal petugas sudah menampilkan nama di kepala percakapan; pengguna tetap melihat label unit pembalas. */}
                {!sisiPetugas && !milikSaya && <p className="text-2xs font-bold mb-0.5">{p.pengirim}</p>}
                {p.isi && <p className="text-sm whitespace-pre-wrap break-words">{p.isi}</p>}
                {p.lampiran &&
                  (p.lampiran.kedaluwarsa || !p.lampiran.url ? (
                    <p className="text-2xs italic opacity-75 mt-1">{p.lampiran.nama} (sudah dihapus, melewati masa simpan)</p>
                  ) : (
                    <a href={p.lampiran.url} target="_blank" rel="noreferrer" className="block mt-1 underline break-all text-xs">
                      {p.lampiran.is_gambar ? (
                        // eslint-disable-next-line @next/next/no-img-element -- URL bertanda tangan sementara
                        <img src={p.lampiran.url} alt={p.lampiran.nama} className="max-h-44 rounded-lg" />
                      ) : (
                        <span className="inline-flex items-center gap-1">
                          <FileText size={14} /> {p.lampiran.nama}
                        </span>
                      )}
                    </a>
                  ))}
                <div className="flex items-center justify-end gap-1 mt-0.5">
                  <span className="text-2xs text-slate-500">{waktu(p.dikirim_at)}</span>
                  {milikSaya && <Centang status={p.status} />}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {kirim && (
        <div className="border-t border-slate-200 bg-white p-2 space-y-1.5">
          {aturan && (
            <p className="text-2xs text-slate-500">
              Maksimal {Math.round(aturan.maks_lampiran_kb / 1024)} MB per file, disimpan {aturan.retensi_lampiran_hari} hari.
            </p>
          )}
          {lampiran && (
            <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-2">
              {pratinjau ? (
                // eslint-disable-next-line @next/next/no-img-element -- blob lokal
                <img src={pratinjau} alt={`Pratinjau ${lampiran.name}`} className="h-20 w-20 shrink-0 rounded-md object-cover" />
              ) : (
                <FileText size={28} className="shrink-0 text-slate-500" />
              )}
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-slate-800 truncate">{lampiran.name}</p>
                <p className="text-2xs text-slate-500">{(lampiran.size / 1024 / 1024).toFixed(2)} MB</p>
              </div>
              <Button variant="ghost" size="sm" aria-label="Hapus lampiran" onClick={() => pilihFile(null)} icon={<X size={14} />} />
            </div>
          )}
          <div className="flex items-end gap-2">
            <div className="hidden">
              <Input
                ref={inputFile}
                type="file"
                accept={aturan?.tipe_lampiran.map((t) => `.${t}`).join(',')}
                onChange={(e) => pilihFile(e.target.files?.[0] ?? null)}
              />
            </div>
            <Button variant="outline" size="sm" aria-label="Lampirkan file" onClick={() => inputFile.current?.click()} icon={<Paperclip size={16} />} />
            <div className="flex-1 min-w-0">
              <Controller
                control={control}
                name="isi"
                render={({ field }) => (
                  <Textarea
                    {...field}
                    aria-label="Tulis pesan"
                    rows={1}
                    maxLength={4000}
                    placeholder="Tulis pesan..."
                    error={errors.isi?.message}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        if (!isSubmitting) void submit();
                      }
                    }}
                  />
                )}
              />
            </div>
            <Button variant="primary" size="sm" aria-label="Kirim pesan" loading={isSubmitting} onClick={() => void submit()} icon={<Send size={16} />} />
          </div>
        </div>
      )}
    </div>
  );
}
