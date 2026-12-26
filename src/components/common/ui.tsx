import React from 'react';
import { cn } from '@/lib/utils';

export type BadgeVariant =
  | 'neutral'
  | 'bronze'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'graphite';

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral:
    'bg-sandstone-200/70 text-graphite-700 border-sandstone-300 dark:bg-graphite-800 dark:text-sandstone-200 dark:border-graphite-700',
  bronze:
    'bg-bronze-100 text-bronze-800 border-bronze-300 dark:bg-bronze-900/40 dark:text-bronze-200 dark:border-bronze-700/60',
  success:
    'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60',
  warning:
    'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60',
  danger:
    'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/60',
  info:
    'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/60',
  graphite:
    'bg-graphite-800 text-sandstone-100 border-graphite-700 dark:bg-sandstone-200 dark:text-graphite-900 dark:border-sandstone-300',
};

export function statusToBadgeVariant(status: string): BadgeVariant {
  switch (status) {
    case 'available':
    case 'approved':
    case 'accepted':
    case 'delivered':
    case 'completed':
    case 'paid':
    case 'posted':
    case 'converted':
      return 'success';
    case 'reserved':
    case 'active':
    case 'in_progress':
    case 'finishing':
    case 'dispatched':
    case 'partially_dispatched':
    case 'measuring':
      return 'bronze';
    case 'pending_review':
    case 'pending':
    case 'partially_used':
    case 'partial':
    case 'partial_release':
    case 'ready_for_qc':
    case 'ready_to_dispatch':
    case 'held':
    case 'awaiting_qc':
      return 'warning';
    case 'rejected':
    case 'overdue':
    case 'rework':
    case 'rework_required':
    case 'cancelled':
    case 'voided':
    case 'reversed':
    case 'returned':
      return 'danger';
    case 'queued':
    case 'draft':
    case 'consumed':
    case 'used':
      return 'info';
    default:
      return 'neutral';
  }
}

export function formatStatusLabel(status: string): string {
  return status
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export const StatusBadge: React.FC<{ status: string; label?: string; className?: string }> = ({
  status,
  label,
  className,
}) => (
  <span
    className={cn(
      'inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap',
      VARIANT_CLASSES[statusToBadgeVariant(status)],
      className
    )}
  >
    {label ?? formatStatusLabel(status)}
  </span>
);

export const Badge: React.FC<{
  variant?: BadgeVariant;
  children: React.ReactNode;
  className?: string;
}> = ({ variant = 'neutral', children, className }) => (
  <span
    className={cn(
      'inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap',
      VARIANT_CLASSES[variant],
      className
    )}
  >
    {children}
  </span>
);

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
  size?: 'sm' | 'md' | 'icon';
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  className,
  ...props
}) => {
  const variants = {
    primary:
      'bg-bronze-600 text-white hover:bg-bronze-700 active:bg-bronze-800 border border-bronze-700 shadow-xs disabled:opacity-50',
    secondary:
      'bg-sandstone-200/80 text-graphite-900 hover:bg-sandstone-300/70 border border-sandstone-300 dark:bg-graphite-800 dark:text-sandstone-100 dark:border-graphite-700 dark:hover:bg-graphite-700 disabled:opacity-50',
    outline:
      'bg-white/80 text-graphite-800 hover:bg-sandstone-100 border border-sandstone-300 dark:bg-graphite-900 dark:text-sandstone-100 dark:border-graphite-700 dark:hover:bg-graphite-800 disabled:opacity-50',
    ghost:
      'bg-transparent text-graphite-700 hover:bg-sandstone-200/70 dark:text-sandstone-200 dark:hover:bg-graphite-800 disabled:opacity-50',
    danger:
      'bg-rose-600 text-white hover:bg-rose-700 border border-rose-700 disabled:opacity-50',
  };
  const sizes = {
    sm: 'h-8 px-2.5 text-xs gap-1.5',
    md: 'h-9 px-3.5 text-sm gap-2',
    icon: 'h-8 w-8 p-0 justify-center',
  };
  return (
    <button
      {...props}
      className={cn(
        'inline-flex items-center justify-center rounded-md font-medium transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap focus:outline-none focus:ring-2 focus:ring-bronze-400/50',
        variants[variant],
        sizes[size],
        className
      )}
    />
  );
};
