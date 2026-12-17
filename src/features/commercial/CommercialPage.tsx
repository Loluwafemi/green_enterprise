import { useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/services';
import type { PhaseStatus, PlanRow, RevenueMix, Wallet } from '@/services/contracts';
import { FX_REFERENCE_NGN_PER_USD, PRICING } from '@/domain/pricing';
import { ngn, ngnCompact } from '@/lib/money';
import { go, toast, type ConfirmOpts } from '@/stores/feedback';
import { useUi } from '@/stores/ui';
import { Tabs } from '@/components/ui/Tabs';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Select, Textarea } from '@/components/ui/Fields';
import { StatTile } from '@/components/ui/StatTile';
import { ViewToggle } from '@/components/ui/ViewToggle';
import { BarCard, DonutCard } from '@/components/charts/ChartCard';
import { GateBars } from './GateBars';

const TABS = [
  { id: 'gates', label: 'Phase gates', text: 'The four-phase rollout. A phase unlocks the next set of paid features only when its gate metrics are met.' },
  { id: 'wallets', label: 'Wallets and boosts', text: 'Marketing credit wallets for property managers. Credits pay for promoted listings.' },
  { id: 'plans', label: 'Plans', text: 'Free, Verified Pro and Enterprise plans. Downgrades never delete data or location IDs.' },
  { id: 'revenue', label: 'Revenue', text: 'Estimated revenue across the four pillars, plus the price list used for every figure.' },
];
type Act = (opts: ConfirmOpts, fn: () => Promise<unknown>, done: string) => void;
type Tile = { label: string; value: string | number; note?: string };

function MetricsBlock({ tiles, charts }: { tiles: Tile[]; charts: ReactNode }) {
  const view = useUi((s) => s.metricsView);
  return view === 'cards'
    ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{tiles.map((t) => <StatTile key={t.label} {...t} />)}</div>
    : <div className="grid gap-4 lg:grid-cols-2">{charts}</div>;
}
const Locked = ({ phase, need }: { phase: number; need: number }) => phase < need ? (
  <p role="status" className="rounded-xl bg-[#ffefc7] p-4 text-sm text-[#6b4e00]">This feature starts in Phase {need}. You are in Phase {phase}, so changes here are disabled.</p>) : null;

function Gates({ data, act }: { data: { current: number; phases: PhaseStatus[] }; act: Act }) {
  const [show, setShow] = useState(false);
  const [reason, setReason] = useState('');
  const state = (id: number) => (id < data.current ? ['Done', 'neutral'] : id === data.current ? ['Live now', 'ok'] : id === data.current + 1 ? ['Next', 'info'] : ['Locked', 'neutral']) as [string, 'neutral' | 'ok' | 'info'];
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {data.phases.map((p) => {
        const [label, tone] = state(p.id);
        return (
          <Card key={p.id} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-xl">Phase {p.id}: {p.name}</h3><Badge tone={tone}>{label}</Badge></div>
            <p className="text-sm text-on-variant">{p.months}. {p.unlocks}</p>
            <GateBars phase={p} />
            {p.id === data.current && p.id < 4 && (show ? (
              <div className="space-y-3">
                {!p.allMet && <Textarea aria-label="Override reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Gates are not met. Explain why you are advancing anyway (5+ characters). Saved to the audit log." />}
                <div className="flex gap-3">
                  <Button disabled={!p.allMet && reason.trim().length < 5}
                    onClick={() => act({ title: `Move to Phase ${p.id + 1}?`, message: p.allMet ? `All gates are met. This unlocks: ${data.phases[p.id].unlocks}` : `Gates are not met. You are overriding them: "${reason.trim()}". This unlocks: ${data.phases[p.id].unlocks}`, danger: !p.allMet },
                      () => api.commercial.advancePhase(p.allMet ? undefined : { reason }), `Moved to Phase ${p.id + 1}.`)}>Confirm move to Phase {p.id + 1}</Button>
                  <Button variant="ghost" onClick={() => setShow(false)}>Cancel</Button>
                </div>
              </div>
            ) : <Button variant={p.allMet ? 'primary' : 'secondary'} onClick={() => setShow(true)}>{p.allMet ? `Advance to Phase ${p.id + 1}` : 'Advance with override'}</Button>)}
          </Card>);
      })}
    </div>
  );
}

function WalletRow({ w, phase, act }: { w: Wallet; phase: number; act: Act }) {
  const [i, setI] = useState(1);
  const b = PRICING.topUpBundles[i];
  return (
    <tr className="bg-surface">
      <td className="rounded-l-xl px-4 py-3 font-normal">{w.user.name}</td>
      <td className="px-4 py-3">{ngn(w.balance)}</td><td className="px-4 py-3">{ngn(w.spent)}</td><td className="px-4 py-3">{w.topUps}</td>
      <td className="px-4 py-3">{w.launchGranted ? <Badge tone="ok">Granted</Badge> : <Badge tone="warn">Not yet</Badge>}</td>
      <td className="rounded-r-xl px-4 py-3"><div className="flex flex-wrap gap-2">
        {!w.launchGranted && <Button variant="secondary" disabled={phase < 2} onClick={() => act({ title: 'Grant launch credit?', message: `${w.user.name} will receive ${ngn(PRICING.launchCredit)} in marketing credits. This can only be done once.` }, () => api.commercial.grantLaunchCredit(w.user.id), `Granted ${ngn(PRICING.launchCredit)} to ${w.user.name}.`)}>Grant {ngn(PRICING.launchCredit)}</Button>}
        <Select aria-label={`Top-up bundle for ${w.user.name}`} value={i} onChange={(e) => setI(Number(e.target.value))} className="max-w-52">{PRICING.topUpBundles.map((x, k) => <option key={k} value={k}>Pay {ngn(x.pay)}, get {ngn(x.get)}</option>)}</Select>
        <Button variant="secondary" disabled={phase < 2} onClick={() => act({ title: 'Record this top-up?', message: `${w.user.name} paid ${ngn(b.pay)} and will receive ${ngn(b.get)} in credits.` }, () => api.commercial.topUp(w.user.id, i), `Top-up recorded for ${w.user.name}.`)}>Record top-up</Button></div></td>
    </tr>
  );
}

function Plans({ rows, phase, act }: { rows: PlanRow[]; phase: number; act: Act }) {
  return (
    <div className="space-y-4">
      <Locked phase={phase} need={3} />
      <div className="overflow-x-auto rounded-xl bg-surface-low p-3">
        <table aria-label="Plans" className="w-full min-w-[40rem] border-separate border-spacing-y-1 text-left text-sm">
          <thead><tr className="text-on-variant">{['Name', 'Role', 'Plan', 'Location claims', 'Action'].map((h) => <th key={h} scope="col" className="px-4 py-2 font-normal">{h}</th>)}</tr></thead>
          <tbody>{rows.map((r) => {
            const up = r.user.role === 'agent' ? 'pro' : 'enterprise';
            const upName = up === 'pro' ? 'Verified Pro' : 'Enterprise';
            return (
              <tr key={r.user.id} className="bg-surface">
                <td className="rounded-l-xl px-4 py-3 font-normal">{r.user.name}</td><td className="px-4 py-3 capitalize">{r.user.role}</td>
                <td className="px-4 py-3"><Badge tone={r.user.plan === 'free' ? 'neutral' : 'info'}>{r.user.plan === 'pro' ? 'Verified Pro' : r.user.plan}</Badge></td>
                <td className="px-4 py-3">{r.user.role !== 'manager' ? 'n/a' : r.claimLimit ? `${r.claims} of ${r.claimLimit}` : `${r.claims}, unlimited`}</td>
                <td className="rounded-r-xl px-4 py-3">{r.user.plan === 'free'
                  ? <Button variant="secondary" disabled={phase < 3} onClick={() => act({ title: `Upgrade to ${upName}?`, message: `${r.user.name} will move to the ${upName} plan.` }, () => api.commercial.setPlan(r.user.id, up), `${r.user.name} upgraded to ${upName}.`)}>Upgrade to {upName}</Button>
                  : <Button variant="ghost" onClick={() => act({ title: 'Downgrade to Free?', message: `${r.user.name} returns to Free limits. Their data and location IDs are kept, and they can upgrade again at any time.`, danger: true }, () => api.commercial.setPlan(r.user.id, 'free', 'Cancelled by admin'), `${r.user.name} moved to Free. Data and location IDs are kept.`)}>Downgrade to Free</Button>}</td>
              </tr>);
          })}</tbody>
        </table>
      </div>
      <Card className="space-y-2 text-sm"><h3 className="text-lg">What each plan includes</h3>
        <p><span className="font-normal">Verified Pro Agent:</span> listed first among mutual agents, a Verified Pro badge, and alerts {PRICING.earlyAlertMinutes} minutes before other subscribers (the early alert is delivered by the notification service in stage 8).</p>
        <p><span className="font-normal">Enterprise Portfolio:</span> unlimited location claims and bulk imports, staff sub-accounts and regional demand heatmaps (the last two are not built yet).</p>
        <p><span className="font-normal">Free:</span> managers claim up to {PRICING.freeClaimLimit} locations. Agents, clients and tenants keep every core feature.</p></Card>
    </div>
  );
}

function PriceList({ data }: { data: RevenueMix }) {
  const annual = PRICING.proMonthly * 12 * (1 - PRICING.annualDiscount);
  const rows: [string, string][] = [
    ['Launch credit per manager', ngn(PRICING.launchCredit)], ['Verified Pro, monthly', ngn(PRICING.proMonthly)], ['Verified Pro, annual (20% off)', ngn(annual)],
    ['Enterprise, per seat per year', ngn(PRICING.enterpriseSeatAnnual)], ...PRICING.boosts.map((b) => [`${b.days}-day boost`, ngn(b.cost)] as [string, string]),
    ...PRICING.topUpBundles.map((b) => [`Top-up: pay ${ngn(b.pay)}`, `get ${ngn(b.get)}`] as [string, string]),
    ['Sponsored CPM (per 1,000 views)', ngn(PRICING.adRates.cpm)], ['Sponsored CPC (per click)', ngn(PRICING.adRates.cpc)], ['Closing services take rate', `${PRICING.takeRate * 100}%`],
  ];
  return (
    <Card className="space-y-3"><h3 className="text-lg">Price list (NGN)</h3>
      <p className="text-sm text-on-variant">Converted from the model's dollar figures at about N{FX_REFERENCE_NGN_PER_USD.toLocaleString()} per US$1 and rounded. Prices the model does not give (Pro, Enterprise, boosts, ad rates) are assumptions. Change them in <span className="font-normal">domain/pricing.ts</span>. Total estimate: {ngn(data.total)}.</p>
      <dl className="grid gap-2 sm:grid-cols-2">{rows.map(([k, v]) => <div key={k} className="flex justify-between gap-3 rounded-xl bg-surface-low px-4 py-3 text-sm"><dt>{k}</dt><dd className="font-normal">{v}</dd></div>)}</dl></Card>
  );
}

export function CommercialPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState('gates');
  const gates = useQuery({ queryKey: ['commercial', 'gates'], queryFn: () => api.commercial.gates() });
  const wallets = useQuery({ queryKey: ['commercial', 'wallets'], queryFn: () => api.commercial.wallets(), enabled: tab === 'wallets' });
  const plans = useQuery({ queryKey: ['commercial', 'plans'], queryFn: () => api.commercial.plans(), enabled: tab === 'plans' });
  const revenue = useQuery({ queryKey: ['commercial', 'revenue'], queryFn: () => api.commercial.revenue(), enabled: tab === 'revenue' });
  const run = useMutation({
    mutationFn: (v: { fn: () => Promise<unknown>; msg: string }) => v.fn(),
    onSuccess: (_r, v) => { ['commercial', 'users', 'overview', 'audit', 'listings'].forEach((k) => qc.invalidateQueries({ queryKey: [k] })); toast.success(v.msg); },
  });
  const act: Act = (opts, fn, done) => go(opts, () => run.mutate({ fn, msg: done }));
  const phase = gates.data?.current ?? 0;
  const current = TABS.find((t) => t.id === tab)!;

  const gateTiles = () => {
    const d = gates.data!; const live = d.phases[d.current - 1]; const next = d.phases[d.current];
    return {
      tiles: [{ label: 'Live phase', value: `Phase ${d.current}`, note: live.name }, { label: 'Gates met now', value: `${live.gates.filter((g) => g.met).length} of ${live.gates.length}`, note: 'In the live phase' },
        { label: 'Phases unlocked', value: `${d.current} of 4` }, { label: 'Next unlock', value: next ? `Phase ${next.id}` : 'None', note: next?.unlocks ?? 'All phases are live.' }],
      charts: (<>
        <BarCard title="Gate progress" horizontal note="Percent of each target reached, capped at 100." format={(n) => `${n}%`}
          data={d.phases.flatMap((p) => p.gates.map((g) => ({ name: g.short, value: Math.min(100, Math.round((g.actual / g.target) * 100)) })))} />
        <DonutCard title="Gates met" note="Across phases 1 to 3." data={[{ name: 'Met', value: d.phases.flatMap((p) => p.gates).filter((g) => g.met).length }, { name: 'Not met', value: d.phases.flatMap((p) => p.gates).filter((g) => !g.met).length }]} />
      </>),
    };
  };

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl"><h1 className="text-4xl lg:text-5xl">Commercial</h1><p className="mt-4 text-on-variant" aria-live="polite">{current.text}</p></div>
        <ViewToggle />
      </header>
      <Tabs label="Commercial sections" value={tab} onChange={setTab} tabs={TABS.map(({ id, label }) => ({ id, label }))} />

      {tab === 'gates' && (gates.data ? (() => { const g = gateTiles(); return (<><MetricsBlock tiles={g.tiles} charts={g.charts} /><Gates data={gates.data} act={act} /></>); })() : <p role="status">Loading gates…</p>)}

      {tab === 'wallets' && (!wallets.data ? <p role="status">Loading wallets…</p> : (() => {
        const w = wallets.data; const sum = (f: (x: Wallet) => number) => w.reduce((a, x) => a + f(x), 0);
        return (<div className="space-y-6">
          <MetricsBlock
            tiles={[{ label: 'Wallet balance', value: ngn(sum((x) => x.balance)), note: 'Across all managers' }, { label: 'Spent on boosts', value: ngn(sum((x) => x.spent)) }, { label: 'Top-ups recorded', value: sum((x) => x.topUps) }, { label: 'Launch credits granted', value: `${w.filter((x) => x.launchGranted).length} of ${w.length}`, note: 'Managers' }]}
            charts={(<>
              <BarCard title="Balance and spend by manager" format={ngn} axis={ngnCompact} data={w.map((x) => ({ name: x.user.name, balance: x.balance, spent: x.spent }))} series={[{ key: 'balance', label: 'Balance' }, { key: 'spent', label: 'Spent' }]} />
              <DonutCard title="Share of boost spend" format={ngn} data={w.map((x) => ({ name: x.user.name, value: x.spent }))} />
            </>)} />
          <Locked phase={phase} need={2} />
          <div className="overflow-x-auto rounded-xl bg-surface-low p-3">
            <table aria-label="Wallets" className="w-full min-w-[52rem] border-separate border-spacing-y-1 text-left text-sm">
              <thead><tr className="text-on-variant">{['Manager', 'Balance', 'Spent on boosts', 'Top-ups', 'Launch credit', 'Actions'].map((h) => <th key={h} scope="col" className="px-4 py-2 font-normal">{h}</th>)}</tr></thead>
              <tbody>{w.map((x) => <WalletRow key={x.user.id} w={x} phase={phase} act={act} />)}</tbody></table></div>
          <p className="text-sm text-on-variant">Promoting a listing spends the manager's credits. To feature a listing, open it under Listings.</p></div>);
      })())}

      {tab === 'plans' && (!plans.data ? <p role="status">Loading plans…</p> : (() => {
        const rows = plans.data; const agents = rows.filter((r) => r.user.role === 'agent'); const mgrs = rows.filter((r) => r.user.role === 'manager');
        const n = (xs: PlanRow[], p: string) => xs.filter((r) => r.user.plan === p).length;
        return (<div className="space-y-6">
          <MetricsBlock
            tiles={[{ label: 'Verified Pro agents', value: n(agents, 'pro'), note: `of ${agents.length} active agents` }, { label: 'Enterprise managers', value: n(mgrs, 'enterprise'), note: `of ${mgrs.length} active managers` }, { label: 'Free agents', value: n(agents, 'free') },
              { label: 'Managers at claim limit', value: mgrs.filter((r) => r.claimLimit !== null && r.claims >= r.claimLimit).length, note: `Free plan allows ${PRICING.freeClaimLimit}` }]}
            charts={(<>
              <DonutCard title="Agents by plan" data={[{ name: 'Verified Pro', value: n(agents, 'pro') }, { name: 'Free', value: n(agents, 'free') }]} />
              <DonutCard title="Managers by plan" data={[{ name: 'Enterprise', value: n(mgrs, 'enterprise') }, { name: 'Free', value: n(mgrs, 'free') }]} />
            </>)} />
          <Plans rows={rows} phase={phase} act={act} /></div>);
      })())}

      {tab === 'revenue' && (!revenue.data ? <p role="status">Loading revenue…</p> : (() => {
        const r = revenue.data; const share = (a: number) => `${r.total ? Math.round((a / r.total) * 100) : 0}% of total`;
        return (<div className="space-y-6">
          <MetricsBlock
            tiles={[{ label: 'Estimated annual revenue', value: ngn(r.total), note: 'All four pillars' }, ...r.pillars.map((p) => ({ label: p.label, value: ngn(p.amount), note: `${share(p.amount)}. ${p.note}` }))]}
            charts={(<>
              <DonutCard title="Revenue mix" format={ngn} data={r.pillars.map((p) => ({ name: p.label, value: p.amount }))} />
              <BarCard title="Revenue by pillar" horizontal format={ngn} axis={ngnCompact} data={r.pillars.map((p) => ({ name: p.label, value: p.amount }))} />
            </>)} />
          <PriceList data={r} /></div>);
      })())}
    </div>
  );
}
