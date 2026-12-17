import clsx from 'clsx';
import type { ReactNode } from 'react';

export interface Column<T> { header: string; cell: (row: T) => ReactNode }
interface Props<T> {
  label: string; columns: Column<T>[]; rows: T[]; rowKey: (r: T) => string;
  onOpen: (r: T) => void; openLabel: (r: T) => string; loading?: boolean; empty: string;
}

/** Tonal rows, no dividers. First column is a real button so keyboard users can open a row. */
export function DataTable<T>({ label, columns, rows, rowKey, onOpen, openLabel, loading, empty }: Props<T>) {
  if (loading) return <p role="status" className="p-4">Loading…</p>;
  if (!rows.length) return <p className="p-6 text-on-variant">{empty}</p>;
  return (
    <div className="overflow-x-auto">
      <table aria-label={label} className="w-full min-w-[44rem] border-separate border-spacing-y-1 text-left text-sm">
        <thead><tr className="text-on-variant">{columns.map((c) => <th key={c.header} scope="col" className="px-4 py-2 font-normal">{c.header}</th>)}</tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={rowKey(r)} onClick={() => onOpen(r)} className={clsx('cursor-pointer', i % 2 ? 'bg-surface-mid' : 'bg-surface')}>
              {columns.map((c, j) => (
                <td key={c.header} className={clsx('px-4 py-3', j === 0 && 'rounded-l-xl', j === columns.length - 1 && 'rounded-r-xl')}>
                  {j === 0 ? <button aria-label={openLabel(r)} onClick={(e) => { e.stopPropagation(); onOpen(r); }} className="text-left font-normal">{c.cell(r)}</button> : c.cell(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
