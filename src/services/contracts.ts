import type { Appointment, AuditEntry, FeedCard, Listing, Location, Role, User } from '@/domain/schemas';

export interface OverviewStats {
  users: { total: number; byRole: Record<string, number> };
  locations: { claimed: number; unclaimed: number };
  listings: { active: number };
  appointments: { scheduled: number; completed: number };
  feeds: { active: number };
  trends: Record<'users' | 'locations' | 'listings' | 'appointments' | 'feeds', number>;
  conversion: { requested: number; confirmed: number; completed: number };
  regions: { region: string; count: number }[];
}

export interface UserDetail {
  user: User;
  docs: { name: string; status: 'verified' | 'pending' }[];
  agentsFollowing: number;
  activity: { at: string; text: string }[];
}

export type AccountStatus = User['status'];
export type FeedDraft = Pick<FeedCard, 'category' | 'title' | 'body' | 'audience' | 'scheduledAt' | 'mediaName' | 'mediaUrl' | 'ad'>;
export interface Wallet { user: User; balance: number; launchGranted: boolean; topUps: number; spent: number }
export interface GateRow { key: string; short: string; label: string; target: number; unit: '%' | 'x' | ''; actual: number; met: boolean }
export interface PhaseStatus { id: number; name: string; months: string; unlocks: string; gates: GateRow[]; allMet: boolean }
export interface PlanRow { user: User; claims: number; claimLimit: number | null }
export interface RevenueMix { pillars: { key: string; label: string; amount: number; note: string }[]; total: number }
export interface CapStatus { regional: string; used: number; limit: number; wallet: number | null }
export interface AgentEligibility { agent: User; eligible: boolean }

export interface AdminApi {
  overview: { stats(): Promise<OverviewStats> };
  audit: { list(limit?: number): Promise<AuditEntry[]> };
  users: {
    list(): Promise<User[]>;
    get(id: string): Promise<UserDetail>;
    setStatus(id: string, status: AccountStatus, reason?: string): Promise<User>;
    setRole(id: string, role: Role): Promise<User>;
  };
  listings: {
    list(): Promise<Listing[]>;
    setStatus(id: string, status: Listing['status'], reason?: string): Promise<Listing>;
    setFeatured(id: string, featured: boolean, priority: number): Promise<Listing>;
    setVisible(id: string, visible: boolean): Promise<Listing>;
  };
  locations: {
    list(): Promise<Location[]>;
    create(draft: Location): Promise<Location>;
    bulkCreate(drafts: Location[]): Promise<{ created: number; skipped: number }>;
    setStatus(compositeId: string, status: Location['status'], reason?: string): Promise<Location>;
  };
  appointments: {
    list(): Promise<Appointment[]>;
    eligibility(id: string): Promise<AgentEligibility[]>;
    assignAgent(id: string, agentId: string, opts: { bypass: boolean; reason?: string; scheduledAt?: string }): Promise<Appointment>;
    renotify(id: string): Promise<Appointment>;
  };
  commercial: {
    gates(): Promise<{ current: number; phases: PhaseStatus[] }>;
    advancePhase(override?: { reason: string }): Promise<number>;
    wallets(): Promise<Wallet[]>;
    grantLaunchCredit(userId: string): Promise<Wallet>;
    topUp(userId: string, bundleIndex: number): Promise<Wallet>;
    capStatus(listingId: string): Promise<CapStatus>;
    boostListing(id: string, opts: { days: number; priority: number; complimentary: boolean; reason?: string }): Promise<Listing>;
    plans(): Promise<PlanRow[]>;
    setPlan(userId: string, plan: User['plan'], reason?: string): Promise<User>;
    revenue(): Promise<RevenueMix>;
  };
  feeds: {
    list(): Promise<FeedCard[]>;
    save(draft: FeedDraft, id?: string): Promise<FeedCard>;
    setStatus(id: string, status: FeedCard['status']): Promise<FeedCard>;
    setPinned(id: string, pinned: boolean): Promise<FeedCard>;
    remove(id: string): Promise<void>;
  };
}
