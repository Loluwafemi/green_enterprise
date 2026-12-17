import { lazy, Suspense, type ReactNode } from 'react';
import { Card } from '@/components/ui/Card';
import type { Row, Series } from './chartTypes';

// Charts load on demand so the main bundle stays small
const Bars = lazy(() => import('./Charts').then((m) => ({ default: m.BarChartView })));
const Donut = lazy(() => import('./Charts').then((m) => ({ default: m.DonutView })));
const same = (n: number) => String(n);

function Frame({ title, note, cols, rows, format, children }: { title: string; note?: string; cols: Series[]; rows: Row[]; format: (n: number) => string; children: ReactNode }) {
  return (
    <Card className="space-y-3">
      <h3 className="text-lg">{title}</h3>
      {note && <p className="text-sm text-on-variant">{note}</p>}
      <figure aria-label={title} className="min-w-0">
        <Suspense fallback={<div role="status" aria-label="Loading chart" className="h-60 animate-pulse rounded-xl bg-surface-mid" />}>{children}</Suspense>
        <table className="sr-only"><caption>{title}</caption>
          <thead><tr><th>Name</th>{cols.map((c) => <th key={c.key}>{c.label}</th>)}</tr></thead>
          <tbody>{rows.map((r) => <tr key={r.name}><td>{r.name}</td>{cols.map((c) => <td key={c.key}>{format(Number(r[c.key]))}</td>)}</tr>)}</tbody></table>
      </figure>
    </Card>
  );
}

interface BarCardProps { title: string; note?: string; data: Row[]; series?: Series[]; format?: (n: number) => string; axis?: (n: number) => string; horizontal?: boolean }
export function BarCard({ title, note, data, series, format = same, axis, horizontal }: BarCardProps) {
  const cols = series ?? [{ key: 'value', label: title }];
  return <Frame title={title} note={note} cols={cols} rows={data} format={format}><Bars data={data} series={cols} format={format} axis={axis ?? format} horizontal={horizontal} /></Frame>;
}

export function DonutCard({ title, note, data, format = same }: { title: string; note?: string; data: { name: string; value: number }[]; format?: (n: number) => string }) {
  return <Frame title={title} note={note} cols={[{ key: 'value', label: 'Value' }]} rows={data as Row[]} format={format}><Donut data={data} format={format} /></Frame>;
}
