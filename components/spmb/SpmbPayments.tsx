'use client';

import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CreditCard, Loader2, CheckCircle2 } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import toast from 'react-hot-toast';
import { SpmbRiwayatPembayaran } from '@/components/spmb/SpmbRiwayatPembayaran';
import { getApiErrorMessage } from '@/lib/utils';
import { openMidtransSnap } from '@/lib/spmb/midtrans-snap';
import { spmbPaymentService } from '@/services/spmb-payment.service';
import type { SpmbCheckout, SpmbPaymentBill } from '@/types/spmb-payment.types';
import { SpmbBackButton } from '@/components/spmb/SpmbBackButton';

const rupiah = (amount: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(amount);

interface PaymentStatusConfig {
  label: string;
  variant: 'green' | 'yellow' | 'red';
}

const PAYMENT_STATUS_MAP: Record<string, PaymentStatusConfig> = {
  lunas: { label: 'Lunas', variant: 'green' },
  sebagian: { label: 'Sebagian', variant: 'yellow' },
  belum_bayar: { label: 'Belum Lunas', variant: 'yellow' },
  belum_lunas: { label: 'Belum Lunas', variant: 'yellow' },
};

const DEFAULT_STATUS_CONFIG: PaymentStatusConfig = {
  label: 'Belum Lunas',
  variant: 'yellow',
};

const getPaymentStatusConfig = (status: string): PaymentStatusConfig => {
  return PAYMENT_STATUS_MAP[status] ?? DEFAULT_STATUS_CONFIG;
};

/** Nominal sebagian terbesar: di bawah pokok tersisa, agar tidak hanya menyisakan biaya admin. */
const maxPartial = (bill: SpmbPaymentBill | null) => {
  if (!bill) return Number.MAX_SAFE_INTEGER;
  return bill.biaya_admin > 0 ? bill.sisa_tagihan - bill.biaya_admin - 1 : bill.sisa_tagihan;
};

export function SpmbPayments() {
  const [bills, setBills] = useState<SpmbPaymentBill[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [instructions, setInstructions] = useState<Record<number, SpmbCheckout>>({});
  const [partialBill, setPartialBill] = useState<SpmbPaymentBill | null>(null);
  const partialSchema = z.object({
    nominal: z
      .number({ error: 'Nominal wajib diisi.' })
      .int('Nominal harus berupa rupiah bulat.')
      .min(1, 'Nominal minimal Rp 1.')
      .max(maxPartial(partialBill), 'Nominal terlalu besar. Untuk melunasi, gunakan tombol bayar seluruh sisa.'),
  });
  const partialForm = useForm<{ nominal: number }>({ resolver: zodResolver(partialSchema) });
  const partialNominal = Number(partialForm.watch('nominal')) || 0;
  const [expanded, setExpanded] = useState<Record<number, boolean>>({});
  const [showCancel, setShowCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const fetchBills = useCallback((silent = false) => {
    return spmbPaymentService
      .bills({ per_page: 100 })
      .then((response) => {
        setBills(response.data ?? []);
        setError(null);
      })
      .catch((cause: unknown) => {
        if (!silent) {
          setError(getApiErrorMessage(cause, 'Gagal memuat tagihan SPMB.'));
        }
      })
      .finally(() => {
        if (!silent) setLoading(false);
      });
  }, []);

  // Initial fetch on mount
  useEffect(() => {
    fetchBills(false);
  }, [fetchBills]);

  // Auto-polling terukur jika terdapat tagihan yang belum lunas
  useEffect(() => {
    const hasUnpaid = bills.some((bill) => bill.status !== 'lunas');
    if (!hasUnpaid) return;

    const timer = setInterval(() => {
      fetchBills(true);
    }, 8000);

    return () => clearInterval(timer);
  }, [bills, fetchBills]);

  // Sinkronisasi status otomatis saat window kembali fokus / aktif
  useEffect(() => {
    const onVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        fetchBills(true);
      }
    };

    window.addEventListener('focus', onVisibilityOrFocus);
    document.addEventListener('visibilitychange', onVisibilityOrFocus);
    return () => {
      window.removeEventListener('focus', onVisibilityOrFocus);
      document.removeEventListener('visibilitychange', onVisibilityOrFocus);
    };
  }, [fetchBills]);

  const checkout = async (bill: SpmbPaymentBill, nominal?: number) => {
    try {
      setBusy(bill.id);
      setError(null);
      const response = await spmbPaymentService.checkout(bill.id, nominal);
      if (!response.data) throw new Error('Instruksi pembayaran belum tersedia.');
      if (response.data.method === 'snap') {
        const opened = await openMidtransSnap(response.data, {
          onSuccess: () => {
            void fetchBills(true);
          },
          onPending: () => {
            void fetchBills(true);
          },
          onError: () => setError('Pembayaran Midtrans gagal atau ditolak. Silakan coba kembali.'),
          onClose: () => undefined,
        });
        if (!opened) throw new Error('Midtrans Snap gagal dimuat. Periksa konfigurasi Client Key dan coba lagi.');
        return;
      }
      setInstructions((previous) => ({ ...previous, [bill.id]: response.data! }));
      setPartialBill(null);
    } catch (cause: unknown) {
      setError(getApiErrorMessage(cause, 'Gagal menyiapkan pembayaran.'));
    } finally {
      setBusy(null);
    }
  };

  const cancelBill = async () => {
    try {
      setCancelling(true);
      setError(null);
      const response = await spmbPaymentService.cancelRegistrationBill();
      toast.success(response.message || 'Tagihan dibatalkan.');
      setInstructions({});
      await fetchBills(true);
    } catch (cause: unknown) {
      setError(getApiErrorMessage(cause, 'Gagal membatalkan tagihan.'));
    } finally {
      setCancelling(false);
      setShowCancel(false);
    }
  };

  // Hanya tagihan pendaftaran yang seluruhnya belum dibayar yang boleh dibatalkan sendiri.
  const registrationBills = bills.filter((bill) => bill.tipe_referensi !== 'spmb_daftar_ulang');
  const canCancel = registrationBills.length > 0 && registrationBills.every((bill) => bill.status === 'belum_bayar' && bill.total_bayar === 0);

  const renderInstruction = (instruction: SpmbCheckout) => {
    if (instruction.method !== 'h2h' && instruction.method !== 'virtual_account') return null;
    return (
      <div className="space-y-1 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700" role="status">
        <p>Bank: <strong>{instruction.bank_name}</strong></p>
        <p>
          {instruction.method === 'h2h' ? 'Nomor pembayaran' : 'Nomor Virtual Account'}:{' '}
          <strong className="font-mono">{instruction.custid || instruction.va_number}</strong>
        </p>
        <p>Nominal: <strong>{rupiah(instruction.amount)}</strong></p>
        {!!instruction.va_fee && (
          <p>
            Biaya layanan: {rupiah(instruction.va_fee)} · Total:{' '}
            {rupiah(instruction.total_bridge ?? instruction.amount + instruction.va_fee)}
          </p>
        )}
        <p className="text-2xs text-slate-500">Status diperbarui setelah konfirmasi bank.</p>
      </div>
    );
  };

  const renderInvoice = (bill: SpmbPaymentBill) => {
    const statusConfig = getPaymentStatusConfig(bill.status);
    const paid = bill.status === 'lunas';
    const instruction = instructions[bill.id];
    const canPartial = bill.tipe_referensi === 'spmb_daftar_ulang' && !!bill.gateway_name && maxPartial(bill) > 0;
    const detailTotal = bill.details.reduce((sum, detail) => sum + detail.nominal, 0);
    const stage = bill.tipe_referensi === 'spmb_daftar_ulang' ? 'Daftar Ulang' : 'Pendaftaran';
    const open = !paid || !!expanded[bill.id];

    return (
      <Card key={bill.id} className="overflow-hidden p-0">
        <div className="flex flex-col gap-4 border-b border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <p className="text-2xs font-bold uppercase tracking-wider text-slate-500">Invoice {stage}</p>
            <p className="font-mono text-sm font-bold text-slate-900">{bill.nomor_tagihan}</p>
            <p className="text-2xs text-slate-500">
              Kanal: {bill.gateway_name?.toUpperCase() || 'Virtual Account'}
              {bill.environment ? ` · ${bill.environment}` : ''}
            </p>
          </div>
          <div className="space-y-1 sm:text-right">
            <Badge className="text-2xs" variant={statusConfig.variant}>{statusConfig.label}</Badge>
            <p className="text-2xs text-slate-500">Jatuh tempo: {bill.jatuh_tempo || '–'}</p>
          </div>
        </div>

        {paid && (
          <div className="flex items-center justify-between gap-4 p-4 text-xs">
            <span className="inline-flex items-center gap-2 font-semibold text-green-700">
              <CheckCircle2 size={16} /> Lunas · {rupiah(bill.total_bayar)}
            </span>
            <Button type="button" variant="ghost" size="sm" onClick={() => setExpanded((previous) => ({ ...previous, [bill.id]: !previous[bill.id] }))}>
              {open ? 'Sembunyikan rincian' : 'Lihat rincian'}
            </Button>
          </div>
        )}

        {open && <div className="space-y-4 p-4">
          <div>
            <p className="mb-2 text-2xs font-bold uppercase tracking-wider text-slate-500">Rincian Tagihan</p>
            <ul className="divide-y divide-slate-100 text-xs">
              {bill.details.map((detail) => (
                <li key={detail.id} className="flex justify-between gap-4 py-2">
                  <span className="text-slate-700">{detail.keterangan}</span>
                  <span className="whitespace-nowrap font-mono text-slate-900">{rupiah(detail.nominal)}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-2 rounded-lg border border-slate-200 p-4 text-xs">
            <div className="flex justify-between gap-4">
              <span className="text-slate-500">Subtotal</span>
              <span className="font-mono">{rupiah(detailTotal || bill.total_tagihan)}</span>
            </div>
            {bill.total_potongan > 0 && (
              <div className="flex justify-between gap-4 text-green-700">
                <span>Potongan</span>
                <span className="font-mono">- {rupiah(bill.total_potongan)}</span>
              </div>
            )}
            {bill.total_denda > 0 && (
              <div className="flex justify-between gap-4 text-red-700">
                <span>Denda</span>
                <span className="font-mono">{rupiah(bill.total_denda)}</span>
              </div>
            )}
            <div className="flex justify-between gap-4 border-t border-slate-200 pt-2 font-semibold text-slate-900">
              <span>Total Tagihan</span>
              <span className="font-mono">{rupiah(bill.total_tagihan + bill.total_denda - bill.total_potongan)}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-500">Sudah Dibayar</span>
              <span className="font-mono">{rupiah(bill.total_bayar)}</span>
            </div>
            <div className="flex items-center justify-between gap-4 border-t-2 border-slate-300 pt-3">
              <span className="text-sm font-bold text-slate-900">Sisa yang Harus Dibayar</span>
              <span className="font-mono text-lg font-bold text-slate-900">{rupiah(bill.sisa_tagihan)}</span>
            </div>
          </div>

          {!paid && (
            <div className="space-y-4">
              <div className="flex flex-col gap-4 sm:flex-row">
                <Button
                  type="button"
                  icon={<CreditCard size={16} />}
                  loading={busy === bill.id}
                  disabled={busy !== null}
                  onClick={() => checkout(bill)}
                  className="w-full sm:w-auto"
                >
                  {busy === bill.id ? 'Menyiapkan pembayaran...' : `Bayar ${rupiah(bill.sisa_tagihan)}`}
                </Button>
                {canPartial && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={busy !== null}
                    onClick={() => {
                      partialForm.reset({ nominal: undefined });
                      setPartialBill(bill);
                    }}
                    className="w-full sm:w-auto"
                  >
                    Bayar Sebagian
                  </Button>
                )}
                {canCancel && bill.tipe_referensi !== 'spmb_daftar_ulang' && (
                  <Button type="button" variant="ghost" disabled={busy !== null || cancelling} onClick={() => setShowCancel(true)} className="w-full sm:w-auto">
                    Batalkan Tagihan
                  </Button>
                )}
                {instruction?.method === 'redirect' && instruction.redirect_url && (
                  <Button
                    type="button"
                    variant="outline"
                    icon={<CreditCard size={16} />}
                    onClick={() => window.open(instruction.redirect_url!, '_blank', 'noopener,noreferrer')}
                    className="w-full sm:w-auto"
                  >
                    Lanjutkan ke {instruction.gateway_name?.toUpperCase() || 'Gateway'}
                  </Button>
                )}
              </div>
              {instruction && renderInstruction(instruction)}
            </div>
          )}
        </div>}
      </Card>
    );
  };

  const total = (value: (bill: SpmbPaymentBill) => number) => bills.reduce((sum, bill) => sum + value(bill), 0);
  const summary = [
    { label: 'Total Tagihan', value: total((bill) => bill.total_tagihan + bill.total_denda - bill.total_potongan) },
    { label: 'Sudah Dibayar', value: total((bill) => bill.total_bayar) },
    { label: 'Sisa Tagihan', value: total((bill) => bill.sisa_tagihan) },
  ];
  // Yang belum lunas tampil lebih dulu.
  const sortedBills = [...bills].sort((a, b) => Number(a.status === 'lunas') - Number(b.status === 'lunas'));

  return (
    <div className="page-container space-y-4">
      <PageHeader
        title="Pembayaran SPMB"
        description="Bayar tagihan pendaftaran dan daftar ulang, serta lihat riwayat transaksi Anda."
        action={<SpmbBackButton href="/spmb/dashboard" />}
      />
      {error && (
        <Card role="alert" className="p-4 text-xs" style={{ color: 'var(--danger)' }}>
          {error}
        </Card>
      )}
      <ConfirmDialog
        isOpen={showCancel}
        onClose={() => setShowCancel(false)}
        onConfirm={cancelBill}
        title="Batalkan tagihan pendaftaran?"
        message="Semua tagihan pendaftaran yang belum dibayar akan dihapus dan nomor pembayaran lama tidak berlaku. Jangan batalkan jika Anda sudah mentransfer. Setelah itu buka form pendaftaran untuk membuat tagihan baru."
        confirmText="Ya, batalkan"
        cancelText="Kembali"
        variant="warning"
        isLoading={cancelling}
      />
      <Modal
        isOpen={partialBill !== null}
        onClose={() => setPartialBill(null)}
        title={`Bayar sebagian${partialBill ? ` — ${partialBill.nomor_tagihan}` : ''}`}
        size="sm"
        footer={
          <>
            <Button type="button" variant="outline" onClick={() => setPartialBill(null)}>
              Batal
            </Button>
            <Button type="submit" form="form-bayar-sebagian" disabled={busy !== null}>
              Lanjutkan Pembayaran
            </Button>
          </>
        }
      >
        {partialBill && (
          <form
            id="form-bayar-sebagian"
            className="grid grid-cols-1 gap-4"
            onSubmit={partialForm.handleSubmit((values) => checkout(partialBill, values.nominal))}
          >
            <p className="text-2xs text-slate-500">
              Sisa tagihan {rupiah(partialBill.sisa_tagihan)}. Nominal yang dibayar mengurangi sisa; daftar ulang lunas setelah sisa Rp 0.
            </p>
            {partialBill.biaya_admin > 0 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900" role="note">
                Setiap pembayaran dikenakan biaya admin (fee + PPN) sebesar <strong>{rupiah(partialBill.biaya_admin)}</strong>.
                Biaya ini ditambahkan ke nominal yang Anda bayar dan tidak mengurangi sisa tagihan.
              </div>
            )}
            <Input
              label="Nominal pembayaran (Rp)"
              type="number"
              inputMode="numeric"
              step={1}
              error={partialForm.formState.errors.nominal?.message}
              hint={`Maksimal ${rupiah(maxPartial(partialBill))}`}
              {...partialForm.register('nominal', { valueAsNumber: true })}
            />
            {partialNominal > 0 && partialNominal <= maxPartial(partialBill) && (
              <dl className="space-y-4 rounded-lg border border-slate-200 p-4 text-xs">
                <div className="flex justify-between gap-4"><dt className="text-slate-500">Nominal Pembayaran</dt><dd className="font-mono">{rupiah(partialNominal)}</dd></div>
                {partialBill.biaya_admin > 0 && (
                  <div className="flex justify-between gap-4"><dt className="text-slate-500">Nominal Biaya Admin (Payment Gateway)</dt><dd className="font-mono">{rupiah(partialBill.biaya_admin)}</dd></div>
                )}
                <div className="flex justify-between gap-4 font-bold text-slate-900"><dt>Total Dibayar</dt><dd className="font-mono">{rupiah(partialNominal + partialBill.biaya_admin)}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-slate-500">Sisa Tagihan Setelahnya</dt><dd className="font-mono">{rupiah(partialBill.sisa_tagihan - partialNominal)}</dd></div>
              </dl>
            )}
          </form>
        )}
      </Modal>
      {loading ? (
        <Card className="p-4 flex items-center gap-2">
          <Loader2 size={18} className="animate-spin" />
          Memuat tagihan...
        </Card>
      ) : bills.length === 0 ? (
        <Card className="p-4 text-xs">Belum ada tagihan.</Card>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {summary.map((item) => (
              <Card key={item.label} className="p-4">
                <p className="text-2xs font-bold uppercase tracking-wider text-slate-500">{item.label}</p>
                <p className="font-mono text-lg font-bold text-slate-900">{rupiah(item.value)}</p>
              </Card>
            ))}
          </div>
          <div className="space-y-4">{sortedBills.map(renderInvoice)}</div>
        </>
      )}
      <SpmbRiwayatPembayaran refreshKey={bills.map((bill) => `${bill.id}:${bill.total_bayar}`).join(',')} />
    </div>
  );
}
