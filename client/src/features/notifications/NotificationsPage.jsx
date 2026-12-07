import { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Card, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/Skeleton';
import { NotificationItem } from '../../components/notifications/NotificationItem';
import { notificationService } from '../../services/insightsService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

const FILTER_TABS = [
  { id: 'all', label: 'All' },
  { id: 'unread', label: 'Unread' },
  { id: 'budgets', label: 'Budget Alerts' },
  { id: 'goals', label: 'Goal Milestones' },
];

export function NotificationsPage() {
  const { isAuthenticated } = useAuth();
  const { addToast } = useToast();
  const [activeTab, setActiveTab] = useState('all');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const loadNotifications = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError(null);
    try {
      const res = await notificationService.list({
        unreadOnly: activeTab === 'unread' ? true : undefined,
      });
      setItems(res.items);
    } catch (err) {
      if (!err?.isNetworkError) {
        setError(err?.message || 'Unable to load notifications.');
      }
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, activeTab]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const filteredItems = items.filter((n) => {
    if (activeTab === 'budgets') return n.type?.startsWith('budget_');
    if (activeTab === 'goals') return n.type?.startsWith('goal_');
    if (activeTab === 'unread') return !n.isRead;
    return true;
  });

  async function handleMarkAllRead() {
    try {
      await notificationService.markAllRead();
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      addToast({ variant: 'success', title: 'All notifications marked as read' });
    } catch (err) {
      addToast({ variant: 'error', title: 'Action failed', description: err?.message });
    }
  }

  async function handleMarkRead(id) {
    try {
      await notificationService.markRead(id);
      setItems((prev) => prev.map((n) => ((n._id || n.id) === id ? { ...n, isRead: true } : n)));
    } catch (err) {
      addToast({ variant: 'error', title: 'Failed to mark read', description: err?.message });
    }
  }

  async function handleDelete(id) {
    try {
      await notificationService.remove(id);
      setItems((prev) => prev.filter((n) => (n._id || n.id) !== id));
    } catch (err) {
      addToast({ variant: 'error', title: 'Failed to dismiss', description: err?.message });
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description="Budget threshold warnings, goal milestones, and system updates."
        actions={
          <Button
            variant="outline"
            size="sm"
            leftIcon={CheckCheck}
            disabled={!items.some((n) => !n.isRead)}
            onClick={handleMarkAllRead}
          >
            Mark all as read
          </Button>
        }
      />

      <div className="flex flex-wrap gap-2">
        {FILTER_TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className="rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer"
              style={{
                backgroundColor: isActive ? 'var(--mm-primary-soft)' : 'var(--mm-card)',
                color: isActive ? 'var(--mm-primary)' : 'var(--mm-text-secondary)',
                border: `1px solid ${isActive ? 'var(--mm-primary)' : 'var(--mm-border)'}`,
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {error ? (
        <ErrorState description={error} onRetry={loadNotifications} />
      ) : loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
        </div>
      ) : !filteredItems.length ? (
        <Card>
          <CardContent className="pt-6">
            <EmptyState
              icon={Bell}
              title="You are all caught up"
              description="Alerts for crossed budget thresholds and savings goal milestones will appear here automatically."
            />
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filteredItems.map((n) => (
            <NotificationItem
              key={n._id || n.id}
              notification={n}
              onMarkRead={handleMarkRead}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}
    </div>
  );
}
