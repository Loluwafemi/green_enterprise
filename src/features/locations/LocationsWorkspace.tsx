import { useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { Search } from 'lucide-react';
import { api } from '@/services';
import { go, toast } from '@/stores/feedback';
import type { Location } from '@/domain/schemas';
import { matchesPrefix, parseLocationId } from '@/domain/locationId';
import { Tabs } from '@/components/ui/Tabs';
import { Badge, statusTone } from '@/components/ui/Badge';
import { Button, buttonClasses } from '@/components/ui/Button';
import { Input, Select, Textarea } from '@/components/ui/Fields';
import { LocationMap } from './LocationMap';

const VIEWS: { id: string; label: string; text: string }[] = [
  { id: 'all', label: 'All', text: 'Every registered location. Hover or select a row to find it on the map.' },
  { id: 'claimed', label: 'Claimed', text: 'Linked to a verified Property Manager. Listings can be created here.' },
  { id: 'unclaimed', label: 'Unclaimed', text: 'Registered and verified, waiting for a manager to claim them.' },
  { id: 'blocked', label: 'Blocked', text: 'Temporarily restricted. No new listings until the block is lifted.' },
  { id: 'banned', label: 'Banned', text: 'Permanently prohibited from the platform.' },
  { id: 'unmarked', label: 'Unmarked', text: 'Captured in the field but not classified yet.' },
];
const LEVELS = [['country', 'Country'], ['state', 'State'], ['town', 'Town or city'], ['regional', 'Regional area']] as const;
const EDITABLE: Location['status'][] = ['unclaimed', 'unmarked', 'blocked', 'banned'];

export function LocationsWorkspace() {
  const qc = useQueryClient();
  const initial = (useLocation().state as { focus?: string } | null)?.focus ?? null;
  const locs = useQuery({ queryKey: ['locations'], queryFn: () => api.locations.list() });
  const users = useQuery({ queryKey: ['users'], queryFn: () => api.users.list() });
  const all = locs.data ?? [];

  const [tab, setTab] = useState('all');
  const [q, setQ] = useState('');
  const [sp, setSp] = useSearchParams();
  const parts = (sp.get('prefix') ?? '').split(':').filter(Boolean);
  const f: Record<string, string> = Object.fromEntries(LEVELS.map(([k], i) => [k, parts[i] ?? '']));
  const [selected, setSelected] = useState<string | null>(initial);
  const [focus, setFocus] = useState<string | null>(initial);
  const [next, setNext] = useState<Location['status']>('blocked');
  const [reason, setReason] = useState('');

  const parsed = useMemo(() => all.flatMap((l) => { const p = parseLocationId(l.compositeId); return p.ok ? [p.parts] : []; }), [all]);
  const options = (i: number) => {
    const above = LEVELS.slice(0, i).map(([k]) => k);
    return [...new Set(parsed.filter((p) => above.every((k) => p[k] === f[k])).map((p) => p[LEVELS[i][0]]))].sort();
  };
  const prefix = LEVELS.map(([k]) => f[k]).filter(Boolean).join(':');
  const setLevel = (i: number, v: string) => { const next = [...parts.slice(0, i), ...(v ? [v] : [])]; setSp(next.length ? { prefix: next.join(':') } : {}, { replace: true }); };

  const rows = useMemo(() => all.filter((l) => tab === 'all' || l.status === tab).filter((l) => !prefix || matchesPrefix(l.compositeId, prefix))
    .filter((l) => l.compositeId.toLowerCase().includes(q.trim().toLowerCase())), [all, tab, prefix, q]);
  const current = VIEWS.find((v) => v.id === tab)!;
  const sel = all.find((l) => l.compositeId === selected) ?? null;
  const owner = (id: string | null) => (id ? users.data?.find((u) => u.id === id)?.name ?? id : 'Nobody');

  const save = useMutation({
    mutationFn: () => api.locations.setStatus(sel!.compositeId, next, reason.trim() || undefined),
    onSuccess: (l) => { ['locations', 'overview', 'audit'].forEach((k) => qc.invalidateQueries({ queryKey: [k] })); setReason(''); toast.success(`${l.compositeId} is now ${l.status}.`); },
  });
  const needsReason = next === 'blocked' || next === 'banned';
  const pick = (id: string) => { setSelected(id); setFocus(id); };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl"><h1 className="text-4xl lg:text-5xl">Locations</h1>
          <p className="mt-4 text-on-variant" aria-live="polite">{current.text}</p></div>
        <div className="flex gap-3"><Link to="/admin/locations/import" className={buttonClasses('secondary')}>Bulk import</Link><Link to="/admin/locations/new" className={buttonClasses('primary')}>Add location</Link></div>
      </header>
      <Tabs label="Location status" value={tab} onChange={setTab} tabs={VIEWS.map((v) => ({ id: v.id, label: v.label, count: v.id === 'all' ? all.length : all.filter((l) => l.status === v.id).length }))} />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div className="order-2 space-y-4 lg:order-1">
          <div className="space-y-3 rounded-xl bg-surface-low p-4">
            <div className="relative"><Search size={16} aria-hidden className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-on-variant" />
              <Input aria-label="Search composite IDs" placeholder="Search composite IDs" value={q} onChange={(e) => setQ(e.target.value)} className="pl-11" /></div>
            <div className="grid grid-cols-2 gap-3">
              {LEVELS.map(([k, label], i) => (
                <Select key={k} aria-label={label} value={f[k]} disabled={i > 0 && !f[LEVELS[i - 1][0]]} onChange={(e) => setLevel(i, e.target.value)}>
                  <option value="">{label}: any</option>{options(i).map((o) => <option key={o}>{o}</option>)}
                </Select>))}
            </div>
          </div>

          {sel && (
            <div className="space-y-4 rounded-xl bg-surface-lowest p-5 shadow-soft" aria-label="Selected location">
              <div className="flex flex-wrap items-center gap-2"><Badge tone={statusTone(sel.status)}>{sel.status}</Badge><span className="text-sm text-on-variant">Claimed by {owner(sel.claimedBy)}</span></div>
              <p className="break-all font-normal text-tertiary-variant">{sel.compositeId}</p>
              <dl className="grid grid-cols-5 gap-2 text-center text-xs">
                {sel.compositeId.split(':').map((part, i) => (
                  <div key={i} className="rounded-xl bg-surface-lowest p-2"><dd className="break-all font-normal">{part}</dd><dt className="mt-1 text-on-variant">{['Country', 'State', 'Town', 'Region', 'Geo'][i]}</dt></div>))}
              </dl>
              <p className="text-sm text-on-variant">{sel.lat}, {sel.lng}</p>
              <div className="flex flex-wrap gap-3">
                <Select aria-label="New status" value={next} onChange={(e) => setNext(e.target.value as Location['status'])} className="max-w-44">{EDITABLE.map((s) => <option key={s}>{s}</option>)}</Select>
                <Button variant="secondary" disabled={save.isPending || (needsReason && reason.trim().length < 5) || next === sel.status} onClick={() => go({ title: `Mark as ${next}?`, message: `${sel.compositeId} will be marked ${next}.${needsReason ? ` Reason: ${reason.trim()}` : ''}`, danger: needsReason }, () => save.mutate())}>Change status</Button>
              </div>
              {needsReason && <Textarea aria-label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason, at least 5 characters. Saved to the audit log." />}
              {save.error && <p role="alert" className="text-sm text-error">{(save.error as Error).message}</p>}
            </div>
          )}

          <section aria-label="Location directory" className="rounded-xl bg-surface-low p-3">
            {locs.isLoading ? <p role="status" className="p-4">Loading locations…</p> : rows.length === 0 ? <p className="p-4 text-on-variant">No locations match these filters.</p> : (
              <ul className="max-h-[32rem] space-y-1 overflow-y-auto">
                {rows.map((l, i) => (
                  <li key={l.compositeId}>
                    <button onMouseEnter={() => setFocus(l.compositeId)} onFocus={() => setFocus(l.compositeId)} onClick={() => pick(l.compositeId)} aria-pressed={selected === l.compositeId}
                      className={clsx('flex w-full flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-3 text-left', selected === l.compositeId ? 'bg-surface-highest' : i % 2 ? 'bg-surface-mid' : 'bg-surface')}>
                      <span className="min-w-0"><span className="block break-all text-sm font-normal text-tertiary-variant">{l.compositeId}</span><span className="text-xs text-on-variant">{l.lat}, {l.lng}</span></span>
                      <Badge tone={statusTone(l.status)}>{l.status}</Badge>
                    </button>
                  </li>))}
              </ul>)}
          </section>
        </div>

        <div className="order-1 h-80 lg:sticky lg:top-24 lg:order-2 lg:h-[calc(100vh-8rem)]">
          <LocationMap locations={rows} activeId={focus} onSelect={pick} />
        </div>
      </div>
    </div>
  );
}
