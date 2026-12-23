'use client';

import React from 'react';

import { Badge } from '@/components/ui/Badge';
import { arsipService } from '@/services/arsip.service';

export function openPdfBlobInNewTab(blob: Blob, fallbackFilename: string) {
  const url = window.URL.createObjectURL(blob);
  const popup = window.open(url, '_blank', 'noopener,noreferrer');
  if (!popup) {
    const a = document.createElement('a');
    a.href = url;
    a.download = fallbackFilename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }
  setTimeout(() => window.URL.revokeObjectURL(url), 60_000);
}

export function SifatSuratBadge({ sifat }: { sifat?: string | null }) {
  const normalized = (sifat || 'biasa').toLowerCase();
  const map: Record<string, { label: string; variant: 'gray' | 'info' | 'warning' | 'danger' }> = {
    biasa: { label: 'Biasa', variant: 'gray' },
    rutin: { label: 'Rutin', variant: 'info' },
    penting: { label: 'Penting', variant: 'info' },
    segera: { label: 'Segera', variant: 'warning' },
    rahasia: { label: 'Rahasia', variant: 'danger' },
  };
  const cfg = map[normalized] || { label: sifat || 'Biasa', variant: 'gray' };
  return (
    <Badge variant={cfg.variant} className="text-2xs font-semibold uppercase">
      {cfg.label}
    </Badge>
  );
}

export function StatusDisposisiBadge({ status }: { status?: string | null }) {
  const normalized = (status || 'belum_disposisi').toLowerCase();
  const map: Record<string, { label: string; variant: 'gray' | 'info' | 'warning' | 'success' }> = {
    belum_disposisi: { label: 'Belum Disposisi', variant: 'gray' },
    didisposisikan: { label: 'Didisposisikan', variant: 'info' },
    diproses: { label: 'Diproses', variant: 'warning' },
    selesai: { label: 'Selesai', variant: 'success' },
  };
  const cfg = map[normalized] || { label: status || '-', variant: 'gray' };
  return (
    <Badge variant={cfg.variant} className="text-2xs font-semibold">
      {cfg.label}
    </Badge>
  );
}

export async function loadArsipPegawaiOptions(query: string) {
  const res = await arsipService.getSuratMasukPegawaiOptions({ search: query, limit: 25 });
  const items = Array.isArray(res.data) ? res.data : [];
  return items.map((p) => {
    const idLabel = p.nip ? `NIP: ${p.nip}` : p.nidn ? `NIDN: ${p.nidn}` : '';
    const unitLabel = p.unit_kerja ? ` • ${p.unit_kerja}` : '';
    return {
      value: p.id,
      label: `${p.nama_lengkap}${idLabel ? ` (${idLabel})` : ''}${unitLabel}`,
    };
  });
}
