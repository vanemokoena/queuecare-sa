"use client";
import { useState } from "react";
import { useStaff } from "@/components/staff";
import { api, Field, useAction, useLive } from "@/components/ui";
import { PasswordForm } from "@/components/account";

const PLANS = [
  { name: "Starter", price: "R499", staff: 3, appointments: 300 },
  { name: "Practice", price: "R1 299", staff: 10, appointments: 1500 },
  { name: "Network", price: "R2 999", staff: Infinity, appointments: Infinity },
];

export default function SettingsPage() {
  const { user, usage } = useStaff();
  const plan = PLANS.find((p) => usage.staff <= p.staff && usage.appointments <= p.appointments)!;
  return (
    <div className="grid items-start gap-5 p-[21px] max-sm:p-4 xl:grid-cols-2">
      <section className="card p-5">
        <h2 className="text-sm font-bold">Plan and usage • {usage.org}</h2>
        <p className="mt-1 text-sm text-muted">{usage.staff} active staff • {usage.appointments} appointments booked this month</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {PLANS.map((p) => (
            <div key={p.name} className={`rounded-xl border p-3 ${p === plan ? "border-brand bg-blue-50" : "border-line"}`}>
              <p className="text-sm font-bold">{p.name}</p><p className="text-lg font-bold">{p.price}<span className="text-xs font-normal">/month</span></p>
              <p className="text-xs text-muted">{p.staff === Infinity ? "Unlimited staff and appointments" : `${p.staff} staff • ${p.appointments} appointments`}</p>
              {p === plan && <p className="mt-1 text-xs font-bold text-brand">Your usage tier</p>}
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted">Example pricing. No payments are collected by the app.</p>
      </section>
      <PasswordForm />
      {user.role === "owner" && <Team />}
    </div>
  );
}

function Team() {
  const { clinics, user } = useStaff();
  const { data, reload } = useLive<any[]>("/api/staff/users");
  const blank = { name: "", email: "", title: "", password: "", clinicId: clinics[0].id };
  const [f, set] = useState(blank);
  const { busy, run } = useAction();
  const input = (k: "name" | "email" | "title" | "password", label: string, type = "text") => (
    <Field label={label}><input className="input" type={type} required={k !== "title"} minLength={k === "password" ? 8 : undefined} autoComplete="off" value={f[k]} onChange={(e) => set({ ...f, [k]: e.target.value })} /></Field>
  );
  return (
    <section className="card p-5 xl:col-span-2">
      <h2 className="mb-3 text-sm font-bold">Team</h2>
      <ul className="mb-5 divide-y divide-line">
        {data?.map((m) => (
          <li key={m.id} className="flex flex-wrap items-center gap-3 py-2 text-sm">
            <span className="mr-auto"><b>{m.name}</b> <span className="text-muted">{m.email} • {m.title || m.role}{m.clinic && ` • ${m.clinic}`}</span></span>
            {!m.active && <span className="text-xs font-bold text-red-600">Disabled</span>}
            {m.id !== user.id && m.role === "staff" && <button disabled={busy} className="btn-ghost btn-sm" onClick={() => run(async () => { await api(`/api/staff/users/${m.id}`, "PATCH", { active: !m.active }); await reload(); }, "Updated")}>{m.active ? "Disable" : "Enable"}</button>}
          </li>
        ))}
      </ul>
      <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" onSubmit={(e) => { e.preventDefault(); run(async () => { await api("/api/staff/users", "POST", f); set(blank); await reload(); }, "Staff member added"); }}>
        {input("name", "Name")}{input("email", "Email", "email")}{input("title", "Job title")}{input("password", "Temporary password", "password")}
        <Field label="Clinic"><select className="input" value={f.clinicId} onChange={(e) => set({ ...f, clinicId: e.target.value })}>{clinics.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
        <button className="btn-primary self-end" disabled={busy}>Add staff member</button>
      </form>
    </section>
  );
}
