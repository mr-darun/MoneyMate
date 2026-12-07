import { useId } from 'react';

export function Input({
  label,
  error,
  helperText,
  leftIcon: LeftIcon,
  rightElement,
  className = '',
  id: providedId,
  required = false,
  ...props
}) {
  const generatedId = useId();
  const id = providedId || generatedId;
  const errorId = `${id}-error`;

  return (
    <div className={`w-full ${className}`}>
      {label ? (
        <label
          htmlFor={id}
          className="mb-1.5 block text-xs font-medium"
          style={{ color: 'var(--mm-text-secondary)' }}
        >
          {label}
          {required ? (
            <span className="ml-0.5" style={{ color: 'var(--mm-danger)' }}>
              *
            </span>
          ) : null}
        </label>
      ) : null}
      <div className="relative flex items-center">
        {LeftIcon ? (
          <LeftIcon
            className="pointer-events-none absolute left-3 h-4 w-4"
            style={{ color: 'var(--mm-muted)' }}
          />
        ) : null}
        <input
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          required={required}
          className={`h-10 w-full rounded-lg border text-sm transition-colors placeholder:text-[var(--mm-muted)] focus:outline-none ${
            LeftIcon ? 'pl-9' : 'pl-3'
          } ${rightElement ? 'pr-10' : 'pr-3'}`}
          style={{
            backgroundColor: 'var(--mm-bg)',
            borderColor: error ? 'var(--mm-danger)' : 'var(--mm-border-strong)',
            color: 'var(--mm-text)',
          }}
          {...props}
        />
        {rightElement ? <div className="absolute right-2.5 flex items-center">{rightElement}</div> : null}
      </div>
      {error ? (
        <p id={errorId} role="alert" className="mt-1 text-xs" style={{ color: 'var(--mm-danger)' }}>
          {error}
        </p>
      ) : helperText ? (
        <p className="mt-1 text-xs" style={{ color: 'var(--mm-muted)' }}>
          {helperText}
        </p>
      ) : null}
    </div>
  );
}

export function Select({
  label,
  error,
  helperText,
  options = [],
  className = '',
  id: providedId,
  required = false,
  children,
  ...props
}) {
  const generatedId = useId();
  const id = providedId || generatedId;

  return (
    <div className={`w-full ${className}`}>
      {label ? (
        <label
          htmlFor={id}
          className="mb-1.5 block text-xs font-medium"
          style={{ color: 'var(--mm-text-secondary)' }}
        >
          {label}
          {required ? (
            <span className="ml-0.5" style={{ color: 'var(--mm-danger)' }}>
              *
            </span>
          ) : null}
        </label>
      ) : null}
      <select
        id={id}
        aria-invalid={Boolean(error)}
        required={required}
        className="h-10 w-full rounded-lg border px-3 text-sm transition-colors focus:outline-none"
        style={{
          backgroundColor: 'var(--mm-bg)',
          borderColor: error ? 'var(--mm-danger)' : 'var(--mm-border-strong)',
          color: 'var(--mm-text)',
        }}
        {...props}
      >
        {children ||
          options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
      </select>
      {error ? (
        <p role="alert" className="mt-1 text-xs" style={{ color: 'var(--mm-danger)' }}>
          {error}
        </p>
      ) : helperText ? (
        <p className="mt-1 text-xs" style={{ color: 'var(--mm-muted)' }}>
          {helperText}
        </p>
      ) : null}
    </div>
  );
}

export function MoneyInput({ currency = 'USD', value, onChange, error, label = 'Amount', ...props }) {
  return (
    <Input
      label={`${label} (${currency})`}
      type="text"
      inputMode="decimal"
      placeholder="0.00"
      value={value}
      onChange={(e) => {
        const next = e.target.value;
        if (next === '' || /^\d*(\.\d{0,2})?$/.test(next)) {
          onChange(next);
        }
      }}
      error={error}
      className="tabular-nums"
      {...props}
    />
  );
}
