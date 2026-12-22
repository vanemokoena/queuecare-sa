"use client";
import { useState } from "react";
import { MapPin, Pencil, Plus, Tv } from "lucide-react";
import { useStaff, type ClinicInfo, type Service } from "@/components/staff";
import { api, Field, Modal, useAction } from "@/components/ui";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const COLORS = ["blue", "cyan", "green", "violet", "amber", "rose"];

export default function Clinics() {
  const { clinics, user, reload } = useStaff();
  const [clinic, setClinic] = useState<ClinicInfo | "new" | null>(null);
  const [service, setService] = useState<{ clinicId: string; s: Service | null } | null>(null);
  const owner = user.role === "owner";
  return (
    <div className="space-y-4 p-[21px] max-sm:p-4">
      {owner && <button className="btn-primary" onClick={() => setClinic("new")}><Plus size={16} />Add clinic</button>}
      {clinics.map((c) => (
        <section key={c.id} className="card p-5">
          <div className="flex flex-wrap items-start gap-3">
            <div className="mr-auto">
              <h2 className="text-base font-bold">{c.name}</h2>
              <p className="flex items-center gap-1 text-xs text-muted"><MapPin size={12} />{c.address || "No address yet"}</p>
              <p className="text-xs text-muted">{c.open_time.slice(0, 5)}–{c.close_time.slice(0, 5)} • {c.open_days.map((d) => DAYS[d - 1]).join(", ")}</p>
            </div>
            <a className="btn-ghost btn-sm" target="_blank" href={`/display/${c.slug}`}><Tv size={13} />/display/{c.slug}</a>
            {owner && <button className="btn-ghost btn-sm" onClick={() => setClinic(c)}><Pencil size={13} />Edit</button>}
            {owner && <button className="btn-ghost btn-sm" onClick={() => setService({ clinicId: c.id, s: null })}><Plus size={13} />Service</button>}
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {c.services.map((s) => (
              <button key={s.id} disabled={!owner} onClick={() => setService({ clinicId: c.id, s })} className="rounded-xl border border-line p-3 text-left !opacity-100 hover:bg-slate-50">
                <p className="text-sm font-bold">{s.prefix} • {s.name}{!s.active && <span className="ml-2 text-xs text-red-600">Paused</span>}</p>
                <p className="text-xs text-muted">{s.room || "No room"} • ~{s.avg_minutes} min • {s.slot_capacity} per {s.slot_minutes}-min slot</p>
              </button>
            ))}
          </div>
        </section>
      ))}
      {clinic && <ClinicForm c={clinic === "new" ? null : clinic} onClose={() => setClinic(null)} onDone={() => { setClinic(null); reload(); }} />}
      {service && <ServiceForm {...service} onClose={() => setService(null)} onDone={() => { setService(null); reload(); }} />}
    </div>
  );
}

function ClinicForm({ c, onClose, onDone }: { c: ClinicInfo | null; onClose: () => void; onDone: () => void }) {
  const [f, set] = useState({
    name: c?.name ?? "", slug: c?.slug ?? "", address: c?.address ?? "", phone: c?.phone ?? "",
    open_time: c?.open_time.slice(0, 5) ?? "08:00", close_time: c?.close_time.slice(0, 5) ?? "17:00",
    open_days: c?.open_days ?? [1, 2, 3, 4, 5], announcement: c?.announcement ?? "Welcome. Please watch this screen for your number.",
  });
  const { busy, run } = useAction();
  const text = (k: "name" | "slug" | "address" | "phone" | "announcement" | "open_time" | "close_time", label: string, type = "text") => (
    <Field label={label}><input className="input" type={type} value={f[k]} required={["name", "slug", "open_time", "close_time"].includes(k)} onChange={(e) => set({ ...f, [k]: e.target.value })} /></Field>
  );
  return (
    <Modal title={c ? "Edit clinic" : "Add clinic"} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(async () => { await api(c ? `/api/staff/clinics/${c.id}` : "/api/staff/clinics", c ? "PATCH" : "POST", f); onDone(); }, "Saved"); }}>
        {text("name", "Clinic name")}{text("slug", "Screen address (letters, numbers, dashes)")}{text("address", "Address")}{text("phone", "Phone")}
        <div className="grid grid-cols-2 gap-3">{text("open_time", "Opens", "time")}{text("close_time", "Closes", "time")}</div>
        <div className="flex flex-wrap gap-1.5">
          {DAYS.map((d, i) => (
            <button type="button" key={d} aria-pressed={f.open_days.includes(i + 1)} className={`${f.open_days.includes(i + 1) ? "btn-primary" : "btn-ghost"} btn-sm`}
              onClick={() => set({ ...f, open_days: f.open_days.includes(i + 1) ? f.open_days.filter((x) => x !== i + 1) : [...f.open_days, i + 1].sort() })}>{d}</button>
          ))}
        </div>
        {text("announcement", "Screen announcement")}
        <button className="btn-primary w-full" disabled={busy}>Save clinic</button>
      </form>
    </Modal>
  );
}

function ServiceForm({ clinicId, s, onClose, onDone }: { clinicId: string; s: Service | null; onClose: () => void; onDone: () => void }) {
  const [f, set] = useState({
    name: s?.name ?? "", prefix: s?.prefix ?? "", room: s?.room ?? "", color: s?.color ?? "blue",
    avg_minutes: s?.avg_minutes ?? 15, slot_minutes: s?.slot_minutes ?? 30, slot_capacity: s?.slot_capacity ?? 1, active: s?.active ?? true,
  });
  const { busy, run } = useAction();
  const num = (k: "avg_minutes" | "slot_minutes" | "slot_capacity", label: string) => (
    <Field label={label}><input className="input" type="number" min={1} value={f[k]} onChange={(e) => set({ ...f, [k]: Number(e.target.value) })} /></Field>
  );
  return (
    <Modal title={s ? "Edit service" : "Add service"} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(async () => { await api(s ? `/api/staff/services/${s.id}` : "/api/staff/services", s ? "PATCH" : "POST", s ? f : { ...f, clinicId }); onDone(); }, "Saved"); }}>
        <Field label="Name"><input className="input" required value={f.name} onChange={(e) => set({ ...f, name: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Ticket letter"><input className="input" required maxLength={2} value={f.prefix} onChange={(e) => set({ ...f, prefix: e.target.value.toUpperCase() })} /></Field>
          <Field label="Room or counter"><input className="input" value={f.room} onChange={(e) => set({ ...f, room: e.target.value })} /></Field>
          <Field label="Colour"><select className="input" value={f.color} onChange={(e) => set({ ...f, color: e.target.value })}>{COLORS.map((c) => <option key={c}>{c}</option>)}</select></Field>
          {num("avg_minutes", "Minutes per patient")}{num("slot_minutes", "Booking slot (min)")}{num("slot_capacity", "Bookings per slot")}
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.active} onChange={(e) => set({ ...f, active: e.target.checked })} />Accepting patients</label>
        <button className="btn-primary w-full" disabled={busy}>Save service</button>
      </form>
    </Modal>
  );
}
