'use client';

import { createContext, useCallback, useContext, useState } from 'react';

type ToastType = 'success' | 'error' | 'info';
type ToastItem = { id: number; message: string; type: ToastType };
type ConfirmOpts = { title: string; message: string; confirmText?: string; danger?: boolean };

const ToastCtx = createContext<{
  notify: (message: string, type?: ToastType) => void;
  askConfirm: (opts: ConfirmOpts) => Promise<boolean>;
}>({
  notify: () => {},
  askConfirm: async () => false,
});

export function useToast() {
  return useContext(ToastCtx);
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmState, setConfirmState] = useState<{ opts: ConfirmOpts; resolve: (ok: boolean) => void } | null>(null);

  const notify = useCallback((message: string, type: ToastType = 'success') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-2), { id, message, type }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4200);
  }, []);

  const askConfirm = useCallback((opts: ConfirmOpts) => {
    return new Promise<boolean>((resolve) => setConfirmState({ opts, resolve }));
  }, []);

  function closeConfirm(ok: boolean) {
    if (confirmState) {
      confirmState.resolve(ok);
      setConfirmState(null);
    }
  }

  return (
    <ToastCtx.Provider value={{ notify, askConfirm }}>
      {children}
      <div className="toast-stack no-print" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast-item ${t.type}`}>
            <span>{t.message}</span>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
              style={{ background: 'transparent', border: 0, color: '#fff', cursor: 'pointer', fontWeight: 700 }}
              aria-label="Tutup notifikasi"
            >
              ✕
            </button>
          </div>
        ))}
      </div>

      {confirmState && (
        <div className="modal-backdrop no-print" style={{ zIndex: 190 }}>
          <div className="modal-card" style={{ maxWidth: 420 }}>
            <div className="modal-head">
              <h3 className="h3" style={{ color: '#fff' }}>{confirmState.opts.title}</h3>
              <button type="button" className="drawer-close" onClick={() => closeConfirm(false)}>✕</button>
            </div>
            <div className="modal-body">
              <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.55, color: '#334139' }}>{confirmState.opts.message}</p>
            </div>
            <div className="modal-foot">
              <button type="button" className="btn neutral" onClick={() => closeConfirm(false)}>Batal</button>
              <button type="button" className={confirmState.opts.danger ? 'btn danger' : 'btn'} onClick={() => closeConfirm(true)}>
                {confirmState.opts.confirmText ?? 'Ya, Lanjutkan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </ToastCtx.Provider>
  );
}
