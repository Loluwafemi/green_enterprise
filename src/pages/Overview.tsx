import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowRight, ArrowUp } from 'lucide-react';
import { api } from '@/services';
import { useUi } from '@/stores/ui';
import { Card } from '@/components/ui/Card';
import { buttonClasses } from '@/components/ui/Button';
import { ViewToggle } from '@/components/ui/ViewToggle';
import { BarCard, DonutCard } from '@/components/charts/ChartCard';
import { GateBars } from '@/features/commercial/GateBars';

const Bar = ({ label, value, max }: { label: string; value: number; max: number }) => (
  <div>
    <div className="flex justify-between text-sm"><span>{label}</span><span className="font-normal">{value}</span></div>
    <div role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} className="mt-2 h-2 rounded-full bg-surface-mid">
      <div className="h-2 rounded-full bg-gradient-to-r from-primary to-primary-container" style={{ width: `${max ? (value / max) * 100 : 0}%` }} />
    </div>
  </div>
);
const when = (d: string) => new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function Overview() {
  const view = useUi((s) => s.metricsView);
  const stats = useQuery({ queryKey: ['overview'], queryFn: () => api.overview.stats() });
  const audit = useQuery({ queryKey: ['audit'], queryFn: () => api.audit.list(5) });
  const gates = useQuery({ queryKey: ['commercial', 'gates'], queryFn: () => api.commercial.gates() });
  const data = stats.data;
  if (!data) return <p role="status">Loading overview…</p>;

  const kpis = [
    { label: 'Total users', value: data.users.total, note: Object.entries(data.users.byRole).map(([r, n]) => `${n} ${r}`).join(', '), trend: data.trends.users, to: '/admin/users' },
    { label: 'Verified locations', value: data.locations.claimed, note: `${data.locations.unclaimed} unclaimed`, trend: data.trends.locations, to: '/admin/locations' },
    { label: 'Active listings', value: data.listings.active, note: 'Live on the platform', trend: data.trends.listings, to: '/admin/listings' },
    { label: 'Inspections', value: data.appointments.scheduled, note: `${data.appointments.completed} completed`, trend: data.trends.appointments, to: '/admin/appointments' },
    { label: 'Active campaigns', value: data.feeds.active, note: 'Broadcasting now', trend: data.trends.feeds, to: '/admin/feeds' },
  ];
  const c = data.conversion;
  const topRegion = Math.max(1, ...data.regions.map((r) => r.count));
  const live = gates.data?.phases[gates.data.current - 1];

  return (
    <div className="space-y-12">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="text-4xl lg:text-6xl">Platform at a glance</h1>
          <p className="mt-4 text-on-variant">Live counts across users, locations, listings, inspections and broadcasts.</p>
        </div>
        <ViewToggle />
      </header>

      {view === 'cards' ? (<>
        <section aria-label="Key figures" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {kpis.map((k) => (
            <div key={k.label} className="space-y-3">
              <Card className="space-y-3">
                <p className="text-lg text-on-surface">{k.label}</p>
                <div className="flex flex-wrap items-end gap-3">
                  <p className="font-display text-7xl font-light leading-none tracking-tight">{k.value}</p>
                  <span className={`mb-2 inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs ${k.trend < 0 ? 'bg-[#ffdad6] text-error' : 'bg-[#d3f4fa] text-tertiary-variant'}`}>
                    {k.trend < 0 ? <ArrowDown size={12} aria-hidden /> : <ArrowUp size={12} aria-hidden />}{Math.abs(k.trend)}%
                    <span className="sr-only"> {k.trend < 0 ? 'down' : 'up'} this month</span></span>
                </div>
                <p className="text-sm text-on-variant">{k.note}</p>
              </Card>
              <Link to={k.to} className="ghost-border flex items-center justify-between rounded-xl bg-surface-lowest/60 px-4 py-3 text-sm text-on-surface transition hover:bg-surface-lowest">See report<ArrowRight size={16} aria-hidden /></Link>
            </div>
          ))}
        </section>
        <section aria-label="Breakdowns" className="grid gap-4 lg:grid-cols-2">
          <Card className="space-y-5">
            <h2 className="text-xl">Inspection conversion</h2>
            <Bar label="Requested" value={c.requested} max={c.requested} />
            <Bar label="Confirmed or completed" value={c.confirmed} max={c.requested} />
            <Bar label="Completed" value={c.completed} max={c.requested} />
            <p className="text-sm text-on-variant">{pct(c.completed, c.requested)}% of requests reach a completed inspection.</p>
          </Card>
          <Card className="space-y-5">
            <h2 className="text-xl">Listings by region</h2>
            {data.regions.length ? data.regions.map((r) => <Bar key={r.region} label={r.region} value={r.count} max={topRegion} />) : <p className="text-on-variant">No listings yet.</p>}
          </Card>
        </section>
      </>) : (
        <section aria-label="Graphs" className="grid gap-4 lg:grid-cols-2">
          <BarCard title="Users by role" data={Object.entries(data.users.byRole).map(([name, value]) => ({ name: cap(name), value }))} />
          <DonutCard title="Locations" note="Claimed by a manager versus waiting to be claimed." data={[{ name: 'Claimed', value: data.locations.claimed }, { name: 'Unclaimed', value: data.locations.unclaimed }]} />
          <BarCard title="Inspection conversion" horizontal data={[{ name: 'Requested', value: c.requested }, { name: 'Confirmed or completed', value: c.confirmed }, { name: 'Completed', value: c.completed }]} note={`${pct(c.completed, c.requested)}% of requests reach a completed inspection.`} />
          <BarCard title="Listings by region" data={data.regions.map((r) => ({ name: r.region, value: r.count }))} />
        </section>
      )}

      {live && (
        <section aria-labelledby="phase-h"><Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3"><h2 id="phase-h" className="text-xl">Commercial phase {live.id}: {live.name}</h2>
            <Link to="/admin/commercial" className={buttonClasses('secondary')}>Open Commercial</Link></div>
          <p className="text-sm text-on-variant">{live.unlocks} {live.gates.length ? 'Gates to reach the next phase:' : ''}</p>
          <GateBars phase={live} />
        </Card></section>
      )}

      <section aria-labelledby="audit-h" className="rounded-xl bg-surface-low p-4 lg:p-6">
        <h2 id="audit-h" className="mb-4 text-xl">Recent audit log</h2>
        <ul className="space-y-1">
          {(audit.data ?? []).map((e, i) => (
            <li key={e.id} className={`rounded-xl px-4 py-3 text-sm ${i % 2 ? 'bg-surface-mid' : 'bg-surface'}`}>
              <div className="flex justify-between gap-4"><span className="font-normal">{e.action}</span><span className="text-on-variant">{when(e.at)}</span></div>
              <div className="break-all text-tertiary-variant">{e.targetType} {e.targetId}</div>
              {e.reason && <div className="text-on-variant">{e.reason}</div>}
            </li>))}
        </ul>
      </section>
    </div>
  );
}
