import { ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { Skeleton, EmptyState, ErrorState } from './Skeleton';
import { Button } from './Button';

export function DataTable({
  columns,
  rows = [],
  loading = false,
  error = null,
  onRetry,
  emptyProps,
  sortBy,
  sortDir,
  onSort,
  pagination,
  onPageChange,
  keyField = 'id',
}) {
  if (error) {
    return <ErrorState description={error} onRetry={onRetry} />;
  }

  if (loading) {
    return (
      <div className="space-y-3 py-2">
        {Array.from({ length: 5 }).map((_, idx) => (
          <Skeleton key={idx} className="h-12 w-full" />
        ))}
      </div>
    );
  }

  if (!rows.length) {
    return <EmptyState {...emptyProps} />;
  }

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b" style={{ borderColor: 'var(--mm-border)' }}>
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`py-3 px-3 text-xs font-semibold uppercase tracking-wider ${
                    col.align === 'right' ? 'text-right' : 'text-left'
                  } ${col.className || ''}`}
                  style={{ color: 'var(--mm-muted)' }}
                >
                  {col.sortable && onSort ? (
                    <button
                      type="button"
                      onClick={() => onSort(col.key)}
                      className="inline-flex items-center gap-1 cursor-pointer hover:opacity-80"
                    >
                      {col.header}
                      <ArrowUpDown
                        className="h-3.5 w-3.5"
                        style={{
                          color: sortBy === col.key ? 'var(--mm-primary)' : 'var(--mm-muted)',
                        }}
                      />
                    </button>
                  ) : (
                    col.header
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y" style={{ borderColor: 'var(--mm-border)' }}>
            {rows.map((row) => (
              <tr
                key={row[keyField]}
                className="transition-colors hover:bg-[var(--mm-card-hover)]"
                style={{ borderColor: 'var(--mm-border)' }}
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={`py-3.5 px-3 align-middle ${
                      col.align === 'right' ? 'text-right tabular-nums' : 'text-left'
                    } ${col.cellClassName || ''}`}
                  >
                    {col.render ? col.render(row) : row[col.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pagination && pagination.totalPages > 1 ? (
        <div
          className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-xs"
          style={{ borderColor: 'var(--mm-border)', color: 'var(--mm-muted)' }}
        >
          <span>
            Page <strong style={{ color: 'var(--mm-text)' }}>{pagination.page}</strong> of{' '}
            <strong style={{ color: 'var(--mm-text)' }}>{pagination.totalPages}</strong> ({pagination.total}{' '}
            items)
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              leftIcon={ChevronLeft}
              disabled={pagination.page <= 1}
              onClick={() => onPageChange?.(pagination.page - 1)}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              rightIcon={ChevronRight}
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => onPageChange?.(pagination.page + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
