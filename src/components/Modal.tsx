import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  maxWidthClass = 'max-w-2xl',
  children,
  footer,
}) => {
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="modal modal-open z-50" role="dialog" aria-modal="true">
      <div className={`modal-box ${maxWidthClass} p-0 overflow-hidden shadow-2xl border border-base-content/10`}>
        <div className="flex items-start justify-between gap-4 px-6 py-4 bg-base-200/70 border-b border-base-content/10">
          <div>
            <h3 className="font-bold text-lg font-display">{title}</h3>
            {subtitle && <p className="text-xs text-base-content/65 mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn btn-ghost btn-sm btn-circle"
            aria-label="Close dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 max-h-[75vh] overflow-y-auto">{children}</div>
        {footer && (
          <div className="px-6 py-4 bg-base-200/50 border-t border-base-content/10 flex items-center justify-end gap-2">
            {footer}
          </div>
        )}
      </div>
      <div className="modal-backdrop bg-neutral/50 backdrop-blur-xs" onClick={onClose} />
    </div>
  );
};
