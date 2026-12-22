"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { X } from "lucide-react";

export async function api<T = any>(url: string, method = "GET", data?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    cache: "no-store",
    headers: data ? { "Content-Type": "application/json" } : undefined,
    body: data ? JSON.stringify(data) : undefined,
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw Object.assign(new Error(json?.error || "Request failed"), { status: res.status });
  return json as T;
}

/** Live data: polls every few seconds, pauses in hidden tabs, refreshes on focus. */
export function useLive<T = any>(url: string | null, ms = 0) {
  const [state, set] = useState<{ url: string | null; data?: T; error?: string; status?: number }>({ url: null });
  const current = useRef(url);
  current.current = url;
  const reload = useCallback(async () => {
    if (!url) return;
    try {
      const data = await api<T>(url);
      if (current.current === url) set({ url, data });
    } catch (e: any) {
      if (current.current === url) set((s) => ({ url, data: s.url === url ? s.data : undefined, error: e.message, status: e.status }));
    }
  }, [url]);
  useEffect(() => {
    reload();
    const tick = () => { if (!document.hidden) reload(); };
    const id = ms ? setInterval(tick, ms) : undefined;
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", tick); };
  }, [reload, ms]);
  const fresh = state.url === url;
  return { data: fresh ? state.data : undefined, error: fresh ? state.error : undefined, status: fresh ? state.status : undefined, reload };
}

type Toast = (message: string, bad?: boolean) => void;
const ToastCtx = createContext<Toast>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<{ id: number; message: string; bad?: boolean }[]>([]);
  const next = useRef(0);
  const push = useCallback<Toast>((message, bad) => {
    const id = ++next.current;
    setItems((x) => [...x, { id, message, bad }]);
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), 4500);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div aria-live="polite" className="fixed right-4 bottom-4 z-[60] flex max-w-sm flex-col gap-2">
        {items.map((t) => (
          <div key={t.id} className={`rounded-lg px-4 py-3 text-sm font-medium text-white shadow-lg ${t.bad ? "bg-red-600" : "bg-slate-900"}`}>
            {t.message}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

/** Runs an action with a busy flag and shows errors as toasts. */
export function useAction() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = useCallback(async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true);
    try {
      await fn();
      if (ok) toast(ok);
      return true;
    } catch (e: any) {
      toast(e.message, true);
      return false;
    } finally {
      setBusy(false);
    }
  }, [toast]);
  return { busy, run };
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && close.current();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className="max-h-[90vh] w-full max-w-md overflow-auto rounded-2xl bg-white p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-bold">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="rounded p-1 text-muted hover:bg-slate-100"><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
    </label>
  );
}

const badge: Record<string, string> = {
  waiting: "bg-slate-100 text-slate-700", called: "bg-blue-100 text-blue-700", serving: "bg-cyan-100 text-cyan-800",
  done: "bg-emerald-100 text-emerald-800", completed: "bg-emerald-100 text-emerald-800", skipped: "bg-amber-100 text-amber-800",
  cancelled: "bg-red-100 text-red-700", missed: "bg-amber-100 text-amber-800", booked: "bg-blue-100 text-blue-700",
  checked_in: "bg-cyan-100 text-cyan-800", failed: "bg-red-100 text-red-700", sent: "bg-emerald-100 text-emerald-800", logged: "bg-slate-100 text-slate-700",
};
const words: Record<string, string> = { booked: "Confirmed", checked_in: "Checked in", logged: "Not sent (test mode)" };
export const Badge = ({ status }: { status: string }) => (
  <span className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${badge[status] ?? badge.waiting}`}>
    {words[status] ?? status[0].toUpperCase() + status.slice(1)}
  </span>
);

export const Avatar = ({ name, size = 36 }: { name: string; size?: number }) => (
  <span aria-hidden className="flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sky-100 to-blue-200 font-bold text-blue-800"
    style={{ width: size, height: size, fontSize: size * 0.34 }}>
    {name.replace(/^Dr\.?\s+/i, "").split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase()}
  </span>
);

export const Empty = ({ children }: { children: React.ReactNode }) => (
  <p className="px-4 py-8 text-center text-sm text-muted">{children}</p>
);
