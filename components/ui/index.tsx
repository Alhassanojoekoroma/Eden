import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/ui/cn';
import { Icon, type IconName } from './icon';

/**
 * Core design-system primitives.
 *
 * These are the translation of the supplied design system into product
 * components: the same purple-led palette, soft neutral surfaces, rounded
 * cards and 8/12/18/24 radius hierarchy, expressed as reusable pieces rather
 * than page-specific CSS (UI/UX spec section 1).
 *
 * All of these are Server Components by default — none of them ships JavaScript.
 */

// --- Button ------------------------------------------------------------------

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

const BUTTON_BASE =
  'inline-flex items-center justify-center gap-2 rounded-sm font-semibold transition ' +
  'disabled:cursor-not-allowed disabled:opacity-55 ' +
  // 44px minimum touch target on the default size (UI/UX spec section 12).
  'select-none';

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-white hover:bg-primary-hover active:bg-primary-press',
  secondary: 'bg-lavender text-primary-ink hover:bg-[#DCD6FF]',
  outline: 'border border-line-strong bg-surface-raised text-ink hover:bg-surface',
  ghost: 'text-ink hover:bg-surface-sunken',
  danger: 'bg-ink text-white hover:bg-[#26262E]',
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: 'min-h-[36px] px-3 text-caption',
  md: 'min-h-[44px] px-4 text-body',
  lg: 'min-h-[52px] px-6 text-[0.9375rem]',
};

export function buttonClass(
  variant: ButtonVariant = 'primary',
  size: ButtonSize = 'md',
  extra?: string,
) {
  return cn(BUTTON_BASE, BUTTON_VARIANTS[variant], BUTTON_SIZES[size], extra);
}

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  ...props
}: ComponentProps<'button'> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return <button className={buttonClass(variant, size, className)} {...props} />;
}

export function ButtonLink({
  variant = 'primary',
  size = 'md',
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}

// --- Card --------------------------------------------------------------------

type CardElement = 'div' | 'article' | 'section' | 'li';

export function Card({
  className,
  as: Tag = 'div',
  ...props
}: Omit<ComponentProps<'div'>, 'ref'> & { as?: CardElement }) {
  // The intrinsic-element union gives each tag a different ref type, which no
  // single props type satisfies. The cast is confined to this one line.
  const Component = Tag as 'div';
  return <Component className={cn('card p-5', className)} {...props} />;
}

export function CardHeader({
  title,
  description,
  action,
  level = 2,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  level?: 1 | 2 | 3;
}) {
  const Heading = `h${level}` as 'h1' | 'h2' | 'h3';
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <Heading
          className={cn(
            'text-ink',
            level === 1 ? 'text-heading' : level === 2 ? 'text-title' : 'text-base font-semibold',
          )}
        >
          {title}
        </Heading>
        {description ? <p className="mt-1 text-caption text-ink-muted">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

// --- Badges and tags ---------------------------------------------------------

type BadgeTone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'ink' | 'ai';

const BADGE_TONES: Record<BadgeTone, string> = {
  neutral: 'bg-surface-sunken text-ink-muted',
  primary: 'bg-lavender text-primary-ink',
  success: 'bg-success-bg text-success',
  warning: 'bg-warning-bg text-warning',
  danger: 'bg-danger-bg text-danger',
  ink: 'bg-ink text-white',
  ai: 'bg-pink text-ink',
};

export function Badge({
  tone = 'neutral',
  className,
  children,
  ...props
}: ComponentProps<'span'> & { tone?: BadgeTone }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-caption font-semibold',
        BADGE_TONES[tone],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}

/**
 * The AI-generated label (FR-AI-08).
 *
 * Every piece of generated material in the product carries this. It is
 * deliberately high-contrast and never abbreviated away — a student must always
 * be able to tell generated practice from a verified past paper.
 */
export function AIGeneratedBadge({ className }: { className?: string }) {
  return (
    <Badge tone="ai" className={className}>
      <Icon name="sparkle" size={12} />
      AI-generated
    </Badge>
  );
}

export function VerifiedBadge({ className }: { className?: string }) {
  return (
    <Badge tone="success" className={className}>
      <Icon name="check" size={12} />
      Verified paper
    </Badge>
  );
}

export function DemoBadge({ className }: { className?: string }) {
  return (
    <Badge tone="warning" className={className}>
      Demo record
    </Badge>
  );
}

// --- Alerts ------------------------------------------------------------------

type AlertTone = 'info' | 'success' | 'warning' | 'error';

const ALERT_TONES: Record<AlertTone, { wrapper: string; icon: IconName }> = {
  info: { wrapper: 'bg-info-bg text-primary-ink', icon: 'info' },
  success: { wrapper: 'bg-success-bg text-success', icon: 'check' },
  warning: { wrapper: 'bg-warning-bg text-warning', icon: 'warning' },
  error: { wrapper: 'bg-danger-bg text-danger', icon: 'cross' },
};

export function Alert({
  tone = 'info',
  title,
  children,
  className,
}: {
  tone?: AlertTone;
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  const config = ALERT_TONES[tone];
  return (
    <div
      // Errors and warnings are announced; informational notes are not, to avoid
      // interrupting a screen-reader user unnecessarily.
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn('flex gap-2.5 rounded-md p-3 text-caption', config.wrapper, className)}
    >
      <Icon name={config.icon} size={16} className="mt-px shrink-0" />
      <div className="min-w-0">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className={cn(title && 'mt-0.5')}>{children}</div> : null}
      </div>
    </div>
  );
}

// --- States: empty, loading, error ------------------------------------------

export function EmptyState({
  title,
  description,
  action,
  icon = 'info',
}: {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: IconName;
}) {
  return (
    <div className="flex flex-col items-center rounded-lg border border-dashed border-line px-6 py-12 text-center">
      <span className="mb-3 grid h-11 w-11 place-items-center rounded-full bg-lavender text-primary">
        <Icon name={icon} size={20} />
      </span>
      <p className="text-base font-semibold text-ink">{title}</p>
      <p className="mt-1.5 max-w-prose text-caption leading-relaxed text-ink-muted">{description}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn('skeleton h-4 w-full', className)} />;
}

export function Spinner({ label = 'Loading' }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-caption text-ink-muted">
      <span
        aria-hidden="true"
        className="h-4 w-4 animate-[spin_0.8s_linear_infinite] rounded-full border-2 border-lavender border-t-primary"
      />
      <span>{label}</span>
    </span>
  );
}

export { Icon };
export type { IconName };

// --- Progress ----------------------------------------------------------------

export function ProgressBar({
  value,
  label,
  className,
}: {
  value: number;
  label?: string;
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
      className={cn('h-1.5 w-full overflow-hidden rounded-full bg-surface-sunken', className)}
    >
      <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${clamped}%` }} />
    </div>
  );
}

// --- Layout helpers ----------------------------------------------------------

export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-[1.75rem] leading-tight tracking-[-0.035em] sm:text-heading">{title}</h1>
        {description ? (
          <p className="mt-2 max-w-prose text-body leading-relaxed text-ink-muted">{description}</p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </header>
  );
}

export function Field({
  label,
  hint,
  error,
  htmlFor,
  children,
  required,
}: {
  label: string;
  hint?: string;
  error?: string;
  htmlFor: string;
  children: ReactNode;
  required?: boolean;
}) {
  return (
    <div className="w-full">
      <label htmlFor={htmlFor} className="mb-1.5 block text-caption font-medium text-ink-muted">
        {label}
        {required ? (
          <span className="ml-1 text-danger" aria-hidden="true">
            *
          </span>
        ) : null}
      </label>
      {children}
      {hint && !error ? (
        <p id={`${htmlFor}-hint`} className="mt-1.5 text-caption text-ink-subtle">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${htmlFor}-error`} className="mt-1.5 text-caption font-medium text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export const inputClass =
  'w-full min-h-[44px] rounded-sm border border-line-strong bg-surface-raised px-3 py-2.5 ' +
  'text-body text-ink placeholder:text-ink-faint ' +
  'focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25 ' +
  'aria-[invalid=true]:border-danger aria-[invalid=true]:ring-danger/20 ' +
  'disabled:bg-surface-sunken disabled:text-ink-subtle';

export const selectClass = cn(inputClass, 'appearance-none bg-no-repeat pr-9');

export function Divider({ className }: { className?: string }) {
  return <hr className={cn('border-0 border-t border-line-soft', className)} />;
}

/** Small metadata row used on paper cards and results. */
export function MetaList({ items }: { items: Array<{ label: string; value: ReactNode }> }) {
  return (
    <dl className="flex flex-wrap gap-x-4 gap-y-1.5 text-caption">
      {items.map((item) => (
        <div key={item.label} className="flex gap-1.5">
          <dt className="text-ink-subtle">{item.label}</dt>
          <dd className="font-medium text-ink">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
