import { RotateCcw, X } from 'lucide-react';
import type { UndoAction } from '../types';

interface UndoToastProps {
  undoAction: UndoAction | null;
  isUndoing: boolean;
  onUndo: () => void;
  onDismiss: () => void;
}

export function UndoToast({
  undoAction,
  isUndoing,
  onUndo,
  onDismiss,
}: UndoToastProps) {
  if (!undoAction) return null;

  return (
    <div className="fixed inset-x-0 bottom-4 z-50 mx-auto max-w-md px-4">
      <div className="overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 text-white shadow-xl dark:border-slate-700 dark:bg-slate-800">
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <p className="min-w-0 flex-1 truncate text-sm font-medium">
            {undoAction.label}
          </p>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              disabled={isUndoing}
              onClick={onUndo}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-indigo-500 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-indigo-400 active:scale-95 disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{isUndoing ? 'Stelle wieder her…' : 'Rückgängig'}</span>
            </button>

            <button
              type="button"
              onClick={onDismiss}
              aria-label="Hinweis schließen"
              className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white dark:hover:bg-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div key={undoAction.id} className="h-1 w-full bg-slate-800 dark:bg-slate-900">
          <div className="animate-countdown-5s h-full bg-indigo-400" />
        </div>
      </div>
    </div>
  );
}
