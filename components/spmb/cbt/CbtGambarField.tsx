'use client';

import { useRef, useState } from 'react';
import { ImagePlus, Loader2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { getApiErrorMessage } from '@/lib/utils';
import { spmbCbtService } from '@/services/spmbCbt.service';

const MAKS_BYTE = 2 * 1024 * 1024;
const TIPE_DITERIMA = ['image/jpeg', 'image/png', 'image/webp'];

export interface GambarNilai {
  path: string;
  url: string;
}

interface CbtGambarFieldProps {
  /** Gambar tersimpan (path untuk disimpan, url untuk pratinjau); kosong bila belum ada. */
  value: GambarNilai | null;
  onChange: (gambar: GambarNilai | null) => void;
  label: string;
  disabled?: boolean;
}

/** Tombol unggah gambar soal/opsi beserta pratinjau dan tombol hapus. */
export function CbtGambarField({ value, onChange, label, disabled }: CbtGambarFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [mengunggah, setMengunggah] = useState(false);

  const pilih = async (file: File | undefined) => {
    if (!file) return;
    if (!TIPE_DITERIMA.includes(file.type)) {
      toast.error('Gambar harus berformat JPG, PNG, atau WebP.');
      return;
    }
    if (file.size > MAKS_BYTE) {
      toast.error('Ukuran gambar maksimal 2 MB.');
      return;
    }
    setMengunggah(true);
    try {
      const res = await spmbCbtService.uploadGambar(file);
      if (!res.data) throw new Error('Respons unggah gambar kosong.');
      onChange({ path: res.data.path, url: res.data.url ?? '' });
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal mengunggah gambar.'));
    } finally {
      setMengunggah(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="flex items-center gap-2">
      <div className="hidden">
        <Input
          ref={inputRef}
          type="file"
          accept={TIPE_DITERIMA.join(',')}
          aria-label={label}
          onChange={(e) => pilih(e.target.files?.[0])}
        />
      </div>
      {value?.url ? (
        <div className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value.url} alt={label} className="max-h-20 max-w-40 rounded-md border border-slate-200 object-contain" />
          {!disabled && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              aria-label={`Hapus ${label.toLowerCase()}`}
              icon={<X size={12} />}
              className="absolute -right-4 -top-4 hover:text-[var(--danger)]"
              onClick={() => onChange(null)}
            />
          )}
        </div>
      ) : (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={disabled || mengunggah}
          icon={mengunggah ? <Loader2 size={14} className="animate-spin" /> : <ImagePlus size={14} />}
          onClick={() => inputRef.current?.click()}
        >
          {mengunggah ? 'Mengunggah...' : 'Gambar'}
        </Button>
      )}
    </div>
  );
}
