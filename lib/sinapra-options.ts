import { sinapraService } from '@/services/sinapra.service';
import type { MasterAsalPengadaan, MasterVendor } from '@/types/sinapra.types';

export interface SelectOptionItem {
  value: string;
  label: string;
}

function extractItems<T>(raw: unknown): T[] {
  if (Array.isArray(raw)) return raw as T[];
  if (raw && typeof raw === 'object') {
    const obj = raw as { items?: unknown; data?: unknown };
    if (Array.isArray(obj.items)) return obj.items as T[];
    if (Array.isArray(obj.data)) return obj.data as T[];
  }
  return [];
}

/**
 * Muat opsi Supplier / Vendor aktif dari Master Vendor SINAPRA.
 */
export async function loadSinapraVendorOptions(inputValue: string): Promise<SelectOptionItem[]> {
  try {
    const res = await sinapraService.getMasterVendorList({ search: inputValue, is_active: true });
    const list = extractItems<MasterVendor>(res?.data);
    return list.map((v) => ({
      value: v.id.toString(),
      label: `${v.kode} - ${v.nama}`,
    }));
  } catch {
    return [];
  }
}

/**
 * Muat opsi Asal Pengadaan aktif dari Master Asal Pengadaan SINAPRA.
 */
export async function loadSinapraAsalPengadaanOptions(inputValue: string): Promise<SelectOptionItem[]> {
  try {
    const res = await sinapraService.getMasterAsalPengadaanList({
      search: inputValue,
      is_active: true,
    });
    const list = extractItems<MasterAsalPengadaan>(res?.data);
    return list.map((a) => ({
      value: a.id.toString(),
      label: `${a.kode} - ${a.nama}`,
    }));
  } catch {
    return [];
  }
}
