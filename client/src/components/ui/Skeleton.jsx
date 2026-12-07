import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from './Button';

export function Skeleton({ className = '' }) {
  return (
    <div
      className={`animate-pulse rounded-lg ${className}`}
      style={{ backgroundColor: 'var(--mm-elevated)' }}
    />
  );
}

export function EmptyState({ icon: Icon, title, description, action, className = '' }) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-10 text-center ${className}`}
      style={{ borderColor: 'var(--mm-border-strong)' }}
    >
      {Icon ? (
        <div
          className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl"
          style={{ backgroundColor: 'var(--mm-elevated)', color: 'var(--mm-muted)' }}
        >
          <Icon className="h-5 w-5" />
        </div>
      ) : null}
      <p className="text-sm font-semibold" style={{ color: 'var(--mm-text)' }}>
        {title}
      </p>
      {description ? (
        <p className="mt-1 max-w-sm text-xs leading-5" style={{ color: 'var(--mm-muted)' }}>
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  title = 'Unable to load data',
  description = 'Something went wrong while fetching this section. Please try again.',
  onRetry,
  className = '',
}) {
  return (
    <div
      role="alert"
      className={`flex flex-col items-center justify-center rounded-xl border px-6 py-8 text-center ${className}`}
      style={{
        backgroundColor: 'var(--mm-danger-soft)',
        borderColor: 'var(--mm-danger)',
      }}
    >
      <AlertCircle className="mb-2 h-6 w-6" style={{ color: 'var(--mm-danger)' }} />
      <p className="text-sm font-semibold" style={{ color: 'var(--mm-text)' }}>
        {title}
      </p>
      <p className="mt-1 max-w-sm text-xs" style={{ color: 'var(--mm-text-secondary)' }}>
        {description}
      </p>
      {onRetry ? (
        <Button variant="outline" size="sm" leftIcon={RefreshCw} onClick={onRetry} className="mt-4">
          Retry
        </Button>
      ) : null}
    </div>
  );
}
