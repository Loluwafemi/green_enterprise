import type { AdminApi } from '../contracts';
import type { FeedCard } from '@/domain/schemas';

import { parseLocationId } from '@/domain/locationId';
import { mutualAgents } from '@/domain/rules';
import { follows } from './fixtures';
import { db, wait, count, need, log, regionalOf } from './db';
import { commercialMock } from './commercial';
import { PRICING } from '@/domain/pricing';


export const mockApi: AdminApi = {
  overview: {
    // TODO(stage-8): trends stay hardcoded until the live stats endpoint exists
    stats: () => {
      const regions: Record<string, number> = {};
      db.listings.forEach((l) => {
        const p = parseLocationId(l.locationCompositeId);
        if (p.ok) regions[p.parts.regional] = (regions[p.parts.regional] ?? 0) + 1;
      });
      const a = db.appointments;
      return wait({
        users: { total: db.users.length, byRole: db.users.reduce<Record<string, number>>((m, x) => ({ ...m, [x.role]: (m[x.role] ?? 0) + 1 }), {}) },
        locations: { claimed: count(db.locations, (l) => l.status === 'claimed'), unclaimed: count(db.locations, (l) => l.status === 'unclaimed') },
        listings: { active: count(db.listings, (l) => l.status === 'active') },
        appointments: { scheduled: count(a, (x) => x.status === 'confirmed'), completed: count(a, (x) => x.status === 'completed') },
        feeds: { active: count(db.feeds, (f) => f.status === 'active') },
        trends: { users: 8.4, locations: 3.1, listings: 5.6, appointments: -2.2, feeds: 0 },
        conversion: { requested: a.length, confirmed: count(a, (x) => x.status === 'confirmed' || x.status === 'completed'), completed: count(a, (x) => x.status === 'completed') },
        regions: Object.entries(regions).map(([region, n]) => ({ region, count: n })).sort((x, y) => y.count - x.count),
      });
    },
  },
  audit: { list: (limit = 5) => wait(db.audit.slice(0, limit)) },
  users: {
    list: () => wait(db.users.map((u) => ({ ...u }))),
    get: (id) => {
      const user = need(db.users, id, 'User');
      const names = user.role === 'manager' ? ['Government ID', 'Proof of property authority'] : user.role === 'agent' ? ['Government ID', 'Agent licence'] : ['Government ID'];
      return wait({
        user: { ...user },
        docs: names.map((name) => ({ name, status: user.status === 'pending' ? ('pending' as const) : ('verified' as const) })),
        agentsFollowing: count(follows, (f) => f.followeeId === id && db.users.find((u) => u.id === f.followerId)?.role === 'agent'),
        activity: [
          ...db.audit.filter((e) => e.targetType === 'user' && e.targetId === id).map((e) => ({ at: e.at, text: e.reason ? `${e.action} (${e.reason})` : e.action })),
          { at: user.createdAt, text: 'Joined the platform' },
        ],
      });
    },
    setStatus: (id, status, reason) => { const u = need(db.users, id, 'User'); u.status = status; log('user', `user.${status}`, id, reason); return wait({ ...u }, 300); },
    setRole: (id, role) => { const u = need(db.users, id, 'User'); const from = u.role; u.role = role; log('user', 'user.role_changed', id, `${from} to ${role}`); return wait({ ...u }, 300); },
  },
  listings: {
    list: () => wait(db.listings.map((l) => ({ ...l }))),
    setStatus: (id, status, reason) => {
      const l = need(db.listings, id, 'Listing');
      l.status = status;
      l.rejectionReason = reason;
      if (status === 'active' && !reason) l.visible = true;
      if (status === 'archived' || status === 'rejected') { l.featured = false; l.visible = false; }
      log('listing', `listing.${status}`, id, reason);
      return wait({ ...l }, 300);
    },
    setFeatured: (id, featured, priority) => {
      const l = need(db.listings, id, 'Listing');
      if (featured && !l.featured) return Promise.reject(new Error('Use a boost to feature a listing so the cap and wallet are applied.'));
      l.featured = featured; l.priority = featured ? priority : 0;
      if (!featured) l.boostEndsAt = null;
      log('listing', featured ? 'listing.reprioritised' : 'listing.unfeatured', id, featured ? `Priority ${priority}` : undefined);
      return wait({ ...l }, 300);
    },
    setVisible: (id, visible) => { const l = need(db.listings, id, 'Listing'); l.visible = visible; log('listing', visible ? 'listing.shown' : 'listing.hidden', id); return wait({ ...l }, 300); },
  },
  locations: {
    list: () => wait(db.locations.map((l) => ({ ...l }))),
    create: (draft) => {
      if (db.locations.some((l) => l.compositeId === draft.compositeId)) return Promise.reject(new Error('That composite ID is already registered.'));
      const owner = draft.claimedBy ? db.users.find((u) => u.id === draft.claimedBy) : null;
      if (owner && owner.plan === 'free' && count(db.locations, (l) => l.claimedBy === owner.id) >= PRICING.freeClaimLimit)
        return Promise.reject(new Error(`${owner.name} is on the free plan, which allows ${PRICING.freeClaimLimit} claimed locations. Move them to Enterprise first.`));
      db.locations.unshift({ ...draft });
      log('location', 'location.created', draft.compositeId, `Status ${draft.status}`);
      return wait({ ...draft }, 300);
    },
    bulkCreate: (drafts) => {
      const have = new Set(db.locations.map((l) => l.compositeId));
      const added: typeof drafts = []; let skipped = 0;
      for (const d of drafts) {
        const owner = d.claimedBy ? db.users.find((u) => u.id === d.claimedBy) : null;
        const claims = owner ? count(db.locations, (l) => l.claimedBy === owner.id) + count(added, (a) => a.claimedBy === owner.id) : 0;
        if (have.has(d.compositeId) || (owner && owner.plan === 'free' && claims >= PRICING.freeClaimLimit)) { skipped += 1; continue; }
        added.push(d);
      }
      db.locations.unshift(...added.map((d) => ({ ...d })));
      log('location', 'location.bulk_import', `${added.length} rows`, skipped ? `${skipped} skipped` : undefined);
      return wait({ created: added.length, skipped }, 500);
    },
    setStatus: (compositeId, status, reason) => {
      const l = db.locations.find((x) => x.compositeId === compositeId);
      if (!l) return Promise.reject(new Error('Location not found'));
      l.status = status;
      if (status === 'unclaimed' || status === 'unmarked') l.claimedBy = null;
      log('location', `location.${status}`, compositeId, reason);
      return wait({ ...l }, 300);
    },
  },
  appointments: {
    list: () => wait(db.appointments.map((a) => ({ ...a }))),
    eligibility: (id) => {
      const a = need(db.appointments, id, 'Appointment');
      const author = need(db.listings, a.listingId, 'Listing').authorId;
      const agents = db.users.filter((u) => u.role === 'agent' && u.status === 'active');
      const ok = new Set(mutualAgents(follows, a.clientId, author, agents.map((x) => x.id)));
      return wait(agents.map((agent) => ({ agent: { ...agent }, eligible: ok.has(agent.id) }))
        .sort((x, y) => Number(y.eligible) - Number(x.eligible) || Number(y.agent.plan === 'pro') - Number(x.agent.plan === 'pro')));
    },
    assignAgent: (id, agentId, opts) => {
      const a = need(db.appointments, id, 'Appointment');
      const author = need(db.listings, a.listingId, 'Listing').authorId;
      const eligible = mutualAgents(follows, a.clientId, author, [agentId]).length === 1;
      if (!eligible && !opts.bypass) return Promise.reject(new Error('This agent is not a mutual agent. Turn on the admin bypass and give a reason.'));
      a.assignedAgentId = agentId;
      if (opts.scheduledAt) { a.scheduledAt = opts.scheduledAt; a.status = 'confirmed'; a.calendarSync = 'pending'; }
      a.notifyCount += 1;
      log('appointment', opts.bypass && !eligible ? 'appointment.override' : 'appointment.assigned', id, opts.reason ?? `Agent ${agentId}`);
      return wait({ ...a }, 300);
    },
    renotify: (id) => { const a = need(db.appointments, id, 'Appointment'); a.notifyCount += 1; log('appointment', 'appointment.renotified', id); return wait({ ...a }, 300); },
  },
  commercial: commercialMock,
  feeds: {
    list: () => wait(db.feeds.map((f) => ({ ...f }))),
    save: (draft, id) => {
      if (draft.category === 'sponsored') {
        if (!draft.ad) return Promise.reject(new Error('Sponsored ads need advertiser, category, pricing and rate.'));
        if (!draft.audience.regional) return Promise.reject(new Error('Sponsored ads must target a RegionalID so they stay relevant.'));
        if (!id && db.phase < 4) return Promise.reject(new Error('Sponsored feeds start in Phase 4. Advance the phase in Commercial first.'));
      }
      const future = !!draft.scheduledAt && Date.parse(draft.scheduledAt) > Date.now();
      if (id) {
        const f = need(db.feeds, id, 'Broadcast');
        Object.assign(f, { ...draft, audience: { ...draft.audience } });
        if (future) f.status = 'scheduled'; else if (f.status === 'scheduled') f.status = 'active';
        log('feed', 'feed.updated', id);
        return wait({ ...f }, 300);
      }
      const f: FeedCard = { id: `f${Date.now()}`, ...draft, audience: { ...draft.audience }, status: future ? 'scheduled' : 'active', pinned: false, metrics: { impressions: 0, clicks: 0, dismissals: 0 }, createdAt: new Date().toISOString() };
      db.feeds.unshift(f);
      log('feed', 'feed.created', f.id, f.category);
      return wait({ ...f }, 300);
    },
    setStatus: (id, status) => {
      const f = need(db.feeds, id, 'Broadcast');
      f.status = status === 'active' && f.scheduledAt && Date.parse(f.scheduledAt) > Date.now() ? 'scheduled' : status;
      log('feed', `feed.${status}`, id);
      return wait({ ...f }, 300);
    },
    setPinned: (id, pinned) => { const f = need(db.feeds, id, 'Broadcast'); f.pinned = pinned; log('feed', pinned ? 'feed.pinned' : 'feed.unpinned', id); return wait({ ...f }, 300); },
    remove: (id) => { need(db.feeds, id, 'Broadcast'); db.feeds = db.feeds.filter((f) => f.id !== id); log('feed', 'feed.deleted', id); return wait(undefined, 300); },
  },
};
