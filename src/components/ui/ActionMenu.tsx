import { useEffect, useId, useRef, useState } from 'react';
import clsx from 'clsx';
import { MoreVertical } from 'lucide-react';

export interface MenuItem { label: string; onSelect: () => void; danger?: boolean }

export function ActionMenu({ label, items }: { label: string; items: MenuItem[] }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    root.current?.querySelector<HTMLElement>('[role=menuitem]')?.focus();
    const onDoc = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); trigger.current?.focus(); } };
    document.addEventListener('mousedown', onDoc); document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const move = (e: React.KeyboardEvent, dir: 1 | -1) => {
    e.preventDefault();
    const els = [...(root.current?.querySelectorAll<HTMLElement>('[role=menuitem]') ?? [])];
    els[(els.indexOf(document.activeElement as HTMLElement) + dir + els.length) % els.length]?.focus();
  };

  return (
    <div ref={root} className="relative">
      <button ref={trigger} aria-label={label} aria-haspopup="menu" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)} className="rounded-full p-2 text-on-variant"><MoreVertical size={18} /></button>
      {open && (
        <div id={id} role="menu" aria-label={label} onKeyDown={(e) => { if (e.key === 'ArrowDown') move(e, 1); if (e.key === 'ArrowUp') move(e, -1); }}
          className="absolute right-0 top-full z-20 mt-1 w-60 rounded-xl bg-surface-lowest p-2 shadow-ambient">
          {items.map((it) => (
            <button key={it.label} role="menuitem" onClick={() => { setOpen(false); it.onSelect(); }}
              className={clsx('block w-full rounded-xl px-4 py-2.5 text-left text-sm font-normal hover:bg-surface-low focus:bg-surface-low focus:outline-none', it.danger && 'text-error')}>{it.label}</button>))}
        </div>)}
    </div>
  );
}
