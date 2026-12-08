import { exportToExcel } from '@/lib/excel';

export async function fetchAllPaginated<T = any>(
  fetcher: (params: Record<string, any>) => Promise<any>,
  baseParams: Record<string, any> = {},
  maxPages = 25
): Promise<T[]> {
  const allRows: T[] = [];
  let page = 1;
  let lastPage = 1;

  do {
    const res: any = await fetcher({
      ...baseParams,
      page,
      per_page: 100,
      limit: 100,
    });

    const payload = res?.data;
    const rows: T[] = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.data)
        ? payload.data
        : Array.isArray(res)
          ? res
          : [];

    allRows.push(...rows);

    const meta = res?.meta || payload?.meta || (payload && !Array.isArray(payload) ? payload : null);
    lastPage = Number(meta?.last_page || 1);
    page += 1;
  } while (page <= lastPage && page <= maxPages);

  return allRows;
}

export async function exportSippmExcel(
  filenamePrefix: string,
  sheetName: string,
  rows: Record<string, any>[]
): Promise<void> {
  const dateTag = new Date().toISOString().slice(0, 10);
  await exportToExcel(`${filenamePrefix}_${dateTag}.xlsx`, [
    {
      name: sheetName,
      data: rows,
    },
  ]);
}
