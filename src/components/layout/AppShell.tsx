import { useEffect, useMemo, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { Building2, CalendarCheck, ChevronDown, ChevronRight, Coins, Folder, FolderOpen, LayoutDashboard, MapPin, Megaphone, Menu, PanelLeftClose, PanelLeftOpen, Plus, Search, ShieldCheck, Users, X, type LucideIcon } from 'lucide-react';
import { api } from '@/services';
import { parseLocationId } from '@/domain/locationId';
import { useAdminSession } from '@/app/guards/AdminGuard';
import { useUi } from '@/stores/ui';

const NAV: { to: string; label: string; icon: LucideIcon; end?: boolean }[] = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: 'Users', icon: Users },
  { to: '/admin/listings', label: 'Listings', icon: Building2 },
  { to: '/admin/locations', label: 'Locations', icon: MapPin },
  { to: '/admin/appointments', label: 'Appointments', icon: CalendarCheck },
  { to: '/admin/feeds', label: 'Feeds', icon: Megaphone },
  { to: '/admin/commercial', label: 'Commercial', icon: Coins },
];

function useActive() {
  const loc = useLocation();
  return (to: string, end?: boolean) => {
    const [path, search] = to.split('?');
    const onPath = end ? loc.pathname === path : loc.pathname === path || loc.pathname.startsWith(path + '/');
    return onPath && (search ? loc.search === `?${search}` : true);
  };
}

/** Dark floating rail with icon links, like the reference. */
function Rail({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  const active = useActive();
  return (
    <div className="flex h-full w-[4.5rem] flex-col gap-3">
      <nav aria-label="Modules" className="flex flex-1 flex-col items-center gap-2 rounded-xl bg-gradient-to-b from-rail-hi to-rail p-3 shadow-soft">
        <span className="mb-3 mt-1 grid h-10 w-10 place-items-center rounded-full bg-gradient-to-br from-primary to-primary-container text-white"><ShieldCheck size={20} aria-hidden /></span>
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <Link key={to} to={to} aria-label={label} title={label} aria-current={active(to, end) ? 'page' : undefined}
            className={clsx('grid h-11 w-11 place-items-center rounded-xl transition', active(to, end) ? 'bg-white/15 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]' : 'text-white/55 hover:text-white')}>
            <Icon size={20} aria-hidden />
          </Link>))}
      </nav>
      <div className="rounded-xl bg-gradient-to-b from-rail-hi to-rail p-3 shadow-soft">
        <button onClick={onToggle} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!collapsed} className="grid h-11 w-11 place-items-center rounded-xl text-white/70 hover:text-white">
          {collapsed ? <PanelLeftOpen size={20} aria-hidden /> : <PanelLeftClose size={20} aria-hidden />}
        </button>
      </div>
    </div>
  );
}

function Item({ to, label, icon: Icon, count, end, onNavigate }: { to: string; label: string; icon: LucideIcon; count?: number | string; end?: boolean; onNavigate?: () => void }) {
  const on = useActive()(to, end);
  return (
    <Link to={to} onClick={onNavigate} aria-current={on ? 'page' : undefined}
      className={clsx('flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm transition', on ? 'bg-white/80 text-on-surface shadow-raised backdrop-blur' : 'text-on-variant hover:bg-white/50')}>
      <Icon size={18} aria-hidden /><span className="flex-1">{label}</span>
      {count !== undefined && <span className="rounded-full bg-surface-highest/70 px-2 py-0.5 text-xs text-on-variant">{count}</span>}
    </Link>
  );
}

const Label = ({ children }: { children: string }) => <p className="mb-2 mt-6 px-2 text-xs text-on-variant">{children}</p>;

interface TreeNode { key: string; label: string; count: number; kids: TreeNode[] }
function buildTree(ids: string[]): TreeNode[] {
  const root: TreeNode[] = [];
  ids.forEach((id) => {
    const p = parseLocationId(id); if (!p.ok) return;
    const path = [p.parts.country, p.parts.state, p.parts.town];
    let level = root;
    path.forEach((seg, i) => {
      const key = path.slice(0, i + 1).join(':');
      let n = level.find((x) => x.key === key);
      if (!n) { n = { key, label: seg, count: 0, kids: [] }; level.push(n); }
      n.count += 1; level = n.kids;
    });
  });
  return root;
}
function filterTree(nodes: TreeNode[], q: string): TreeNode[] {
  if (!q) return nodes;
  return nodes.flatMap((n) => { const kids = filterTree(n.kids, q); return n.key.toLowerCase().includes(q) || kids.length ? [{ ...n, kids: n.key.toLowerCase().includes(q) ? n.kids : kids }] : []; });
}

function Branch({ nodes, depth, closed, toggle, onNavigate }: { nodes: TreeNode[]; depth: number; closed: Set<string>; toggle: (k: string) => void; onNavigate?: () => void }) {
  const loc = useLocation();
  return (
    <ul className="space-y-0.5">
      {nodes.map((n) => {
        const on = loc.pathname === '/admin/locations' && loc.search === `?prefix=${encodeURIComponent(n.key)}`;
        const open = !closed.has(n.key);
        return (
          <li key={n.key}>
            <div className={clsx('flex items-center gap-1 rounded-xl pr-3 text-sm', on ? 'bg-white/80 shadow-raised' : 'hover:bg-white/50')} style={{ paddingLeft: depth * 14 + 4 }}>
              {n.kids.length ? <button onClick={() => toggle(n.key)} aria-label={`${open ? 'Collapse' : 'Expand'} ${n.label}`} aria-expanded={open} className="rounded-full p-1 text-on-variant">{open ? <ChevronDown size={14} aria-hidden /> : <ChevronRight size={14} aria-hidden />}</button> : <span className="w-6" />}
              <Link to={`/admin/locations?prefix=${encodeURIComponent(n.key)}`} onClick={onNavigate} className="flex flex-1 items-center gap-2 py-2">
                {open && n.kids.length ? <FolderOpen size={16} aria-hidden className="text-on-variant" /> : <Folder size={16} aria-hidden className="text-on-variant" />}
                <span className="flex-1 truncate">{n.label}</span>
              </Link>
              <span className="rounded-full bg-surface-highest/70 px-2 py-0.5 text-xs text-on-variant">{n.count}</span>
            </div>
            {open && n.kids.length > 0 && <Branch nodes={n.kids} depth={depth + 1} closed={closed} toggle={toggle} onNavigate={onNavigate} />}
          </li>);
      })}
    </ul>
  );
}

function Panel({ onNavigate }: { onNavigate?: () => void }) {
  const me = useAdminSession();
  const users = useQuery({ queryKey: ['users'], queryFn: () => api.users.list() });
  const listings = useQuery({ queryKey: ['listings'], queryFn: () => api.listings.list() });
  const locations = useQuery({ queryKey: ['locations'], queryFn: () => api.locations.list() });
  const appts = useQuery({ queryKey: ['appointments'], queryFn: () => api.appointments.list() });
  const feeds = useQuery({ queryKey: ['feeds'], queryFn: () => api.feeds.list() });
  const gates = useQuery({ queryKey: ['commercial', 'gates'], queryFn: () => api.commercial.gates() });
  const [q, setQ] = useState('');
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const n = (xs: unknown[] | undefined) => xs?.length;
  const c = (xs: { status: string }[] | undefined, s: string) => xs?.filter((x) => x.status === s).length;
  const tree = useMemo(() => filterTree(buildTree((locations.data ?? []).map((l) => l.compositeId)), q.trim().toLowerCase()), [locations.data, q]);
  const counts: Record<string, number | string | undefined> = { '/admin/users': n(users.data), '/admin/listings': n(listings.data), '/admin/locations': n(locations.data), '/admin/appointments': n(appts.data), '/admin/feeds': n(feeds.data), '/admin/commercial': gates.data ? `P${gates.data.current}` : undefined };

  return (
    <div className="flex h-full w-full flex-col overflow-y-auto rounded-xl bg-gradient-to-b from-white/70 to-surface-low p-4 shadow-soft">
      <div className="flex items-center gap-3 px-1 pb-2 pt-1">
        <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-gradient-to-br from-primary to-primary-container font-display text-lg font-light text-white shadow-raised">{me.name.split(' ').map((p) => p[0]).join('')}</span>
        <div className="min-w-0"><p className="flex items-center gap-1 text-sm">{me.name}<ChevronDown size={14} aria-hidden className="text-on-variant" /></p><p className="truncate text-xs text-on-variant">{me.email}</p></div>
      </div>

      <Label>Workspace</Label>
      <nav aria-label="Workspace" className="space-y-1">{NAV.map((i) => <Item key={i.to} {...i} count={counts[i.to]} onNavigate={onNavigate} />)}</nav>

      <Label>Needs attention</Label>
      <nav aria-label="Needs attention" className="space-y-1">
        <Item to="/admin/listings?view=pending" label="Listings to verify" icon={Building2} count={c(listings.data, 'pending')} onNavigate={onNavigate} />
        <Item to="/admin/listings?view=flagged" label="Flagged listings" icon={Building2} count={c(listings.data, 'flagged')} onNavigate={onNavigate} />
        <Item to="/admin/appointments?view=pending" label="Awaiting an agent" icon={CalendarCheck} count={c(appts.data, 'pending')} onNavigate={onNavigate} />
        <Item to="/admin/users?status=pending" label="Accounts to approve" icon={Users} count={c(users.data, 'pending')} onNavigate={onNavigate} />
      </nav>

      <div className="mb-2 mt-6 flex items-center justify-between px-2"><p className="text-xs text-on-variant">Location registry</p>
        <Link to="/admin/locations/new" onClick={onNavigate} aria-label="Add location" className="rounded-full p-1 text-on-variant hover:bg-white/60"><Plus size={16} aria-hidden /></Link></div>
      <div className="relative mb-2"><Search size={16} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-on-variant" />
        <input aria-label="Search the location tree" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} className="w-full rounded-xl bg-surface-low py-2.5 pl-9 pr-3 text-sm shadow-inset placeholder:text-on-variant focus:outline-none focus:shadow-[inset_0_-2px_0_0_var(--surface-tint),inset_0_2px_6px_rgba(25,40,70,0.10)]" /></div>
      <div className="rounded-xl bg-white/50 p-2">
        {tree.length ? <Branch nodes={tree} depth={0} closed={closed} toggle={(k) => setClosed((cur) => { const s = new Set(cur); s.has(k) ? s.delete(k) : s.add(k); return s; })} onNavigate={onNavigate} />
          : <p className="p-3 text-sm text-on-variant">{q ? 'Nothing matches.' : 'No locations yet.'}</p>}
      </div>
    </div>
  );
}

export function AppShell() {
  const { collapsed, drawerOpen, toggleCollapsed, setDrawer } = useUi();

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setDrawer(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [drawerOpen, setDrawer]);

  return (
    <div className="min-h-screen lg:flex lg:gap-3 lg:p-4">
      <aside className="sticky top-4 hidden h-[calc(100vh-2rem)] shrink-0 gap-3 lg:flex">
        <Rail collapsed={collapsed} onToggle={toggleCollapsed} />
        {!collapsed && <div className="w-72"><Panel /></div>}
      </aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-[rgba(25,28,30,0.35)] backdrop-blur-[2px]" onClick={() => setDrawer(false)} aria-hidden />
          <aside className="anim-drawer-in relative h-full w-[min(20rem,88vw)] bg-surface p-3" role="dialog" aria-modal="true" aria-label="Navigation">
            <button onClick={() => setDrawer(false)} aria-label="Close navigation" className="absolute right-5 top-5 z-10 rounded-full p-2"><X size={20} /></button>
            <Panel onNavigate={() => setDrawer(false)} />
          </aside>
        </div>
      )}

      <div className="min-w-0 flex-1 bg-surface lg:rounded-xl lg:shadow-soft">
        <header className="flex items-center gap-3 px-4 py-3 lg:hidden">
          <button onClick={() => setDrawer(true)} aria-label="Open navigation" className="rounded-full p-2"><Menu size={22} /></button>
          <span className="font-display text-lg font-light">Zeefinity Admin</span>
        </header>
        <main className="px-4 py-6 lg:px-12 lg:py-12"><Outlet /></main>
      </div>
    </div>
  );
}
