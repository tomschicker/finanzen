import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

interface QuickAddCtx {
  isOpen: boolean;
  open: () => void;
  close: () => void;
}
const QuickAddContext = createContext<QuickAddCtx>({ isOpen: false, open: () => {}, close: () => {} });

export function QuickAddProvider({ children }: { children: ReactNode }) {
  const [isOpen, setOpen] = useState(false);
  const open = useCallback(() => setOpen(true), []);
  const close = useCallback(() => setOpen(false), []);

  // Tastenkürzel „n“ am Desktop (nicht in Eingabefeldern).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.key === 'n' && !e.metaKey && !e.ctrlKey && !e.altKey && !(t && /INPUT|TEXTAREA|SELECT/.test(t.tagName))) {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return <QuickAddContext.Provider value={{ isOpen, open, close }}>{children}</QuickAddContext.Provider>;
}

export const useQuickAdd = () => useContext(QuickAddContext);

interface Toast {
  id: number;
  message: string;
  action?: { label: string; onClick: () => void };
}
const ToastContext = createContext<(t: Omit<Toast, 'id'>) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const show = useCallback((t: Omit<Toast, 'id'>) => {
    clearTimeout(timer.current);
    setToast({ ...t, id: Date.now() });
    timer.current = setTimeout(() => setToast(null), 5000);
  }, []);
  return (
    <ToastContext.Provider value={show}>
      {children}
      {toast && (
        <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex justify-center px-4 md:bottom-6" role="status">
          <div className="pointer-events-auto flex items-center gap-4 rounded-2xl bg-slate-900 px-4 py-3 text-sm text-white shadow-lg dark:bg-slate-100 dark:text-slate-900">
            <span>{toast.message}</span>
            {toast.action && (
              <button
                type="button"
                className="font-semibold text-brand-100 underline-offset-2 hover:underline dark:text-brand-700"
                onClick={() => {
                  toast.action!.onClick();
                  setToast(null);
                }}
              >
                {toast.action.label}
              </button>
            )}
          </div>
        </div>
      )}
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
