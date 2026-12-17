import type { FeedCard } from './schemas';

export const CATEGORY_LABEL: Record<FeedCard['category'], string> = { marketing: 'Marketing', tips: 'Tips', sponsored: 'Sponsored ad', general: 'General message' };
const ROLE_LABEL: Record<FeedCard['audience']['role'], string> = { all: 'All users', client: 'Clients', agent: 'Agents', manager: 'Property managers', tenant: 'Tenants' };

export function audienceLabel(a: FeedCard['audience']) {
  if (a.role === 'all') return a.regional ? `Everyone in ${a.regional}` : 'All users';
  return a.regional ? `${ROLE_LABEL[a.role]} in ${a.regional}` : ROLE_LABEL[a.role];
}
export const STATUS_ORDER: Record<FeedCard['status'], number> = { active: 0, scheduled: 1, paused: 2, archived: 3 };
