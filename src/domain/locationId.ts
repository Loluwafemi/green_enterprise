// Composite format: CountryID:StateID:TownID/CityID:RegionalID:Address/GeoLocationID
export const LOCATION_SEGMENTS = ['country', 'state', 'town', 'regional', 'geo'] as const;
export type LocationParts = Record<(typeof LOCATION_SEGMENTS)[number], string>;
type Parsed = { ok: true; parts: LocationParts } | { ok: false; error: string };

const SEGMENT = /^[A-Za-z0-9_-]+$/;

export const buildLocationId = (p: LocationParts) => LOCATION_SEGMENTS.map((k) => p[k]).join(':');

export function parseLocationId(id: string): Parsed {
  const s = id.split(':');
  if (s.length !== LOCATION_SEGMENTS.length) return { ok: false, error: 'Use exactly 5 segments separated by colons.' };
  const bad = s.findIndex((x) => !SEGMENT.test(x));
  if (bad >= 0) return { ok: false, error: `Segment ${bad + 1} is empty or has invalid characters.` };
  const parts = Object.fromEntries(LOCATION_SEGMENTS.map((k, i) => [k, s[i]])) as LocationParts;
  return { ok: true, parts };
}

/** Hierarchical filter: all locations under a prefix such as "NG:LA:IKJ". */
export const matchesPrefix = (id: string, prefix: string) => id === prefix || id.startsWith(prefix + ':');
