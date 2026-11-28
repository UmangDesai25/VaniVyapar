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
        return <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />;
      case 'warning':
      case 'error':
        return <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />;
      case 'info':
      default:
        return <Info className="w-4 h-4 text-ember shrink-0" />;
    }
  };

  const getBorderColor = () => {
    switch (toast.type) {
      case 'success':
        return 'border-emerald-500/50 bg-obsidian-800 shadow-emerald-950/40';
      case 'error':
        return 'border-rose-500/50 bg-obsidian-800 shadow-rose-950/40';
      case 'warning':
        return 'border-amber-500/50 bg-obsidian-800 shadow-amber-950/40';
      default:
        return 'border-ember/50 bg-obsidian-800 shadow-ember-950/40';
    }
  };

  return (
    <div
      data-testid="toast-notification"
      className={`pointer-events-auto max-w-sm w-full border rounded-xl p-3 shadow-xl backdrop-blur-md flex items-center justify-between gap-3 animate-bounce-in transition-all ${getBorderColor()}`}
    >
      <div className="flex items-center gap-2.5">
        {getIcon()}
        <div>
          {toast.title && (
            <p className="text-xs font-bold text-white uppercase tracking-wider">{toast.title}</p>
          )}
          <p className="text-xs text-slate-200">{toast.message}</p>
        </div>
      </div>
      <button
        onClick={onDismiss}
        className="p-1 rounded text-slate-400 hover:text-white hover:bg-obsidian-700 transition-colors"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
