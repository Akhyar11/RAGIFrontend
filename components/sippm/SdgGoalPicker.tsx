'use client';

import React, { useEffect, useState } from 'react';
import { Globe, Sparkles, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { sippmService } from '@/services/sippm.service';
import {
  SDG_CATALOG,
  SDG_CATALOG_BY_NUMBER,
  suggestInitialSdgsFromText,
  type SdgGoalMeta,
} from '@/lib/sippm-sdg-constants';

interface SdgBadgeListProps {
  goals?: number[] | null;
  compact?: boolean;
  emptyText?: string;
}

export function SdgBadgeList({ goals, compact = false, emptyText }: SdgBadgeListProps) {
  const list = Array.isArray(goals)
    ? Array.from(new Set(goals.map(Number).filter((n) => n >= 1 && n <= 17))).sort((a, b) => a - b)
    : [];

  if (list.length === 0) {
    return emptyText ? <span className="text-2xs text-slate-400">{emptyText}</span> : null;
  }

  const displayed = compact ? list.slice(0, 3) : list;
  const remaining = compact ? list.length - displayed.length : 0;

  return (
    <div className="flex flex-wrap items-center gap-1">
      {displayed.map((num) => {
        const meta = SDG_CATALOG_BY_NUMBER[num];
        const color = meta?.color || '#0d9488';
        const title = meta ? `${meta.code}: ${meta.name}` : `SDG ${num}`;
        return (
          <span
            key={num}
            title={title}
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-2xs font-bold border"
            style={{
              backgroundColor: `${color}14`,
              borderColor: `${color}45`,
              color,
            }}
          >
            {compact ? `SDG ${num}` : title}
          </span>
        );
      })}
      {remaining > 0 && (
        <span className="text-2xs font-semibold text-slate-500">+{remaining}</span>
      )}
    </div>
  );
}

interface SdgGoalSelectorProps {
  value?: number[] | null;
  onChange: (goals: number[]) => void;
  suggestionTexts?: Array<string | null | undefined>;
  label?: string;
  helperText?: string;
}

export function SdgGoalSelector({
  value,
  onChange,
  suggestionTexts = [],
  label = 'Pemetaan Tujuan Pembangunan Berkelanjutan (SDGs 1–17)',
  helperText = 'Pilih satu atau lebih nomor SDG yang relevan. Anda juga dapat menjalankan deteksi awal otomatis dari judul/uraian.',
}: SdgGoalSelectorProps) {
  const [catalog, setCatalog] = useState<readonly SdgGoalMeta[]>(SDG_CATALOG);

  useEffect(() => {
    let active = true;
    sippmService
      .getSdgOptions()
      .then((res) => {
        if (active && res.status === 'success' && Array.isArray(res.data) && res.data.length > 0) {
          setCatalog(res.data);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const selected = Array.isArray(value)
    ? Array.from(new Set(value.map(Number).filter((n) => n >= 1 && n <= 17))).sort((a, b) => a - b)
    : [];

  const toggleGoal = (num: number) => {
    if (selected.includes(num)) {
      onChange(selected.filter((item) => item !== num));
    } else {
      onChange([...selected, num].sort((a, b) => a - b));
    }
  };

  const handleAutoDetect = () => {
    const suggested = suggestInitialSdgsFromText(...suggestionTexts);
    if (suggested.length > 0) {
      onChange(suggested);
      toast.success(
        `Terdeteksi ${suggested.length} SDG awal: ${suggested.map((n) => `SDG ${n}`).join(', ')}`
      );
      return;
    }

    toast('Kata kunci belum cocok dengan aturan deteksi otomatis. Silakan pilih SDG secara manual.', {
      icon: 'ℹ️',
    });
  };

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
            <Globe size={14} style={{ color: 'var(--module-primary, #0d9488)' }} />
            <span>{label}</span>
            {selected.length > 0 && (
              <span
                className="px-2 py-0.5 rounded-full text-2xs font-bold"
                style={{
                  backgroundColor: 'var(--module-primary-subtle, rgba(13,148,136,0.12))',
                  color: 'var(--module-primary, #0d9488)',
                }}
              >
                {selected.length} dipilih
              </span>
            )}
          </div>
          <p className="text-2xs text-slate-500 mt-0.5">{helperText}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {suggestionTexts.some((t) => Boolean(t && t.trim())) && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={<Sparkles size={13} />}
              onClick={handleAutoDetect}
              style={{
                borderColor: 'var(--module-primary, #0d9488)',
                color: 'var(--module-primary, #0d9488)',
              }}
            >
              Deteksi Otomatis Awal
            </Button>
          )}
          {selected.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              icon={<X size={13} />}
              onClick={() => onChange([])}
            >
              Kosongkan
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
        {catalog.map((sdg) => {
          const isActive = selected.includes(sdg.number);
          return (
            <button
              key={sdg.number}
              type="button"
              onClick={() => toggleGoal(sdg.number)}
              className={`flex items-center gap-2 p-2 rounded-lg border text-left transition-all cursor-pointer ${
                isActive
                  ? 'bg-white shadow-sm'
                  : 'bg-white/70 border-slate-200 hover:border-slate-300 text-slate-700'
              }`}
              style={
                isActive
                  ? {
                      borderColor: sdg.color,
                      backgroundColor: `${sdg.color}12`,
                    }
                  : undefined
              }
            >
              <span
                className="w-6 h-6 rounded-md text-2xs font-extrabold text-white flex items-center justify-center shrink-0"
                style={{ backgroundColor: sdg.color }}
              >
                {sdg.number}
              </span>
              <span className="text-xs font-semibold text-slate-800 leading-tight line-clamp-2">
                {sdg.name}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
