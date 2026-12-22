"use client";
import { useState } from "react";
import { Download, Printer } from "lucide-react";
import { useStaff } from "@/components/staff";
import { Empty, useLive } from "@/components/ui";
import { fmtShort, today } from "@/lib/time";
import { downloadCsv } from "@/lib/csv";

type Day = { day: string; patients: number; walkins: number; booked: number; served: number; skipped: number; avg_wait: number | null };
type Report = {
  from: string; to: string; daily: Day[];
  appts: { total: number; missed: number; cancelled: number };
  services: { name: string; patients: number; avg_visit: number | null }[];
  hours: { hour: number; patients: number }[];
};
const BOOKED = "#2a78d6";
const WALKIN = "#1baf7a";

export default function Reports() {
  const { clinic } = useStaff();
  const [days, setDays] = useState(7);
  const [to, setTo] = useState(today());
  const { data } = useLive<Report>(`/api/staff/reports?clinic=${clinic.id}&days=${days}&to=${to}`, 30000);
  if (!data) return <Empty>Loading report…</Empty>;

  const sum = (k: keyof Day) => data.daily.reduce((a, d) => a + Number(d[k] ?? 0), 0);
  const waited = data.daily.filter((d) => d.avg_wait !== null);
  const avgWait = waited.length ? Math.round(waited.reduce((a, d) => a + d.avg_wait!, 0) / waited.length) : 0;
  const max = Math.max(1, ...data.daily.map((d) => d.patients));
  const maxHour = Math.max(1, ...data.hours.map((h) => h.patients));
  const maxService = Math.max(1, ...data.services.map((s) => s.patients));
  const stats = [
    ["Patients", sum("patients")], ["Served", sum("served")], ["Walk-ins", sum("walkins")], ["Average wait", `${avgWait} min`],
    ["Missed appointments", data.appts.missed], ["Cancellations", data.appts.cancelled],
  ];

  return (
    <div className="space-y-5 p-[21px] max-sm:p-4">
      <div className="flex flex-wrap gap-3 print:hidden">
        {[1, 7, 30].map((n) => <button key={n} className={days === n ? "btn-primary" : "btn-ghost"} onClick={() => setDays(n)}>{n === 1 ? "One day" : `${n} days`}</button>)}
        <input type="date" aria-label="Report end date" className="input !w-44" max={today()} value={to} onChange={(e) => e.target.value && setTo(e.target.value)} />
        <button className="btn-ghost ml-auto" onClick={() => window.print()}><Printer size={16} />Print</button>
        <button className="btn-ghost" onClick={() => downloadCsv(`report-${data.from}-${data.to}.csv`, [
          ["Date", "Patients", "Walk-ins", "Booked", "Served", "Skipped", "Average wait (min)"],
          ...data.daily.map((d) => [d.day, d.patients, d.walkins, d.booked, d.served, d.skipped, d.avg_wait]),
        ])}><Download size={16} />Export CSV</button>
      </div>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        {stats.map(([k, v]) => <div key={k} className="card !rounded-xl p-4"><p className="text-xs text-muted">{k}</p><p className="mt-1 text-2xl font-bold">{v}</p></div>)}
      </div>

      <section className="card p-5">
        <div className="mb-4 flex flex-wrap items-center gap-4">
          <h2 className="mr-auto text-sm font-bold">Daily patient volume</h2>
          {[["Booked", BOOKED], ["Walk-in", WALKIN]].map(([n, c]) => <span key={n} className="flex items-center gap-1.5 text-xs text-muted"><i className="size-2.5 rounded-sm" style={{ background: c }} />{n}</span>)}
        </div>
        <div className="flex h-52 items-end gap-1 border-b border-line">
          {data.daily.map((d) => (
            <div key={d.day} title={`${fmtShort(d.day)}: ${d.patients} patients (${d.booked} booked, ${d.walkins} walk-in)`} className="flex h-full flex-1 flex-col items-center justify-end gap-[2px] hover:bg-slate-50">
              {d.patients > 0 && data.daily.length <= 7 && <span className="text-xs font-semibold">{d.patients}</span>}
              {d.booked > 0 && <div className="w-full max-w-10 rounded-t" style={{ height: `${(d.booked / max) * 85}%`, background: BOOKED }} />}
              {d.walkins > 0 && <div className={`w-full max-w-10 ${d.booked ? "" : "rounded-t"}`} style={{ height: `${(d.walkins / max) * 85}%`, background: WALKIN }} />}
            </div>
          ))}
        </div>
        <div className="mt-1 flex justify-between text-[11px] text-muted"><span>{fmtShort(data.from)}</span><span>{fmtShort(data.to)}</span></div>
        <details className="mt-3 text-xs">
          <summary className="cursor-pointer text-muted">Show as table</summary>
          <table className="mt-2 w-full text-left"><thead><tr>{["Date", "Patients", "Booked", "Walk-in", "Served", "Avg wait"].map((h) => <th key={h} className="py-1">{h}</th>)}</tr></thead>
            <tbody>{data.daily.map((d) => <tr key={d.day} className="border-t border-line"><td className="py-1">{fmtShort(d.day)}</td><td>{d.patients}</td><td>{d.booked}</td><td>{d.walkins}</td><td>{d.served}</td><td>{d.avg_wait ?? "—"}</td></tr>)}</tbody></table>
        </details>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="mb-3 text-sm font-bold">By service</h2>
          {data.services.map((s) => (
            <div key={s.name} className="mb-3">
              <div className="mb-1 flex justify-between text-xs"><span className="font-semibold">{s.name}</span><span className="text-muted">{s.patients} patients{s.avg_visit != null && ` • ${s.avg_visit} min per visit`}</span></div>
              <div className="h-2.5"><div className="h-full rounded-r" style={{ width: `${(s.patients / maxService) * 100}%`, background: BOOKED }} /></div>
            </div>
          ))}
        </section>
        <section className="card p-5">
          <h2 className="mb-3 text-sm font-bold">Busiest arrival hours</h2>
          {!data.hours.length && <Empty>No arrivals yet.</Empty>}
          <div className="flex h-36 items-end gap-1">
            {data.hours.map((h) => (
              <div key={h.hour} title={`${h.hour}:00 — ${h.patients} patients`} className="flex h-full flex-1 flex-col items-center justify-end">
                <div className="w-full max-w-8 rounded-t" style={{ height: `${(h.patients / maxHour) * 80}%`, background: BOOKED }} />
                <span className="mt-1 text-[10px] text-muted">{h.hour}h</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
