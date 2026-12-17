import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/services';
import type { FeedCard } from '@/domain/schemas';
import { STATUS_ORDER } from '@/domain/feeds';
import { adRevenue } from '@/domain/pricing';
import { ngn } from '@/lib/money';
import { go, toast } from '@/stores/feedback';
import { useUi } from '@/stores/ui';
import { Tabs } from '@/components/ui/Tabs';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Fields';
import { Modal } from '@/components/ui/Modal';
import { StatTile } from '@/components/ui/StatTile';
import { ViewToggle } from '@/components/ui/ViewToggle';
import { BarCard, DonutCard } from '@/components/charts/ChartCard';
import { ActionMenu, type MenuItem } from '@/components/ui/ActionMenu';
import { FeedCardView } from './FeedCardView';
import { FeedComposer } from './FeedComposer';

const CATS: { id: string; label: string; text: string }[] = [
  { id: 'all', label: 'All', text: 'Every broadcast pushed to platform users. Pinned cards stay on top.' },
  { id: 'marketing', label: 'Marketing', text: 'Promotions and campaigns that highlight listings and platform news.' },
  { id: 'tips', label: 'Tips', text: 'Buyer, tenant and agent insights that help people use the platform well.' },
  { id: 'sponsored', label: 'Sponsored ads', text: 'Paid placements from partners. Review the audience before publishing.' },
  { id: 'general', label: 'General message', text: 'Announcements such as maintenance windows and policy updates.' },
];
const pct = (a: number, b: number) => (b ? `${((a / b) * 100).toFixed(1)}%` : '0%');
const num = (n: number) => n.toLocaleString();

function Metrics({ card }: { card: FeedCard }) {
  const view = useUi((s) => s.metricsView);
  const m = card.metrics;
  const idle = Math.max(0, m.impressions - m.clicks - m.dismissals);
  return (
    <div className="space-y-5">
      <ViewToggle />
      {view === 'cards' ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <StatTile label="Impressions" value={num(m.impressions)} note="Times it was shown" />
          <StatTile label="Clicks" value={num(m.clicks)} note={`Click-through rate ${pct(m.clicks, m.impressions)}`} />
          <StatTile label="Dismissals" value={num(m.dismissals)} note={`Dismissal rate ${pct(m.dismissals, m.impressions)}`} />
          <StatTile label={card.ad ? 'Estimated revenue' : 'Click-through rate'} value={card.ad ? ngn(adRevenue(card)) : pct(m.clicks, m.impressions)} note={card.ad ? `${card.ad.pricing.toUpperCase()} at ${ngn(card.ad.rate)}` : 'Clicks per impression'} />
        </div>
      ) : (
        <div className="space-y-4">
          <BarCard title="Engagement" data={[{ name: 'Impressions', value: m.impressions }, { name: 'Clicks', value: m.clicks }, { name: 'Dismissals', value: m.dismissals }]} format={num} />
          <DonutCard title="What viewers did" data={[{ name: 'Clicked', value: m.clicks }, { name: 'Dismissed', value: m.dismissals }, { name: 'No action', value: idle }]} format={num} />
        </div>
      )}
      {m.impressions === 0 && <p className="text-sm text-on-variant">No data yet. Scheduled broadcasts start collecting once published.</p>}
    </div>
  );
}

export function FeedsPage() {
  const qc = useQueryClient();
  const feeds = useQuery({ queryKey: ['feeds'], queryFn: () => api.feeds.list() });
  const [cat, setCat] = useState('all');
  const [status, setStatus] = useState('any');
  const [composer, setComposer] = useState<{ card: FeedCard | null } | null>(null);
  const [metrics, setMetrics] = useState<FeedCard | null>(null);

  const all = feeds.data ?? [];
  const current = CATS.find((c) => c.id === cat)!;
  const rows = all.filter((f) => cat === 'all' || f.category === cat).filter((f) => status === 'any' || f.status === status)
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || b.createdAt.localeCompare(a.createdAt));

  const run = useMutation({
    mutationFn: (v: { fn: () => Promise<unknown>; msg: string }) => v.fn(),
    onSuccess: (_r, v) => { ['feeds', 'overview', 'audit'].forEach((k) => qc.invalidateQueries({ queryKey: [k] })); toast.success(v.msg); },
  });
  const act = (title: string, message: string, fn: () => Promise<unknown>, done: string, danger = false) => go({ title, message, danger }, () => run.mutate({ fn, msg: done }));

  const items = (c: FeedCard): MenuItem[] => [
    { label: 'Edit', onSelect: () => setComposer({ card: c }) },
    { label: c.pinned ? 'Unpin' : 'Pin to top', onSelect: () => act(c.pinned ? 'Unpin this broadcast?' : 'Pin this broadcast?', `"${c.title}" will ${c.pinned ? 'no longer stay' : 'stay'} at the top of the list.`, () => api.feeds.setPinned(c.id, !c.pinned), c.pinned ? `Unpinned "${c.title}".` : `Pinned "${c.title}".`) },
    ...(c.status === 'paused' ? [{ label: 'Resume', onSelect: () => act('Resume this broadcast?', `"${c.title}" will go back to its audience.`, () => api.feeds.setStatus(c.id, 'active'), `Resumed "${c.title}".`) }]
      : c.status === 'archived' ? [{ label: 'Restore as paused', onSelect: () => act('Restore this broadcast?', `"${c.title}" will return as paused until you resume it.`, () => api.feeds.setStatus(c.id, 'paused'), `Restored "${c.title}".`) }]
      : [{ label: 'Pause', onSelect: () => act('Pause this broadcast?', `"${c.title}" will stop showing to users until you resume it.`, () => api.feeds.setStatus(c.id, 'paused'), `Paused "${c.title}".`) }]),
    ...(c.status !== 'archived' ? [{ label: 'Archive', onSelect: () => act('Archive this broadcast?', `"${c.title}" will be hidden from users and moved to the archive.`, () => api.feeds.setStatus(c.id, 'archived'), `Archived "${c.title}".`) }] : []),
    { label: 'View engagement metrics', onSelect: () => setMetrics(c) },
    { label: 'Delete', danger: true, onSelect: () => act('Delete this broadcast?', `"${c.title}" will be removed for everyone and cannot be restored. Archive it instead if you may need it again.`, () => api.feeds.remove(c.id), `Deleted "${c.title}".`, true) },
  ];

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl"><h1 className="text-4xl lg:text-5xl">Feeds</h1><p className="mt-4 text-on-variant" aria-live="polite">{current.text}</p></div>
        <Button onClick={() => setComposer({ card: null })}>New broadcast</Button>
      </header>
      <Tabs label="Broadcast category" value={cat} onChange={setCat} tabs={CATS.map((c) => ({ id: c.id, label: c.label, count: all.filter((f) => c.id === 'all' || f.category === c.id).length }))} />
      <Select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)} className="max-w-48">
        {['any', 'active', 'scheduled', 'paused', 'archived'].map((s) => <option key={s} value={s}>{s === 'any' ? 'Any status' : s}</option>)}</Select>

      {feeds.isLoading ? <p role="status">Loading broadcasts…</p> : rows.length === 0 ? (
        <p className="rounded-xl bg-surface-low p-8 text-on-variant">No broadcasts here yet. Choose New broadcast to create one.</p>
      ) : (
        <section aria-label="Broadcasts" className="grid gap-6 pt-3 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((c) => <FeedCardView key={c.id} card={c} menu={<ActionMenu label={`Actions for ${c.title}`} items={items(c)} />} />)}
        </section>
      )}

      {composer && <FeedComposer key={composer.card?.id ?? 'new'} open card={composer.card} onClose={() => setComposer(null)} />}

      <Modal open={!!metrics} onClose={() => setMetrics(null)} title={metrics ? `Engagement: ${metrics.title}` : 'Engagement'}>
        {metrics && <Metrics card={metrics} />}
      </Modal>
    </div>
  );
}
