import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/services';
import type { Listing } from '@/domain/schemas';
import { Tabs } from '@/components/ui/Tabs';
import { Badge, statusTone } from '@/components/ui/Badge';
import { DataTable } from '@/components/ui/DataTable';
import { ListingModal, money } from './ListingModal';

const VIEWS: { id: string; label: string; text: string; test: (l: Listing) => boolean }[] = [
  { id: 'all', label: 'All listings', text: 'Every listing on the platform. Select one to inspect media and location compliance.', test: () => true },
  { id: 'pending', label: 'Pending verification', text: 'New listings waiting for a compliance check against the location registry.', test: (l) => l.status === 'pending' },
  { id: 'active', label: 'Active', text: 'Verified listings that are live for clients.', test: (l) => l.status === 'active' },
  { id: 'promoted', label: 'Promoted', text: 'Featured listings, ordered by priority placement.', test: (l) => l.featured },
  { id: 'flagged', label: 'Flagged', text: 'Listings reported or flagged by an admin. Clear the flag, archive or reject.', test: (l) => l.status === 'flagged' },
  { id: 'archived', label: 'Archived', text: 'Archived and rejected listings. They are hidden from clients.', test: (l) => l.status === 'archived' || l.status === 'rejected' },
];

export function ListingsPage() {
  const listings = useQuery({ queryKey: ['listings'], queryFn: () => api.listings.list() });
  const users = useQuery({ queryKey: ['users'], queryFn: () => api.users.list() });
  const [sp, setSp] = useSearchParams();
  const patch = (k: string, v: string, d: string) => setSp((cur) => { const n = new URLSearchParams(cur); if (v === d) n.delete(k); else n.set(k, v); return n; }, { replace: true });
  const view = VIEWS.some((v) => v.id === sp.get('view')) ? sp.get('view')! : 'all';
  const setView = (v: string) => patch('view', v, 'all');
  const [openId, setOpenId] = useState<string | null>(null);
  const all = listings.data ?? [];
  const current = VIEWS.find((v) => v.id === view)!;
  const rows = all.filter(current.test).sort((a, b) => (view === 'promoted' ? a.priority - b.priority : 0));
  const name = (id: string) => users.data?.find((u) => u.id === id)?.name ?? id;

  return (
    <div className="space-y-8">
      <header className="max-w-2xl"><h1 className="text-4xl lg:text-5xl">Listings</h1>
        <p className="mt-4 text-on-variant" aria-live="polite">{current.text}</p></header>
      <Tabs label="Listing status" value={view} onChange={setView} tabs={VIEWS.map((v) => ({ id: v.id, label: v.label, count: all.filter(v.test).length }))} />
      <section className="rounded-xl bg-surface-low p-3 lg:p-4" aria-label="Listing directory">
        <DataTable label="Listings" loading={listings.isLoading} rows={rows} rowKey={(l) => l.id} onOpen={(l) => setOpenId(l.id)}
          openLabel={(l) => `Open ${l.title}`} empty="No listings in this view."
          columns={[
            { header: 'Listing', cell: (l) => <span>{l.title}<span className="block break-all text-xs font-normal text-on-variant">{l.locationCompositeId}</span></span> },
            { header: 'Author', cell: (l) => name(l.authorId) },
            { header: 'Price', cell: (l) => money(l.price) },
            { header: 'Status', cell: (l) => <span className="flex flex-wrap gap-1"><Badge tone={statusTone(l.status)}>{l.status}</Badge>{l.featured && <Badge tone="info">Featured {l.priority}</Badge>}{!l.visible && <Badge tone="warn">Hidden</Badge>}</span> },
          ]} />
      </section>
      <ListingModal key={openId ?? 'none'} listing={all.find((l) => l.id === openId) ?? null} onClose={() => setOpenId(null)} />
    </div>
  );
}
