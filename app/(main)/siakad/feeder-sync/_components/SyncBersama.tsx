'use client';

import { useState } from 'react';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { siakadService } from '@/services/siakad.service';
import type { SyncProgress } from '@/services/feeder.service';
import { SyncPrerequisitePanel } from '@/app/(main)/admin/api-settings/_components/SyncPrerequisitePanel';
import type { ApiIntegrationPrerequisite } from '@/types/api-integration.types';

export const duaBaris = (atas: React.ReactNode, bawah: React.ReactNode) => (
  <div className="min-w-0">
    <div className="text-xs font-semibold text-slate-900">{atas}</div>
    <div className="text-2xs text-slate-500">{bawah}</div>
  </div>
);

export async function muatProdi(keyword: string) {
  const res = await siakadService.getProdi({ search: keyword || undefined, per_page: 50 });
  const raw = res.data as unknown;
  const list = (Array.isArray(raw) ? raw : (raw as { items?: unknown[] })?.items || []) as { id: number; nama: string; jenjang?: string }[];
  return list.map((p) => ({ value: Number(p.id), label: `${p.nama}${p.jenjang ? ` (${p.jenjang})` : ''}` }));
}

interface KonfirmasiSyncProps {
  isOpen: boolean;
  jumlah: number | string;
  nama: string;
  muatPrasyarat: () => Promise<{ data?: ApiIntegrationPrerequisite[] }>;
  onClose: () => void;
  onConfirm: () => void;
  arah?: string;
  aksi?: string;
}

export function KonfirmasiSync({ isOpen, jumlah, nama, muatPrasyarat, onClose, onConfirm, arah = 'dari Neo Feeder', aksi = 'Sync' }: KonfirmasiSyncProps) {
  const [terblokir, setTerblokir] = useState(true);

  return (
    <ConfirmDialog
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={onConfirm}
      confirmDisabled={terblokir}
      title={`Jalankan ${aksi}`}
      confirmText={terblokir ? 'Prasyarat belum siap' : aksi}
      variant="primary"
      message={
        <div className="space-y-4 text-left">
          <p>
            {jumlah} data {nama} akan disinkronkan {arah}. Lanjutkan?
          </p>
          {isOpen && <SyncPrerequisitePanel load={muatPrasyarat} onBlockedChange={setTerblokir} />}
        </div>
      }
    />
  );
}

export function HasilSync({ hasil }: { hasil?: SyncProgress['result'] }) {
  if (!hasil) return null;
  const alasan = [
    ...(hasil.rincian || []).filter((r) => r.status !== 'success').map((r) => `${r.nama}: ${r.pesan}`),
    ...(hasil.alasan_skip || []).filter((a) => a.id === null).map((a) => a.pesan),
  ];
  const angka = [
    ['Diambil', hasil.fetched],
    ['Baru', hasil.created],
    ['Diperbarui', hasil.updated],
    ['Dilewati', hasil.skipped],
    ['Gagal', hasil.gagal],
  ];

  return (
    <div className="space-y-4 rounded-lg border border-slate-200 p-4 text-xs text-slate-700">
      <p className="font-semibold text-slate-900">
        Hasil sync terakhir: {angka.map(([label, nilai]) => `${label} ${nilai ?? 0}`).join(' · ')}
      </p>
      {alasan.length > 0 && (
        <ul className="flex max-h-40 flex-col gap-2 overflow-y-auto">
          {alasan.map((a, i) => (
            <li key={i}>{a}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
