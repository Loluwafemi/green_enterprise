import clsx from 'clsx';

export interface TabDef { id: string; label: string; count?: number }

/** Text tabs with a gradient underline on the active one. */
export function Tabs({ tabs, value, onChange, label }: { tabs: TabDef[]; value: string; onChange: (id: string) => void; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-7 overflow-x-auto px-1">
      {tabs.map((t) => (
        <button key={t.id} role="tab" aria-selected={t.id === value} onClick={() => onChange(t.id)}
          className={clsx('relative flex shrink-0 items-center gap-2 pb-3 text-sm transition', t.id === value ? 'text-on-surface' : 'text-on-variant')}>
          {t.label}
          {t.count !== undefined && <span className="rounded-full bg-surface-highest px-2 py-0.5 text-xs text-on-variant">{t.count}</span>}
          <span aria-hidden className={clsx('absolute inset-x-0 bottom-0 h-0.5 rounded-full transition', t.id === value ? 'bg-gradient-to-r from-primary to-primary-container' : 'bg-transparent')} />
        </button>))}
    </div>
  );
}
