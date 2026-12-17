import { create } from 'zustand';

export interface ToastItem { id: number; message: string; tone: 'success' | 'error' | 'info'; duration: number }
export interface ConfirmOpts { title: string; message: string; confirmLabel?: string; danger?: boolean }
interface State { toasts: ToastItem[]; confirm: (ConfirmOpts & { resolve: (ok: boolean) => void }) | null }

export const useFeedback = create<State>(() => ({ toasts: [], confirm: null }));

let nextId = 1;
const push = (message: string, tone: ToastItem['tone'], duration: number) =>
  useFeedback.setState((s) => ({ toasts: [...s.toasts, { id: nextId++, message, tone, duration }].slice(-4) }));

/** Works from components and from non-React code such as the query cache. */
export const toast = {
  success: (m: string) => push(m, 'success', 6000),
  info: (m: string) => push(m, 'info', 6000),
  error: (m: string) => push(m, 'error', 9000),
};
export const dismissToast = (id: number) => useFeedback.setState((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));

export function confirmAction(opts: ConfirmOpts): Promise<boolean> {
  return new Promise((resolve) => {
    useFeedback.getState().confirm?.resolve(false);
    useFeedback.setState({ confirm: { ...opts, resolve } });
  });
}
export const settleConfirm = (ok: boolean) => {
  const c = useFeedback.getState().confirm;
  useFeedback.setState({ confirm: null });
  c?.resolve(ok);
};
/** Ask first, then run. Nothing happens on Cancel, Esc or a click outside. */
export const go = async (opts: ConfirmOpts, fn: () => unknown) => { if (await confirmAction(opts)) fn(); };
