import { exportToExcel } from '@/lib/excel';

export async function fetchAllPaginated<T = Record<string, unknown>>(
  fetcher: (params: Record<string, unknown>) => Promise<unknown>,
  baseParams: Record<string, unknown> = {},
  maxPages = 25
): Promise<T[]> {
  const allRows: T[] = [];
  let page = 1;
  let lastPage = 1;

  do {
    const res = (await fetcher({
      ...baseParams,
      page,
      per_page: 100,
      limit: 100,
    })) as {
      data?: T[] | { data?: T[]; meta?: { last_page?: number }; last_page?: number };
      meta?: { last_page?: number };
    };

    const payload = res?.data;
    const rows: T[] = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.data)
        ? payload.data
        : Array.isArray(res)
          ? (res as unknown as T[])
          : [];

    allRows.push(...rows);

    const meta = res?.meta || (!Array.isArray(payload) ? payload?.meta || payload : null);
    lastPage = Number(meta?.last_page || 1);
    page += 1;
  } while (page <= lastPage && page <= maxPages);

  return allRows;
}

export async function exportSippmExcel(
  filenamePrefix: string,
  sheetName: string,
  rows: Record<string, unknown>[]
): Promise<void> {
  const dateTag = new Date().toISOString().slice(0, 10);
  const safeFilePrefix = filenamePrefix.replace(/[\\/?*[\]:]+/g, '-');
  const safeSheetName = sheetName.replace(/[\\/?*[\]:]/g, '-').trim().slice(0, 31) || 'Data';
  await exportToExcel(`${safeFilePrefix}_${dateTag}.xlsx`, [
    {
      name: safeSheetName,
      data: rows,
    },
  ]);
}
