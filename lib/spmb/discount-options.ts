import { formatRupiah } from '@/lib/utils';
import type { SelectOption } from '@/components/ui/Select';

export const SPMB_DISCOUNT_TYPE_OPTIONS: SelectOption[] = [
  { value: 'persen', label: 'Persentase (%)' },
  { value: 'nominal', label: 'Potongan Nominal (Rupiah)' },
  { value: 'total_tetap', label: 'Target Total Biaya (Rupiah)' },
];
/** Nilai satu aturan diskon, mis. "50%", "Rp 100.000", atau "Total jadi Rp 17.000". */
export function formatAturanDiskon(item: { tipe_diskon: string; nilai: number | string }): string {
  if (item.tipe_diskon === 'persen') return `${Number(item.nilai)}%`;
  const rupiah = formatRupiah(Number(item.nilai));
  return item.tipe_diskon === 'total_tetap' ? `Total jadi ${rupiah}` : rupiah;
}
