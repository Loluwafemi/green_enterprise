import { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { dismissToast, settleConfirm, useFeedback, type ToastItem } from '@/stores/feedback';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';

const ICON = { success: CheckCircle2, error: AlertCircle, info: Info };

function Toast({ t }: { t: ToastItem }) {
  const [left, setLeft] = useState(t.duration);
  const paused = useRef(false);
  useEffect(() => {
    const h = setInterval(() => { if (!paused.current) setLeft((l) => l - 100); }, 100);
    return () => clearInterval(h);
  }, []);
  useEffect(() => { if (left <= 0) dismissToast(t.id); }, [left, t.id]);
  const Icon = ICON[t.tone];
  return (
    <div role={t.tone === 'error' ? 'alert' : 'status'} onMouseEnter={() => { paused.current = true; }} onMouseLeave={() => { paused.current = false; }}
      onFocus={() => { paused.current = true; }} onBlur={() => { paused.current = false; }}
      className="pointer-events-auto w-full max-w-md overflow-hidden rounded-xl bg-surface-lowest shadow-ambient">
      <div className="flex items-start gap-3 p-4">
        <Icon size={20} aria-hidden className={t.tone === 'error' ? 'mt-0.5 shrink-0 text-error' : 'mt-0.5 shrink-0 text-tertiary-variant'} />
        <p className="min-w-0 flex-1 break-words text-sm font-normal">{t.message}</p>
        <span aria-hidden className="shrink-0 rounded-full bg-surface-highest px-2 py-0.5 text-xs font-normal text-on-variant">{Math.max(0, Math.ceil(left / 1000))}s</span>
        <button onClick={() => dismissToast(t.id)} aria-label="Dismiss notification" className="-mr-1 shrink-0 rounded-full p-1 text-on-variant"><X size={16} /></button>
      </div>
      <div aria-hidden className="h-1 bg-surface-mid"><div className={t.tone === 'error' ? 'h-1 bg-error' : 'h-1 bg-gradient-to-r from-primary to-primary-container'} style={{ width: `${Math.max(0, (left / t.duration) * 100)}%` }} /></div>
    </div>
  );
}

export function FeedbackHost() {
  const toasts = useFeedback((s) => s.toasts);
  const confirm = useFeedback((s) => s.confirm);
  return (
    <>
      <div aria-label="Notifications" className="pointer-events-none fixed inset-x-0 top-4 z-[70] flex flex-col items-center gap-2 px-4">
        {toasts.map((t) => <Toast key={t.id} t={t} />)}
      </div>
      <Modal open={!!confirm} onClose={() => settleConfirm(false)} title={confirm?.title ?? 'Continue?'} placement="center" layer="top">
        <p className="mb-8 break-words text-on-variant">{confirm?.message}</p>
        <div className="flex flex-wrap gap-3">
          <Button className={confirm?.danger ? '!bg-error !bg-none' : ''} onClick={() => settleConfirm(true)}>{confirm?.confirmLabel ?? 'Continue'}</Button>
          <Button variant="secondary" onClick={() => settleConfirm(false)}>Cancel</Button>
        </div>
      </Modal>
    </>
  );
}
