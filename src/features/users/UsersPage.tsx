import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { Search } from 'lucide-react';
import { api } from '@/services';
import type { User } from '@/domain/schemas';
import { Tabs } from '@/components/ui/Tabs';
import { Badge, statusTone } from '@/components/ui/Badge';
import { Input, Select } from '@/components/ui/Fields';
import { UserModal } from './UserModal';

const VIEWS: { id: string; label: string; text: string; test: (u: User) => boolean }[] = [
  { id: 'all', label: 'All users', text: 'Everyone registered on the platform. Select a person to review documents and manage their account.', test: () => true },
  { id: 'client', label: 'Clients', text: 'Buyers and renters. Clients follow agents, save properties and request inspections.', test: (u) => u.role === 'client' },
  { id: 'manager', label: 'Property managers', text: 'Managers can list only on verified, claimed locations.', test: (u) => u.role === 'manager' },
  { id: 'agent', label: 'Real estate agents', text: 'Agents run inspections and are matched to clients through mutual follows.', test: (u) => u.role === 'agent' },
  { id: 'tenant', label: 'Tenants', text: 'Current residents with tenant access.', test: (u) => u.role === 'tenant' },
  { id: 'suspended', label: 'Suspended', text: 'Accounts paused by an admin. Reinstate or ban them from the detail view.', test: (u) => u.status === 'suspended' },
];

export function UsersPage() {
  const { data: users = [], isLoading } = useQuery({ queryKey: ['users'], queryFn: () => api.users.list() });
  const [sp, setSp] = useSearchParams();
  const patch = (k: string, v: string, d: string) => setSp((cur) => { const n = new URLSearchParams(cur); if (v === d) n.delete(k); else n.set(k, v); return n; }, { replace: true });
  const view = VIEWS.some((v) => v.id === sp.get('view')) ? sp.get('view')! : 'all';
  const setView = (v: string) => patch('view', v, 'all');
  const [q, setQ] = useState('');
  const status = sp.get('status') ?? 'any';
  const setStatus = (v: string) => patch('status', v, 'any');
  const [open, setOpen] = useState<string | null>(null);

  const current = VIEWS.find((v) => v.id === view)!;
  const tabs = VIEWS.map((v) => ({ id: v.id, label: v.label, count: users.filter(v.test).length }));
  const rows = useMemo(() => users.filter(current.test).filter((u) => status === 'any' || u.status === status)
    .filter((u) => `${u.name} ${u.email}`.toLowerCase().includes(q.trim().toLowerCase())), [users, current, status, q]);

  return (
    <div className="space-y-8">
      <header className="max-w-2xl"><h1 className="text-4xl lg:text-5xl">Users</h1>
        <p className="mt-4 text-on-variant" aria-live="polite">{current.text}</p></header>
      <Tabs tabs={tabs} value={view} onChange={setView} label="User categories" />
      <div className="flex flex-wrap gap-3">
        <div className="relative min-w-60 flex-1 sm:max-w-sm">
          <Search size={16} aria-hidden className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-on-variant" />
          <Input aria-label="Search users" placeholder="Search by name or email" value={q} onChange={(e) => setQ(e.target.value)} className="pl-11" />
        </div>
        <Select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)} className="max-w-44">
          {['any', 'active', 'pending', 'suspended', 'banned'].map((s) => <option key={s} value={s}>{s === 'any' ? 'Any status' : s}</option>)}
        </Select>
      </div>
      <section className="overflow-x-auto rounded-xl bg-surface-low p-3 lg:p-4" aria-label="User directory">
        {isLoading ? <p role="status" className="p-4">Loading users…</p> : rows.length === 0 ? (
          <p className="p-6 text-on-variant">No users match these filters. Clear the search or choose another tab.</p>
        ) : (
          <table className="w-full min-w-[40rem] border-separate border-spacing-y-1 text-left text-sm">
            <thead><tr className="text-on-variant">{['Name', 'Role', 'Status', 'Followers', 'Joined'].map((h) => <th key={h} scope="col" className="px-4 py-2 font-normal">{h}</th>)}</tr></thead>
            <tbody>{rows.map((u, i) => (
              <tr key={u.id} onClick={() => setOpen(u.id)} className={clsx('cursor-pointer', i % 2 ? 'bg-surface-mid' : 'bg-surface')}>
                <td className="rounded-l-xl px-4 py-3"><button onClick={(e) => { e.stopPropagation(); setOpen(u.id); }} className="text-left font-normal">{u.name}</button>
                  <div className="text-xs text-on-variant">{u.email}</div></td>
                <td className="px-4 py-3 capitalize">{u.role}</td>
                <td className="px-4 py-3"><Badge tone={statusTone(u.status)}>{u.status}</Badge></td>
                <td className="px-4 py-3">{u.followers}</td>
                <td className="rounded-r-xl px-4 py-3">{u.createdAt}</td>
              </tr>))}</tbody>
          </table>
        )}
      </section>
      <UserModal userId={open} onClose={() => setOpen(null)} />
    </div>
  );
}
