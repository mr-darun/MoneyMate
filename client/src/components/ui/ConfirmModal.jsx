import { AlertTriangle } from 'lucide-react';
import { Modal } from './Modal';
import { Button } from './Button';

export function ConfirmModal({
  open,
  onClose,
  onConfirm,
  title = 'Confirm Action',
  message = 'Are you sure you want to proceed? This action cannot be undone.',
  confirmLabel = 'Confirm',
  loading = false,
  danger = true,
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      maxWidth="max-w-md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            loading={loading}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="flex items-start gap-3">
        <div
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
          style={{
            backgroundColor: danger ? 'var(--mm-danger-soft)' : 'var(--mm-warning-soft)',
            color: danger ? 'var(--mm-danger)' : 'var(--mm-warning)',
          }}
        >
          <AlertTriangle className="h-5 w-5" />
        </div>
        <p className="text-sm leading-6" style={{ color: 'var(--mm-text-secondary)' }}>
          {message}
        </p>
      </div>
    </Modal>
  );
}
