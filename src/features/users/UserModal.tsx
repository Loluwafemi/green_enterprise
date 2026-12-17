import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/services';
import { go, toast } from '@/stores/feedback';
import type { AccountStatus } from '@/services/contracts';
import type { Role } from '@/domain/schemas';
import { Modal } from '@/components/ui/Modal';
import { Badge, statusTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Select, Textarea } from '@/components/ui/Fields';

const ROLES: Role[] = ['client', 'manager', 'agent', 'tenant', 'admin'];
type Pending = Extract<AccountStatus, 'suspended' | 'banned'> | null;
const fmt = (d: string) => new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

export function UserModal({ userId, onClose }: { userId: string | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [pending, setPending] = useState<Pending>(null);
  const [reason, setReason] = useState('');
  const [role, setRole] = useState<Role | ''>('');

  const { data } = useQuery({ queryKey: ['user', userId], queryFn: () => api.users.get(userId!), enabled: !!userId });
  const refresh = () => ['users', 'user', 'overview', 'audit'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
  const status = useMutation({
    mutationFn: (v: { s: AccountStatus; r?: string }) => api.users.setStatus(userId!, v.s, v.r),
    onSuccess: (u) => { refresh(); setPending(null); setReason(''); toast.success(`${u.name} is now ${u.status}.`); },
  });
  const roleMut = useMutation({
    mutationFn: (r: Role) => api.users.setRole(userId!, r),
    onSuccess: (u) => { refresh(); toast.success(`${u.name} is now a ${u.role}.`); },
  });

  const close = () => { setPending(null); setReason(''); setRole(''); onClose(); };
  const u = data?.user;
  const reasonOk = reason.trim().length >= 5;

  return (
    <Modal open={!!userId} onClose={close} title={u ? u.name : 'Loading user'}>
      {!data || !u ? <p role="status">Loading profile…</p> : (
        <div className="space-y-8">
          <div className="flex flex-wrap items-center gap-3">
            <Badge tone="info">{u.role}</Badge><Badge tone={statusTone(u.status)}>{u.status}</Badge>
            <span className="break-all text-sm text-on-variant">{u.email}</span>
          </div>

          <section aria-labelledby="docs"><h3 id="docs" className="mb-3 text-lg">Verification documents</h3>
            <ul className="space-y-1">{data.docs.map((d) => (
              <li key={d.name} className="flex items-center justify-between rounded-xl bg-surface-low px-4 py-3 text-sm">{d.name}<Badge tone={d.status === 'verified' ? 'ok' : 'warn'}>{d.status}</Badge></li>))}
            </ul>
          </section>

          <section aria-labelledby="net"><h3 id="net" className="mb-3 text-lg">Network</h3>
            <dl className="grid grid-cols-3 gap-3 text-center">
              {[['Followers', u.followers], ['Following', u.following], ['Agents following', data.agentsFollowing]].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-surface-low p-4"><dd className="font-display text-3xl font-light">{v}</dd><dt className="mt-1 text-xs text-on-variant">{k}</dt></div>))}
            </dl>
          </section>

          <section aria-labelledby="act"><h3 id="act" className="mb-3 text-lg">Activity</h3>
            <ul className="space-y-1 text-sm">{data.activity.map((a, i) => (
              <li key={i} className="flex justify-between gap-4 rounded-xl bg-surface-low px-4 py-3"><span>{a.text}</span><span className="shrink-0 text-on-variant">{fmt(a.at)}</span></li>))}
            </ul>
          </section>

          <section aria-labelledby="role"><h3 id="role" className="mb-3 text-lg">Role assignment</h3>
            <div className="flex flex-wrap gap-3">
              <Select aria-label="Role" value={role || u.role} onChange={(e) => setRole(e.target.value as Role)} className="max-w-48">
                {ROLES.map((r) => <option key={r}>{r}</option>)}
              </Select>
              <Button variant="secondary" disabled={!role || role === u.role || roleMut.isPending} onClick={() => go({ title: 'Change role?', message: `${u.name} will change from ${u.role} to ${role}.` }, () => roleMut.mutate(role as Role))}>Save role</Button>
            </div>
          </section>

          <section aria-labelledby="acct"><h3 id="acct" className="mb-3 text-lg">Account status</h3>
            {pending ? (
              <div className="space-y-3">
                <label htmlFor="reason" className="text-sm font-normal">Reason for {pending === 'banned' ? 'banning' : 'suspending'} {u.name}</label>
                <Textarea id="reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="At least 5 characters. This is saved to the audit log." />
                <div className="flex gap-3">
                  <Button disabled={!reasonOk || status.isPending} onClick={() => go({ title: `${pending === 'banned' ? 'Ban' : 'Suspend'} ${u.name}?`, message: `${pending === 'banned' ? 'They will be permanently banned' : 'Their account will be paused'}. Reason: ${reason.trim()}`, danger: true }, () => status.mutate({ s: pending, r: reason.trim() }))}>Confirm {pending === 'banned' ? 'ban' : 'suspension'}</Button>
                  <Button variant="ghost" onClick={() => { setPending(null); setReason(''); }}>Cancel</Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap gap-3">
                {u.status === 'pending' && <Button disabled={status.isPending} onClick={() => go({ title: 'Approve this account?', message: `${u.name} will become active and can use the platform.` }, () => status.mutate({ s: 'active' }))}>Approve account</Button>}
                {(u.status === 'suspended' || u.status === 'banned') && <Button variant="secondary" disabled={status.isPending} onClick={() => go({ title: 'Reinstate this account?', message: `${u.name} will be active again.` }, () => status.mutate({ s: 'active', r: 'Reinstated by admin' }))}>Reinstate</Button>}
                {u.status !== 'suspended' && u.status !== 'banned' && <Button variant="secondary" onClick={() => setPending('suspended')}>Suspend</Button>}
                {u.status !== 'banned' && <Button variant="secondary" className="text-error" onClick={() => setPending('banned')}>Ban</Button>}
              </div>
            )}
          </section>
        </div>
      )}
    </Modal>
  );
}
