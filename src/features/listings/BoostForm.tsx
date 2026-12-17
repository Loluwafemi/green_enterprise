import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/services';
import { go } from '@/stores/feedback';
import type { Listing } from '@/domain/schemas';
import { PRICING } from '@/domain/pricing';
import { ngn } from '@/lib/money';
import { Button } from '@/components/ui/Button';
import { Select, Textarea } from '@/components/ui/Fields';

/** Promoting costs wallet credits and respects the regional cap (max 20% of a regional feed, at least one slot). */
export function BoostForm({ listing, onDone }: { listing: Listing; onDone: (msg: string) => void }) {
  const qc = useQueryClient();
  const cap = useQuery({ queryKey: ['commercial', 'cap', listing.id], queryFn: () => api.commercial.capStatus(listing.id) });
  const gates = useQuery({ queryKey: ['commercial', 'gates'], queryFn: () => api.commercial.gates() });
  const [days, setDays] = useState(PRICING.boosts[0].days);
  const [priority, setPriority] = useState(1);
  const [complimentary, setComplimentary] = useState(false);
  const [reason, setReason] = useState('');
  const boost = PRICING.boosts.find((b) => b.days === days)!;
  const c = cap.data;
  const phase = gates.data?.current ?? 4;
  const full = !!c && c.used >= c.limit;
  const short = !!c && !complimentary && (c.wallet ?? 0) < boost.cost;

  const run = useMutation({
    mutationFn: () => api.commercial.boostListing(listing.id, { days, priority, complimentary, reason: reason.trim() || undefined }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['commercial'] }); onDone(`Featured for ${days} days.`); },
  });

  return (
    <div className="space-y-4 rounded-xl bg-surface-low p-4">
      {phase < 2 && <p role="alert" className="text-sm text-error">Promoted listings start in Phase 2. You are in Phase {phase}.</p>}
      {c && <p className="text-sm text-on-variant">Promoted slots in {c.regional}: <span className="font-normal text-on-surface">{c.used} of {c.limit} used</span>. Manager wallet: <span className="font-normal text-on-surface">{ngn(c.wallet ?? 0)}</span>.</p>}
      {full && <p role="alert" className="text-sm text-error">This region is at its cap. Remove another promoted listing first.</p>}
      <div className="flex flex-wrap items-center gap-3">
        <Select aria-label="Boost length" value={days} onChange={(e) => setDays(Number(e.target.value))} className="max-w-56">{PRICING.boosts.map((b) => <option key={b.days} value={b.days}>{b.days} days, {ngn(b.cost)}</option>)}</Select>
        <Select aria-label="Priority" value={priority} onChange={(e) => setPriority(Number(e.target.value))} className="max-w-36">{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>Priority {n}</option>)}</Select>
      </div>
      <label className="flex items-center gap-3 text-sm"><input type="checkbox" checked={complimentary} onChange={(e) => setComplimentary(e.target.checked)} />Complimentary (no wallet charge)</label>
      {complimentary && <Textarea aria-label="Complimentary reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why is this free? At least 5 characters. Saved to the audit log." />}
      {short && <p className="text-sm text-error">The wallet is short by {ngn(boost.cost - (c?.wallet ?? 0))}. Top it up under Commercial, or make this complimentary.</p>}
      {run.error && <p role="alert" className="text-sm text-error">{(run.error as Error).message}</p>}
      <Button disabled={run.isPending || full || short || phase < 2 || (complimentary && reason.trim().length < 5)} onClick={() => go({ title: 'Feature this listing?', message: `"${listing.title}" will be promoted for ${days} days at priority ${priority}. ${complimentary ? 'This boost is complimentary.' : `${ngn(boost.cost)} will be taken from the manager's wallet.`}` }, () => run.mutate())}>Feature listing</Button>
    </div>
  );
}
