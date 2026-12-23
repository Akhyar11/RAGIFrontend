'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  BookOpen,
  ClipboardCheck,
  Download,
  ExternalLink,
  FileText,
  UserCheck,
  Wallet,
} from 'lucide-react';
import toast from 'react-hot-toast';

import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { sippmService } from '@/services/sippm.service';
import { useAuth } from '@/hooks/useAuth';
import { formatDate, formatRupiah, getApiErrorMessage } from '@/lib/utils';
import type { HibahPublikasi } from '@/types/sippm.types';
import {
  HIBAH_PUBLIKASI_INDEXING_LABELS,
  HIBAH_PUBLIKASI_SCHEMES,
  STATUS_HIBAH_PUBLIKASI_BADGE,
  type HibahPublikasiSlug,
} from './HibahPublikasiConfig';

export function HibahPublikasiDetailView({ slug }: { slug: HibahPublikasiSlug }) {
  const params = useParams();
  const id = Number(params?.id);
  const scheme = HIBAH_PUBLIKASI_SCHEMES[slug];
  const { hasPermission } = useAuth();
  const canVerify = hasPermission('sippm.hibah_publikasi.verify');

  const [item, setItem] = useState<HibahPublikasi | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id || isNaN(id)) return;
    let active = true;
    const loadDetail = async () => {
      try {
        setLoading(true);
        const res = await sippmService.getHibahPublikasiDetail(id);
        if (active) setItem(res.data || null);
      } catch (err: unknown) {
        if (active) toast.error(getApiErrorMessage(err, 'Gagal memuat detail pengajuan hibah publikasi.'));
      } finally {
        if (active) setLoading(false);
      }
    };
    loadDetail();
    return () => {
      active = false;
    };
  }, [id]);

  const handleDownloadDokumen = async () => {
    if (!item) return;
    try {
      const res = await sippmService.downloadHibahPublikasiDokumen(item.id);
      if (res.download_url) {
        window.open(res.download_url, '_blank', 'noopener,noreferrer');
      }
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, 'Gagal mengunduh dokumen pendukung.'));
    }
  };

  const handleDownloadBukti = async () => {
    if (!item) return;
    try {
      const res = await sippmService.downloadHibahPublikasiBukti(item.id);
      if (res.download_url) {
        window.open(res.download_url, '_blank', 'noopener,noreferrer');
      }
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, 'Gagal mengunduh bukti transfer.'));
    }
  };

  if (loading) {
    return (
      <div className="w-full flex items-center justify-center p-6 text-xs text-slate-500">
        Memuat rincian pengajuan hibah publikasi...
      </div>
    );
  }

  if (!item) {
    return (
      <div className="w-full flex flex-col items-center justify-center p-6 gap-3">
        <p className="text-xs text-slate-600">Data pengajuan hibah publikasi tidak ditemukan.</p>
        <Link href={`/sippm/hibah-publikasi/${slug}`}>
          <Button variant="outline" size="sm">
            Kembali ke Daftar
          </Button>
        </Link>
      </div>
    );
  }

  const statusCfg = STATUS_HIBAH_PUBLIKASI_BADGE[item.status] || {
    label: item.status,
    variant: 'info' as const,
  };

  return (
    <div className="w-full space-y-6 animate-fade-in">
      <PageHeader
        title={`Detail ${scheme.title}`}
        description="Rincian publikasi, dokumen pendukung, hasil verifikasi Admin UPPM, dan status pencairan SIKEU"
        action={
          <div className="flex items-center gap-2 flex-wrap">
            <Link href={`/sippm/hibah-publikasi/${slug}`}>
              <Button
                variant="outline"
                size="md"
                className="border-[var(--module-primary)] text-[var(--module-primary)] hover:bg-[var(--module-primary-subtle,#f0fdfa)]"
              >
                <ArrowLeft size={16} className="mr-1.5" />
                Kembali ke Daftar
              </Button>
            </Link>
            {canVerify && item.status === 'menunggu_verifikasi' && (
              <Link href={`/sippm/hibah-publikasi/${slug}/${item.id}/verifikasi`}>
                <Button
                  variant="primary"
                  size="md"
                  icon={<ClipboardCheck size={16} />}
                  className="bg-[var(--module-primary)] hover:opacity-90 text-white"
                >
                  Verifikasi Pengajuan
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
              {scheme.title}
            </span>
            <Badge variant="info" className="text-2xs font-semibold uppercase">
              {HIBAH_PUBLIKASI_INDEXING_LABELS[item.indexing_snapshot] || item.indexing_snapshot}
            </Badge>
            <Badge variant={statusCfg.variant} className="text-2xs font-semibold">
              {statusCfg.label}
            </Badge>
          </div>
          <h2 className="font-mono text-xl md:text-2xl font-bold text-slate-900 tracking-tight">
            {item.kode_pengajuan}
          </h2>
          <p className="text-xs text-slate-600">
            Pengusul: <strong className="text-slate-900">{item.pegawai?.nama_lengkap || '-'}</strong> • Jabatan:{' '}
            <strong>{item.jabatan_fungsional_snapshot}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(item.has_dokumen_pendukung || item.dokumen_pendukung_path) && (
            <Button
              type="button"
              variant="outline"
              size="md"
              icon={<Download size={16} />}
              onClick={handleDownloadDokumen}
              className="border-[var(--module-primary)] text-[var(--module-primary)] hover:bg-[var(--module-primary-subtle,#f0fdfa)]"
            >
              Unduh Dokumen Pendukung
            </Button>
          )}
          {(item.has_bukti_transfer || item.bukti_transfer_path) && (
            <Button
              type="button"
              variant="outline"
              size="md"
              icon={<Download size={16} />}
              onClick={handleDownloadBukti}
              className="border-emerald-600 text-emerald-700 hover:bg-emerald-50"
            >
              Unduh Bukti Transfer
            </Button>
          )}
        </div>
      </div>

      {/* Content Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Publikasi & Dokumen */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 border-b border-slate-100 pb-2 flex items-center gap-2">
            <BookOpen size={16} className="text-[var(--module-primary)]" />
            Data Publikasi &amp; Dokumen Pendukung
          </h3>

          <div className="space-y-3 text-xs">
            <div>
              <span className="text-2xs uppercase text-slate-400 font-semibold block">Judul Artikel</span>
              <p className="font-semibold text-slate-900 mt-0.5">{item.judul_publikasi_snapshot}</p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <span className="text-2xs uppercase text-slate-400 font-semibold block">Nama Jurnal / Prosiding</span>
                <p className="font-medium text-slate-800 mt-0.5">
                  {item.publikasi?.nama_jurnal_prosiding || '-'}
                </p>
              </div>
              <div>
                <span className="text-2xs uppercase text-slate-400 font-semibold block">Volume / Tahun</span>
                <p className="font-medium text-slate-800 mt-0.5">
                  {item.publikasi?.volume_issue_tahun || '-'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <span className="text-2xs uppercase text-slate-400 font-semibold block">Indeks</span>
                <p className="font-semibold text-slate-800 mt-0.5">
                  {HIBAH_PUBLIKASI_INDEXING_LABELS[item.indexing_snapshot] || item.indexing_snapshot}
                </p>
              </div>
              <div>
                <span className="text-2xs uppercase text-slate-400 font-semibold block">DOI / Tautan</span>
                {item.publikasi?.url_artikel ? (
                  <a
                    href={item.publikasi.url_artikel}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[var(--module-primary)] hover:underline inline-flex items-center gap-1 mt-0.5 font-medium"
                  >
                    <span>{item.publikasi.doi || 'Lihat Artikel'}</span>
                    <ExternalLink size={12} />
                  </a>
                ) : (
                  <p className="font-mono text-slate-700 mt-0.5">{item.publikasi?.doi || '-'}</p>
                )}
              </div>
            </div>

            <div>
              <span className="text-2xs uppercase text-slate-400 font-semibold block">Dokumen Pendukung</span>
              <p className="text-slate-800 mt-0.5 inline-flex items-center gap-1.5">
                <FileText size={13} className="text-slate-400" />
                <span>{item.dokumen_pendukung_nama || 'Terlampir'}</span>
              </p>
            </div>

            <div>
              <span className="text-2xs uppercase text-slate-400 font-semibold block">Catatan Pengusul</span>
              <p className="text-slate-700 mt-0.5 whitespace-pre-line">
                {item.catatan_pengusul || 'Tidak ada catatan pengusul.'}
              </p>
            </div>
          </div>
        </div>

        {/* Verifikasi UPPM & Status SIKEU */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 border-b border-slate-100 pb-2 flex items-center gap-2">
            <UserCheck size={16} className="text-[var(--module-primary)]" />
            Verifikasi UPPM &amp; Integrasi SIKEU
          </h3>

          <div className="space-y-4 text-xs">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-2xs uppercase text-slate-400 font-semibold">Status Verifikasi</span>
                <Badge variant={statusCfg.variant} className="text-2xs font-semibold">
                  {statusCfg.label}
                </Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-2xs uppercase text-slate-400 font-semibold">Nominal Disetujui</span>
                <span className="text-sm font-bold tabular-nums text-emerald-700">
                  {item.nominal_disetujui ? formatRupiah(Number(item.nominal_disetujui)) : '-'}
                </span>
              </div>
              {item.verifier && (
                <p className="text-2xs text-slate-500">
                  Diverifikasi oleh <strong>{item.verifier.name}</strong>
                  {item.verified_at ? ` pada ${formatDate(item.verified_at)}` : ''}
                </p>
              )}
              {item.catatan_verifikasi && (
                <div className="pt-2 border-t border-slate-200">
                  <span className="text-2xs uppercase text-slate-400 font-semibold block">Catatan Admin UPPM</span>
                  <p className="text-slate-800 mt-0.5 whitespace-pre-line">{item.catatan_verifikasi}</p>
                </div>
              )}
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
              <span className="text-2xs uppercase text-slate-400 font-semibold inline-flex items-center gap-1.5">
                <Wallet size={13} className="text-[var(--module-primary)]" />
                Rekening &amp; Pencairan SIKEU (Tab Hibah Internal)
              </span>
              <p className="text-xs text-slate-700">
                Bank / Rekening:{' '}
                <strong>
                  {item.pegawai?.nomor_rekening
                    ? `${item.pegawai.nama_bank || 'Bank'} • ${item.pegawai.nomor_rekening} (${
                        item.pegawai.nama_rekening || item.pegawai.nama_lengkap
                      })`
                    : 'Belum tersedia'}
                </strong>
              </p>
              {item.sikeu_pengajuan ? (
                <div className="space-y-1 pt-1">
                  <p className="text-xs text-slate-800">
                    No. Pengajuan SIKEU:{' '}
                    <span className="font-mono font-bold">{item.sikeu_pengajuan.nomor_pengajuan}</span>
                  </p>
                  <p className="text-2xs text-slate-500">
                    Status SIKEU: <strong>{item.sikeu_pengajuan.status}</strong>
                    {item.tgl_cair ? ` • Dicairkan pada ${formatDate(item.tgl_cair)}` : ''}
                  </p>
                </div>
              ) : (
                <p className="text-2xs text-slate-400 italic">
                  Akan otomatis diteruskan ke SIKEU (Tab Hibah Internal) setelah disetujui Admin UPPM.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
