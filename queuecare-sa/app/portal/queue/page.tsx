"use client";
import { Badge, Empty, useLive } from "@/components/ui";

export default function QueuePage() {
  const { data } = useLive<any[]>("/api/patient/queue", 4000);
  return (
    <div className="space-y-6">
      <h1 className="text-[28px] font-bold">Live Queue</h1>
      {data && !data.length && <div className="card"><Empty>You are not in a queue today. On the day of your appointment, press “Check in” to get your number.</Empty></div>}
      <div className="grid gap-5 md:grid-cols-2">
        {data?.map((t) => (
          <article key={t.id} className="card p-6 text-center">
            <p className="text-sm font-semibold">{t.clinic} • {t.service}</p>
            <p className="my-2 text-6xl font-bold">{t.code}</p>
            <Badge status={t.status} />
            {t.status === "waiting" ? (
              <div className="mt-4 grid grid-cols-3 gap-2">
                {[["Position", t.position], ["Est. wait", `${t.eta} min`], ["Now serving", t.nowServing ?? "—"]].map(([k, v]) => (
                  <div key={k} className="rounded-lg border border-line p-2"><p className="text-xs text-muted">{k}</p><p className="text-xl font-bold">{v}</p></div>
                ))}
              </div>
            ) : <p className="mt-4 text-sm font-semibold">{t.status === "called" ? `Please go to ${t.room || "the front desk"} now.` : "You are being attended to."}</p>}
          </article>
        ))}
      </div>
    </div>
  );
}
