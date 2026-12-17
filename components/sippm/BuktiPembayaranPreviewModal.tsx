'use client';

import { useEffect, useState } from 'react';
import { Download, ExternalLink, Eye, FileText, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { getApiErrorMessage } from '@/lib/utils';
import { sippmService } from '@/services/sippm.service';
import type { PencairanDanaHibah } from '@/types/sippm.types';

export interface BuktiPembayaranTarget {
  pencairanId: number;
  terminLabel: string;
  nomorKontrak?: string;
  tglCair?: string;
}

export function hasBuktiPembayaran(pencairan?: PencairanDanaHibah | null): boolean {
  return Boolean(pencairan?.id && (pencairan?.bukti_transfer_url || pencairan?.bukti_transfer));
}

export async function downloadBuktiPembayaran(pencairanId: number, terminLabel?: string): Promise<void> {
  const toastId = toast.loading(
    terminLabel ? `Mengunduh bukti pembayaran ${terminLabel}...` : 'Mengunduh bukti pembayaran...'
  );
  try {
    const { blob, filename } = await sippmService.fetchBuktiTransferFile(pencairanId, true);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast.success('Bukti pembayaran berhasil diunduh.', { id: toastId });
  } catch (err: unknown) {
    toast.error(getApiErrorMessage(err, 'Gagal mengunduh bukti pembayaran.'), { id: toastId });
  }
}

interface BuktiPembayaranActionsProps {
  pencairan?: PencairanDanaHibah | null;
  terminLabel: string;
  nomorKontrak?: string;
  onPreview: (target: BuktiPembayaranTarget) => void;
}

export function BuktiPembayaranActions({
  pencairan,
  terminLabel,
  nomorKontrak,
  onPreview,
}: BuktiPembayaranActionsProps) {
  if (!hasBuktiPembayaran(pencairan) || !pencairan) return null;

  return (
    <div className="flex items-center gap-1.5 flex-wrap pt-1">
      <button
        type="button"
        onClick={() =>
          onPreview({
            pencairanId: pencairan.id,
            terminLabel,
            nomorKontrak,
            tglCair: pencairan.tgl_cair,
          })
        }
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 transition cursor-pointer"
        title={`Lihat bukti pembayaran ${terminLabel}`}
      >
        <Eye size={12} style={{ color: 'var(--module-primary, #0d9488)' }} />
        <span>Lihat Bukti</span>
      </button>
      <button
        type="button"
        onClick={() => downloadBuktiPembayaran(pencairan.id, terminLabel)}
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 transition cursor-pointer"
        title={`Download bukti pembayaran ${terminLabel}`}
      >
        <Download size={12} style={{ color: 'var(--module-primary, #0d9488)' }} />
        <span>Download</span>
      </button>
    </div>
  );
}

interface PreviewState {
  pencairanId: number;
  url: string | null;
  contentType: string;
  filename: string;
  error: string | null;
}

interface BuktiPembayaranPreviewModalProps {
  target: BuktiPembayaranTarget | null;
  onClose: () => void;
}

export function BuktiPembayaranPreviewModal({ target, onClose }: BuktiPembayaranPreviewModalProps) {
  const [preview, setPreview] = useState<PreviewState | null>(null);

  useEffect(() => {
    if (!target) return;

    let cancelled = false;
    let objectUrl: string | null = null;
    const activeId = target.pencairanId;

    sippmService
      .fetchBuktiTransferFile(activeId, false)
      .then((res) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(res.blob);
        setPreview({
          pencairanId: activeId,
          url: objectUrl,
          contentType: res.contentType,
          filename: res.filename,
          error: null,
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setPreview({
          pencairanId: activeId,
          url: null,
          contentType: '',
          filename: '',
          error: getApiErrorMessage(err, 'Gagal memuat pratinjau bukti pembayaran.'),
        });
      });

    return () => {
      cancelled = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [target]);

  const currentPreview = target && preview?.pencairanId === target.pencairanId ? preview : null;
  const loading = Boolean(target && !currentPreview);
  const previewUrl = currentPreview?.url ?? null;
  const contentType = currentPreview?.contentType ?? '';
  const filename = currentPreview?.filename ?? '';
  const error = currentPreview?.error ?? null;

  const isImage = contentType.startsWith('image/');
  const isPdf = contentType.includes('pdf');

  return (
    <Modal
      open={Boolean(target)}
      onClose={onClose}
      title={
        target
          ? `Bukti Pembayaran ${target.terminLabel}${target.nomorKontrak ? ` — ${target.nomorKontrak}` : ''}`
          : 'Bukti Pembayaran'
      }
      size="xl"
      footer={
        <div className="flex items-center justify-between gap-2 w-full">
          <div className="text-2xs text-slate-500">
            {target?.tglCair ? `Tanggal Cair: ${target.tglCair}` : ''}
          </div>
          <div className="flex items-center gap-2">
            {previewUrl && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                icon={<ExternalLink size={14} />}
                onClick={() => window.open(previewUrl, '_blank', 'noopener,noreferrer')}
              >
                Buka Tab Baru
              </Button>
            )}
            {target && (
              <Button
                type="button"
                variant="primary"
                size="sm"
                icon={<Download size={14} />}
                onClick={() => downloadBuktiPembayaran(target.pencairanId, target.terminLabel)}
              >
                Download Bukti
              </Button>
            )}
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Tutup
            </Button>
          </div>
        </div>
      }
    >
      {loading ? (
        <div className="py-16 flex flex-col items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 size={24} className="animate-spin" style={{ color: 'var(--module-primary, #0d9488)' }} />
          <span>Memuat bukti pembayaran dari SIKEU...</span>
        </div>
      ) : error ? (
        <div className="py-12 text-center text-xs text-rose-600">{error}</div>
      ) : previewUrl && isImage ? (
        <div className="flex flex-col items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewUrl}
            alt={filename || 'Bukti Pembayaran'}
            className="max-h-[70vh] w-auto object-contain rounded-lg border border-slate-200 bg-slate-50"
          />
        </div>
      ) : previewUrl && isPdf ? (
        <iframe
          src={previewUrl}
          title={filename || 'Bukti Pembayaran PDF'}
          className="w-full h-[70vh] rounded-lg border border-slate-200 bg-slate-50"
        />
      ) : previewUrl ? (
        <div className="py-12 flex flex-col items-center justify-center gap-3 text-center">
          <FileText size={36} className="text-slate-400" />
          <div className="text-xs text-slate-600">
            Pratinjau langsung tidak tersedia untuk tipe berkas ini ({filename || contentType}).
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
