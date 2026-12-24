'use client';

import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { adminService } from '@/services/admin.service';
import { PREREQUISITE_STATE_LABELS, PREREQUISITE_STATE_VARIANTS } from '@/types/api-integration.types';
import type { ApiIntegrationPrerequisite, PrerequisiteState } from '@/types/api-integration.types';

interface SyncPrerequisitePanelProps {
  integrationId?: number;
  /** Sumber prasyarat di luar API Integrasi IAM; wajib stabil (useCallback). */
  load?: () => Promise<{ data?: ApiIntegrationPrerequisite[] }>;
  /** Dipanggil dengan true selama pemeriksaan berjalan atau ada prasyarat wajib yang belum siap. */
  onBlockedChange: (blocked: boolean) => void;
}

function stateOf(item: ApiIntegrationPrerequisite): PrerequisiteState {
  if (item.running) return 'running';
  if (item.ready) return 'ready';
  return item.required ? 'missing' : 'recommended';
}

export function SyncPrerequisitePanel({ integrationId, load, onBlockedChange }: SyncPrerequisitePanelProps) {
  const [items, setItems] = useState<ApiIntegrationPrerequisite[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    onBlockedChange(true);
    (load ? load() : adminService.getIntegrationPrerequisites(integrationId!))
      .then((response) => {
        if (!active) return;
        const data = response.data ?? [];
        setItems(data);
        onBlockedChange(data.some((item) => item.required && !item.ready));
      })
      .catch(() => {
        if (!active) return;
        // Backend tetap menegakkan prasyarat saat sync, jadi tombol tidak dikunci bila pemeriksaan gagal.
        setFailed(true);
        onBlockedChange(false);
      });
    return () => {
      active = false;
    };
  }, [integrationId, load, onBlockedChange]);

  if (failed) {
    return (
      <div role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
        Prasyarat sinkronisasi tidak dapat diperiksa. Server tetap akan menolak bila data wajib belum tersedia.
      </div>
    );
  }
  if (items === null) {
    return <p role="status" className="text-xs text-slate-500">Memeriksa prasyarat sinkronisasi...</p>;
  }
  if (items.length === 0) return null;

  const blocked = items.some((item) => item.required && !item.ready);

  return (
    <div className="space-y-2 rounded-lg border border-slate-200 p-3 text-xs">
      <p role={blocked ? 'alert' : undefined} className={blocked ? 'font-semibold text-red-700' : 'font-semibold text-slate-800'}>
        {blocked
          ? 'Sinkronisasi belum bisa dijalankan. Selesaikan dulu data yang wajib.'
          : 'Data yang perlu disinkronkan sebelumnya'}
      </p>
      <ul className="space-y-2">
        {items.map((item) => {
          const state = stateOf(item);
          return (
            <li key={item.key} className="flex flex-wrap items-center justify-between gap-2">
              <span className="min-w-0 flex-1 text-slate-700">
                {item.name}
                <span className="block text-slate-500">
                  {item.required ? 'Wajib' : 'Opsional'} · {item.data_count.toLocaleString('id-ID')} data tersedia
                </span>
              </span>
              <Badge variant={PREREQUISITE_STATE_VARIANTS[state]}>{PREREQUISITE_STATE_LABELS[state]}</Badge>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
