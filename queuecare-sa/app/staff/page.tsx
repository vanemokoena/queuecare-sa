"use client";
import Link from "next/link";
import { BellRing, Megaphone } from "lucide-react";
import { useStaff } from "@/components/staff";
import { api, Empty, useAction, useLive } from "@/components/ui";
import { serviceIcon, tones, type Queue, type QService } from "@/components/queue";

export default function Overview() {
  const { clinic } = useStaff();
  const { data, error, reload } = useLive<Queue>(`/api/staff/queue?clinic=${clinic.id}`, 3000);
  const { busy, run } = useAction();

  const bell = (s: QService) =>
    run(async () => {
      if (s.current) await api(`/api/staff/tickets/${s.current.id}`, "PATCH", { clinicId: clinic.id, action: "recall" });
      else {
        const r = await api("/api/staff/next", "POST", { clinicId: clinic.id, serviceId: s.id });
        if (!r.ticket) throw new Error("Nobody is waiting");
      }
      await reload();
    }, s.current ? `${s.current.code} called again` : "Next patient called");

  const status = (s: QService) =>
    !s.current ? ["bg-amber-400", s.waiting.length ? "Preparing..." : "No one waiting"]
      : s.current.status === "called" ? ["bg-emerald-500", "Calling now..."] : ["bg-emerald-500", "In consultation"];

  return (
    <div className="flex min-h-full flex-col">
      <div className="flex-1 p-[21px] max-sm:p-4">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-bold"><Megaphone size={17} className="text-brand" />Currently Serving</h2>
          <span className={`rounded-full px-3 py-1 text-[11px] font-bold tracking-wide ${error ? "bg-red-100 text-red-700" : "bg-emerald-100 text-emerald-700"}`}>
            {error ? "RECONNECTING" : "LIVE UPDATES"}
          </span>
        </div>
        {!data ? <Empty>{error ?? "Loading the queue…"}</Empty> : (
          <>
            <div className="grid gap-[22px] md:grid-cols-3">
              {data.services.slice(0, 3).map((s) => <Serving key={s.id} s={s} status={status(s)} busy={busy} onBell={() => bell(s)} />)}
            </div>
            <div className="mt-[28px] grid gap-[22px] sm:grid-cols-2 lg:grid-cols-4">
              {data.services.map((s) => (
                <section key={s.id} className="card overflow-hidden !rounded-xl">
                  <header className="flex min-h-[62px] items-center justify-between gap-2 border-b border-line bg-slate-50 px-3.5 py-2">
                    <h3 className="text-xs font-bold tracking-[.08em] text-muted uppercase">{s.name} waiting{data.services.indexOf(s) > 2 && s.current && <span className="block text-ink">Now {s.current.code}</span>}</h3>
                    <span className="flex items-center gap-1.5">
                      <span className="rounded-md border border-line bg-white px-2 py-1 text-[11px] font-bold whitespace-nowrap">{s.waiting.length} Waiting</span>
                      {data.services.indexOf(s) > 2 && (
                        <button disabled={busy} onClick={() => bell(s)} title={s.current ? `Call ${s.current.code} again` : "Call next"} aria-label={`${s.current ? "Recall" : "Call next for"} ${s.name}`}
                          className={`flex size-6 items-center justify-center rounded-full text-white ${tones[s.color]?.bell}`}><BellRing size={12} /></button>
                      )}
                    </span>
                  </header>
                  <ul className="max-h-72 space-y-2.5 overflow-auto p-2">
                    {s.waiting.map((t) => (
                      <li key={t.id} className="flex h-[49px] items-center gap-3 rounded-lg bg-slate-50 px-3">
                        <span className="flex size-7 items-center justify-center rounded-full border border-line bg-white text-[11px] font-bold text-muted">{t.position}</span>
                        <span className="text-sm font-bold">{t.code}</span>
                        {t.priority && <span className="rounded bg-rose-100 px-1.5 text-[10px] font-bold text-rose-700">PRIORITY</span>}
                        <span title={`About ${t.eta_minutes} min`} className={`ml-auto text-[11px] font-semibold ${t.position === 1 ? "text-brand" : "text-muted"}`}>{t.position === 1 ? "Next" : "Waiting"}</span>
                      </li>
                    ))}
                    {!s.waiting.length && <Empty>Queue is clear</Empty>}
                  </ul>
                </section>
              ))}
            </div>
            {!data.services.length && <Empty>No active services. <Link href="/staff/clinics" className="text-brand underline">Add one</Link>.</Empty>}
          </>
        )}
      </div>
      <div className="sticky bottom-0 flex h-[49px] shrink-0 overflow-hidden bg-brand text-white">
        <div className="z-10 flex shrink-0 items-center bg-brand-dark px-5 text-xs font-bold tracking-[.1em]">ANNOUNCEMENTS</div>
        <div className="flex flex-1 items-center overflow-hidden"><p className="ticker w-full text-sm font-medium">{clinic.announcement}</p></div>
      </div>
    </div>
  );
}

function Serving({ s, status, busy, onBell }: { s: QService; status: string[]; busy: boolean; onBell: () => void }) {
  const t = tones[s.color] ?? tones.blue;
  const Icon = serviceIcon(s.name);
  return (
    <article className={`card relative flex h-[262px] flex-col overflow-hidden border-l-[5px] px-[22px] py-5 ${t.border}`}>
      <Icon aria-hidden size={112} strokeWidth={1.6} className={`absolute top-3 right-3 opacity-[.06] ${t.mark}`} />
      <div className="flex items-center justify-between">
        <span className={`rounded-md px-2.5 py-1 text-xs font-bold uppercase ${t.chip}`}>{s.name}</span>
        <span className="text-xs font-medium text-muted">{s.current?.room || s.room}</span>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center">
        <span className="text-xs font-semibold tracking-[.12em] text-muted">QUEUE NUMBER</span>
        <span className="text-[56px] leading-[1.15] font-bold tracking-tight">{s.current?.code ?? "—"}</span>
      </div>
      <div className="flex items-center justify-between border-t border-line pt-3">
        <span className="flex items-center gap-2 text-xs font-medium text-muted"><i className={`size-[7px] rounded-full ${status[0]}`} />{status[1]}</span>
        <button disabled={busy} onClick={onBell} title={s.current ? "Call again" : "Call next"} aria-label={`${s.current ? "Recall" : "Call next for"} ${s.name}`}
          className={`flex size-[36px] items-center justify-center rounded-full text-white shadow-md ${t.bell}`}><BellRing size={16} /></button>
      </div>
    </article>
  );
}
