import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Image as ImageIcon, XCircle } from 'lucide-react';
import { api } from '@/services';
import { go, toast } from '@/stores/feedback';
import type { Listing } from '@/domain/schemas';
import { listingCompliance, REASON_CODES } from '@/domain/rules';
import { Modal } from '@/components/ui/Modal';
import { Badge, statusTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Select, Textarea } from '@/components/ui/Fields';
import { BoostForm } from './BoostForm';

type Flow = 'reject' | 'archive' | 'flag' | null;
const FLOW_TEXT = { reject: ['rejected', 'Reject listing'], archive: ['archived', 'Archive listing'], flag: ['flagged', 'Flag listing'] } as const;
export { ngn as money } from '@/lib/money';

/** Render with key={listing.id} so local state resets per listing. */
export function ListingModal({ listing, onClose }: { listing: Listing | null; onClose: () => void }) {
  const qc = useQueryClient();
  const users = useQuery({ queryKey: ['users'], queryFn: () => api.users.list() });
  const locs = useQuery({ queryKey: ['locations'], queryFn: () => api.locations.list() });
  const [flow, setFlow] = useState<Flow>(null);
  const [code, setCode] = useState(REASON_CODES[0]);
  const [note, setNote] = useState('');
  const [priority, setPriority] = useState(listing?.priority || 1);

  const done = (msg: string) => { ['listings', 'overview', 'audit'].forEach((k) => qc.invalidateQueries({ queryKey: [k] })); setFlow(null); setNote(''); toast.success(msg); };
  const status = useMutation({ mutationFn: (v: { s: Listing['status']; r?: string }) => api.listings.setStatus(listing!.id, v.s, v.r), onSuccess: (l) => done(`Listing is now ${l.status}.`) });
  const feature = useMutation({ mutationFn: (v: { f: boolean }) => api.listings.setFeatured(listing!.id, v.f, priority), onSuccess: (l) => done(l.featured ? `Featured at priority ${l.priority}.` : 'Removed from featured.') });
  const visible = useMutation({ mutationFn: (v: boolean) => api.listings.setVisible(listing!.id, v), onSuccess: (l) => done(l.visible ? 'Listing is visible.' : 'Listing is hidden.') });
  const busy = status.isPending || feature.isPending || visible.isPending;
  const error = (status.error || feature.error || visible.error) as Error | null;

  const l = listing;
  const checks = l && locs.data && users.data ? listingCompliance(l, locs.data, users.data) : [];
  const compliant = checks.length > 0 && checks.every((c) => c.ok);
  const author = users.data?.find((u) => u.id === l?.authorId)?.name ?? l?.authorId;
  const reason = `${code}${note.trim() ? `: ${note.trim()}` : ''}`;

  return (
    <Modal open={!!l} onClose={onClose} title={l?.title ?? 'Listing'}>
      {l && (
        <div className="space-y-8">
          <div className="flex flex-wrap items-center gap-3">
            <Badge tone={statusTone(l.status)}>{l.status}</Badge>
            {l.featured && <Badge tone="info">Featured, priority {l.priority}</Badge>}
            {!l.visible && <Badge tone="warn">Hidden</Badge>}
            <span className="text-sm text-on-variant">By {author}</span>
          </div>
          {error && <p role="alert" className="text-sm text-error">{error.message}</p>}
          {l.rejectionReason && <p className="rounded-xl bg-surface-low p-4 text-sm"><span className="font-normal">Last reason: </span>{l.rejectionReason}</p>}

          <section aria-labelledby="media"><h3 id="media" className="mb-3 text-lg">Photos and media</h3>
            <ul className="grid grid-cols-3 gap-3">
              {l.media.map((m) => (
                <li key={m} className="grid aspect-[4/3] place-items-center rounded-xl bg-gradient-to-br from-surface-mid to-surface-highest p-2 text-center text-xs text-on-variant">
                  <span><ImageIcon className="mx-auto mb-1" size={20} aria-hidden />{m}</span>
                </li>))}
            </ul>
          </section>

          <section aria-labelledby="comp"><h3 id="comp" className="mb-3 text-lg">Location compliance</h3>
            <p className="mb-3 break-all text-sm font-normal text-tertiary-variant">{l.locationCompositeId}</p>
            <ul className="space-y-1">
              {checks.map((c) => (
                <li key={c.label} className="flex items-start gap-3 rounded-xl bg-surface-low px-4 py-3 text-sm">
                  {c.ok ? <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-tertiary-variant" aria-label="Passed" /> : <XCircle size={18} className="mt-0.5 shrink-0 text-error" aria-label="Failed" />}
                  <span><span className="font-normal">{c.label}</span><br /><span className="text-on-variant">{c.detail}</span></span>
                </li>))}
            </ul>
          </section>

          {l.status === 'active' && (
            <section aria-labelledby="promo"><h3 id="promo" className="mb-3 text-lg">Promotion and visibility</h3>
              {l.featured ? (
                <div className="flex flex-wrap items-center gap-3">
                  <label className="text-sm" htmlFor="prio">Priority (1 is top)</label>
                  <Select id="prio" value={priority} onChange={(e) => setPriority(Number(e.target.value))} className="max-w-24">{[1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}</Select>
                  <Button disabled={busy} onClick={() => go({ title: 'Update priority?', message: `"${l.title}" will move to priority ${priority}.` }, () => feature.mutate({ f: true }))}>Update priority</Button>
                  <Button variant="secondary" disabled={busy} onClick={() => go({ title: 'Remove from featured?', message: `"${l.title}" will no longer be promoted and the slot is freed.`, danger: true }, () => feature.mutate({ f: false }))}>Remove from featured</Button>
                  {l.boostEndsAt && <p className="w-full text-sm text-on-variant">Boost ends {new Date(l.boostEndsAt).toLocaleDateString()}.</p>}
                </div>
              ) : <BoostForm listing={l} onDone={done} />}
              <div className="mt-3"><Button variant="secondary" disabled={busy} onClick={() => go({ title: l.visible ? 'Hide this listing?' : 'Show this listing?', message: l.visible ? `Clients will no longer see "${l.title}".` : `Clients will be able to see "${l.title}" again.` }, () => visible.mutate(!l.visible))}>{l.visible ? 'Hide listing' : 'Show listing'}</Button></div>
            </section>
          )}

          <section aria-labelledby="decide"><h3 id="decide" className="mb-3 text-lg">Decision</h3>
            {flow ? (
              <div className="space-y-3">
                <label htmlFor="code" className="text-sm font-normal">Reason code</label>
                <Select id="code" value={code} onChange={(e) => setCode(e.target.value)}>{REASON_CODES.map((c) => <option key={c}>{c}</option>)}</Select>
                <Textarea aria-label="Optional note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional note for the manager" />
                <div className="flex gap-3">
                  <Button disabled={busy} onClick={() => go({ title: `${FLOW_TEXT[flow][1]}?`, message: `Reason: ${reason}`, danger: flow !== 'flag' ? true : false }, () => status.mutate({ s: FLOW_TEXT[flow][0], r: reason }))}>{FLOW_TEXT[flow][1]}</Button>
                  <Button variant="ghost" onClick={() => setFlow(null)}>Cancel</Button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {l.status === 'pending' && !compliant && checks.length > 0 && <p className="text-sm text-error">Approval is blocked until every compliance check passes. Reject with a reason instead.</p>}
                <div className="flex flex-wrap gap-3">
                  {l.status === 'pending' && <Button disabled={busy || !compliant} onClick={() => go({ title: 'Verify and approve?', message: `"${l.title}" passed every compliance check and will go live.` }, () => status.mutate({ s: 'active' }))}>Verify and approve</Button>}
                  {l.status === 'flagged' && <Button disabled={busy} onClick={() => go({ title: 'Clear the flag?', message: `"${l.title}" will return to active.` }, () => status.mutate({ s: 'active' }))}>Clear flag</Button>}
                  {l.status === 'archived' && <Button disabled={busy} onClick={() => go({ title: 'Restore this listing?', message: `"${l.title}" will become active again.` }, () => status.mutate({ s: 'active' }))}>Restore</Button>}
                  {l.status === 'rejected' && <Button disabled={busy} onClick={() => go({ title: 'Send back for review?', message: `"${l.title}" will return to pending verification.` }, () => status.mutate({ s: 'pending' }))}>Send back for review</Button>}
                  {l.status === 'active' && <Button variant="secondary" onClick={() => setFlow('flag')}>Flag</Button>}
                  {(l.status === 'pending' || l.status === 'flagged') && <Button variant="secondary" className="text-error" onClick={() => setFlow('reject')}>Reject</Button>}
                  {(l.status === 'active' || l.status === 'flagged') && <Button variant="secondary" onClick={() => setFlow('archive')}>Archive</Button>}
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </Modal>
  );
}
