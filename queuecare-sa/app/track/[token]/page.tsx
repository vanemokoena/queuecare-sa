"use client";
import { use } from "react";
import { useLive } from "@/components/ui";
import { today } from "@/lib/time";

export default function Track({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const { data: t, error } = useLive<any>(`/api/public/track/${encodeURIComponent(token)}`, 5000);
  if (!t) return <p className="p-10 text-center text-sm text-muted">{error ?? "Finding your ticket…"}</p>;
  const stale = t.day !== today();
  const message = stale ? "This ticket was for another day."
    : t.status === "waiting" ? (t.position === 1 ? "You are next. Please stay close." : `${t.position - 1} ahead of you`)
    : t.status === "called" ? `It's your turn! Please go to ${t.room || "the front desk"}.`
    : t.status === "serving" ? "You are being attended to."
    : t.status === "done" ? "Your visit is complete. Thank you."
    : t.status === "skipped" ? "We called you but missed you. Please speak to reception."
    : "This ticket was cancelled.";
  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas p-4">
      <div className="card w-full max-w-sm p-6 text-center">
        <p className="text-sm font-bold text-brand">{t.clinic}</p>
        <p className="text-xs text-muted">{t.service}</p>
        <p className="my-3 text-6xl font-bold">{t.code}</p>
        <p role="status" className={`rounded-lg px-3 py-3 text-sm font-semibold ${t.status === "called" && !stale ? "flash bg-emerald-100 text-emerald-900" : "bg-slate-100"}`}>{message}</p>
        {t.status === "waiting" && !stale && (
          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            {[["Position", t.position], ["Est. wait", `${t.eta} min`], ["Now serving", t.nowServing ?? "—"]].map(([k, v]) => (
              <div key={k} className="rounded-lg border border-line p-2"><p className="text-[11px] text-muted">{k}</p><p className="text-lg font-bold">{v}</p></div>
            ))}
          </div>
        )}
        <p className="mt-4 text-[11px] text-muted">{error ? "Reconnecting…" : "Updates automatically. Times are estimates."}</p>
      </div>
    </main>
  );
}
