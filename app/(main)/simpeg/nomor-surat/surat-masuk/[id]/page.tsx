'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  Building2,
  Calendar,
  ClipboardCheck,
  Clock,
  Download,
  FileCheck2,
  FileText,
  UserCheck,
} from 'lucide-react';
import toast from 'react-hot-toast';

import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import {
  SifatSuratBadge,
  StatusDisposisiBadge,
  openPdfBlobInNewTab,
} from '@/components/arsip/SuratMasukComponents';
import { TindakLanjutDisposisiModal } from '@/components/simpeg/SimpegSuratMasukTab';
import { simpegService } from '@/services/simpeg.service';
import { getApiErrorMessage } from '@/lib/utils';
import type { SuratMasuk } from '@/types/arsip.types';

export default function SimpegSuratMasukDetailPage() {
  const params = useParams();
  const id = Number(params?.id);

  const [surat, setSurat] = useState<SuratMasuk | null>(null);
  const [loading, setLoading] = useState(true);
  const [tindakLanjutOpen, setTindakLanjutOpen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const triggerReload = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    if (!id || isNaN(id)) return;
    let active = true;
    const loadDetail = async () => {
      try {
        setLoading(true);
        const res = await simpegService.getMySuratMasukDetail(id);
        if (active) setSurat(res.data || null);
      } catch (err: unknown) {
        if (active) toast.error(getApiErrorMessage(err, 'Gagal memuat detail surat masuk.'));
      } finally {
        if (active) setLoading(false);
      }
    };
    loadDetail();
    return () => {
      active = false;
    };
  }, [id, reloadKey]);

  const handleDownload = async () => {
    if (!surat) return;
    try {
      const res = await simpegService.downloadMySuratMasukFile(surat.id);
      if (res.url) {
        window.open(res.url, '_blank');
        return;
      }
      if (res.blob) {
        const url = window.URL.createObjectURL(res.blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Surat_Masuk_${surat.nomor_agenda.replace(/[\/\\]/g, '_')}.pdf`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
      }
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, 'Gagal mengunduh berkas surat masuk.'));
    }
  };

  const handleDownloadLembarDisposisi = async () => {
    if (!surat) return;
    try {
      const blob = await simpegService.downloadMyLembarDisposisi(surat.id);
      openPdfBlobInNewTab(
        blob,
        `Lembar_Disposisi_${surat.nomor_agenda.replace(/[\/\\]/g, '_')}.pdf`
      );
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, 'Gagal mengunduh dokumen Lembar Disposisi.'));
    }
  };

  if (loading) {
    return (
      <div className="w-full flex items-center justify-center p-12 text-xs text-slate-500">
        Memuat detail disposisi surat masuk...
      </div>
    );
  }

  if (!surat) {
    return (
      <div className="w-full flex flex-col items-center justify-center p-12 gap-3">
        <p className="text-xs text-slate-600">Disposisi surat masuk tidak ditemukan.</p>
        <Link href="/simpeg/nomor-surat?tab=surat_masuk">
          <Button variant="outline" size="sm">
            Kembali ke Penomoran Surat
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader
        title="Detail Surat Masuk Disposisi"
        description="Rincian surat eksternal yang didisposisikan Pimpinan kepada Anda"
        action={
          <div className="flex items-center gap-2">
            <Link href="/simpeg/nomor-surat?tab=surat_masuk">
              <Button
                variant="outline"
                size="md"
                className="border-[var(--module-primary)] text-[var(--module-primary)] hover:bg-[var(--module-primary-subtle,#f0fdfa)]"
              >
                <ArrowLeft size={16} className="mr-1.5" />
                Kembali ke Daftar
              </Button>
            </Link>
            <Button
              type="button"
              variant="primary"
              size="md"
              icon={<ClipboardCheck size={16} />}
              onClick={() => setTindakLanjutOpen(true)}
              className="bg-[var(--module-primary)] hover:opacity-90 text-white"
            >
              Update Tindak Lanjut
            </Button>
          </div>
        }
      />

      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-2xs font-bold uppercase tracking-wider text-slate-400">
              Disposisi Surat Masuk
            </span>
            <SifatSuratBadge sifat={surat.sifat_surat} />
            <StatusDisposisiBadge status={surat.status_disposisi} />
          </div>
          <h2 className="font-mono text-xl md:text-2xl font-bold text-slate-900 tracking-tight">
            {surat.nomor_agenda}
          </h2>
          <p className="text-xs text-slate-600">
            Pengirim: <strong className="text-slate-900">{surat.asal_surat}</strong> • No. Surat Asal:{' '}
            <span className="font-mono font-semibold">{surat.nomor_surat_asal}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="md"
            icon={<FileCheck2 size={16} />}
            onClick={handleDownloadLembarDisposisi}
            className="border-[var(--module-primary)] text-[var(--module-primary)] hover:bg-[var(--module-primary-subtle,#f0fdfa)]"
          >
            Lembar Disposisi (PDF)
          </Button>
          {(surat.has_file || surat.file_surat_path) && (
            <Button
              type="button"
              variant="outline"
              size="md"
              icon={<Download size={16} />}
              onClick={handleDownload}
              className="border-[var(--module-primary)] text-[var(--module-primary)] hover:bg-[var(--module-primary-subtle,#f0fdfa)]"
            >
              Unduh Berkas Surat
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 border-b border-slate-100 pb-2 flex items-center gap-2">
            <FileText size={16} className="text-[var(--module-primary)]" />
            Informasi Surat Masuk
          </h3>

          <div className="space-y-3 text-xs">
            <div>
              <span className="text-2xs uppercase text-slate-400 font-semibold block">Perihal</span>
              <p className="font-semibold text-slate-900 mt-0.5">{surat.perihal}</p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <span className="text-2xs uppercase text-slate-400 font-semibold block">Pengirim / Instansi</span>
                <p className="font-medium text-slate-800 mt-0.5 inline-flex items-center gap-1">
                  <Building2 size={13} className="text-slate-400" />
                  {surat.asal_surat}
                </p>
              </div>
              <div>
                <span className="text-2xs uppercase text-slate-400 font-semibold block">Nomor Surat Asli</span>
                <p className="font-mono font-medium text-slate-800 mt-0.5">{surat.nomor_surat_asal}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <span className="text-2xs uppercase text-slate-400 font-semibold block">Tanggal Surat</span>
                <p className="font-medium text-slate-800 mt-0.5 inline-flex items-center gap-1">
                  <Calendar size={13} className="text-slate-400" />
                  {surat.tanggal_surat}
                </p>
              </div>
              <div>
                <span className="text-2xs uppercase text-slate-400 font-semibold block">Tanggal Diterima</span>
                <p className="font-medium text-slate-800 mt-0.5 inline-flex items-center gap-1">
                  <Calendar size={13} className="text-slate-400" />
                  {surat.tanggal_terima}
                </p>
              </div>
            </div>
            <div>
              <span className="text-2xs uppercase text-slate-400 font-semibold block">Isi Ringkas</span>
              <p className="text-slate-700 mt-0.5 whitespace-pre-line">
                {surat.isi_ringkas || 'Tidak ada ringkasan tambahan.'}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 border-b border-slate-100 pb-2 flex items-center gap-2">
            <UserCheck size={16} className="text-[var(--module-primary)]" />
            Penugasan & Status Tindak Lanjut
          </h3>

          <div className="space-y-4 text-xs">
            <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-lg space-y-1">
              <span className="text-2xs font-bold uppercase text-blue-700 block">
                Instruksi Disposisi dari Pimpinan
              </span>
              <p className="text-slate-900 font-medium whitespace-pre-line">
                {surat.disposisi_catatan || 'Silakan pelajari berkas surat masuk terlampir dan tindak lanjuti sesuai kebutuhan.'}
              </p>
              {surat.disposisi_at && (
                <p className="text-2xs text-slate-500 inline-flex items-center gap-1 pt-1">
                  <Clock size={11} />
                  Dikirim pada {new Date(surat.disposisi_at).toLocaleString('id-ID')}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-2xs uppercase text-slate-400 font-semibold">
                  Status Tindak Lanjut Anda
                </span>
                <StatusDisposisiBadge status={surat.status_disposisi} />
              </div>

              {surat.catatan_tindak_lanjut && (
                <div className="p-3 bg-emerald-50/60 border border-emerald-200 rounded-lg">
                  <span className="text-2xs font-bold uppercase text-emerald-700 block">
                    Catatan Tindak Lanjut
                  </span>
                  <p className="text-slate-800 mt-0.5 whitespace-pre-line">
                    {surat.catatan_tindak_lanjut}
                  </p>
                  {surat.tindak_lanjut_at && (
                    <p className="text-2xs text-slate-400 mt-1">
                      Diperbarui pada {new Date(surat.tindak_lanjut_at).toLocaleString('id-ID')}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <TindakLanjutDisposisiModal
        isOpen={tindakLanjutOpen}
        onClose={() => setTindakLanjutOpen(false)}
        surat={surat}
        onSuccess={triggerReload}
      />
    </div>
  );
}
