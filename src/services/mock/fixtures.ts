import type { Appointment, FeedCard, Follow, Listing, Location, User } from '@/domain/schemas';

const u = (id: string, name: string, role: User['role'], status: User['status'] = 'active', followers = 0, following = 0): User => ({
  id, name, email: `${name.toLowerCase().replace(/\s/g, '.')}@example.com`, role, status, followers, following, createdAt: '2026-09-14', plan: 'free',
});

// TODO(stage-8): Replace mock with live users endpoint (green-auth)
export const users: User[] = [
  u('ad1', 'Ada Okafor', 'admin'), u('m1', 'Tunde Bello', 'manager', 'active', 120, 14),
  u('m2', 'Ngozi Eze', 'manager', 'pending'), u('a1', 'Femi Adeyemi', 'agent', 'active', 340, 88),
  u('a2', 'Chioma Nwosu', 'agent', 'active', 215, 61), u('a3', 'Ibrahim Musa', 'agent', 'suspended', 90, 40),
  u('c1', 'Zainab Yusuf', 'client', 'active', 4, 12), u('c2', 'Emeka Obi', 'client', 'active', 2, 9),
  u('c3', 'Kemi Ajayi', 'client', 'banned', 0, 3), u('t1', 'Sade Johnson', 'tenant'),
];

['a1', 'a2'].forEach((id) => { users.find((x) => x.id === id)!.plan = 'pro'; });

// TODO(stage-8): Replace mock with live follower graph
export const follows: Follow[] = [
  { followerId: 'a1', followeeId: 'c1' }, { followerId: 'a1', followeeId: 'm1' },
  { followerId: 'a2', followeeId: 'c1' }, { followerId: 'a2', followeeId: 'm1' },
  { followerId: 'a3', followeeId: 'm1' }, { followerId: 'a1', followeeId: 'c2' },
];

// TODO(stage-5): Replace mock with live location registry
export const locations: Location[] = [
  { compositeId: 'NG:LA:IKJ:ALM:ADE-12', status: 'claimed', lat: 6.6018, lng: 3.3515, claimedBy: 'm1' },
  { compositeId: 'NG:LA:IKJ:ALM:ADE-14', status: 'unclaimed', lat: 6.6025, lng: 3.3522, claimedBy: null },
  { compositeId: 'NG:LA:LEK:AJA:BLK-03', status: 'claimed', lat: 6.4698, lng: 3.5852, claimedBy: 'm1' },
  { compositeId: 'NG:LA:LEK:AJA:BLK-04', status: 'blocked', lat: 6.4705, lng: 3.5861, claimedBy: null },
  { compositeId: 'NG:FC:ABJ:WUS:PLT-21', status: 'unclaimed', lat: 9.0765, lng: 7.4898, claimedBy: null },
  { compositeId: 'NG:FC:ABJ:WUS:PLT-22', status: 'banned', lat: 9.0771, lng: 7.4905, claimedBy: null },
  { compositeId: 'NG:RV:PHC:GRA:OLD-07', status: 'unmarked', lat: 4.8156, lng: 7.0498, claimedBy: null },
];

// TODO(stage-4 follow-up): Replace mock with live listings (stage-8); media are labels, not real files
const media = ['Front elevation', 'Living room', 'Floor plan'];
const L = (id: string, title: string, authorId: string, loc: string, price: number, status: Listing['status'], extra: Partial<Listing> = {}): Listing =>
  ({ id, title, authorId, locationCompositeId: loc, price, status, featured: false, priority: 0, visible: true, media, boostEndsAt: null, ...extra });
export const listings: Listing[] = [
  L('l1', '3-bed duplex, Alimosho', 'm1', 'NG:LA:IKJ:ALM:ADE-12', 65000000, 'active', { featured: true, priority: 1, boostEndsAt: '2026-12-20T00:00:00Z' }),
  L('l2', 'Studio flat, Ajah', 'm1', 'NG:LA:LEK:AJA:BLK-03', 2400000, 'pending'),
  L('l3', '2-bed terrace, Wuse', 'm2', 'NG:FC:ABJ:WUS:PLT-21', 38000000, 'flagged'),
  L('l4', 'Land, GRA Phase 2', 'm1', 'NG:RV:PHC:GRA:OLD-07', 90000000, 'archived', { visible: false, rejectionReason: 'Owner request: sold off-platform' }),
  L('l5', '4-bed villa, Ajah', 'm1', 'NG:LA:LEK:AJA:BLK-04', 120000000, 'pending'),
  L('l6', '1-bed apartment, Alimosho', 'm1', 'NG:LA:IKJ:ALM:ADE-12', 1800000, 'active'),
];

// TODO(stage-4 follow-up): Replace mock with live appointments (stage-8)
const A = (id: string, clientId: string, listingId: string, agent: string | null, at: string | null, status: Appointment['status'], requestedAt: string, sync: Appointment['calendarSync'], notifyCount = 1): Appointment =>
  ({ id, clientId, listingId, assignedAgentId: agent, scheduledAt: at, status, reminderMinutes: 30, requestedAt, calendarSync: sync, notifyCount });
export const appointments: Appointment[] = [
  A('p1', 'c1', 'l1', 'a1', '2026-12-09T10:00:00Z', 'confirmed', '2026-12-05T09:00:00Z', 'synced'),
  A('p2', 'c2', 'l2', null, null, 'pending', '2026-12-07T09:00:00Z', 'not_scheduled'),
  A('p3', 'c1', 'l4', 'a2', '2026-11-28T14:00:00Z', 'completed', '2026-11-24T09:00:00Z', 'synced'),
  A('p4', 'c2', 'l3', null, null, 'expired', '2026-11-20T09:00:00Z', 'not_scheduled', 2),
  A('p5', 'c1', 'l6', 'a2', '2026-12-02T11:00:00Z', 'disputed', '2026-11-29T09:00:00Z', 'failed'),
];

// TODO(stage-8): Replace mock with live feed campaigns and engagement metrics
const F = (id: string, category: FeedCard['category'], title: string, body: string, role: FeedCard['audience']['role'], regional: string | null, status: FeedCard['status'],
  m: [number, number, number], extra: Partial<FeedCard> = {}): FeedCard => ({
  id, category, title, body, audience: { role, regional }, status, pinned: false, scheduledAt: null, mediaName: null, mediaUrl: null, ad: null,
  metrics: { impressions: m[0], clicks: m[1], dismissals: m[2] }, createdAt: '2026-11-20T09:00:00Z', ...extra,
});
export const feeds: FeedCard[] = [
  F('f1', 'marketing', 'Year-end featured homes', 'Browse this month\'s top verified homes, hand-picked by our team.', 'all', null, 'active', [12840, 964, 210], { pinned: true }),
  F('f2', 'tips', 'First-time renter checklist', 'Seven things to check before you sign a tenancy agreement.', 'client', 'ALM', 'scheduled', [0, 0, 0], { scheduledAt: '2026-12-15T08:00:00Z' }),
  F('f3', 'sponsored', 'Mortgage partner offer', 'Pre-qualify for a home loan in minutes with our partner bank.', 'client', 'ALM', 'paused', [4200, 120, 300], { ad: { advertiser: 'Heritage Bank', category: 'finance', pricing: 'cpm', rate: 2500, trigger: 'confirmed' } }),
  F('f4', 'general', 'Scheduled maintenance notice', 'The platform will be briefly unavailable on Sunday night.', 'all', null, 'archived', [9000, 350, 80]),
  F('f5', 'tips', 'Confirming mutual follows', 'Check that you follow both the client and the listing author before accepting.', 'agent', null, 'active', [3100, 402, 45]),
  F('f6', 'marketing', 'New listings in Ajah', 'Fresh verified listings just landed in your area.', 'all', 'AJA', 'active', [2200, 310, 60]),
];

import type { AuditEntry } from '@/domain/schemas';
// TODO(stage-8): Replace mock with live audit log endpoint
export const auditSeed: AuditEntry[] = [
  { id: 'e1', actorId: 'ad1', action: 'listing.approved', targetType: 'listing', targetId: 'l1', at: '2026-12-04T09:12:00Z' },
  { id: 'e2', actorId: 'ad1', action: 'location.bulk_import', targetType: 'location', targetId: '46 rows', at: '2026-12-03T15:40:00Z' },
  { id: 'e3', actorId: 'ad1', action: 'user.suspended', targetType: 'user', targetId: 'a3', reason: 'Repeated no-shows at inspections', at: '2026-12-02T11:05:00Z' },
  { id: 'e4', actorId: 'ad1', action: 'user.banned', targetType: 'user', targetId: 'c3', reason: 'Fraudulent enquiries', at: '2026-11-30T08:30:00Z' },
  { id: 'e5', actorId: 'ad1', action: 'appointment.override', targetType: 'appointment', targetId: 'p2', reason: 'No mutual agent available', at: '2026-11-29T16:20:00Z' },
];

// TODO(stage-8): Replace mock with live wallet ledger
export const walletSeed: Record<string, { balance: number; launchGranted: boolean; topUps: number; spent: number }> = {
  m1: { balance: 112_000, launchGranted: true, topUps: 2, spent: 126_000 },
};
// TODO(stage-8): Replace mock with live analytics (promo lift, retention, closing-service volume)
export const commercialMetrics = { promoLift: 1.8, ndr: 98, serviceVolumeNgn: 48_000_000 };
