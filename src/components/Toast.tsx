'use client';

import { useEffect } from 'react';

export interface ToastState {
  id: number;
  message: string;
  undo?: () => void;
}

export function Toast({ toast, onClose }: { toast: ToastState | null; onClose: () => void }) {
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(onClose, 5000);
    return () => clearTimeout(t);
  }, [toast, onClose]);

  return (
    <div className={`toast${toast ? ' show' : ''}`} role="status">
      <span>{toast?.message}</span>
      {toast?.undo && (
        <button
          onClick={() => {
            toast.undo?.();
            onClose();
          }}
        >
          Undo
        </button>
      )}
    </div>
  );
}
