import { Link } from 'react-router-dom';
import { Logo, ThemeToggle } from '../ui/ThemeToggle';
import { Button } from '../ui/Button';

export function PublicHeader() {
  return (
    <header
      className="sticky top-0 z-30 border-b backdrop-blur-md"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--mm-bg) 88%, transparent)',
        borderColor: 'var(--mm-border)',
      }}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/">
          <Logo />
        </Link>

        <nav aria-label="Landing navigation" className="hidden md:flex items-center gap-7 text-sm font-medium">
          <a href="#features" className="transition-colors hover:opacity-80" style={{ color: 'var(--mm-text-secondary)' }}>
            Features
          </a>
          <a href="#analytics" className="transition-colors hover:opacity-80" style={{ color: 'var(--mm-text-secondary)' }}>
            Analytics
          </a>
          <a href="#security" className="transition-colors hover:opacity-80" style={{ color: 'var(--mm-text-secondary)' }}>
            Security
          </a>
        </nav>

        <div className="flex items-center gap-2.5">
          <ThemeToggle />
          <Link to="/login">
            <Button variant="ghost" size="sm">
              Sign in
            </Button>
          </Link>
          <Link to="/register">
            <Button size="sm">Get started</Button>
          </Link>
        </div>
      </div>
    </header>
  );
}

export function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="flex min-h-screen flex-col" style={{ backgroundColor: 'var(--mm-bg)' }}>
      <div className="flex items-center justify-between px-6 py-4">
        <Link to="/">
          <Logo />
        </Link>
        <ThemeToggle />
      </div>

      <div className="flex flex-1 items-center justify-center px-4 py-8">
        <div
          className="mm-card w-full max-w-md rounded-2xl p-6 sm:p-8"
          style={{ boxShadow: 'var(--mm-shadow-md)' }}
        >
          <div className="mb-6">
            <h1 className="font-display text-2xl font-bold" style={{ color: 'var(--mm-text)' }}>
              {title}
            </h1>
            {subtitle ? (
              <p className="mt-1.5 text-sm" style={{ color: 'var(--mm-muted)' }}>
                {subtitle}
              </p>
            ) : null}
          </div>

          {children}

          {footer ? (
            <div
              className="mt-6 border-t pt-5 text-center text-sm"
              style={{ borderColor: 'var(--mm-border)', color: 'var(--mm-muted)' }}
            >
              {footer}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
