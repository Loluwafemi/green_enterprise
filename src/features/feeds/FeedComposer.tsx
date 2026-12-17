import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/services';
import { go, toast } from '@/stores/feedback';
import type { FeedCard } from '@/domain/schemas';
import { parseLocationId } from '@/domain/locationId';
import { CATEGORY_LABEL } from '@/domain/feeds';
import { AD_CATEGORIES, PRICING } from '@/domain/pricing';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input, Select, Textarea } from '@/components/ui/Fields';
import { FeedCardView } from './FeedCardView';

const ROLES: [FeedCard['audience']['role'], string][] = [['all', 'All users'], ['client', 'Clients'], ['agent', 'Agents only'], ['manager', 'Property managers'], ['tenant', 'Tenants']];
const pad = (n: number) => String(n).padStart(2, '0');
const toLocal = (iso: string) => { const d = new Date(iso); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const MAX_IMAGE = 1_000_000;

/** Render with key so the form resets for each broadcast. */
export function FeedComposer({ open, card, onClose }: { open: boolean; card: FeedCard | null; onClose: () => void }) {
  const qc = useQueryClient();
  const locs = useQuery({ queryKey: ['locations'], queryFn: () => api.locations.list() });
  const regions = useMemo(() => [...new Set((locs.data ?? []).flatMap((l) => { const p = parseLocationId(l.compositeId); return p.ok ? [p.parts.regional] : []; }))].sort(), [locs.data]);

  const gates = useQuery({ queryKey: ['commercial', 'gates'], queryFn: () => api.commercial.gates() });
  const phase = gates.data?.current ?? 4;
  const [advertiser, setAdvertiser] = useState(card?.ad?.advertiser ?? '');
  const [adCat, setAdCat] = useState<NonNullable<FeedCard['ad']>['category']>(card?.ad?.category ?? 'finance');
  const [pricing, setPricing] = useState<'cpm' | 'cpc'>(card?.ad?.pricing ?? 'cpm');
  const [rate, setRate] = useState(String(card?.ad?.rate ?? PRICING.adRates.cpm));
  const [trigger, setTrigger] = useState<NonNullable<FeedCard['ad']>['trigger']>(card?.ad?.trigger ?? 'confirmed');
  const [category, setCategory] = useState<FeedCard['category']>(card?.category ?? 'marketing');
  const [title, setTitle] = useState(card?.title ?? '');
  const [body, setBody] = useState(card?.body ?? '');
  const [role, setRole] = useState<FeedCard['audience']['role']>(card?.audience.role ?? 'all');
  const [regional, setRegional] = useState(card?.audience.regional ?? '');
  const [mode, setMode] = useState<'now' | 'later'>(card?.scheduledAt ? 'later' : 'now');
  const [when, setWhen] = useState(card?.scheduledAt ? toLocal(card.scheduledAt) : '');
  const [media, setMedia] = useState<{ name: string; url: string } | null>(card?.mediaUrl ? { name: card.mediaName ?? 'image', url: card.mediaUrl } : null);
  const [mediaError, setMediaError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const errors: Record<string, string> = {};
  if (title.trim().length < 3) errors.title = 'Add a title of at least 3 characters.';
  if (body.trim().length < 10) errors.body = 'Write a message of at least 10 characters.';
  if (mode === 'later' && (!when || Date.parse(when) <= Date.now())) errors.when = 'Pick a date and time in the future.';
  const sponsored = category === 'sponsored';
  if (sponsored) {
    if (advertiser.trim().length < 2) errors.advertiser = 'Name the advertiser.';
    if (!(Number(rate) > 0)) errors.rate = 'Enter a rate above zero.';
    if (!regional) errors.region = 'Sponsored ads must target a RegionalID so they stay relevant.';
  }
  const locked = sponsored && !card && phase < 4;
  const ad: FeedCard['ad'] = sponsored ? { advertiser: advertiser.trim(), category: adCat, pricing, rate: Number(rate), trigger } : null;
  const scheduledAt = mode === 'later' && when ? new Date(when).toISOString() : null;

  const save = useMutation({
    mutationFn: () => api.feeds.save({ category, title: title.trim(), body: body.trim(), audience: { role, regional: regional || null }, scheduledAt, mediaName: media?.name ?? null, mediaUrl: media?.url ?? null, ad }, card?.id),
    onSuccess: () => { ['feeds', 'overview', 'audit'].forEach((k) => qc.invalidateQueries({ queryKey: [k] })); toast.success(card ? `Saved changes to "${title.trim()}".` : mode === 'later' ? `Scheduled "${title.trim()}".` : `Published "${title.trim()}".`); onClose(); },
  });

  function onFile(file?: File) {
    setMediaError('');
    if (!file) return;
    if (!file.type.startsWith('image/')) return setMediaError('Choose an image file.');
    if (file.size > MAX_IMAGE) return setMediaError('Images must be under 1 MB.');
    // TODO(stage-8): Replace mock with live media upload; this keeps a local data URL only
    const r = new FileReader();
    r.onload = () => setMedia({ name: file.name, url: String(r.result) });
    r.readAsDataURL(file);
  }
  const Err = ({ k }: { k: string }) => (submitted && errors[k] ? <p role="alert" className="mt-1 text-xs text-error">{errors[k]}</p> : null);
  const submit = () => { setSubmitted(true); if (!Object.keys(errors).length) go({ title: card ? 'Save these changes?' : mode === 'later' ? 'Schedule this broadcast?' : 'Publish this broadcast?', message: `"${title.trim()}" goes to ${role === 'all' ? 'all users' : role + 's'}${regional ? ' in ' + regional : ''}${mode === 'later' ? ' at the scheduled time' : card ? '' : ' right away'}.` }, () => save.mutate()); };

  return (
    <Modal open={open} onClose={onClose} size="xl" title={card ? 'Edit broadcast' : 'New broadcast'}>
      <div className="grid gap-8 lg:grid-cols-2">
        <div className="space-y-5">
          <div><label htmlFor="cat" className="mb-1 block text-sm font-normal">Category</label>
            <Select id="cat" value={category} onChange={(e) => setCategory(e.target.value as FeedCard['category'])}>{Object.entries(CATEGORY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></div>
          <div><label htmlFor="ttl" className="mb-1 block text-sm font-normal">Title</label><Input id="ttl" maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} /><Err k="title" /></div>
          <div><label htmlFor="msg" className="mb-1 block text-sm font-normal">Message</label><Textarea id="msg" maxLength={280} value={body} onChange={(e) => setBody(e.target.value)} />
            <p className="mt-1 text-right text-xs text-on-variant">{body.length}/280</p><Err k="body" /></div>
          <fieldset className="space-y-3"><legend className="text-sm font-normal">Audience</legend>
            <div className="grid grid-cols-2 gap-3">
              <Select aria-label="Who receives it" value={role} onChange={(e) => setRole(e.target.value as FeedCard['audience']['role'])}>{ROLES.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
              <Select aria-label="Regional ID" value={regional} onChange={(e) => setRegional(e.target.value)}><option value="">Any region</option>{regions.map((r) => <option key={r}>{r}</option>)}</Select>
            </div><Err k="region" /></fieldset>
          {sponsored && (
            <fieldset className="space-y-3 rounded-xl bg-surface-low p-4"><legend className="px-1 text-sm font-normal">Sponsor details</legend>
              {locked && <p role="alert" className="text-sm text-error">Sponsored feeds start in Phase 4. You are in Phase {phase}. Advance the phase under Commercial first.</p>}
              <div><label htmlFor="adv" className="mb-1 block text-sm">Advertiser</label><Input id="adv" value={advertiser} onChange={(e) => setAdvertiser(e.target.value)} /><Err k="advertiser" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label htmlFor="adc" className="mb-1 block text-sm">Category (housing-adjacent only)</label><Select id="adc" value={adCat} onChange={(e) => setAdCat(e.target.value as typeof adCat)}>{AD_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Select></div>
                <div><label htmlFor="adt" className="mb-1 block text-sm">Show it</label><Select id="adt" value={trigger} onChange={(e) => setTrigger(e.target.value as typeof trigger)}><option value="confirmed">After an inspection is confirmed</option><option value="completed">After an inspection is completed</option><option value="any">Any time</option></Select></div>
                <div><label htmlFor="adp" className="mb-1 block text-sm">Pricing</label><Select id="adp" value={pricing} onChange={(e) => { const p = e.target.value as 'cpm' | 'cpc'; setPricing(p); setRate(String(PRICING.adRates[p])); }}><option value="cpm">CPM (per 1,000 views)</option><option value="cpc">CPC (per click)</option></Select></div>
                <div><label htmlFor="adr" className="mb-1 block text-sm">Rate (NGN)</label><Input id="adr" inputMode="numeric" value={rate} onChange={(e) => setRate(e.target.value)} /><Err k="rate" /></div>
              </div>
            </fieldset>)}
          <fieldset className="space-y-3"><legend className="text-sm font-normal">Publishing</legend>
            <div className="flex gap-5 text-sm">
              <label className="flex items-center gap-2"><input type="radio" name="mode" checked={mode === 'now'} onChange={() => setMode('now')} />Publish now</label>
              <label className="flex items-center gap-2"><input type="radio" name="mode" checked={mode === 'later'} onChange={() => setMode('later')} />Schedule</label>
            </div>
            {mode === 'later' && <><Input aria-label="Publish at" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} className="max-w-64" /><Err k="when" /></>}
          </fieldset>
          <div className="space-y-2"><label htmlFor="img" className="block text-sm font-normal">Image (optional)</label>
            <input id="img" type="file" accept="image/*" onChange={(e) => onFile(e.target.files?.[0])} className="block w-full text-sm file:mr-4 file:rounded-full file:border-0 file:bg-surface-highest file:px-5 file:py-2.5 file:font-normal" />
            {media && <p className="text-sm text-on-variant">{media.name} <button className="ml-2 font-normal text-tertiary-variant" onClick={() => setMedia(null)}>Remove</button></p>}
            {mediaError && <p role="alert" className="text-xs text-error">{mediaError}</p>}</div>
        </div>

        <div className="space-y-4 lg:sticky lg:top-0 lg:self-start">
          <h3 className="text-lg">Live preview</h3>
          <FeedCardView card={{ category, title, body, audience: { role, regional: regional || null }, status: mode === 'later' ? 'scheduled' : 'active', pinned: card?.pinned ?? false, scheduledAt, mediaUrl: media?.url ?? null, ad }} />
          {save.error && <p role="alert" className="text-sm text-error">{(save.error as Error).message}</p>}
          <div className="flex gap-3"><Button disabled={save.isPending || locked} onClick={submit}>{card ? 'Save changes' : mode === 'later' ? 'Schedule broadcast' : 'Publish broadcast'}</Button><Button variant="ghost" onClick={onClose}>Cancel</Button></div>
        </div>
      </div>
    </Modal>
  );
}
