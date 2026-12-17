// Commercial configuration, all in naira (NGN). The source model priced in dollars.
// Reference rate used for conversion: about N1,370 per US$1 (recent mid-market quotes ranged roughly N1,340 to N1,390).
// Values marked (assumed) are not in the model; change them here and the whole dashboard follows.
export const FX_REFERENCE_NGN_PER_USD = 1370;

export const PRICING = {
  launchCredit: 70_000, // model: $50 (about N68,500, rounded)
  topUpBundles: [ // model: pay $200, get $240 (20% bonus). The two other tiers are (assumed) at the same bonus.
    { pay: 140_000, get: 168_000 }, { pay: 280_000, get: 336_000 }, { pay: 700_000, get: 840_000 },
  ],
  boosts: [{ days: 7, cost: 10_000 }, { days: 14, cost: 18_000 }, { days: 30, cost: 30_000 }], // (assumed)
  proMonthly: 15_000, // (assumed) model gives no figure
  annualDiscount: 0.2, // model: 20% off annual
  enterpriseSeatAnnual: 250_000, // (assumed) model: per-seat annual
  adRates: { cpm: 2_500, cpc: 150 } as Record<'cpm' | 'cpc', number>, // (assumed) suggested defaults
  takeRate: 0.02, // model range 1.5% to 3%; 2% (assumed) used for estimates
  freeClaimLimit: 3, // model: Landlord / Starter claims up to 3 locations
  promoCapShare: 0.2, // model: promoted slots max 20% of a regional feed
  earlyAlertMinutes: 15, // model: Pro agents are alerted 15 minutes early
};

export const AD_CATEGORIES = ['finance', 'insurance', 'utilities', 'moving'] as const; // model: relevance floor

export interface PhaseDef { id: number; name: string; months: string; unlocks: string; gates: { key: string; short: string; label: string; target: number; unit: '%' | 'x' | '' }[] }
export const PHASES: PhaseDef[] = [
  { id: 1, name: 'Supply seeding and spatial moat', months: 'Months 1 to 4', unlocks: 'Everything is free. No billing.',
    gates: [{ key: 'claimedShare', short: 'Claimed listings', label: 'Active listings on claimed locations', target: 70, unit: '%' }, { key: 'completed', short: 'Inspections', label: 'Completed inspections', target: 500, unit: '' }] },
  { id: 2, name: 'Boosts and credit wallets', months: 'Months 5 to 8', unlocks: 'Promoted listings and the marketing credit wallet.',
    gates: [{ key: 'topupRepeat', short: 'Repeat top-ups', label: 'Managers who top up again', target: 25, unit: '%' }, { key: 'promoLift', short: 'Promo lift', label: 'Inspection lift on promoted listings', target: 2.5, unit: 'x' }] },
  { id: 3, name: 'Professional and enterprise plans', months: 'Months 9 to 12', unlocks: 'Verified Pro Agent and Enterprise Portfolio plans.',
    gates: [{ key: 'proConversion', short: 'Pro agents', label: 'Active agents on Pro', target: 15, unit: '%' }, { key: 'ndr', short: 'Net retention', label: 'Net dollar retention', target: 105, unit: '%' }] },
  { id: 4, name: 'Ecosystem and fintech', months: 'Months 13 to 18', unlocks: 'Geo-targeted sponsored feeds and embedded closing services.', gates: [] },
];

export const adRevenue = (c: { ad: { pricing: 'cpm' | 'cpc'; rate: number } | null; metrics: { impressions: number; clicks: number } }) =>
  !c.ad ? 0 : c.ad.pricing === 'cpm' ? Math.round((c.metrics.impressions / 1000) * c.ad.rate) : Math.round(c.metrics.clicks * c.ad.rate);
