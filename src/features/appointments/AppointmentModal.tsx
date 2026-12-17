import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/services';
import { go, toast } from '@/stores/feedback';
import type { Appointment } from '@/domain/schemas';
import { APPOINTMENT_EXPIRY_HOURS } from '@/domain/rules';
import { Modal } from '@/components/ui/Modal';
import { Badge, statusTone, type Tone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Fields';

const fmt = (d: string) => new Date(d).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const SYNC: Record<Appointment['calendarSync'], [string, Tone]> = { synced: ['Synced', 'ok'], pending: ['Waiting for device', 'warn'], failed: ['Sync failed', 'danger'], not_scheduled: ['Not scheduled', 'neutral'] };

/** Render with key={appt.id} so local state resets per appointment. */
export function AppointmentModal({ appt, onClose }: { appt: Appointment | null; onClose: () => void }) {
  const qc = useQueryClient();
  const users = useQuery({ queryKey: ['users'], queryFn: () => api.users.list() });
  const listings = useQuery({ queryKey: ['listings'], queryFn: () => api.listings.list() });
  const elig = useQuery({ queryKey: ['eligibility', appt?.id], queryFn: () => api.appointments.eligibility(appt!.id), enabled: !!appt });
  const [agentId, setAgentId] = useState('');
  const [bypass, setBypass] = useState(false);
  const [reason, setReason] = useState('');
  const [when, setWhen] = useState('');

  const done = (msg: string) => { ['appointments', 'eligibility', 'overview', 'audit'].forEach((k) => qc.invalidateQueries({ queryKey: [k] })); toast.success(msg); };
  const assign = useMutation({
    mutationFn: () => api.appointments.assignAgent(appt!.id, agentId, { bypass, reason: reason.trim() || undefined, scheduledAt: when ? new Date(when).toISOString() : undefined }),
    onSuccess: () => { done('Agent assigned and notified.'); setAgentId(''); setBypass(false); setReason(''); setWhen(''); },
  });
  const renotify = useMutation({ mutationFn: () => api.appointments.renotify(appt!.id), onSuccess: () => done('Notifications sent again.') });

  const a = appt;
  const nameOf = (id: string | null) => (id ? users.data?.find((u) => u.id === id)?.name ?? id : null);
  const property = listings.data?.find((l) => l.id === a?.listingId)?.title ?? a?.listingId;
  const picked = elig.data?.find((e) => e.agent.id === agentId);
  const needsBypass = !!picked && !picked.eligible;
  const valid = !!picked && (!needsBypass || (bypass && reason.trim().length >= 5));
  const open = a && a.status !== 'completed';
  const [syncText, syncTone] = a ? SYNC[a.calendarSync] : SYNC.not_scheduled;
  const deadline = a ? new Date(Date.parse(a.requestedAt) + APPOINTMENT_EXPIRY_HOURS * 3600_000) : null;

  const steps = a ? [
    { t: 'Request received', d: `${nameOf(a.clientId)} asked to view ${property}`, at: fmt(a.requestedAt), ok: true },
    { t: 'Agent assigned', d: nameOf(a.assignedAgentId) ?? 'Waiting for a mutual agent to accept', ok: !!a.assignedAgentId },
    { t: 'Time scheduled', d: a.scheduledAt ? fmt(a.scheduledAt) : 'No time chosen yet', ok: !!a.scheduledAt },
    { t: `Calendar entry and ${a.reminderMinutes}-minute reminder`, d: syncText, ok: a.calendarSync === 'synced', tone: syncTone },
  ] : [];

  return (
    <Modal open={!!a} onClose={onClose} title={a ? `Appointment ${a.id}` : 'Appointment'}>
      {a && (
        <div className="space-y-8">
          <div className="flex flex-wrap items-center gap-3">
            <Badge tone={statusTone(a.status)}>{a.status}</Badge>
            <span className="text-sm text-on-variant">Notified {a.notifyCount} {a.notifyCount === 1 ? 'time' : 'times'}</span>
            {a.status === 'pending' && deadline && <span className="text-sm text-on-variant">Expires {fmt(deadline.toISOString())}</span>}
          </div>

          <section aria-labelledby="life"><h3 id="life" className="mb-3 text-lg">Lifecycle log</h3>
            <ol className="space-y-1">
              {steps.map((s) => (
                <li key={s.t} className="flex items-start justify-between gap-3 rounded-xl bg-surface-low px-4 py-3 text-sm">
                  <span><span className="font-normal">{s.t}</span><br /><span className="text-on-variant">{s.d}{s.at ? ` · ${s.at}` : ''}</span></span>
                  <Badge tone={s.tone ?? (s.ok ? 'ok' : 'neutral')}>{s.ok ? 'Done' : s.tone ? syncText : 'Waiting'}</Badge>
                </li>))}
            </ol>
          </section>

          {open && (
            <section aria-labelledby="ovr"><h3 id="ovr" className="mb-1 text-lg">Match an agent</h3>
              <p className="mb-3 text-sm text-on-variant">Mutual agents follow both the client and the listing author, with Verified Pro agents listed first. Others need the admin bypass.</p>
              <fieldset className="space-y-1">
                <legend className="sr-only">Choose an agent</legend>
                {(elig.data ?? []).map(({ agent, eligible }) => (
                  <label key={agent.id} className="flex cursor-pointer items-center justify-between gap-3 rounded-xl bg-surface-low px-4 py-3 text-sm">
                    <span className="flex flex-wrap items-center gap-3"><input type="radio" name="agent" checked={agentId === agent.id} onChange={() => { setAgentId(agent.id); setBypass(false); }} />{agent.name}{agent.plan === 'pro' && <Badge tone="info">Verified Pro</Badge>}</span>
                    <Badge tone={eligible ? 'ok' : 'warn'}>{eligible ? 'Mutual agent' : 'Not a mutual agent'}</Badge>
                  </label>))}
              </fieldset>
              {needsBypass && (
                <div className="mt-4 space-y-3 rounded-xl bg-surface-low p-4">
                  <label className="flex items-center gap-3 text-sm font-normal"><input type="checkbox" checked={bypass} onChange={(e) => setBypass(e.target.checked)} />Bypass the mutual-agent rule</label>
                  {bypass && <Textarea aria-label="Bypass reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why is this exception needed? At least 5 characters. Saved to the audit log." />}
                </div>)}
              <div className="mt-4 space-y-3">
                <label htmlFor="when" className="text-sm font-normal">Inspection time (optional)</label>
                <Input id="when" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} className="max-w-64" />
                {assign.error && <p role="alert" className="text-sm text-error">{(assign.error as Error).message}</p>}
                <div className="flex flex-wrap gap-3">
                  <Button disabled={!valid || assign.isPending} onClick={() => go({ title: 'Assign this agent?', message: `${picked?.agent.name} will be assigned and notified${needsBypass ? `, using the admin bypass (${reason.trim()})` : ''}${when ? ', with the inspection time you set' : ''}.`, danger: needsBypass }, () => assign.mutate())}>Assign agent</Button>
                  <Button variant="secondary" disabled={renotify.isPending} onClick={() => go({ title: 'Send notifications again?', message: 'The client and agents will receive this request again.' }, () => renotify.mutate())}>Send notifications again</Button>
                </div>
              </div>
            </section>
          )}
        </div>
      )}
    </Modal>
  );
}
