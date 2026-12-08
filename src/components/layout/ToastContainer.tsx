import React, { useEffect } from 'react';
import { useStore } from '../../context/StoreContext';
import { ToastMessage } from '../../types';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export const ToastContainer: React.FC = () => {
  const { toasts, removeToast } = useStore();

  return (
    <div className="fixed top-16 right-0 left-0 z-50 pointer-events-none flex flex-col items-center gap-2 px-4">
      {toasts.map(toast => (
        <ToastItem key={toast.id} toast={toast} onDismiss={() => removeToast(toast.id)} />
      ))}
    </div>
  );
};

const ToastItem: React.FC<{ toast: ToastMessage; onDismiss: () => void }> = ({ toast, onDismiss }) => {
  useEffect(() => {
    const timer = setTimeout(() => {
      onDismiss();
    }, toast.duration || 3500);
    return () => clearTimeout(timer);
  }, [toast, onDismiss]);

  const getIcon = () => {
    switch (toast.type) {
      case 'success':
        return <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />;
      case 'warning':
        return <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />;
      case 'error':
        return <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />;
      case 'info':
      default:
        return <Info className="w-4 h-4 text-calm-600 shrink-0" />;
    }
  };

  const getBorderColor = () => {
    switch (toast.type) {
      case 'success':
        return 'border-emerald-500/40';
      case 'error':
        return 'border-rose-500/40';
      case 'warning':
        return 'border-amber-500/40';
      default:
        return 'border-calm-500/40';
    }
  };

  return (
    <div
      data-testid="toast-notification"
      className={`pointer-events-auto max-w-sm w-full bg-surface border rounded-2xl p-3.5 shadow-calm-lg flex items-center justify-between gap-3 animate-fade-in ${getBorderColor()}`}
    >
      <div className="flex items-center gap-2.5">
        {getIcon()}
        <div>
          {toast.title && (
            <p className="text-xs font-bold text-ink">{toast.title}</p>
          )}
          <p className="text-xs text-ink-secondary">{toast.message}</p>
        </div>
      </div>
      <button
        onClick={onDismiss}
        className="p-1 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-muted transition-colors"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
