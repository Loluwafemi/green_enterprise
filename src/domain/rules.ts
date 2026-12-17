import type { Follow } from './schemas';

// Assumed default (open question 2 in the Stage 1 doc).
export const APPOINTMENT_EXPIRY_HOURS = 48;

/** Agents who follow BOTH the client and the listing author. followerId follows followeeId. */
export function mutualAgents(follows: Follow[], clientId: string, authorId: string, agentIds: string[]) {
  const f = (a: string, b: string) => follows.some((e) => e.followerId === a && e.followeeId === b);
  return agentIds.filter((a) => f(a, clientId) && f(a, authorId));
}

import type { Listing, Location, User } from './schemas';

export const REASON_CODES = ['Location mismatch', 'Duplicate listing', 'Misleading photos', 'Price anomaly', 'Prohibited content', 'Owner request'];

/** Checks a listing against the location registry (Verified Locations First rule). */
export function listingCompliance(l: Listing, locations: Location[], users: User[]) {
  const loc = locations.find((x) => x.compositeId === l.locationCompositeId);
  const author = users.find((u) => u.id === l.authorId);
  return [
    { label: 'Location is in the registry', ok: !!loc, detail: loc ? l.locationCompositeId : 'No registry entry for this ID' },
    { label: 'Location is claimed', ok: loc?.status === 'claimed', detail: loc ? `Status: ${loc.status}` : 'Unknown' },
    { label: 'Claimed by the listing author', ok: !!loc && loc.claimedBy === l.authorId, detail: loc?.claimedBy ? `Claimed by ${loc.claimedBy}` : 'Nobody has claimed it' },
    { label: 'Author is an active manager', ok: author?.role === 'manager' && author.status === 'active', detail: author ? `${author.role}, ${author.status}` : 'Author not found' },
  ];
}
