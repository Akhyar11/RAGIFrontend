'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { AxiosError } from 'axios';
import { CheckCircle2, XCircle, Loader2, ShieldCheck } from 'lucide-react';
import { spmbService, type ValidasiSk } from '@/services/spmb.service';

export default function ValidasiSkPublikPage() {
  const params = useParams();
  const token = typeof params?.token === 'string' ? decodeURIComponent(params.token) : '';

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<ValidasiSk | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    spmbService
      .validasiSkPublic(token)
      .then((res) => setData(res.data ?? null))
      .catch((err: AxiosError<{ message?: string }>) =>
        setErrorMsg(
          err.response?.status === 404
            ? err.response.data?.message || 'Surat tidak terdaftar.'
            : 'Pemeriksaan gagal dilakukan. Muat ulang halaman beberapa saat lagi.'
        )
      )
      .finally(() => setLoading(false));
  }, [token]);

  const baris: [string, string | null | undefined][] = data
    ? [
        ['Nomor SK', data.nomor_sk],
        ['Nomor Pendaftaran', data.no_pendaftaran],
        ['Nama', data.nama],
        ['Program Studi', `${data.program_studi}${data.jenjang ? ` (${data.jenjang})` : ''}`],
        ['Keputusan', data.hasil === 'ditolak' ? 'Tidak Lulus' : 'Lulus / Diterima'],
        ['Jalur / Gelombang', `${data.jalur} / ${data.gelombang}`],
        ['Tanggal Penetapan', data.tanggal_penetapan],
        ['Penandatangan', `${data.nama_penandatangan} — ${data.jabatan_penandatangan}`],
      ]
    : [];

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4 sm:p-6 font-sans">
      <div className="max-w-xl w-full space-y-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 text-center">
          <h1 className="text-base font-black uppercase text-slate-900">Validasi Surat Keputusan SPMB</h1>
          <p className="text-2xs text-slate-500">Pemeriksaan keaslian surat lewat QR</p>
        </div>

        {loading && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center space-y-4">
            <Loader2 size={36} className="animate-spin text-primary-600 mx-auto" />
            <p className="text-xs font-bold text-slate-500">Memeriksa surat...</p>
          </div>
        )}

        {!loading && !data && (
          <div className="bg-white rounded-2xl border border-rose-200 p-6 text-center space-y-4">
            <XCircle size={40} className="text-rose-500 mx-auto" />
            <h2 className="text-sm font-black uppercase text-slate-900">Tidak Dapat Divalidasi</h2>
            <p className="text-xs text-slate-500">{errorMsg}</p>
          </div>
        )}

        {!loading && data && (
          <div className="bg-white rounded-2xl border border-emerald-200 p-6 space-y-4">
            <div className="flex flex-col items-center gap-2 text-center">
              <CheckCircle2 size={40} className="text-emerald-500" />
              <h2 className="text-sm font-black uppercase text-slate-900">Surat Asli & Terdaftar di Sistem</h2>
              <p className="text-2xs text-slate-500">Diperiksa: {data.verified_at}</p>
            </div>
            <dl className="border-t border-slate-100 pt-4 flex flex-col gap-2 text-xs">
              {baris
                .filter(([, nilai]) => nilai)
                .map(([label, nilai]) => (
                  <div key={label} className="grid grid-cols-3 gap-2">
                    <dt className="text-slate-500">{label}</dt>
                    <dd className="col-span-2 font-semibold text-slate-900 break-words">{nilai}</dd>
                  </div>
                ))}
            </dl>
            <p className="flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-2xs text-slate-500">
              <ShieldCheck size={14} className="shrink-0" />
              <span>
                Surat hanya sah bila data di atas sama dengan isi surat yang Anda pegang dan alamat halaman ini adalah situs resmi kampus. Dicatat sistem pada {data.diterbitkan_at}.
              </span>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
