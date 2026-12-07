import { Sun, Moon } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

export function ThemeToggle({ className = '' }) {
  const { isDark, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors cursor-pointer hover:opacity-90 ${className}`}
      style={{
        backgroundColor: 'var(--mm-card)',
        borderColor: 'var(--mm-border)',
        color: 'var(--mm-text-secondary)',
      }}
    >
      {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}

export function Logo({ compact = false }) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
        style={{ backgroundColor: 'var(--mm-primary)' }}
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4 text-white" fill="none" stroke="currentColor" strokeWidth="2.4">
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 17V7l5 6 5-6v10" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M18 11l2-2 2 2m-2-2v8" />
        </svg>
      </div>
      {!compact ? (
        <span className="font-display text-lg font-bold tracking-tight" style={{ color: 'var(--mm-text)' }}>
          Money<span style={{ color: 'var(--mm-primary)' }}>Mate</span>
        </span>
      ) : null}
    </div>
  );
}
