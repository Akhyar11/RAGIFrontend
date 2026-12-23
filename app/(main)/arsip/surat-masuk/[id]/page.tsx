'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  Calendar,
  Download,
  Edit2,
  FileCheck2,
  FileText,
  UserCheck,
  Building2,
  Clock,
} from 'lucide-react';
import toast from 'react-hot-toast';

import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import {
  SifatSuratBadge,
  StatusDisposisiBadge,
  openPdfBlobInNewTab,
} from '@/components/arsip/SuratMasukComponents';
import { arsipService } from '@/services/arsip.service';
import { useAuth } from '@/hooks/useAuth';
import { getApiErrorMessage } from '@/lib/utils';
import type { SuratMasuk } from '@/types/arsip.types';

export default function DetailSuratMasukPage() {
  const params = useParams();
  const id = Number(params?.id);
  const { hasPermission } = useAuth();
  const canUpdate = hasPermission('arsip.surat_masuk.update');
  const canDisposisi = hasPermission('arsip.surat_masuk.disposisi');

  const [surat, setSurat] = useState<SuratMasuk | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id || isNaN(id)) return;
    let active = true;
    const loadDetail = async () => {
      try {
        setLoading(true);
        const res = await arsipService.getSuratMasukDetail(id);
        if (active) setSurat(res.data || null);
      } catch (err: unknown) {
        if (active) toast.error(getApiErrorMessage(err, 'Gagal memuat rincian surat masuk.'));
      } finally {
        if (active) setLoading(false);
      }
    };
    loadDetail();
    return () => {
      active = false;
    };
  }, [id]);

  const handleDownload = async () => {
    if (!surat) return;
    try {
      const res = await arsipService.downloadSuratMasukFile(surat.id);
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
      const blob = await arsipService.downloadLembarDisposisi(surat.id);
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
        Memuat detail surat masuk...
      </div>
    );
  }

  if (!surat) {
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

  const recipients =
    surat.disposisi_pegawais && surat.disposisi_pegawais.length > 0
      ? surat.disposisi_pegawais
      : surat.disposisi_pegawai
      ? [surat.disposisi_pegawai]
      : [];
  const isDisposisiApproved =
    surat.status_disposisi !== 'belum_disposisi' || Boolean(surat.has_lembar_disposisi || surat.disposisi_at);

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader
        title="Detail Surat Masuk Eksternal"
        description="Informasi lengkap surat eksternal, berkas scan dokumen, dan status disposisi penugasan pegawai"
        action={
          <div className="flex items-center gap-2">
            <Link href="/arsip/surat-masuk">
              <Button
                variant="outline"
                size="md"
                className="border-[var(--module-primary)] text-[var(--module-primary)] hover:bg-[var(--module-primary-subtle,#f0fdfa)]"
              >
                <ArrowLeft size={16} className="mr-1.5" />
                Kembali ke Daftar
              </Button>
            </Link>
            {canUpdate && (
              <Link href={`/arsip/surat-masuk/${surat.id}/edit`}>
                <Button
                  variant="primary"
                  size="md"
                  icon={<Edit2 size={16} />}
                  className="bg-[var(--module-primary)] hover:opacity-90 text-white"
                >
                  Edit Surat
                </Button>
              </Link>
            )}
          </div>
        }
      />

      {/* Top Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-2xs font-bold uppercase tracking-wider text-slate-400">
              Agenda Surat Masuk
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
          {isDisposisiApproved && (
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
          )}
          {(surat.has_file || surat.file_surat_path) && (
            <Button
              type="button"
              variant="outline"
              size="md"
              icon={<Download size={16} />}
              onClick={handleDownload}
              className="border-[var(--module-primary)] text-[var(--module-primary)] hover:bg-[var(--module-primary-subtle,#f0fdfa)]"
            >
              Unduh Scan Surat
            </Button>
          )}
          {canDisposisi && (
            <Link href={`/arsip/surat-masuk/${surat.id}/disposisi`}>
              <Button
                type="button"
                variant="primary"
                size="md"
                icon={<UserCheck size={16} />}
                className="bg-[var(--module-primary)] hover:opacity-90 text-white"
              >
                {recipients.length > 0 ? 'Ubah Disposisi Pegawai' : 'Tunjuk Pegawai Disposisi'}
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* Content Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 border-b border-slate-100 pb-2 flex items-center gap-2">
            <FileText size={16} className="text-[var(--module-primary)]" />
            Metadata Surat Eksternal
          </h3>

          <div className="space-y-3 text-xs">
            <div>
              <span className="text-2xs uppercase text-slate-400 font-semibold block">Perihal Surat</span>
              <p className="font-semibold text-slate-900 mt-0.5">{surat.perihal}</p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <span className="text-2xs uppercase text-slate-400 font-semibold block">Asal Instansi / Pengirim</span>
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
              {surat.tanggal_acara && (
                <div>
                  <span className="text-2xs uppercase text-slate-400 font-semibold block">
                    Hari / Tanggal Kegiatan
                  </span>
                  <p className="font-medium text-slate-800 mt-0.5 inline-flex items-center gap-1">
                    <Calendar size={13} className="text-slate-400" />
                    {surat.tanggal_acara}
                  </p>
                </div>
              )}
            </div>

            <div>
              <span className="text-2xs uppercase text-slate-400 font-semibold block">Isi Ringkas / Catatan Surat</span>
              <p className="text-slate-700 mt-0.5 whitespace-pre-line">
                {surat.isi_ringkas || 'Tidak ada catatan isi ringkas.'}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 border-b border-slate-100 pb-2 flex items-center gap-2">
            <UserCheck size={16} className="text-[var(--module-primary)]" />
            Disposisi & Tindak Lanjut Pegawai
          </h3>

          {recipients.length > 0 ? (
            <div className="space-y-4 text-xs">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                <span className="text-2xs uppercase text-slate-400 font-semibold block">
                  Pegawai / Dosen Ditunjuk ({recipients.length})
                </span>
                <div className="space-y-2 divide-y divide-slate-200/70">
                  {recipients.map((pegawai) => (
                    <div key={pegawai.id} className="pt-2 first:pt-0">
                      <p className="font-bold text-slate-900">{pegawai.nama_lengkap}</p>
                      <p className="text-2xs text-slate-500 font-mono">
                        {pegawai.nip ? `NIP: ${pegawai.nip}` : ''}
                        {pegawai.nidn ? ` • NIDN: ${pegawai.nidn}` : ''}
                      </p>
                      {pegawai.unit_kerja?.nama && (
                        <p className="text-2xs text-slate-500">
                          Unit Kerja: {pegawai.unit_kerja.nama}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <span className="text-2xs uppercase text-slate-400 font-semibold block">
                  Perintah / Informasi Disposisi Pimpinan
                </span>
                <p className="text-slate-800 mt-0.5 whitespace-pre-line">
                  {surat.disposisi_catatan || 'Tidak ada catatan disposisi tambahan.'}
                </p>
                {surat.disposisi_catatan_lain && (
                  <div className="mt-2 pt-2 border-t border-slate-100">
                    <span className="text-2xs uppercase text-slate-400 font-semibold block">Catatan Lain</span>
                    <p className="text-slate-700 mt-0.5 whitespace-pre-line">{surat.disposisi_catatan_lain}</p>
                  </div>
                )}
                {surat.disposisi_ttd_url && (
                  <div className="mt-2 pt-2 border-t border-slate-100">
                    <span className="text-2xs uppercase text-slate-400 font-semibold block">
                      Tanda Tangan Pimpinan
                    </span>
                    <div className="mt-1 inline-block p-2 bg-slate-50 border border-slate-200 rounded-lg">
                      <img
                        src={surat.disposisi_ttd_url}
                        alt="Tanda tangan pimpinan"
                        className="h-14 w-auto object-contain"
                      />
                    </div>
                  </div>
                )}
                {surat.disposisi_at && (
                  <p className="text-2xs text-slate-400 mt-1 inline-flex items-center gap-1">
                    <Clock size={11} />
                    Disetujui pada {new Date(surat.disposisi_at).toLocaleString('id-ID')}
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-2xs uppercase text-slate-400 font-semibold">
                    Status Tindak Lanjut Pegawai (SIMPEG)
                  </span>
                  <StatusDisposisiBadge status={surat.status_disposisi} />
                </div>
                {surat.pegawai_dibaca_at ? (
                  <p className="text-2xs text-emerald-600 font-medium">
                    ✓ Telah dibaca pegawai pada {new Date(surat.pegawai_dibaca_at).toLocaleString('id-ID')}
                  </p>
                ) : (
                  <p className="text-2xs text-slate-400 italic">
                    Belum dibuka oleh pegawai di halaman Penomoran Surat Pegawai.
                  </p>
                )}
                {surat.catatan_tindak_lanjut && (
                  <div className="p-3 bg-emerald-50/60 border border-emerald-200 rounded-lg">
                    <span className="text-2xs font-bold uppercase text-emerald-700 block">
                      Catatan Tindak Lanjut Pegawai
                    </span>
                    <p className="text-xs text-slate-800 mt-0.5 whitespace-pre-line">
                      {surat.catatan_tindak_lanjut}
                    </p>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="py-8 text-center space-y-3">
              <p className="text-xs text-slate-500">
                {canDisposisi
                  ? 'Surat masuk ini belum didisposisikan kepada pegawai mana pun.'
                  : 'Surat masuk ini sedang menunggu penunjukan disposisi oleh Pimpinan.'}
              </p>
              {canDisposisi && (
                <Link href={`/arsip/surat-masuk/${surat.id}/disposisi`}>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    icon={<UserCheck size={14} />}
                    className="bg-[var(--module-primary)] hover:opacity-90 text-white"
                  >
                    Tunjuk Pegawai Sekarang
                  </Button>
                </Link>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
