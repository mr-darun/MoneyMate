import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

const ICON_MAP = {
  success: { icon: CheckCircle2, color: 'var(--mm-success)' },
  warning: { icon: AlertTriangle, color: 'var(--mm-warning)' },
  error: { icon: XCircle, color: 'var(--mm-danger)' },
  info: { icon: Info, color: 'var(--mm-secondary)' },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const addToast = useCallback(
    ({ title, description, variant = 'info', duration = 4000 }) => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, description, variant }]);
      if (duration > 0) {
        window.setTimeout(() => dismissToast(id), duration);
      }
      return id;
    },
    [dismissToast]
  );

  const value = useMemo(() => ({ addToast, dismissToast }), [addToast, dismissToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0 pointer-events-none"
      >
        {toasts.map((toast) => {
          const meta = ICON_MAP[toast.variant] || ICON_MAP.info;
          const Icon = meta.icon;
          return (
            <div
              key={toast.id}
              role="status"
              className="pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-lg transition-all"
              style={{
                backgroundColor: 'var(--mm-card)',
                borderColor: 'var(--mm-border-strong)',
                color: 'var(--mm-text)',
                boxShadow: 'var(--mm-shadow-lg)',
              }}
            >
              <Icon className="mt-0.5 h-5 w-5 shrink-0" style={{ color: meta.color }} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold leading-5">{toast.title}</p>
                {toast.description ? (
                  <p className="mt-0.5 text-xs leading-4" style={{ color: 'var(--mm-muted)' }}>
                    {toast.description}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                className="rounded-md p-1 transition-colors hover:opacity-80"
                style={{ color: 'var(--mm-muted)' }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}
