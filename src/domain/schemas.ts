import { z } from 'zod';

export const Role = z.enum(['client', 'manager', 'agent', 'tenant', 'admin']);
export const UserStatus = z.enum(['active', 'pending', 'suspended', 'banned']);
export const User = z.object({
  id: z.string(), name: z.string(), email: z.string().email(), role: Role, status: UserStatus,
  followers: z.number(), following: z.number(), createdAt: z.string(),
  plan: z.enum(['free', 'pro', 'enterprise']),
});
export const Follow = z.object({ followerId: z.string(), followeeId: z.string() });

export const LocationStatus = z.enum(['claimed', 'unclaimed', 'blocked', 'banned', 'unmarked']);
export const Location = z.object({
  compositeId: z.string(), status: LocationStatus, lat: z.number(), lng: z.number(),
  claimedBy: z.string().nullable(),
});

export const ListingStatus = z.enum(['pending', 'active', 'flagged', 'archived', 'rejected']);
export const Listing = z.object({
  id: z.string(), title: z.string(), authorId: z.string(), locationCompositeId: z.string(),
  price: z.number(), status: ListingStatus, featured: z.boolean(), priority: z.number(),
  visible: z.boolean(), media: z.array(z.string()), rejectionReason: z.string().optional(), boostEndsAt: z.string().nullable(),
});

export const AppointmentStatus = z.enum(['pending', 'confirmed', 'completed', 'disputed', 'expired']);
export const CalendarSync = z.enum(['synced', 'pending', 'failed', 'not_scheduled']);
export const Appointment = z.object({
  id: z.string(), clientId: z.string(), listingId: z.string(), assignedAgentId: z.string().nullable(),
  scheduledAt: z.string().nullable(), status: AppointmentStatus, reminderMinutes: z.number(),
  requestedAt: z.string(), calendarSync: CalendarSync, notifyCount: z.number(),
});

export const FeedCategory = z.enum(['marketing', 'tips', 'sponsored', 'general']);
export const FeedAudienceRole = z.enum(['all', 'client', 'agent', 'manager', 'tenant']);
export const FeedStatus = z.enum(['active', 'scheduled', 'paused', 'archived']);
export const FeedCard = z.object({
  id: z.string(), category: FeedCategory, title: z.string(), body: z.string(),
  audience: z.object({ role: FeedAudienceRole, regional: z.string().nullable() }),
  status: FeedStatus, pinned: z.boolean(), scheduledAt: z.string().nullable(),
  mediaName: z.string().nullable(), mediaUrl: z.string().nullable(),
  ad: z.object({ advertiser: z.string(), category: z.enum(['finance', 'insurance', 'utilities', 'moving']), pricing: z.enum(['cpm', 'cpc']), rate: z.number(), trigger: z.enum(['any', 'confirmed', 'completed']) }).nullable(),
  metrics: z.object({ impressions: z.number(), clicks: z.number(), dismissals: z.number() }), createdAt: z.string(),
});

export const AuditEntry = z.object({
  id: z.string(), actorId: z.string(), action: z.string(), targetType: z.string(),
  targetId: z.string(), reason: z.string().optional(), at: z.string(),
});

export type Role = z.infer<typeof Role>;
export type User = z.infer<typeof User>;
export type Follow = z.infer<typeof Follow>;
export type Location = z.infer<typeof Location>;
export type Listing = z.infer<typeof Listing>;
export type Appointment = z.infer<typeof Appointment>;
export type FeedCard = z.infer<typeof FeedCard>;
export type AuditEntry = z.infer<typeof AuditEntry>;
