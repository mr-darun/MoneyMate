import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider } from '../src/context/ThemeContext';
import { ToastProvider } from '../src/context/ToastContext';
import { ThemeToggle } from '../src/components/ui/ThemeToggle';
import { StatCard } from '../src/components/ui/StatCard';
import { ProgressBar } from '../src/components/ui/Badge';
import { formatMoney, decimalToMinorUnits } from '../src/utils/formatters';

describe('Frontend QA: Theme Switching, Formatting & Reusable Components', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
  });

  it('toggles light/dark theme and persists preference to localStorage', () => {
    localStorage.setItem('moneymate_theme', 'dark');
    render(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>
    );

    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    const toggleBtn = screen.getByRole('button', { name: /switch to light mode/i });
    fireEvent.click(toggleBtn);

    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(localStorage.getItem('moneymate_theme')).toBe('light');
  });

  it('converts decimals to minor units without IEEE-754 drift and formats currencies', () => {
    expect(decimalToMinorUnits('19.99', 'USD')).toBe(1999);
    expect(decimalToMinorUnits('0.01', 'USD')).toBe(1);
    expect(decimalToMinorUnits('1500', 'JPY')).toBe(1500);
    expect(decimalToMinorUnits('12.345', 'USD')).toBeNull();
    expect(decimalToMinorUnits('-5', 'USD')).toBeNull();

    expect(formatMoney(12550, 'USD')).toBe('$125.50');
    expect(formatMoney(1500, 'JPY')).toBe('¥1,500');
  });

  it('renders StatCard loading skeleton and formatted value cleanly', () => {
    const { rerender } = render(<StatCard title="Monthly Income" loading />);
    expect(screen.queryByText('$4,000.00')).not.toBeInTheDocument();

    rerender(<StatCard title="Monthly Income" amountMinor={400000} currency="USD" deltaPct={12.5} />);
    expect(screen.getByText('$4,000.00')).toBeInTheDocument();
    expect(screen.getByText('+12.5%')).toBeInTheDocument();
  });

  it('renders accessible ProgressBar clamped between 0 and 100', () => {
    render(
      <MemoryRouter>
        <ToastProvider>
          <ProgressBar value={115} warningThreshold={75} />
        </ToastProvider>
      </MemoryRouter>
    );
    const bar = screen.getByRole('progressbar');
    expect(bar).toHaveAttribute('aria-valuenow', '100');
  });
});
