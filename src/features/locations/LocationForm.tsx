import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/services';
import { go, toast } from '@/stores/feedback';
import type { Location } from '@/domain/schemas';
import { buildLocationId, LOCATION_SEGMENTS } from '@/domain/locationId';
import { Button, buttonClasses } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Fields';
import { PickerMap } from './LocationMap';

const LABELS = ['Country ID', 'State ID', 'Town or city ID', 'Regional ID', 'Address or geo ID'];
const SEG = /^[A-Za-z0-9_-]+$/;
const STATUSES: Location['status'][] = ['unmarked', 'unclaimed', 'claimed', 'blocked', 'banned'];

export function LocationForm() {
  const nav = useNavigate();
  const qc = useQueryClient();
  const existing = useQuery({ queryKey: ['locations'], queryFn: () => api.locations.list() });
  const users = useQuery({ queryKey: ['users'], queryFn: () => api.users.list() });
  const [parts, setParts] = useState<string[]>(['', '', '', '', '']);
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  const [status, setStatus] = useState<Location['status']>('unmarked');
  const [owner, setOwner] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const id = buildLocationId(Object.fromEntries(LOCATION_SEGMENTS.map((k, i) => [k, parts[i]])) as Record<(typeof LOCATION_SEGMENTS)[number], string>);
  const latN = Number(lat); const lngN = Number(lng);
  const errors = useMemo(() => {
    const e: Record<string, string> = {};
    parts.forEach((p, i) => {
      if (!p.trim()) { if (submitted) e[`s${i}`] = 'Required.'; } else if (!SEG.test(p)) e[`s${i}`] = 'Use letters, numbers, hyphen or underscore only.';
    });
    if (existing.data?.some((l) => l.compositeId === id)) e.dup = 'This composite ID is already registered.';
    if (submitted || lat) if (!lat || Number.isNaN(latN) || latN < -90 || latN > 90) e.lat = 'Enter a latitude from -90 to 90.';
    if (submitted || lng) if (!lng || Number.isNaN(lngN) || lngN < -180 || lngN > 180) e.lng = 'Enter a longitude from -180 to 180.';
    if (status === 'claimed' && !owner) e.owner = 'Choose the manager who claims it.';
    return e;
  }, [parts, lat, lng, latN, lngN, status, owner, submitted, existing.data, id]);

  const create = useMutation({
    mutationFn: () => api.locations.create({ compositeId: id, lat: latN, lng: lngN, status, claimedBy: status === 'claimed' ? owner : null }),
    onSuccess: (l) => { ['locations', 'overview', 'audit'].forEach((k) => qc.invalidateQueries({ queryKey: [k] })); toast.success(`${l.compositeId} registered.`); nav('/admin/locations', { state: { focus: l.compositeId } }); },
  });
  const submit = () => {
    setSubmitted(true);
    const complete = parts.every((p) => SEG.test(p)) && lat && lng && !Number.isNaN(latN) && !Number.isNaN(lngN) && latN >= -90 && latN <= 90 && lngN >= -180 && lngN <= 180;
    if (complete && !errors.dup && !(status === 'claimed' && !owner)) go({ title: 'Register this location?', message: `${id} will be added to the registry as ${status}.` }, () => create.mutate());
  };
  const point: [number, number] | null = lat && lng && !Number.isNaN(latN) && !Number.isNaN(lngN) ? [latN, lngN] : null;
  const Err = ({ k }: { k: string }) => (errors[k] ? <p role="alert" className="mt-1 text-xs text-error">{errors[k]}</p> : null);

  return (
    <div className="max-w-3xl space-y-8">
      <header><h1 className="text-4xl lg:text-5xl">Add location</h1>
        <p className="mt-4 text-on-variant">Register one verified location. The five parts form the composite ID that listings link to.</p></header>
      <section className="space-y-4 rounded-xl bg-surface-low p-5" aria-labelledby="idh">
        <h2 id="idh" className="text-xl">Composite ID</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {LABELS.map((label, i) => (
            <div key={label}><label htmlFor={`s${i}`} className="mb-1 block text-sm font-normal">{label}</label>
              <Input id={`s${i}`} value={parts[i]} aria-invalid={!!errors[`s${i}`]} onChange={(e) => setParts((p) => p.map((x, j) => (j === i ? e.target.value.trim() : x)))} /><Err k={`s${i}`} /></div>))}
        </div>
        <p className="break-all rounded-xl bg-surface-highest p-3 text-sm font-normal text-tertiary-variant" aria-live="polite">{parts.some(Boolean) ? id : 'Country:State:Town:Regional:Address'}</p>
        <Err k="dup" />
      </section>

      <section className="space-y-4 rounded-xl bg-surface-low p-5" aria-labelledby="geo">
        <h2 id="geo" className="text-xl">Coordinates</h2>
        <PickerMap point={point} onPick={(a, b) => { setLat(String(a)); setLng(String(b)); }} />
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label htmlFor="lat" className="mb-1 block text-sm font-normal">Latitude</label><Input id="lat" inputMode="decimal" value={lat} onChange={(e) => setLat(e.target.value)} /><Err k="lat" /></div>
          <div><label htmlFor="lng" className="mb-1 block text-sm font-normal">Longitude</label><Input id="lng" inputMode="decimal" value={lng} onChange={(e) => setLng(e.target.value)} /><Err k="lng" /></div>
        </div>
      </section>

      <section className="space-y-4 rounded-xl bg-surface-low p-5" aria-labelledby="stat">
        <h2 id="stat" className="text-xl">Initial status</h2>
        <Select aria-label="Initial status" value={status} onChange={(e) => setStatus(e.target.value as Location['status'])} className="max-w-56">{STATUSES.map((s) => <option key={s}>{s}</option>)}</Select>
        {status === 'claimed' && (<div><label htmlFor="owner" className="mb-1 block text-sm font-normal">Claimed by</label>
          <Select id="owner" value={owner} onChange={(e) => setOwner(e.target.value)} className="max-w-72"><option value="">Choose a manager</option>
            {(users.data ?? []).filter((u) => u.role === 'manager' && u.status === 'active').map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select><Err k="owner" /></div>)}
      </section>

      {create.error && <p role="alert" className="text-sm text-error">{(create.error as Error).message}</p>}
      <div className="flex gap-3"><Button disabled={create.isPending} onClick={submit}>Register location</Button><Link to="/admin/locations" className={buttonClasses('ghost')}>Cancel</Link></div>
    </div>
  );
}
