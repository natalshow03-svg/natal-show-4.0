import React, { useEffect } from 'react';
import { AlertTriangle } from 'lucide-react';

export interface ConfirmDialogState {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void | Promise<void>;
}

interface ConfirmActionModalProps {
  dialog: ConfirmDialogState | null;
  busy?: boolean;
  onClose: () => void;
}

export const ConfirmActionModal: React.FC<ConfirmActionModalProps> = ({
  dialog,
  busy = false,
  onClose,
}) => {
  useEffect(() => {
    if (!dialog?.open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dialog?.open, busy, onClose]);

  if (!dialog?.open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="surface-card rounded-2xl max-w-md w-full p-6 shadow-2xl">
        <div className="flex items-start gap-3 mb-4">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              dialog.danger
                ? 'bg-[#a62c38]/25 text-[#ff9aa4] border border-[#a62c38]/50'
                : 'bg-[#d8b45a]/15 text-[#f0d58b] border border-[#d8b45a]/40'
            }`}
          >
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#d8b45a] font-bold">
              Confirmação Administrativa
            </p>
            <h3
              id="confirm-modal-title"
              className="font-display text-xl font-bold text-[#f7f2e6] mt-0.5"
            >
              {dialog.title}
            </h3>
          </div>
        </div>

        <p className="text-sm text-[#c8d4ce] leading-relaxed mb-6">
          {dialog.message}
        </p>

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-white/15 bg-white/5 text-sm font-semibold text-[#f7f2e6] hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-50"
          >
            {dialog.cancelLabel || 'Cancelar'}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              await dialog.onConfirm();
              onClose();
            }}
            className={`px-4 py-2.5 rounded-xl text-sm font-bold transition-colors cursor-pointer disabled:opacity-50 ${
              dialog.danger
                ? 'bg-[#a62c38] text-white hover:bg-[#be3644]'
                : 'bg-[#d8b45a] text-[#051613] hover:bg-[#f0d58b]'
            }`}
          >
            {dialog.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
