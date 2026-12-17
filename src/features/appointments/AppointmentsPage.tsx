import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/services';
import type { Appointment } from '@/domain/schemas';
import { Tabs } from '@/components/ui/Tabs';
import { Badge, statusTone } from '@/components/ui/Badge';
import { DataTable } from '@/components/ui/DataTable';
import { AppointmentModal } from './AppointmentModal';

const VIEWS: { id: string; label: string; text: string; test: (a: Appointment) => boolean }[] = [
  { id: 'all', label: 'All appointments', text: 'Every inspection request. Select one to see its full lifecycle.', test: () => true },
  { id: 'pending', label: 'Pending agent acceptance', text: 'Requests waiting for a mutual agent. Match an agent manually if none accepts in time.', test: (a) => a.status === 'pending' },
  { id: 'confirmed', label: 'Confirmed', text: 'Agent accepted and a time is set. The client device adds a calendar entry with a reminder.', test: (a) => a.status === 'confirmed' },
  { id: 'completed', label: 'Completed', text: 'Inspections that took place.', test: (a) => a.status === 'completed' },
  { id: 'issues', label: 'Disputed or expired', text: 'Requests that expired without a match, or inspections someone disputed.', test: (a) => a.status === 'disputed' || a.status === 'expired' },
];
const when = (d: string | null) => (d ? new Date(d).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : 'Not set');

export function AppointmentsPage() {
  const appts = useQuery({ queryKey: ['appointments'], queryFn: () => api.appointments.list() });
  const users = useQuery({ queryKey: ['users'], queryFn: () => api.users.list() });
  const listings = useQuery({ queryKey: ['listings'], queryFn: () => api.listings.list() });
  const [sp, setSp] = useSearchParams();
  const patch = (k: string, v: string, d: string) => setSp((cur) => { const n = new URLSearchParams(cur); if (v === d) n.delete(k); else n.set(k, v); return n; }, { replace: true });
  const view = VIEWS.some((v) => v.id === sp.get('view')) ? sp.get('view')! : 'all';
  const setView = (v: string) => patch('view', v, 'all');
  const [openId, setOpenId] = useState<string | null>(null);
  const all = appts.data ?? [];
  const current = VIEWS.find((v) => v.id === view)!;
  const name = (id: string | null) => (id ? users.data?.find((u) => u.id === id)?.name ?? id : 'Unassigned');

  return (
    <div className="space-y-8">
      <header className="max-w-2xl"><h1 className="text-4xl lg:text-5xl">Appointments</h1>
        <p className="mt-4 text-on-variant" aria-live="polite">{current.text}</p></header>
      <Tabs label="Appointment status" value={view} onChange={setView} tabs={VIEWS.map((v) => ({ id: v.id, label: v.label, count: all.filter(v.test).length }))} />
      <section className="rounded-xl bg-surface-low p-3 lg:p-4" aria-label="Appointment directory">
        <DataTable label="Appointments" loading={appts.isLoading} rows={all.filter(current.test)} rowKey={(a) => a.id} onOpen={(a) => setOpenId(a.id)}
          openLabel={(a) => `Open appointment ${a.id}`} empty="No appointments in this view."
          columns={[
            { header: 'Client and property', cell: (a) => <span>{name(a.clientId)}<span className="block text-xs font-normal text-on-variant">{listings.data?.find((l) => l.id === a.listingId)?.title ?? a.listingId}</span></span> },
            { header: 'Agent', cell: (a) => name(a.assignedAgentId) },
            { header: 'Scheduled', cell: (a) => when(a.scheduledAt) },
            { header: 'Status', cell: (a) => <Badge tone={statusTone(a.status)}>{a.status}</Badge> },
          ]} />
      </section>
      <AppointmentModal key={openId ?? 'none'} appt={all.find((a) => a.id === openId) ?? null} onClose={() => setOpenId(null)} />
    </div>
  );
}
