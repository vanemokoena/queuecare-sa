"use client";
import { useState } from "react";
import { Printer, UserPlus } from "lucide-react";
import { useStaff } from "@/components/staff";
import { api, Field, useAction } from "@/components/ui";

type Issued = { code: string; token: string; position: number; eta: number; service: string; room: string };

export default function Registration() {
  const { clinic } = useStaff();
  const services = clinic.services.filter((s) => s.active);
  const blank = { serviceId: services[0]?.id ?? "", name: "", phone: "", priority: false, consent: false };
  const [f, set] = useState(blank);
  const [issued, setIssued] = useState<Issued | null>(null);
  const { busy, run } = useAction();

  return (
    <div className="grid gap-6 p-[21px] max-sm:p-4 lg:grid-cols-[minmax(0,1fr)_360px]">
      <form className="card space-y-4 p-6" onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          setIssued(await api("/api/staff/queue", "POST", { ...f, clinicId: clinic.id }));
          set({ ...blank, serviceId: f.serviceId });
        }, "Walk-in registered");
      }}>
        <h2 className="text-base font-bold">Register a walk-in patient</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name"><input className="input" required minLength={2} value={f.name} onChange={(e) => set({ ...f, name: e.target.value })} /></Field>
          <Field label="Cellphone (optional, for SMS updates)"><input className="input" inputMode="tel" placeholder="082 123 4567" value={f.phone} onChange={(e) => set({ ...f, phone: e.target.value })} /></Field>
        </div>
        <fieldset>
          <legend className="label">Service</legend>
          <div className="flex flex-wrap gap-2">
            {services.map((s) => (
              <button type="button" key={s.id} aria-pressed={f.serviceId === s.id} onClick={() => set({ ...f, serviceId: s.id })}
                className={f.serviceId === s.id ? "btn-primary" : "btn-ghost"}>{s.name}</button>
            ))}
          </div>
        </fieldset>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.priority} onChange={(e) => set({ ...f, priority: e.target.checked })} />Priority (elderly, pregnant, disabled or urgent)</label>
        {f.phone && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.consent} onChange={(e) => set({ ...f, consent: e.target.checked })} />Patient agrees to receive SMS updates (POPIA)</label>}
        <button className="btn-primary" disabled={busy || !f.serviceId}><UserPlus size={16} />Issue queue number</button>
      </form>

      <aside className="card flex flex-col items-center justify-center p-6 text-center">
        {issued ? (
          <>
            <p className="text-xs font-semibold tracking-[.12em] text-muted">{issued.service.toUpperCase()} • QUEUE NUMBER</p>
            <p data-testid="issued-code" className="my-2 text-6xl font-bold">{issued.code}</p>
            <p className="text-sm text-muted">Position {issued.position} • about {issued.eta} min{issued.room && ` • ${issued.room}`}</p>
            <a className="mt-3 text-sm font-semibold break-all text-brand underline" href={`/track/${issued.token}`} target="_blank">Open live tracking page</a>
            <button className="btn-ghost mt-4" onClick={() => window.print()}><Printer size={16} />Print</button>
          </>
        ) : <p className="text-sm text-muted">The new queue number will appear here.</p>}
      </aside>
    </div>
  );
}
