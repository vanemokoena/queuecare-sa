"use client";
import { useState } from "react";
import { BellRing, Check, Play, RotateCcw, SkipForward, X } from "lucide-react";
import { useStaff } from "@/components/staff";
import { api, Badge, Empty, useAction, useLive } from "@/components/ui";
import type { Queue } from "@/components/queue";

export default function Counter() {
  const { clinic } = useStaff();
  const { data, reload } = useLive<Queue>(`/api/staff/queue?clinic=${clinic.id}`, 3000);
  const [picked, setPicked] = useState("");
  const { busy, run } = useAction();
  if (!data) return <Empty>Loading…</Empty>;
  const s = data.services.find((x) => x.id === picked) ?? data.services[0];
  if (!s) return <Empty>No active services.</Empty>;

  const act = (id: string, action: string, ok?: string) =>
    run(async () => { await api(`/api/staff/tickets/${id}`, "PATCH", { clinicId: clinic.id, action }); await reload(); }, ok);
  const next = () => run(async () => {
    const r = await api("/api/staff/next", "POST", { clinicId: clinic.id, serviceId: s.id });
    await reload();
    if (!r.ticket) throw new Error("Nobody is waiting");
  });

  return (
    <div className="space-y-5 p-[21px] max-sm:p-4">
      <div className="flex flex-wrap items-center gap-2">
        {data.services.map((x) => (
          <button key={x.id} className={x.id === s.id ? "btn-primary" : "btn-ghost"} onClick={() => setPicked(x.id)}>
            {x.name} <span className="opacity-70">({x.waiting.length})</span>
          </button>
        ))}
        <button className="btn-primary ml-auto !px-6 !py-3" disabled={busy} onClick={next}><BellRing size={17} />Call next</button>
      </div>
      <div className="grid gap-5 xl:grid-cols-2">
        <section className="card p-5">
          <h2 className="mb-3 text-sm font-bold">Now serving</h2>
          {!s.active.length && <Empty>Press “Call next” to start.</Empty>}
          <div className="space-y-3">
            {s.active.map((t) => (
              <article key={t.id} className="rounded-xl border border-line p-4">
                <div className="flex items-center justify-between">
                  <span className="text-4xl font-bold">{t.code}</span><Badge status={t.status} />
                </div>
                <p className="mt-1 text-sm text-muted">{t.patient_name} • {t.room}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {t.status === "called" && <button disabled={busy} className="btn-primary btn-sm" onClick={() => act(t.id, "start")}><Play size={13} />Start consultation</button>}
                  <button disabled={busy} className="btn-ghost btn-sm" onClick={() => act(t.id, "done", `${t.code} completed`)}><Check size={13} />Complete</button>
                  <button disabled={busy} className="btn-ghost btn-sm" onClick={() => act(t.id, "recall", `${t.code} called again`)}><BellRing size={13} />Recall</button>
                  {t.status === "called" && <button disabled={busy} className="btn-danger btn-sm" onClick={() => act(t.id, "skip", `${t.code} skipped`)}><SkipForward size={13} />No show</button>}
                </div>
              </article>
            ))}
          </div>
        </section>
        <section className="card p-5">
          <h2 className="mb-3 text-sm font-bold">Waiting • average visit {s.avg} min</h2>
          <ul className="divide-y divide-line">
            {s.waiting.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center gap-3 py-2.5">
                <span className="w-16 font-bold">{t.code}</span>
                <span className="min-w-0 flex-1 truncate text-sm">{t.patient_name}{t.priority && <b className="ml-2 text-xs text-rose-600">PRIORITY</b>}</span>
                <span className="text-xs text-muted">~{t.eta_minutes} min</span>
                <button disabled={busy} className="btn-ghost btn-sm" onClick={() => act(t.id, "call", `${t.code} called`)}>Call</button>
                <button disabled={busy} className="btn-danger btn-sm" aria-label={`Remove ${t.code}`} onClick={() => confirm(`Remove ${t.code} from the queue?`) && act(t.id, "cancel")}><X size={13} /></button>
              </li>
            ))}
          </ul>
          {!s.waiting.length && <Empty>Queue is clear.</Empty>}
          {data.skipped.some((k) => k.service_id === s.id) && (
            <>
              <h3 className="mt-4 mb-2 text-xs font-bold text-muted uppercase">Skipped today</h3>
              <div className="flex flex-wrap gap-2">
                {data.skipped.filter((k) => k.service_id === s.id).map((k) => (
                  <button key={k.id} disabled={busy} className="btn-ghost btn-sm" title={k.patient_name} onClick={() => act(k.id, "requeue", `${k.code} back in the queue`)}>
                    <RotateCcw size={13} />{k.code}
                  </button>
                ))}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
