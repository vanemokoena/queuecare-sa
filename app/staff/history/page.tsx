"use client";
import { useState } from "react";
import { Download } from "lucide-react";
import { useStaff } from "@/components/staff";
import { Badge, Empty, useLive } from "@/components/ui";
import { fmtTime, today } from "@/lib/time";
import { downloadCsv } from "@/lib/csv";

type Row = { id: string; code: string; patient_name: string; source: string; status: string; created_at: string; called_at: string | null; finished_at: string | null; service: string; staff: string | null };
const t = (d: string | null) => (d ? fmtTime(d) : "—");

export default function HistoryPage() {
  const { clinic } = useStaff();
  const [day, setDay] = useState(today());
  const [search, setSearch] = useState("");
  const { data } = useLive<Row[]>(`/api/staff/history?clinic=${clinic.id}&day=${day}`, 10000);
  const rows = (data ?? []).filter((r) => `${r.code} ${r.patient_name} ${r.service}`.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-4 p-[21px] max-sm:p-4">
      <div className="flex flex-wrap gap-3">
        <input type="date" aria-label="Date" className="input !w-44" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} />
        <input className="input !w-64" placeholder="Search number, name or service" aria-label="Search" value={search} onChange={(e) => setSearch(e.target.value)} />
        <button className="btn-ghost ml-auto" disabled={!rows.length} onClick={() => downloadCsv(`history-${day}.csv`, [
          ["Number", "Patient", "Service", "Type", "Status", "Arrived", "Called", "Finished", "Staff"],
          ...rows.map((r) => [r.code, r.patient_name, r.service, r.source, r.status, t(r.created_at), t(r.called_at), t(r.finished_at), r.staff]),
        ])}><Download size={16} />Export CSV</button>
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-slate-50 text-xs text-muted uppercase">
            <tr>{["Number", "Patient", "Service", "Type", "Arrived", "Called", "Finished", "Status"].map((h) => <th key={h} className="px-4 py-3">{h}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-2.5 font-bold">{r.code}</td><td className="px-4">{r.patient_name}</td><td className="px-4">{r.service}</td>
                <td className="px-4">{r.source === "walkin" ? "Walk-in" : "Booked"}</td><td className="px-4">{t(r.created_at)}</td>
                <td className="px-4">{t(r.called_at)}</td><td className="px-4">{t(r.finished_at)}</td><td className="px-4"><Badge status={r.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        {data && !rows.length && <Empty>No tickets found.</Empty>}
      </div>
    </div>
  );
}
