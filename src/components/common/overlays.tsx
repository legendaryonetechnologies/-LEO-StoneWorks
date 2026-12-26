import React, { useEffect } from 'react';
import { X, AlertTriangle, CheckCircle2, Info, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from './ui';
import { useStoneWorksStore } from '@/store/useStoneWorksStore';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  footer?: React.ReactNode;
}

const SIZE_CLASSES = {
  sm: 'max-w-md',
  md: 'max-w-xl',
  lg: 'max-w-3xl',
  xl: 'max-w-5xl',
};

export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  children,
  size = 'md',
  footer,
}) => {
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-graphite-950/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={cn(
          'flex max-h-[90vh] w-full flex-col rounded-xl border border-sandstone-300 bg-white shadow-2xl dark:border-graphite-700 dark:bg-graphite-900',
          SIZE_CLASSES[size]
        )}
      >
        <div className="flex items-start justify-between gap-3 border-b border-sandstone-200 px-5 py-3.5 dark:border-graphite-800">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-graphite-900 dark:text-sandstone-50">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-xs text-graphite-500 dark:text-graphite-400">
                {subtitle}
              </p>
            )}
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close modal">
            <X className="h-4 w-4" />
          </Button>
        </div>
        <div className="overflow-y-auto px-5 py-4 flex-1">{children}</div>
        {footer && (
          <div className="flex items-center justify-end gap-2 border-t border-sandstone-200 bg-sandstone-50/70 px-5 py-3 rounded-b-xl dark:border-graphite-800 dark:bg-graphite-900/80">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

export const ConfirmDialog: React.FC<{
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  danger?: boolean;
}> = ({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  danger = false,
}) => (
  <Modal
    open={open}
    onClose={onClose}
    title={title}
    size="sm"
    footer={
      <>
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant={danger ? 'danger' : 'primary'}
          onClick={() => {
            onConfirm();
            onClose();
          }}
        >
          {confirmLabel}
        </Button>
      </>
    }
  >
    <div className="flex gap-3">
      <div
        className={cn(
          'flex h-9 w-9 shrink-0 items-center justify-center rounded-full',
          danger
            ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
            : 'bg-bronze-100 text-bronze-700 dark:bg-bronze-900/40 dark:text-bronze-300'
        )}
      >
        <AlertTriangle className="h-4 w-4" />
      </div>
      <p className="text-sm text-graphite-600 dark:text-graphite-300 leading-relaxed">
        {description}
      </p>
    </div>
  </Modal>
);

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useStoneWorksStore();
  if (!toasts.length) return null;

  return (
    <div className="no-print fixed bottom-4 right-4 z-[60] flex flex-col gap-2 w-full max-w-sm px-4 sm:px-0 pointer-events-none">
      {toasts.map((t) => {
        const icon =
          t.variant === 'success' ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          ) : t.variant === 'error' ? (
            <AlertCircle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0" />
          ) : t.variant === 'warning' ? (
            <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
          ) : (
            <Info className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0" />
          );
        return (
          <div
            key={t.id}
            className="pointer-events-auto flex items-start gap-2.5 rounded-lg border border-sandstone-300 bg-white px-3.5 py-2.5 shadow-lg dark:border-graphite-700 dark:bg-graphite-900"
          >
            <div className="mt-0.5">{icon}</div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-graphite-900 dark:text-sandstone-50">
                {t.title}
              </div>
              {t.description && (
                <div className="mt-0.5 text-[11px] text-graphite-500 dark:text-graphite-400">
                  {t.description}
                </div>
              )}
            </div>
            <button
              onClick={() => dismissToast(t.id)}
              className="text-graphite-400 hover:text-graphite-700 dark:hover:text-sandstone-200 cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-sandstone-300 bg-sandstone-50/60 px-6 py-12 text-center dark:border-graphite-700 dark:bg-graphite-900/40">
    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-sandstone-200/80 text-bronze-700 dark:bg-graphite-800 dark:text-bronze-300 mb-3">
      {icon}
    </div>
    <h3 className="text-sm font-semibold text-graphite-900 dark:text-sandstone-100">{title}</h3>
    <p className="mt-1 max-w-sm text-xs text-graphite-500 dark:text-graphite-400">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const PageHeader: React.FC<{
  title: string;
  subtitle?: string;
  breadcrumbs?: Array<{ label: string; to?: string }>;
  actions?: React.ReactNode;
}> = ({ title, subtitle, actions }) => (
  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-sandstone-200 pb-3.5 mb-5 dark:border-graphite-800">
    <div className="min-w-0">
      <h1 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-graphite-900 dark:text-sandstone-50 truncate">
        {title}
      </h1>
      {subtitle && (
        <p className="mt-0.5 text-xs text-graphite-500 dark:text-graphite-400">{subtitle}</p>
      )}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
  </div>
);

export const Field: React.FC<{
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}> = ({ label, required, error, hint, children, className }) => (
  <div className={cn('space-y-1', className)}>
    <label className="block text-xs font-medium text-graphite-700 dark:text-sandstone-200">
      {label}
      {required && <span className="ml-0.5 text-rose-500">*</span>}
    </label>
    {children}
    {error ? (
      <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400">{error}</p>
    ) : hint ? (
      <p className="text-[11px] text-graphite-400 dark:text-graphite-500">{hint}</p>
    ) : null}
  </div>
);

export const inputClass =
  'w-full rounded-md border border-sandstone-300 bg-white px-2.5 py-1.5 text-sm text-graphite-900 placeholder:text-graphite-400 focus:border-bronze-500 focus:outline-none focus:ring-2 focus:ring-bronze-400/30 dark:border-graphite-700 dark:bg-graphite-950 dark:text-sandstone-100 dark:placeholder:text-graphite-500';
