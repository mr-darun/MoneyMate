import { useState } from 'react';
import { NavLink, Outlet, Link, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ArrowLeftRight,
  Wallet,
  Target,
  BarChart3,
  Sparkles,
  Bell,
  Settings,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  LogOut,
  User,
  WifiOff,
} from 'lucide-react';
import { Logo, ThemeToggle } from '../ui/ThemeToggle';
import { Button } from '../ui/Button';
import { Dropdown } from '../ui/Dropdown';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight },
  { to: '/budgets', label: 'Budgets', icon: Wallet },
  { to: '/goals', label: 'Savings Goals', icon: Target },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/assistant', label: 'AI Assistant', icon: Sparkles },
  { to: '/notifications', label: 'Notifications', icon: Bell },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function AppShell() {
  const navigate = useNavigate();
  const { user, isAuthenticated, isBackendUnreachable, logout, refreshSession } = useAuth();
  const { addToast } = useToast();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const initials = user?.name
    ? user.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'MM';

  async function handleLogout() {
    try {
      await logout();
      navigate('/login');
    } catch {
      addToast({ variant: 'error', title: 'Sign out failed' });
    }
  }

  const renderNavLinks = (isCollapsed = false, onNavigate) => (
    <nav aria-label="Primary navigation" className="flex-1 space-y-1 px-3 py-4">
      {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          onClick={onNavigate}
          title={isCollapsed ? label : undefined}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
              isCollapsed ? 'justify-center' : ''
            } ${isActive ? '' : 'hover:bg-[var(--mm-elevated)]'}`
          }
          style={({ isActive }) => ({
            backgroundColor: isActive ? 'var(--mm-primary-soft)' : 'transparent',
            color: isActive ? 'var(--mm-primary)' : 'var(--mm-text-secondary)',
          })}
        >
          <Icon className="h-[18px] w-[18px] shrink-0" />
          {!isCollapsed ? <span className="truncate">{label}</span> : null}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="flex min-h-screen" style={{ backgroundColor: 'var(--mm-bg)' }}>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex lg:flex-col lg:sticky lg:top-0 lg:h-screen border-r transition-all duration-200 ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
        style={{
          backgroundColor: 'var(--mm-sidebar)',
          borderColor: 'var(--mm-border)',
        }}
      >
        <div
          className={`flex h-16 items-center border-b px-4 ${
            collapsed ? 'justify-center' : 'justify-between'
          }`}
          style={{ borderColor: 'var(--mm-border)' }}
        >
          <Link to="/" aria-label="MoneyMate Home">
            <Logo compact={collapsed} />
          </Link>
          {!collapsed ? (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse sidebar"
              className="rounded-lg p-1.5 transition-colors hover:bg-[var(--mm-elevated)] cursor-pointer"
              style={{ color: 'var(--mm-muted)' }}
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        {renderNavLinks(collapsed)}

        <div className="border-t p-3" style={{ borderColor: 'var(--mm-border)' }}>
          {collapsed ? (
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              aria-label="Expand sidebar"
              className="flex w-full items-center justify-center rounded-xl py-2.5 hover:bg-[var(--mm-elevated)] cursor-pointer"
              style={{ color: 'var(--mm-muted)' }}
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          ) : (
            <div
              className="rounded-xl border p-3"
              style={{ backgroundColor: 'var(--mm-bg)', borderColor: 'var(--mm-border)' }}
            >
              <p className="text-xs font-semibold" style={{ color: 'var(--mm-text)' }}>
                {isAuthenticated ? user?.name || 'Authenticated Session' : 'API Not Connected'}
              </p>
              <p className="mt-0.5 text-[11px] leading-4" style={{ color: 'var(--mm-muted)' }}>
                {isAuthenticated
                  ? `${user?.currency || 'USD'} • ${user?.timezone || 'UTC'}`
                  : 'Connect backend API to load user ledger.'}
              </p>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <aside
            className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r"
            style={{
              backgroundColor: 'var(--mm-sidebar)',
              borderColor: 'var(--mm-border)',
            }}
          >
            <div
              className="flex h-16 items-center justify-between border-b px-4"
              style={{ borderColor: 'var(--mm-border)' }}
            >
              <Logo />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-lg p-1.5"
                style={{ color: 'var(--mm-muted)' }}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderNavLinks(false, () => setMobileOpen(false))}
          </aside>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header
          className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b px-4 sm:px-6 backdrop-blur-md"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--mm-sidebar) 88%, transparent)',
            borderColor: 'var(--mm-border)',
          }}
        >
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border lg:hidden"
              style={{
                borderColor: 'var(--mm-border)',
                color: 'var(--mm-text)',
                backgroundColor: 'var(--mm-card)',
              }}
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="hidden sm:block">
              <p className="text-xs font-medium" style={{ color: 'var(--mm-muted)' }}>
                Personal Finance Workspace
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link to="/transactions?new=1">
              <Button size="sm" leftIcon={Plus}>
                <span className="hidden sm:inline">Add Transaction</span>
                <span className="sm:hidden">Add</span>
              </Button>
            </Link>
            <Link
              to="/notifications"
              aria-label="Notifications"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors hover:opacity-90"
              style={{
                backgroundColor: 'var(--mm-card)',
                borderColor: 'var(--mm-border)',
                color: 'var(--mm-text-secondary)',
              }}
            >
              <Bell className="h-4 w-4" />
            </Link>
            <ThemeToggle />

            <Dropdown
              trigger={
                <button
                  type="button"
                  aria-label="User menu"
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-xs font-bold text-white cursor-pointer hover:opacity-95"
                  style={{ backgroundColor: 'var(--mm-secondary)' }}
                >
                  {initials}
                </button>
              }
              header={
                <div>
                  <p className="text-xs font-semibold truncate" style={{ color: 'var(--mm-text)' }}>
                    {user?.name || 'Guest Workspace'}
                  </p>
                  <p className="text-[11px] truncate" style={{ color: 'var(--mm-muted)' }}>
                    {user?.email || 'Backend offline'}
                  </p>
                </div>
              }
              items={[
                { label: 'Profile & Settings', icon: User, onClick: () => navigate('/settings') },
                ...(isAuthenticated
                  ? [
                      { divider: true },
                      { label: 'Sign Out', icon: LogOut, danger: true, onClick: handleLogout },
                    ]
                  : [
                      { divider: true },
                      { label: 'Sign In', icon: User, onClick: () => navigate('/login') },
                    ]),
              ]}
            />
          </div>
        </header>

        {isBackendUnreachable ? (
          <div
            className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2 text-xs sm:px-6"
            style={{
              backgroundColor: 'var(--mm-warning-soft)',
              borderColor: 'var(--mm-border)',
              color: 'var(--mm-text)',
            }}
          >
            <div className="flex items-center gap-2">
              <WifiOff className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--mm-warning)' }} />
              <span>
                <strong>Development Preview Mode:</strong> Backend API server is not connected yet. Empty/error
                states reflect real API integration points.
              </span>
            </div>
            <button
              type="button"
              onClick={refreshSession}
              className="font-semibold underline cursor-pointer"
              style={{ color: 'var(--mm-primary)' }}
            >
              Retry Connection
            </button>
          </div>
        ) : null}

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
