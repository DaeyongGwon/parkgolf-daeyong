import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";

type ToastKind = "info" | "success" | "warn" | "error";
interface ToastItem {
  id: number;
  text: string;
  kind: ToastKind;
}

interface ToastApi {
  show: (text: string, kind?: ToastKind) => void;
}

const Ctx = createContext<ToastApi>({ show: () => {} });

export function useToast() {
  return useContext(Ctx);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const show = useCallback((text: string, kind: ToastKind = "info") => {
    const id = Date.now() + Math.random();
    setItems((prev) => [...prev, { id, text, kind }]);
    setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), 3200);
  }, []);

  return (
    <Ctx.Provider value={{ show }}>
      {children}
      <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 no-print">
        {items.map((t) => (
          <div
            key={t.id}
            className={`px-4 py-2.5 rounded-lg shadow-lg border text-sm font-medium fade-in ${
              t.kind === "success"
                ? "bg-emerald-50 border-emerald-300 text-emerald-900"
                : t.kind === "warn"
                ? "bg-amber-50 border-amber-300 text-amber-900"
                : t.kind === "error"
                ? "bg-red-50 border-red-300 text-red-900"
                : "bg-slate-50 border-slate-300 text-slate-800"
            }`}
          >
            {t.text}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

/** 호출자 편의: 일정 시간 메시지 박스 */
export function useEphemeralBanner(timeoutMs = 1800) {
  const [text, setText] = useState<string | null>(null);
  useEffect(() => {
    if (!text) return;
    const t = setTimeout(() => setText(null), timeoutMs);
    return () => clearTimeout(t);
  }, [text, timeoutMs]);
  return [text, setText] as const;
}
