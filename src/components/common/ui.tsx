import React, { useEffect, useId } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

export function Button({
  children,
  variant = 'secondary',
  size = 'md',
  className = '',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'teal';
  size?: 'sm' | 'md' | 'lg';
}) {
  const base =
    'inline-flex items-center justify-center gap-1.5 font-semibold rounded-[11px] transition-all duration-150 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed select-none whitespace-nowrap active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]';
  const sizes = {
    sm: 'text-xs px-2.5 py-1.5',
    md: 'text-[13px] px-3.5 py-2',
    lg: 'text-sm px-4 py-2.5',
  };
  const variants = {
    primary:
      'accent-gradient-bg apple-cta-shine text-white hover:brightness-105 shadow-sm',
    teal: 'bg-[var(--accent-teal)] apple-cta-shine text-[var(--ink-inverse)] hover:brightness-105 shadow-xs',
    secondary:
      'bg-[var(--bg-surface)] text-[var(--ink-primary)] border border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] hover:border-[var(--accent-primary)]/40',
    ghost: 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]',
    danger:
      'bg-red-500/12 text-[var(--danger-text)] border border-red-500/30 hover:bg-red-500/20',
  };
  return (
    <button className={`${base} ${sizes[size]} ${variants[variant]} ${className}`} {...props}>
      {children}
    </button>
  );
}

export function Badge({
  children,
  tone = 'neutral',
  color,
  className = '',
}: {
  children: React.ReactNode;
  tone?: 'neutral' | 'primary' | 'amber' | 'teal' | 'sage' | 'violet' | 'rose' | 'danger';
  color?: string;
  className?: string;
}) {
  const tones = {
    neutral: 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)] border-[var(--border-subtle)]',
    primary: 'bg-[var(--accent-primary-soft)] text-[var(--accent-primary)] border-transparent',
    amber: 'bg-[var(--accent-amber-soft)] text-[var(--accent-amber)] border-transparent',
    teal: 'bg-[var(--accent-teal-soft)] text-[var(--accent-teal)] border-transparent',
    sage: 'bg-[var(--accent-sage-soft)] text-[var(--accent-sage)] border-transparent',
    violet: 'bg-[var(--accent-violet-soft)] text-[var(--accent-violet)] border-transparent',
    rose: 'bg-[var(--accent-rose-soft)] text-[var(--accent-rose)] border-transparent',
    danger: 'bg-red-500/12 text-[var(--danger-text)] border-red-500/25',
  };
  if (color) {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold tracking-wide border border-transparent ${className}`}
        style={{ backgroundColor: `${color}1f`, color }}
      >
        {children}
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold tracking-wide border ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function Card({
  children,
  className = '',
  style,
  onClick,
  onKeyDown,
  role,
  tabIndex,
  ...rest
}: React.HTMLAttributes<HTMLDivElement>) {
  const isInteractive = Boolean(onClick);
  const handleKeyDown: React.KeyboardEventHandler<HTMLDivElement> | undefined = isInteractive
    ? (e) => {
        onKeyDown?.(e);
        if (e.defaultPrevented || e.target !== e.currentTarget) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick?.(e as unknown as React.MouseEvent<HTMLDivElement>);
        }
      }
    : onKeyDown;
  return (
    <div
      onClick={onClick}
      onKeyDown={handleKeyDown}
      role={role ?? (isInteractive ? 'button' : undefined)}
      tabIndex={tabIndex ?? (isInteractive ? 0 : undefined)}
      className={`bg-[var(--bg-surface)] apple-glass border border-[var(--border-subtle)] rounded-2xl ${
        isInteractive ? 'cursor-pointer apple-interactive-card group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]' : ''
      } ${className}`}
      style={{ boxShadow: 'var(--card-shadow)', ...style }}
      {...rest}
    >
      {children}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  actions,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
      <div>
        {eyebrow && (
          <div className="font-mono-ui text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--accent-primary)] mb-1">
            {eyebrow}
          </div>
        )}
        <h1 className="font-display text-3xl sm:text-4xl leading-tight tracking-tight text-[var(--ink-primary)]">
          {title}
        </h1>
        {subtitle && (
          <p className="text-[13px] text-[var(--ink-secondary)] mt-1 max-w-2xl leading-relaxed">
            {subtitle}
          </p>
        )}
      </div>
      {actions && <div className="flex items-center flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
  sub,
  accent,
  icon,
  onClick,
}: {
  label: string;
  value: string | number;
  sub?: string;
  accent?: string;
  icon?: React.ReactNode;
  onClick?: () => void;
}) {
  return (
    <Card onClick={onClick} className="p-4 flex flex-col justify-between gap-2 group">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono-ui text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
          {label}
        </span>
        {icon && (
          <span
            className="w-8 h-8 rounded-[10px] flex items-center justify-center transition-transform duration-200 group-hover:scale-110 sym-bounce"
            style={{
              backgroundColor: accent ? `${accent}22` : 'var(--bg-subtle)',
              color: accent || 'var(--ink-secondary)',
              boxShadow: accent ? `inset 0 1px 0 rgba(255,255,255,0.2), 0 4px 12px -4px ${accent}55` : undefined,
            }}
          >
            {icon}
          </span>
        )}
      </div>
      <div className="flex items-baseline gap-2">
        <span className="text-2xl font-bold tracking-tight text-[var(--ink-primary)] font-mono-ui">
          {value}
        </span>
      </div>
      {sub && <div className="text-[11px] text-[var(--ink-muted)] leading-snug">{sub}</div>}
    </Card>
  );
}

export function Input({
  className = '',
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus-ring ${className}`}
      {...props}
    />
  );
}

export function Textarea({
  className = '',
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={`w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus-ring resize-y ${className}`}
      {...props}
    />
  );
}

export function Select({
  className = '',
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={`rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-2 text-[13px] text-[var(--ink-primary)] focus-ring cursor-pointer ${className}`}
      {...props}
    >
      {children}
    </select>
  );
}

export function Field({
  label,
  children,
  className = '',
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={`block space-y-1.5 ${className}`}>
      <span className="block font-mono-ui text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
        {label}
      </span>
      {children}
    </label>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  width = 'max-w-xl',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  width?: string;
}) {
  const titleId = useId();
  const subtitleId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-2 sm:p-4 no-print modal-backdrop"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={subtitle ? subtitleId : undefined}
        className={`w-full ${width} max-h-[92dvh] sm:max-h-[88vh] flex flex-col rounded-2xl border border-[var(--border-strong)] overflow-hidden animate-enter`}
        style={{ background: 'var(--bg-surface-solid)', boxShadow: '0 28px 80px -16px rgba(0,0,0,0.55)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 px-4 sm:px-5 py-3.5 sm:py-4 border-b border-[var(--border-subtle)]">
          <div className="min-w-0">
            <h2 id={titleId} className="font-display text-2xl leading-tight text-[var(--ink-primary)]">{title}</h2>
            {subtitle && <p id={subtitleId} className="text-xs text-[var(--ink-muted)] mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            title="Close dialog (Esc)"
            className="p-1.5 rounded-lg shrink-0 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-4 sm:p-5 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>,
    document.body
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-14 px-6 border border-dashed border-[var(--border-strong)] rounded-2xl bg-[var(--bg-subtle)]/40">
      <div className="w-12 h-12 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--ink-muted)] mb-3">
        {icon}
      </div>
      <h3 className="font-display text-2xl text-[var(--ink-primary)]">{title}</h3>
      <p className="text-[13px] text-[var(--ink-secondary)] mt-1 max-w-md">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ProgressBar({
  value,
  max = 100,
  color = 'var(--accent-primary)',
  className = '',
}: {
  value: number;
  max?: number;
  color?: string;
  className?: string;
}) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div className={`w-full h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden ${className}`}>
      <div
        className="h-full rounded-full transition-all duration-300"
        style={{ width: `${pct}%`, backgroundColor: color }}
      />
    </div>
  );
}
