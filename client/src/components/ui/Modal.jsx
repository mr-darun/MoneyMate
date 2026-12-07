import { useEffect } from 'react';
import { X } from 'lucide-react';

export function Modal({ open, onClose, title, description, children, footer, maxWidth = 'max-w-lg' }) {
  useEffect(() => {
    if (!open) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mm-modal-title"
    >
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-[2px] transition-opacity"
        onClick={onClose}
      />
      <div
        className={`relative z-10 w-full ${maxWidth} rounded-2xl border p-6 shadow-2xl`}
        style={{
          backgroundColor: 'var(--mm-card)',
          borderColor: 'var(--mm-border-strong)',
          boxShadow: 'var(--mm-shadow-lg)',
        }}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="mm-modal-title" className="text-lg font-semibold" style={{ color: 'var(--mm-text)' }}>
              {title}
            </h2>
            {description ? (
              <p className="mt-1 text-xs" style={{ color: 'var(--mm-muted)' }}>
                {description}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 transition-colors hover:opacity-80"
            style={{ color: 'var(--mm-muted)', backgroundColor: 'var(--mm-elevated)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5">{children}</div>

        {footer ? (
          <div
            className="mt-6 flex items-center justify-end gap-2.5 border-t pt-4"
            style={{ borderColor: 'var(--mm-border)' }}
          >
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}
