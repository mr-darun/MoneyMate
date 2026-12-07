import { Loader2 } from 'lucide-react';

const SIZE_CLASSES = {
  sm: 'h-8 px-3 text-xs gap-1.5 rounded-lg',
  md: 'h-10 px-4 text-sm gap-2 rounded-lg',
  lg: 'h-11 px-5 text-sm gap-2 rounded-xl',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  loading = false,
  disabled = false,
  leftIcon: LeftIcon,
  rightIcon: RightIcon,
  className = '',
  ...props
}) {
  const isDisabled = disabled || loading;

  const variantStyles = {
    primary: {
      backgroundColor: 'var(--mm-primary)',
      color: '#FFFFFF',
      border: '1px solid transparent',
    },
    secondary: {
      backgroundColor: 'var(--mm-secondary)',
      color: '#FFFFFF',
      border: '1px solid transparent',
    },
    outline: {
      backgroundColor: 'transparent',
      color: 'var(--mm-text)',
      border: '1px solid var(--mm-border-strong)',
    },
    ghost: {
      backgroundColor: 'transparent',
      color: 'var(--mm-text-secondary)',
      border: '1px solid transparent',
    },
    danger: {
      backgroundColor: 'var(--mm-danger)',
      color: '#FFFFFF',
      border: '1px solid transparent',
    },
  };

  return (
    <button
      type={type}
      disabled={isDisabled}
      style={variantStyles[variant] || variantStyles.primary}
      className={`inline-flex items-center justify-center font-medium transition-all duration-150 select-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed hover:brightness-95 active:scale-[0.99] ${
        SIZE_CLASSES[size] || SIZE_CLASSES.md
      } ${className}`}
      {...props}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin shrink-0" />
      ) : LeftIcon ? (
        <LeftIcon className="h-4 w-4 shrink-0" />
      ) : null}
      {children}
      {!loading && RightIcon ? <RightIcon className="h-4 w-4 shrink-0" /> : null}
    </button>
  );
}
