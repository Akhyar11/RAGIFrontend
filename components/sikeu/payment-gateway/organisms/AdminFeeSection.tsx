'use client';

import React from 'react';
import { SectionTitle } from '../atoms/SectionTitle';
import { Input } from '@/components/ui/Input';
import { ToggleField } from '../molecules/ToggleField';
import { GatewayConfigData } from './GatewayConfigFormPanel';

interface AdminFeeSectionProps {
  gatewayName: string;
  config: GatewayConfigData;
  onChange: (field: keyof GatewayConfigData, val: any) => void;
}

export const AdminFeeSection: React.FC<AdminFeeSectionProps> = ({
  gatewayName,
  config,
  onChange,
}) => {
  const isH2h = gatewayName.toLowerCase() === 'bsn_h2h';
  const feeValue = isH2h && (config.va_fee === undefined || config.va_fee === null)
    ? 1500
    : Number(config.va_fee ?? 0);
  const vatValue = Number(config.vat_percent ?? (isH2h ? 0 : 11));
  const totalFee = Math.round(feeValue + feeValue * (vatValue / 100));

  return (
    <div className="p-4 sm:p-5 bg-white border border-slate-200/90 rounded-xl space-y-4 shadow-2xs">
      <SectionTitle
        number={isH2h ? '3' : '4'}
        title={isH2h ? 'BIAYA ADMIN VA BSN' : 'BIAYA ADMIN TRANSAKSI GATEWAY'}
        description={
          isH2h
            ? 'Biaya administrasi tetap per transaksi Virtual Account BTN Syariah (default Rp 1.500).'
            : 'Atur biaya admin tetap per transaksi (Snap Midtrans / Xendit / Duitku) yang dapat dibebankan ke mahasiswa/pendaftar.'
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Input
          type="number"
          min={0}
          label="Biaya Admin Tetap per Transaksi (Rp)"
          value={feeValue}
          onChange={(e) => onChange('va_fee', Math.max(0, Number(e.target.value)))}
          placeholder={isH2h ? '1500' : '4000'}
          hint={`Total biaya admin (fee + PPN) = Rp ${new Intl.NumberFormat('id-ID').format(totalFee)}`}
        />

        <Input
          type="number"
          min={0}
          max={100}
          label="PPN atas Biaya Admin (%)"
          value={vatValue}
          onChange={(e) =>
            onChange('vat_percent', Math.min(100, Math.max(0, Number(e.target.value))))
          }
          placeholder={isH2h ? '0' : '11'}
          hint="Isi 0 jika menggunakan tarif admin tetap tanpa tambahan PPN."
        />
      </div>

      <ToggleField
        title="Bebankan Biaya Admin ke Mahasiswa / Pembayar"
        description={
          isH2h
            ? 'Aktifkan agar biaya admin Rp 1.500 per transaksi ditampilkan dan ditambahkan pada tagihan Virtual Account BSN.'
            : 'Jika aktif, biaya admin ditambahkan otomatis ke total checkout Snap Midtrans / Payment Gateway mahasiswa.'
        }
        checked={isH2h ? config.charge_fee_to_payer ?? true : !!config.charge_fee_to_payer}
        onChange={(val) => onChange('charge_fee_to_payer', val)}
      />
    </div>
  );
};
