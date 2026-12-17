import clsx from 'clsx';
import type { InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';

// Inset, softly rounded fields. Focus adds a bottom accent in the tint colour.
const base = 'w-full rounded-xl bg-surface-low px-4 py-3 text-sm text-on-surface shadow-inset placeholder:text-on-variant focus:outline-none focus:shadow-[inset_0_-2px_0_0_var(--surface-tint),inset_0_2px_6px_rgba(25,40,70,0.10)]';
export const Input = ({ className, ...p }: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={clsx(base, className)} />;
export const Select = ({ className, ...p }: SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={clsx(base, className)} />;
export const Textarea = ({ className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...p} className={clsx(base, 'min-h-24', className)} />;
