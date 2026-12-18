'use client';

import { useCallback } from 'react';
import { Info } from 'lucide-react';
import { AsyncSelect } from '@/components/ui/AsyncSelect';
import { spmbService } from '@/services/spmb.service';
import type { PenandatanganPegawai } from '@/types/spmb.types';

interface PenandatanganOption {
  value: string;
  label: string;
  ringkas: PenandatanganPegawai;
}

interface PenandatanganPegawaiSelectProps {
  /** id pegawai terpilih (string, '' bila kosong). */
  value: string;
  /** Ringkasan pegawai terpilih; dipakai agar label tetap tampil walau di luar hasil pencarian. */
  selected: PenandatanganPegawai | null;
  onChange: (ringkas: PenandatanganPegawai | null) => void;
  error?: string;
  label?: string;
}

const toOption = (p: PenandatanganPegawai): PenandatanganOption => ({
  value: String(p.id),
  label: p.nomor_induk ? `${p.nama} (${p.nomor_induk})` : p.nama,
  ringkas: p,
});

/**
 * Dropdown pegawai SIMPEG untuk penandatangan surat. Nama bergelar, jabatan, dan NIP/NIDN diambil
 * dari SIMPEG sehingga tidak diketik manual; pencarian dilakukan di server (nama, NIP, NIDN).
 */
export function PenandatanganPegawaiSelect({ value, selected, onChange, error, label = 'Penandatangan (Pegawai SIMPEG)' }: PenandatanganPegawaiSelectProps) {
  const loadOptions = useCallback(
    async (input: string) => {
      const res = await spmbService.getTemplateSuratPegawaiOptions(input.trim());
      const items = res.data ?? [];
      // Pegawai tersimpan tetap muncul pada daftar awal meskipun di luar 20 hasil pertama.
      if (!input && selected && !items.some((p) => p.id === selected.id)) items.unshift(selected);
      return items.map(toOption);
    },
    [selected],
  );

  return (
    <div className="space-y-4">
      <AsyncSelect
        label={label}
        placeholder="Cari nama, NIP, atau NIDN pegawai..."
        value={value}
        onChange={(opt: PenandatanganOption | null) => onChange(opt ? opt.ringkas : null)}
        loadOptions={loadOptions}
        isClearable
        error={error}
        hint="Nama, jabatan, dan NIP/NIDN di surat diambil otomatis dari SIMPEG."
      />
      {selected && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-2xs text-slate-600">
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            <span>Jabatan: <strong className="text-slate-800">{selected.jabatan || '-'}</strong></span>
            <span>NIP/NIDN: <strong className="text-slate-800">{selected.nomor_induk || '-'}</strong></span>
          </div>
          {(!selected.jabatan || !selected.nomor_induk) && (
            <p className="mt-2 flex items-start gap-2 text-amber-700">
              <Info size={12} className="mt-2 shrink-0" />
              <span>
                {!selected.jabatan && 'Jabatan belum tercatat di SIMPEG, surat memakai jabatan bawaan. '}
                {!selected.nomor_induk && 'NIP/NIDN belum tercatat di SIMPEG. '}
                Lengkapi data pegawai di SIMPEG.
              </span>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
