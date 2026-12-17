import clsx from 'clsx';
import type { HTMLAttributes } from 'react';

export const Card = ({ className, ...p }: HTMLAttributes<HTMLDivElement>) => (
  <div {...p} className={clsx('rounded-xl bg-surface-lowest p-6 shadow-soft', className)} />
);
