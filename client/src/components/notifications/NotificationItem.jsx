import { AlertTriangle, CheckCircle2, Info, Sparkles, Check, Trash2 } from 'lucide-react';
import { Badge } from '../ui/Badge';
import { formatShortDate } from '../../utils/formatters';

const SEVERITY_META = {
  warning: { icon: AlertTriangle, variant: 'warning', color: 'var(--mm-warning)' },
  critical: { icon: AlertTriangle, variant: 'danger', color: 'var(--mm-danger)' },
  success: { icon: CheckCircle2, variant: 'success', color: 'var(--mm-success)' },
  info: { icon: Info, variant: 'indigo', color: 'var(--mm-secondary)' },
};

export function NotificationItem({ notification, onMarkRead, onDelete }) {
  const meta = SEVERITY_META[notification.severity] || SEVERITY_META.info;
  const Icon = notification.type === 'system' ? Sparkles : meta.icon;

  return (
    <div
      className="flex items-start justify-between gap-4 rounded-xl border p-4 transition-colors"
      style={{
        backgroundColor: notification.isRead ? 'var(--mm-card)' : 'var(--mm-bg)',
        borderColor: notification.isRead ? 'var(--mm-border)' : 'var(--mm-border-strong)',
      }}
    >
      <div className="flex items-start gap-3 min-w-0">
        <div
          className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
          style={{ backgroundColor: 'var(--mm-elevated)', color: meta.color }}
        >
          <Icon className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold" style={{ color: 'var(--mm-text)' }}>
              {notification.title}
            </p>
            {!notification.isRead ? <Badge variant={meta.variant}>Unread</Badge> : null}
          </div>
          <p className="mt-1 text-xs leading-5" style={{ color: 'var(--mm-text-secondary)' }}>
            {notification.message}
          </p>
          <p className="mt-1.5 text-[11px]" style={{ color: 'var(--mm-muted)' }}>
            {formatShortDate(notification.createdAt)}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        {!notification.isRead ? (
          <button
            type="button"
            onClick={() => onMarkRead?.(notification._id || notification.id)}
            aria-label="Mark as read"
            title="Mark as read"
            className="rounded-lg p-1.5 hover:bg-[var(--mm-elevated)] cursor-pointer"
            style={{ color: 'var(--mm-primary)' }}
          >
            <Check className="h-4 w-4" />
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => onDelete?.(notification._id || notification.id)}
          aria-label="Dismiss notification"
          title="Dismiss"
          className="rounded-lg p-1.5 hover:bg-[var(--mm-elevated)] cursor-pointer"
          style={{ color: 'var(--mm-muted)' }}
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
