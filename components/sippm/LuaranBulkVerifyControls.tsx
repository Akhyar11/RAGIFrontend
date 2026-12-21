'use client';

import { useState } from 'react';
import { CheckCircle2, XCircle, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Textarea } from '@/components/ui/Textarea';

interface LuaranBulkActionBarProps {
  selectedCount: number;
  itemLabel: string;
  onClear: () => void;
  onApproveClick: () => void;
  onRejectClick: () => void;
  disabled?: boolean;
}

/**
 * Toolbar aksi massal di atas DataTable ketika baris luaran dipilih oleh verifikator LPPM.
 */
export function LuaranBulkActionBar({
  selectedCount,
  itemLabel,
  onClear,
  onApproveClick,
  onRejectClick,
  disabled = false,
}: LuaranBulkActionBarProps) {
  if (selectedCount <= 0) return null;

  return (
    <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-600 text-white">
          {selectedCount} {itemLabel} dipilih
        </span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          icon={<X size={14} />}
          onClick={onClear}
          disabled={disabled}
        >
          Batalkan Pilihan
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          icon={<XCircle size={15} className="text-rose-600" />}
          onClick={onRejectClick}
          disabled={disabled}
          className="border-rose-200 text-rose-700 hover:bg-rose-50"
        >
          Tolak Massal ({selectedCount})
        </Button>
        <Button
          type="button"
          variant="primary"
          size="sm"
          icon={<CheckCircle2 size={15} />}
          onClick={onApproveClick}
          disabled={disabled}
        >
          Verifikasi Massal ({selectedCount})
        </Button>
      </div>
    </div>
  );
}

interface LuaranBulkVerifyModalProps {
  open: boolean;
  onClose: () => void;
  selectedCount: number;
  itemLabel: string;
  initialStatus?: 'verified' | 'rejected';
  onSubmit: (status: 'verified' | 'rejected', catatan?: string) => Promise<void>;
}

/**
 * Modal konfirmasi verifikasi atau penolakan massal untuk luaran Publikasi / HKI.
 */
export function LuaranBulkVerifyModal(props: LuaranBulkVerifyModalProps) {
  if (!props.open) return null;
  return (
    <LuaranBulkVerifyModalInner
      key={props.initialStatus ?? 'verified'}
      {...props}
    />
  );
}

function LuaranBulkVerifyModalInner({
  open,
  onClose,
  selectedCount,
  itemLabel,
  initialStatus = 'verified',
  onSubmit,
}: LuaranBulkVerifyModalProps) {
  const [status, setStatus] = useState<'verified' | 'rejected'>(initialStatus);
  const [catatan, setCatatan] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleConfirm = async () => {
    if (selectedCount <= 0 || submitting) return;
    setSubmitting(true);
    try {
      await onSubmit(status, catatan.trim() || undefined);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!submitting) onClose();
      }}
      title={`Verifikasi Massal ${itemLabel}`}
      size="md"
    >
      <div className="space-y-4">
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700">
          Sebanyak <span className="font-bold text-slate-900">{selectedCount}</span> {itemLabel} yang dipilih akan
          diproses status verifikasinya sekaligus.
        </div>

        <div className="space-y-1.5">
          <label className="form-label">Keputusan Verifikasi LPPM</label>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setStatus('verified')}
              disabled={submitting}
              className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-semibold transition-colors ${
                status === 'verified'
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <CheckCircle2 size={16} />
              Setujui Semua
            </button>
            <button
              type="button"
              onClick={() => setStatus('rejected')}
              disabled={submitting}
              className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-semibold transition-colors ${
                status === 'rejected'
                  ? 'border-rose-600 bg-rose-50 text-rose-700'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <XCircle size={16} />
              Tolak Semua
            </button>
          </div>
        </div>

        <Textarea
          label={status === 'rejected' ? 'Alasan Penolakan (Opsional)' : 'Catatan Verifikasi (Opsional)'}
          placeholder={
            status === 'rejected'
              ? 'Contoh: Mohon lengkapi dokumen pendukung atau periksa kesesuaian data...'
              : 'Catatan tambahan verifikasi LPPM jika ada...'
          }
          value={catatan}
          onChange={(e) => setCatatan(e.target.value)}
          disabled={submitting}
        />

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={submitting}
          >
            Batal
          </Button>
          <Button
            type="button"
            variant={status === 'rejected' ? 'danger' : 'primary'}
            isLoading={submitting}
            onClick={handleConfirm}
          >
            {status === 'rejected'
              ? `Tolak ${selectedCount} Data`
              : `Setujui ${selectedCount} Data`}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
