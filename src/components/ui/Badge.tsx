import clsx from 'clsx';

const tones = {
  neutral: 'bg-surface-highest text-on-variant',
  info: 'bg-[#dbe4f7] text-primary',
  ok: 'bg-[#d3f4fa] text-tertiary-variant',
  warn: 'bg-[#ffefc7] text-[#6b4e00]',
  danger: 'bg-[#ffdad6] text-error',
};
export type Tone = keyof typeof tones;
export const Badge = ({ tone = 'neutral', children }: { tone?: Tone; children: React.ReactNode }) => (
  <span className={clsx('inline-block rounded-full px-3 py-1 text-xs font-normal', tones[tone])}>{children}</span>
);

/** Status text always accompanies colour (accessibility rule). */
export const statusTone = (s: string): Tone =>
  ({ active: 'ok', claimed: 'ok', confirmed: 'ok', completed: 'info', pending: 'warn', unclaimed: 'info',
     scheduled: 'info', suspended: 'warn', paused: 'warn', flagged: 'danger', banned: 'danger', blocked: 'danger',
     expired: 'danger', disputed: 'danger', rejected: 'danger' } as Record<string, Tone>)[s] ?? 'neutral';
