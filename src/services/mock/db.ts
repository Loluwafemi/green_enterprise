import type { Appointment, AuditEntry, FeedCard, Listing, Location, User } from '@/domain/schemas';
import { appointments as apptSeed, auditSeed, feeds as feedSeed, listings as listingSeed, locations as locationSeed, users as userSeed, walletSeed } from './fixtures';

export interface WalletState { balance: number; launchGranted: boolean; topUps: number; spent: number }

// TODO(stage-8): Replace mock with live API; this in-memory state resets on reload
export const db: {
  users: User[]; listings: Listing[]; appointments: Appointment[]; locations: Location[]; feeds: FeedCard[];
  audit: AuditEntry[]; phase: number; wallets: Record<string, WalletState>;
} = {
  users: userSeed.map((u) => ({ ...u })), listings: listingSeed.map((l) => ({ ...l })),
  appointments: apptSeed.map((a) => ({ ...a })), locations: locationSeed.map((l) => ({ ...l })),
  feeds: feedSeed.map((f) => ({ ...f, audience: { ...f.audience }, metrics: { ...f.metrics } })), audit: [...auditSeed],
  phase: 2, // the commercial rollout starts at Phase 2 here so wallets and boosts can be tried
  wallets: Object.fromEntries(Object.entries(walletSeed).map(([k, v]) => [k, { ...v }])),
};

export const wait = <T>(v: T, ms = 250) => new Promise<T>((r) => setTimeout(() => r(v), ms));
export const count = <T>(xs: T[], p: (x: T) => boolean) => xs.filter(p).length;
export const need = <T extends { id: string }>(xs: T[], id: string, what: string): T => {
  const x = xs.find((i) => i.id === id);
  if (!x) throw new Error(`${what} ${id} not found`);
  return x;
};
export const log = (targetType: string, action: string, targetId: string, reason?: string) =>
  db.audit.unshift({ id: `e${Date.now()}${Math.random().toString(36).slice(2, 5)}`, actorId: 'ad1', action, targetType, targetId, reason, at: new Date().toISOString() } as AuditEntry);
export const wallet = (userId: string): WalletState => (db.wallets[userId] ??= { balance: 0, launchGranted: false, topUps: 0, spent: 0 });
export const regionalOf = (compositeId: string) => compositeId.split(':')[3] ?? '';
