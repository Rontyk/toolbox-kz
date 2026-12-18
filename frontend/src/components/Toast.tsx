import { createContext, use, useCallback, useRef, useState, type ReactNode } from "react";

type Show = (text: string, bad?: boolean) => void;

const ToastContext = createContext<Show>(() => {});

export const useToast = () => use(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ text: string; bad: boolean } | null>(null);
  const timer = useRef<number>(undefined);
  const show = useCallback<Show>((text, bad = false) => {
    setToast({ text, bad });
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToast(null), 3500);
  }, []);
  return (
    <ToastContext value={show}>
      {children}
      {toast && (
        <div role="status" className={`toast ${toast.bad ? "bad" : ""}`}>
          {toast.text}
        </div>
      )}
    </ToastContext>
  );
}
