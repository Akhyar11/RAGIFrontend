'use client';

import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, ChevronDown } from 'lucide-react';
import { TableRowSkeleton } from './Skeleton';
import { Select } from './Select';
import type { PaginationMeta } from '@/types/api.types';

export interface ColumnDef<T> {
  key: string;
  label: React.ReactNode;
  align?: 'left' | 'center' | 'right';
  render?: (row: T, index: number) => React.ReactNode;
  headerRender?: () => React.ReactNode;
  sortable?: boolean;
}

interface DataTableProps<T> {
  columns: ColumnDef<T>[];
  data: T[];
  isLoading?: boolean;
  meta?: PaginationMeta;
  onPageChange?: (page: number) => void;
  onLimitChange?: (limit: number) => void;
  limitOptions?: number[];
  emptyMessage?: React.ReactNode;
  rowClassName?: (row: T, index: number) => string;
  renderExpandedRow?: (row: T, index: number) => React.ReactNode;
  defaultExpandedAll?: boolean;
  keyExtractor?: (row: T, index: number) => string | number;
  customHeader?: React.ReactNode;
  /** Aktifkan checkbox pemilihan baris (untuk aksi massal). Diabaikan bila `customHeader` dipakai. */
  selectable?: boolean;
  /** Kunci baris yang sedang terpilih. */
  selectedKeys?: string[];
  /** Callback saat pilihan baris berubah. */
  onSelectionChange?: (keys: string[]) => void;
}

export function DataTable<T extends object>({
  columns,
  data,
  isLoading = false,
  meta,
  onPageChange,
  onLimitChange,
  limitOptions = [10, 15, 25, 50, 100],
  emptyMessage = 'Data tidak ditemukan.',
  rowClassName,
  renderExpandedRow,
  defaultExpandedAll = false,
  keyExtractor,
  customHeader,
  selectable = false,
  selectedKeys = [],
  onSelectionChange,
}: DataTableProps<T>) {
  const [expandedAll, setExpandedAll] = useState(defaultExpandedAll);
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(new Set());

  const rowKey = (row: T, index: number): string => {
    if (keyExtractor) return String(keyExtractor(row, index));
    const id = (row as { id?: number | string }).id;
    return id !== undefined && id !== null ? String(id) : `row-${index}`;
  };

  const isExpanded = (row: T, index: number) =>
    expandedAll || expandedKeys.has(rowKey(row, index));

  const toggleRow = (row: T, index: number) => {
    const key = rowKey(row, index);
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  // Calculate which items are shown
  const from = meta?.from ?? 0;
  const to = meta?.to ?? 0;
  const total = meta?.total ?? 0;
  const expandable = typeof renderExpandedRow === 'function';
  // Kolom checkbox hanya ditampilkan bila header tabel dibuat otomatis (bukan `customHeader`).
  const showSelect = selectable && !customHeader;
  const colCount = columns.length + (expandable ? 1 : 0) + (showSelect ? 1 : 0);

  // ── Pemilihan baris (bulk action) ────────────────────────────────────────
  const selectedSet = new Set(selectedKeys);
  const pageKeys = data.map((row, index) => rowKey(row, index));
  const allSelected = pageKeys.length > 0 && pageKeys.every((key) => selectedSet.has(key));

  const toggleRowSelection = (key: string) => {
    if (!onSelectionChange) return;
    const next = new Set(selectedSet);
    if (next.has(key)) {
      next.delete(key);
    } else {
      next.add(key);
    }
    onSelectionChange(Array.from(next));
  };

  const toggleSelectAll = () => {
    if (!onSelectionChange) return;
    const next = new Set(selectedSet);
    if (allSelected) {
      pageKeys.forEach((key) => next.delete(key));
    } else {
      pageKeys.forEach((key) => next.add(key));
    }
    onSelectionChange(Array.from(next));
  };

  const renderSelectCell = (key: string) => (
    <input
      type="checkbox"
      className="h-4 w-4 rounded border-slate-300 text-[var(--module-primary)] focus:ring-[var(--module-primary)]"
      checked={selectedSet.has(key)}
      onChange={() => toggleRowSelection(key)}
      onClick={(e) => e.stopPropagation()}
      aria-label="Pilih baris"
    />
  );

  return (
    <div className="table-container bg-white shadow-xs">
      <div className="table-wrapper bg-white">
        <table className="table bg-white">
          <thead className="bg-slate-50/90 border-b border-slate-200">
            {customHeader ? (
              customHeader
            ) : (
              <tr className="bg-slate-50/90">
                {showSelect && (
                  <th className="bg-slate-50/90" style={{ width: '36px', padding: '0.5rem' }}>
                    <input
                      type="checkbox"
                      className="h-4 w-4 rounded border-slate-300 text-[var(--module-primary)] focus:ring-[var(--module-primary)]"
                      checked={allSelected}
                      onChange={toggleSelectAll}
                      disabled={data.length === 0}
                      aria-label="Pilih semua baris"
                    />
                  </th>
                )}
                {expandable && (
                  <th className="bg-slate-50/90" style={{ width: '36px', padding: '0.5rem' }}>
                    {data.length > 0 && !isLoading && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm btn-icon"
                        style={{ padding: '2px' }}
                        title={expandedAll ? 'Tutup semua rincian' : 'Buka semua rincian'}
                        onClick={() => {
                          setExpandedAll((v) => !v);
                          setExpandedKeys(new Set());
                        }}
                      >
                        <ChevronDown
                          size={16}
                          style={{
                            transform: expandedAll ? 'rotate(0deg)' : 'rotate(-90deg)',
                            transition: 'transform 0.15s ease-in-out',
                          }}
                        />
                      </button>
                    )}
                  </th>
                )}
                {columns.map((col, index) => (
                  <th key={col.key || index} style={{ textAlign: col.align || 'left' }}>
                    {col.headerRender ? col.headerRender() : col.label}
                  </th>
                ))}
              </tr>
            )}
          </thead>
          <tbody className="bg-white">
            {isLoading ? (
              Array.from({ length: meta?.per_page || 5 }).map((_, i) => (
                <TableRowSkeleton key={i} cols={colCount} />
              ))
            ) : data.length === 0 ? (
              <tr className="bg-white">
                <td colSpan={colCount} className="bg-white" style={{ textAlign: 'center', padding: '3rem 1rem' }}>
                  <div style={{ color: 'var(--text-muted)' }}>{emptyMessage}</div>
                </td>
              </tr>
            ) : (
              data.map((row, rowIndex) => (
                <React.Fragment key={rowKey(row, rowIndex)}>
                  <tr
                    className={`bg-white hover:bg-slate-50 transition-colors ${rowClassName ? rowClassName(row, rowIndex) : ''}`}
                  >
                    {showSelect && (
                      <td style={{ width: '36px', padding: '0.5rem' }}>
                        {renderSelectCell(rowKey(row, rowIndex))}
                      </td>
                    )}
                    {expandable && (
                      <td style={{ width: '36px', padding: '0.5rem' }}>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm btn-icon"
                          style={{ padding: '2px' }}
                          title={isExpanded(row, rowIndex) ? 'Sembunyikan rincian' : 'Tampilkan rincian debet/kredit'}
                          onClick={() => toggleRow(row, rowIndex)}
                        >
                          <ChevronDown
                            size={16}
                            style={{
                              transform: isExpanded(row, rowIndex) ? 'rotate(0deg)' : 'rotate(-90deg)',
                              transition: 'transform 0.15s ease-in-out',
                            }}
                          />
                        </button>
                      </td>
                    )}
                    {columns.map((col, colIndex) => (
                      <td key={col.key || colIndex} style={{ textAlign: col.align || 'left' }}>
                        {col.render ? col.render(row, rowIndex) : (row as any)[col.key]}
                      </td>
                    ))}
                  </tr>
                  {expandable && isExpanded(row, rowIndex) && (
                    <tr className="bg-slate-50/60">
                      <td colSpan={colCount} style={{ padding: '0.75rem 1rem 1rem 2.75rem' }} className="bg-slate-50/60">
                        {renderExpandedRow?.(row, rowIndex)}
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      {meta && (
        <div style={{ 
          padding: '1rem 1.25rem', 
          borderTop: '1px solid var(--border-light)',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1rem',
          backgroundColor: '#ffffff'
        }}>
          {/* Limit / Info */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span>Tampilkan:</span>
              <div style={{ width: '80px' }}>
                <Select 
                  value={(meta.per_page ?? limitOptions[0] ?? 10).toString()}
                  onChange={(val) => onLimitChange?.(Number(val))}
                  options={limitOptions.map((opt) => ({
                    value: String(opt),
                    label: String(opt),
                  }))}
                />
              </div>
            </div>
            
            <span>
              Menampilkan {from} - {to} dari {total} data
            </span>
          </div>

          {/* Page Controls */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <button
              className="btn btn-ghost btn-sm btn-icon"
              disabled={meta.current_page <= 1 || isLoading}
              onClick={() => onPageChange?.(meta.current_page - 1)}
              style={{ padding: '4px' }}
            >
              <ChevronLeft size={16} />
            </button>
            
            <div style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-primary)', padding: '0 0.5rem' }}>
              Halaman {meta.current_page} / {meta.last_page || 1}
            </div>

            <button
              className="btn btn-ghost btn-sm btn-icon"
              disabled={meta.current_page >= meta.last_page || isLoading}
              onClick={() => onPageChange?.(meta.current_page + 1)}
              style={{ padding: '4px' }}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
