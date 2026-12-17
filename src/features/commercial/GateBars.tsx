import type { PhaseStatus } from '@/services/contracts';

export function GateBars({ phase }: { phase: PhaseStatus }) {
  if (!phase.gates.length) return <p className="text-sm text-on-variant">No gates. This is the final phase.</p>;
  return (
    <ul className="space-y-4">
      {phase.gates.map((g) => (
        <li key={g.key}>
          <div className="flex justify-between gap-3 text-sm"><span>{g.label}</span>
            <span className="shrink-0 font-normal">{g.actual}{g.unit} of {g.target}{g.unit} {g.met ? '(met)' : ''}</span></div>
          <div role="progressbar" aria-label={g.label} aria-valuenow={g.actual} aria-valuemin={0} aria-valuemax={g.target} className="mt-2 h-2 rounded-full bg-surface-mid">
            <div className="h-2 rounded-full bg-gradient-to-r from-primary to-primary-container" style={{ width: `${Math.min(100, (g.actual / g.target) * 100)}%` }} /></div>
        </li>))}
    </ul>
  );
}
