import clsx from 'clsx';
import type { ButtonHTMLAttributes } from 'react';

export type Variant = 'primary' | 'secondary' | 'ghost';
export const buttonClasses = (variant: Variant = 'primary', className?: string) => clsx(
  'inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-normal transition disabled:opacity-50',
  variant === 'primary' && 'bg-gradient-to-br from-primary to-primary-container text-white shadow-[0_6px_16px_rgba(0,49,120,0.28)]',
  variant === 'secondary' && 'bg-surface-lowest text-on-surface shadow-raised',
  variant === 'ghost' && 'text-tertiary-variant',
  className,
);
export function Button({ variant = 'primary', className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button {...p} className={buttonClasses(variant, className)} />;
}
