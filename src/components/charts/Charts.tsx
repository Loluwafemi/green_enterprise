import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Row, Series } from './chartTypes';

const PALETTE = ['var(--primary-container)', 'var(--tertiary-container)', 'var(--surface-tint)', 'var(--tertiary-fixed-dim)', 'var(--primary)', '#737785'];
const tick = { fill: 'var(--on-surface-variant)', fontSize: 12 };
const tip = { contentStyle: { background: 'var(--surface-lowest)', border: 'none', borderRadius: 12, boxShadow: '0 8px 24px rgba(0,49,120,0.08)' }, cursor: { fill: 'var(--surface-low)' } };

interface BarProps { data: Row[]; series: Series[]; format: (n: number) => string; axis: (n: number) => string; horizontal?: boolean }
export function BarChartView({ data, series, format, axis, horizontal }: BarProps) {
  return (
    <ResponsiveContainer width="100%" height={horizontal ? Math.max(200, data.length * 52 + 30) : 260}>
      <BarChart data={data} layout={horizontal ? 'vertical' : 'horizontal'} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="var(--surface-mid)" vertical={!!horizontal} horizontal={!horizontal} />
        {horizontal ? (<>
          <XAxis type="number" tick={tick} tickFormatter={axis} axisLine={false} tickLine={false} />
          <YAxis type="category" dataKey="name" tick={tick} width={120} axisLine={false} tickLine={false} />
        </>) : (<>
          <XAxis dataKey="name" tick={tick} axisLine={false} tickLine={false} />
          <YAxis tick={tick} tickFormatter={axis} width={56} axisLine={false} tickLine={false} />
        </>)}
        <Tooltip {...tip} formatter={(v: unknown) => format(Number(v))} />
        {series.length > 1 && <Legend />}
        {series.map((s, i) => <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color ?? PALETTE[i % PALETTE.length]} radius={horizontal ? [0, 8, 8, 0] : [8, 8, 0, 0]} maxBarSize={44} />)}
      </BarChart>
    </ResponsiveContainer>
  );
}

export function DonutView({ data, format }: { data: { name: string; value: number }[]; format: (n: number) => string }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="name" innerRadius={58} outerRadius={90} paddingAngle={2} stroke="none">
          {data.map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}
        </Pie>
        <Tooltip {...tip} formatter={(v: unknown) => format(Number(v))} />
        <Legend />
      </PieChart>
    </ResponsiveContainer>
  );
}
