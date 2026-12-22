"use client";
import { useState } from "react";
import { Plus } from "lucide-react";
import { useStaff } from "@/components/staff";
import { api, Badge, Empty, Field, Modal, useAction, useLive } from "@/components/ui";
import { SlotGrid } from "@/components/slots";
import { fmtShort, fmtTime, today } from "@/lib/time";

type Row = { id: string; patient_name: string; patient_phone: string; starts_at: string; status: string; service: string; service_id: string; code: string | null };

export default function Appointments() {
  const { clinic } = useStaff();
  const [day, setDay] = useState(""); // empty = all upcoming
  const { data, reload } = useLive<Row[]>(`/api/staff/appointments?clinic=${clinic.id}${day ? `&day=${day}` : ""}`, 8000);
  const [edit, setEdit] = useState<Row | "new" | null>(null);
  const { busy, run } = useAction();
  const act = (r: Row, action: string, ok: string) =>
    run(async () => { await api(`/api/staff/appointments/${r.id}`, "PATCH", { action }); await reload(); }, ok);

  return (
    <div className="space-y-4 p-[21px] max-sm:p-4">
      <div className="flex flex-wrap items-center gap-3">
        <button className={day ? "btn-ghost" : "btn-primary"} aria-pressed={!day} onClick={() => setDay("")}>All upcoming</button>
        <button className={day === today() ? "btn-primary" : "btn-ghost"} aria-pressed={day === today()} onClick={() => setDay(today())}>Today</button>
        <input type="date" aria-label="Date" className="input !w-44" value={day} onChange={(e) => setDay(e.target.value)} />
        <span className="text-sm text-muted">{data?.length ?? 0} appointments</span>
        <button className="btn-primary ml-auto" onClick={() => setEdit("new")}><Plus size={16} />New appointment</button>
      </div>
      <div className="card divide-y divide-line">
        {data?.map((r) => (
          <div key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3">
            <span className="w-24 tabular-nums">
              <span className="block text-base font-bold">{fmtTime(r.starts_at)}</span>
              <span className="block text-xs text-muted">{fmtShort(r.starts_at)}</span>
            </span>
            <div className="min-w-40 flex-1">
              <p className="text-sm font-semibold">{r.patient_name}</p>
              <p className="text-xs text-muted">{r.service} • {r.patient_phone || "no number"}{r.code && ` • ticket ${r.code}`}</p>
            </div>
            <Badge status={r.status} />
            <div className="flex gap-2">
              {(r.status === "booked" || r.status === "missed") && today(new Date(r.starts_at)) === today() && <button disabled={busy} className="btn-primary btn-sm" onClick={() => act(r, "checkin", "Checked in and added to the queue")}>Check in</button>}
              {(r.status === "booked" || r.status === "missed") && <button disabled={busy} className="btn-ghost btn-sm" onClick={() => setEdit(r)}>Reschedule</button>}
              {r.status === "booked" && +new Date(r.starts_at) < Date.now() && <button disabled={busy} className="btn-ghost btn-sm" onClick={() => act(r, "missed", "Marked as missed")}>Missed</button>}
              {r.status === "booked" && <button disabled={busy} className="btn-danger btn-sm" onClick={() => confirm("Cancel this appointment?") && act(r, "cancel", "Appointment cancelled")}>Cancel</button>}
            </div>
          </div>
        ))}
        {data && !data.length && <Empty>{day ? "No appointments on this day." : "No upcoming appointments."}</Empty>}
      </div>
      {edit && <Editor row={edit === "new" ? null : edit} day={day || today()} onClose={() => setEdit(null)} onDone={(d) => { setEdit(null); if (day) setDay(d); reload(); }} />}
    </div>
  );
}

function Editor({ row, day: initial, onClose, onDone }: { row: Row | null; day: string; onClose: () => void; onDone: (day: string) => void }) {
  const { clinic } = useStaff();
  const services = clinic.services.filter((s) => s.active);
  const [f, set] = useState({ serviceId: row?.service_id ?? services[0]?.id ?? "", name: "", phone: "", day: initial < today() ? today() : initial, time: "" });
  const { busy, run } = useAction();
  return (
    <Modal title={row ? `Reschedule ${row.patient_name}` : "New appointment"} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          if (row) await api(`/api/staff/appointments/${row.id}`, "PATCH", { action: "reschedule", day: f.day, time: f.time });
          else await api("/api/staff/appointments", "POST", { ...f, clinicId: clinic.id });
          onDone(f.day);
        }, row ? "Appointment moved" : "Appointment booked");
      }}>
        {!row && (
          <>
            <Field label="Patient name"><input className="input" required value={f.name} onChange={(e) => set({ ...f, name: e.target.value })} /></Field>
            <Field label="Cellphone"><input className="input" required inputMode="tel" value={f.phone} onChange={(e) => set({ ...f, phone: e.target.value })} /></Field>
            <Field label="Service"><select className="input" value={f.serviceId} onChange={(e) => set({ ...f, serviceId: e.target.value, time: "" })}>{services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
          </>
        )}
        <Field label="Date"><input type="date" className="input" min={today()} value={f.day} onChange={(e) => set({ ...f, day: e.target.value, time: "" })} /></Field>
        <SlotGrid serviceId={f.serviceId} day={f.day} value={f.time} exclude={row?.id} onPick={(time) => set({ ...f, time })} />
        <button className="btn-primary w-full" disabled={busy || !f.time}>{row ? "Move appointment" : "Book appointment"}</button>
      </form>
    </Modal>
  );
}
