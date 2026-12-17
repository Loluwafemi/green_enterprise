import type { AdminApi } from '../contracts';
import { adRevenue, PHASES, PRICING } from '@/domain/pricing';
import { commercialMetrics } from './fixtures';
import { count, db, log, need, regionalOf, wait, wallet } from './db';

const activeManagers = () => db.users.filter((u) => u.role === 'manager' && u.status === 'active');
const phaseGuard = (min: number, what: string) => {
  if (db.phase < min) throw new Error(`${what} starts in Phase ${min}. You are in Phase ${db.phase}. Advance the phase first.`);
};
const claimsOf = (userId: string) => count(db.locations, (l) => l.claimedBy === userId);
const slots = (regional: string) => {
  const active = db.listings.filter((l) => l.status === 'active' && regionalOf(l.locationCompositeId) === regional);
  // Cap is 20% of the regional feed, with at least one slot so small regions can still feature a listing (assumed)
  return { used: count(active, (l) => l.featured), limit: Math.max(1, Math.floor(active.length * PRICING.promoCapShare)) };
};

export const commercialMock: AdminApi['commercial'] = {
  gates: () => {
    const active = db.listings.filter((l) => l.status === 'active');
    const onClaimed = count(active, (l) => db.locations.find((x) => x.compositeId === l.locationCompositeId)?.status === 'claimed');
    const managers = activeManagers();
    const agents = db.users.filter((u) => u.role === 'agent' && u.status === 'active');
    const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
    const metrics: Record<string, number> = {
      claimedShare: pct(onClaimed, active.length), completed: count(db.appointments, (a) => a.status === 'completed'),
      topupRepeat: pct(count(managers, (m) => (db.wallets[m.id]?.topUps ?? 0) >= 2), managers.length),
      promoLift: commercialMetrics.promoLift, proConversion: pct(count(agents, (a) => a.plan === 'pro'), agents.length), ndr: commercialMetrics.ndr,
    };
    const phases = PHASES.map((p) => {
      const gates = p.gates.map((g) => ({ ...g, actual: metrics[g.key], met: metrics[g.key] >= g.target }));
      return { id: p.id, name: p.name, months: p.months, unlocks: p.unlocks, gates, allMet: gates.every((g) => g.met) };
    });
    return wait({ current: db.phase, phases });
  },
  advancePhase: async (override) => {
    if (db.phase >= 4) throw new Error('Already in the final phase.');
    const { phases } = await commercialMock.gates();
    const met = phases[db.phase - 1].allMet;
    if (!met && (override?.reason.trim().length ?? 0) < 5) throw new Error('Gates are not met. Give an override reason of at least 5 characters.');
    db.phase += 1;
    log('commercial', 'commercial.phase_advanced', `phase-${db.phase}`, met ? 'All gates met' : `Override: ${override!.reason.trim()}`);
    return db.phase;
  },
  wallets: () => wait(activeManagers().map((user) => ({ user: { ...user }, ...wallet(user.id) }))),
  grantLaunchCredit: async (userId) => {
    phaseGuard(2, 'The credit wallet');
    const u = need(db.users, userId, 'Manager'); const w = wallet(userId);
    if (w.launchGranted) return Promise.reject(new Error('This manager already received the launch credit.'));
    w.balance += PRICING.launchCredit; w.launchGranted = true;
    log('commercial', 'wallet.launch_credit', userId, `Credited ${PRICING.launchCredit}`);
    return wait({ user: { ...u }, ...w }, 300);
  },
  topUp: async (userId, i) => {
    phaseGuard(2, 'The credit wallet');
    const bundle = PRICING.topUpBundles[i]; const u = need(db.users, userId, 'Manager'); const w = wallet(userId);
    if (!bundle) return Promise.reject(new Error('Choose a top-up bundle.'));
    w.balance += bundle.get; w.topUps += 1;
    log('commercial', 'wallet.top_up', userId, `Paid ${bundle.pay}, credited ${bundle.get}`);
    return wait({ user: { ...u }, ...w }, 300);
  },
  capStatus: async (listingId) => {
    const l = need(db.listings, listingId, 'Listing'); const regional = regionalOf(l.locationCompositeId);
    return wait({ regional, ...slots(regional), wallet: db.wallets[l.authorId]?.balance ?? 0 });
  },
  boostListing: async (id, opts) => {
    phaseGuard(2, 'Promoted listings');
    const l = need(db.listings, id, 'Listing'); const boost = PRICING.boosts.find((b) => b.days === opts.days);
    if (!boost) return Promise.reject(new Error('Choose a boost length.'));
    if (l.status !== 'active') return Promise.reject(new Error('Only active listings can be promoted.'));
    const s = slots(regionalOf(l.locationCompositeId));
    if (!l.featured && s.used >= s.limit) return Promise.reject(new Error(`Promoted slots are full in this region (${s.used} of ${s.limit}). The cap keeps organic discovery fair.`));
    const w = wallet(l.authorId);
    if (opts.complimentary) { if ((opts.reason?.trim().length ?? 0) < 5) return Promise.reject(new Error('Complimentary boosts need a reason of at least 5 characters.')); }
    else if (w.balance < boost.cost) return Promise.reject(new Error(`The manager's wallet has ${w.balance} but this boost costs ${boost.cost}. Top up first or make it complimentary.`));
    else { w.balance -= boost.cost; w.spent += boost.cost; }
    l.featured = true; l.priority = opts.priority; l.boostEndsAt = new Date(Date.now() + opts.days * 86_400_000).toISOString();
    log('listing', 'listing.boosted', id, opts.complimentary ? `${opts.days} days, complimentary: ${opts.reason!.trim()}` : `${opts.days} days, ${boost.cost} from wallet`);
    return wait({ ...l }, 300);
  },
  plans: () => wait(db.users.filter((u) => (u.role === 'agent' || u.role === 'manager') && u.status === 'active').map((user) => ({
    user: { ...user }, claims: user.role === 'manager' ? claimsOf(user.id) : 0,
    claimLimit: user.role === 'manager' && user.plan === 'free' ? PRICING.freeClaimLimit : null,
  }))),
  setPlan: async (userId, plan, reason) => {
    const u = need(db.users, userId, 'User');
    if (plan === 'pro' && u.role !== 'agent') return Promise.reject(new Error('The Pro plan is for agents.'));
    if (plan === 'enterprise' && u.role !== 'manager') return Promise.reject(new Error('The Enterprise plan is for property managers.'));
    if (plan !== 'free') phaseGuard(3, 'Paid plans');
    const from = u.plan; u.plan = plan; // downgrades never delete data or location IDs (grace-period rule)
    log('user', plan === 'free' ? 'plan.downgraded' : 'plan.upgraded', userId, `${from} to ${plan}${reason ? `: ${reason}` : ''}`);
    return wait({ ...u }, 300);
  },
  revenue: () => {
    const proAgents = count(db.users, (u) => u.plan === 'pro'); const ent = count(db.users, (u) => u.plan === 'enterprise');
    const monthlyAsAnnual = PRICING.proMonthly * 12;
    const pillars = [
      { key: 'boosts', label: 'Promoted listings', amount: Object.values(db.wallets).reduce((a, w) => a + w.spent, 0), note: 'Wallet credits spent on boosts' },
      { key: 'subs', label: 'Pro and Enterprise plans', amount: proAgents * monthlyAsAnnual + ent * PRICING.enterpriseSeatAnnual, note: `${proAgents} Pro agents, ${ent} Enterprise seats, annualised at list price` },
      { key: 'ads', label: 'Sponsored feeds', amount: db.feeds.reduce((a, f) => a + adRevenue(f), 0), note: 'Estimated from impressions and clicks' },
      { key: 'closing', label: 'Closing services', amount: Math.round(commercialMetrics.serviceVolumeNgn * PRICING.takeRate), note: `${PRICING.takeRate * 100}% take rate on mock service volume` },
    ];
    return wait({ pillars, total: pillars.reduce((a, p) => a + p.amount, 0) });
  },
};
