const VARIANT_MAP = {
  neutral: { bg: 'var(--mm-elevated)', color: 'var(--mm-text-secondary)' },
  success: { bg: 'var(--mm-success-soft)', color: 'var(--mm-success)' },
  warning: { bg: 'var(--mm-warning-soft)', color: 'var(--mm-warning)' },
  danger: { bg: 'var(--mm-danger-soft)', color: 'var(--mm-danger)' },
  indigo: { bg: 'var(--mm-secondary-soft)', color: 'var(--mm-secondary)' },
};

export function Badge({ children, variant = 'neutral', className = '' }) {
  const style = VARIANT_MAP[variant] || VARIANT_MAP.neutral;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${className}`}
      style={{ backgroundColor: style.bg, color: style.color }}
    >
      {children}
    </span>
  );
}

export function ProgressBar({ value = 0, warningThreshold = 80, className = '' }) {
  const clamped = Math.max(0, Math.min(100, Number(value) || 0));
  let fillColor = 'var(--mm-primary)';
  if (value >= 100) {
    fillColor = 'var(--mm-danger)';
  } else if (value >= warningThreshold) {
    fillColor = 'var(--mm-warning)';
  }

  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={`h-2 w-full overflow-hidden rounded-full ${className}`}
      style={{ backgroundColor: 'var(--mm-elevated)' }}
    >
      <div
        className="h-full rounded-full transition-all duration-300 ease-out"
        style={{ width: `${clamped}%`, backgroundColor: fillColor }}
      />
    </div>
  );
}
