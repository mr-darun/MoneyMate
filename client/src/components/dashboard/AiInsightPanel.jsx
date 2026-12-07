import { Link } from 'react-router-dom';
import { Sparkles, ArrowRight, ShieldCheck } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../ui/Card';
import { Button } from '../ui/Button';
import { Skeleton, ErrorState } from '../ui/Skeleton';

export function AiInsightPanel({ insight = null, loading = false, error = null, onRetry }) {
  return (
    <Card
      className="relative overflow-hidden"
      style={{
        borderColor: 'color-mix(in srgb, var(--mm-secondary) 35%, var(--mm-border))',
      }}
    >
      <CardHeader
        action={
          <div
            className="flex h-9 w-9 items-center justify-center rounded-xl"
            style={{ backgroundColor: 'var(--mm-secondary-soft)', color: 'var(--mm-secondary)' }}
          >
            <Sparkles className="h-4 w-4" />
          </div>
        }
      >
        <CardTitle>AI Financial Insight</CardTitle>
        <CardDescription>Context-aware summary derived from your verified ledger</CardDescription>
      </CardHeader>
      <CardContent>
        {error ? (
          <ErrorState description={error} onRetry={onRetry} />
        ) : loading ? (
          <div className="space-y-2.5">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
            <Skeleton className="h-9 w-36 mt-3" />
          </div>
        ) : insight ? (
          <div className="space-y-3">
            {Array.isArray(insight.insightCards) && insight.insightCards.length > 0 ? (
              <div className="grid grid-cols-2 gap-2">
                {insight.insightCards.slice(0, 2).map((c, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border p-2.5"
                    style={{ backgroundColor: 'var(--mm-bg)', borderColor: 'var(--mm-border)' }}
                  >
                    <p className="text-[11px]" style={{ color: 'var(--mm-muted)' }}>
                      {c.label}
                    </p>
                    <p className="mt-0.5 text-sm font-bold tabular-nums" style={{ color: 'var(--mm-text)' }}>
                      {c.value}
                    </p>
                  </div>
                ))}
              </div>
            ) : null}
            <p className="text-xs leading-5 whitespace-pre-line line-clamp-4" style={{ color: 'var(--mm-text-secondary)' }}>
              {insight.summary}
            </p>
            <Link to="/assistant">
              <Button variant="secondary" size="sm" rightIcon={ArrowRight}>
                Open AI Assistant
              </Button>
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            <div
              className="rounded-xl border p-3.5 text-xs leading-5"
              style={{
                backgroundColor: 'var(--mm-bg)',
                borderColor: 'var(--mm-border)',
                color: 'var(--mm-text-secondary)',
              }}
            >
              Ask MoneyMate AI about your monthly burn rate, category anomalies, or savings pace once your
              transactions are connected.
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 text-[11px]" style={{ color: 'var(--mm-muted)' }}>
                <ShieldCheck className="h-3.5 w-3.5" style={{ color: 'var(--mm-primary)' }} />
                Read-only user-scoped context
              </span>
              <Link to="/assistant">
                <Button variant="secondary" size="sm" rightIcon={ArrowRight}>
                  Ask AI Assistant
                </Button>
              </Link>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
