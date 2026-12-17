import { LocationStatus, type Location } from './schemas';
import { LOCATION_SEGMENTS, parseLocationId } from './locationId';

export const MAX_ROWS = 5000; // assumed limit (open question); revisit in stage 8
export type RowState = 'valid' | 'invalid' | 'duplicate';
export interface ImportRow { line: number; id: string; state: RowState; issues: string[]; draft?: Location }

const text = (v: unknown) => (v === undefined || v === null ? '' : String(v).trim());

/** Validates device-capture records (CSV or JSON). Accepts a compositeId column or the five segment columns. */
export function validateImport(records: Record<string, unknown>[], existing: Set<string>): ImportRow[] {
  const seen = new Map<string, number>();
  return records.map((rec, i) => {
    const r: Record<string, unknown> = {};
    Object.entries(rec).forEach(([k, v]) => { r[k.toLowerCase().replace(/[\s_-]/g, '')] = v; });
    const line = i + 1;
    const segs = LOCATION_SEGMENTS.map((k) => text(r[k]));
    const id = text(r.compositeid) || (segs.every(Boolean) ? segs.join(':') : '');
    const issues: string[] = [];

    const parsed = id ? parseLocationId(id) : null;
    if (!parsed) issues.push('Missing composite ID (or the five segment columns).');
    else if (!parsed.ok) issues.push(parsed.error);

    const lat = Number(text(r.lat) || text(r.latitude)); const lng = Number(text(r.lng) || text(r.longitude) || text(r.lon));
    if (!text(r.lat) && !text(r.latitude) || Number.isNaN(lat) || lat < -90 || lat > 90) issues.push('Latitude must be a number from -90 to 90.');
    if (!text(r.lng) && !text(r.longitude) && !text(r.lon) || Number.isNaN(lng) || lng < -180 || lng > 180) issues.push('Longitude must be a number from -180 to 180.');

    const rawStatus = text(r.status).toLowerCase() || 'unmarked';
    const status = LocationStatus.safeParse(rawStatus);
    if (!status.success) issues.push(`Status "${rawStatus}" is not one of ${LocationStatus.options.join(', ')}.`);
    const claimedBy = text(r.claimedby) || null;
    if (status.success && status.data === 'claimed' && !claimedBy) issues.push('Claimed locations need a claimedBy user ID.');

    if (parsed?.ok) {
      if (existing.has(id)) return { line, id, state: 'duplicate' as const, issues: ['Already in the registry.'] };
      if (seen.has(id)) return { line, id, state: 'duplicate' as const, issues: [`Repeats row ${seen.get(id)} in this file.`] };
      seen.set(id, line);
    }
    if (issues.length || !status.success) return { line, id, state: 'invalid' as const, issues };
    return { line, id, state: 'valid' as const, issues: [], draft: { compositeId: id, lat, lng, status: status.data, claimedBy: status.data === 'claimed' ? claimedBy : null } };
  });
}
