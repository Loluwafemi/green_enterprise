import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';

const FOCUSABLE = 'a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex="-1"])';
const stack: object[] = []; // open modals, so Esc and Tab only affect the top one
const EXIT_MS = 220;

interface Props {
  open: boolean; onClose: () => void; title: string; children: ReactNode;
  size?: 'md' | 'xl';
  /** right: slides in from the right edge (previews). center: a dialog (confirmations). */
  placement?: 'right' | 'center';
  layer?: 'base' | 'top';
}

export function Modal({ open, onClose, title, children, size = 'md', placement = 'right', layer = 'base' }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const token = useRef({}).current;
  const close = useRef(onClose);
  close.current = onClose; // keeps the effect from re-running (and stealing focus) when the parent re-renders
  const titleId = useId();
  const [mounted, setMounted] = useState(open);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (open) { setMounted(true); setClosing(false); return; }
    setClosing(true);
    const t = setTimeout(() => { setMounted(false); setClosing(false); }, EXIT_MS);
    return () => clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open || !mounted) return;
    stack.push(token);
    const previous = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (stack[stack.length - 1] !== token) return;
      if (e.key === 'Escape') { e.stopPropagation(); return close.current(); }
      if (e.key !== 'Tab' || !panel.current) return;
      const items = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); stack.splice(stack.indexOf(token), 1); previous?.focus(); };
  }, [open, mounted, token]);

  if (!mounted) return null;
  const right = placement === 'right';
  const z = layer === 'top' ? 'z-[60]' : 'z-50';
  return (
    <div className={`fixed inset-0 ${z} ${right ? 'flex' : 'grid place-items-center p-4'}`}>
      <div className={`absolute inset-0 bg-[rgba(25,28,30,0.35)] backdrop-blur-[2px] ${closing ? 'anim-fade-out' : 'anim-fade-in'}`} onClick={() => close.current()} aria-hidden />
      <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={titleId}
        className={right
          ? `relative ml-auto flex h-full w-full flex-col overflow-y-auto bg-surface-lowest p-6 shadow-ambient sm:rounded-l-xl sm:p-8 ${size === 'xl' ? 'sm:max-w-[60rem]' : 'sm:max-w-[34rem]'} ${closing ? 'anim-drawer-out' : 'anim-drawer-in'}`
          : `relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl bg-surface-lowest p-8 shadow-ambient ${closing ? 'anim-fade-out' : 'anim-pop-in'}`}>
        <div className="mb-6 flex items-start justify-between gap-4">
          <h2 id={titleId} className={right ? 'text-3xl' : 'text-2xl'}>{title}</h2>
          <button onClick={() => close.current()} aria-label="Close dialog" className="rounded-full p-2 text-on-variant"><X size={20} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}
