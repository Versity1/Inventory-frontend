import React, { createContext, useCallback, useContext, useState } from 'react';
import { ApiError } from '../api/client';

export type ToastLevel = 'success' | 'error' | 'warning' | 'info';

export interface ToastItem {
  id: string;
  level: ToastLevel;
  title: string;
  detail?: string;
  meta?: string;
}

interface ToastContextValue {
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  pushError: (err: unknown, fallbackTitle?: string) => void;
  dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((toast: Omit<ToastItem, 'id'>) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-4), { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 6000);
  }, []);

  const pushError = useCallback(
    (err: unknown, fallbackTitle = 'Action failed') => {
      if (err instanceof ApiError) {
        const fieldText = Object.keys(err.fieldErrors || {}).length
          ? JSON.stringify(err.fieldErrors)
          : undefined;
        pushToast({
          level: 'error',
          title: err.message || fallbackTitle,
          detail: fieldText,
          meta: `${err.code}${err.requestId ? ` · req ${err.requestId}` : ''}`,
        });
      } else if (err instanceof Error) {
        pushToast({ level: 'error', title: fallbackTitle, detail: err.message });
      } else {
        pushToast({ level: 'error', title: fallbackTitle });
      }
    },
    [pushToast]
  );

  const alertClass = (level: ToastLevel) => {
    switch (level) {
      case 'success':
        return 'alert-success';
      case 'error':
        return 'alert-error';
      case 'warning':
        return 'alert-warning';
      default:
        return 'alert-info';
    }
  };

  return (
    <ToastContext.Provider value={{ pushToast, pushError, dismissToast }}>
      {children}
      <div className="toast toast-end toast-bottom z-50 max-w-md p-4">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="alert"
            className={`alert ${alertClass(t.level)} shadow-xl border border-base-content/10`}
          >
            <div className="flex flex-col gap-0.5 text-left min-w-0">
              <span className="font-semibold text-sm leading-snug">{t.title}</span>
              {t.detail && (
                <span className="text-xs opacity-90 break-words font-mono">{t.detail}</span>
              )}
              {t.meta && (
                <span className="text-[11px] opacity-75 font-mono">{t.meta}</span>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              className="btn btn-ghost btn-xs btn-circle"
              aria-label="Dismiss"
            >
              ✕
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
