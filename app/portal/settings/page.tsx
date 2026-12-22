"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PasswordForm } from "@/components/account";
import { usePatient } from "@/components/portal";
import { api, Field, useAction } from "@/components/ui";

export default function SettingsPage() {
  const { me, reload } = usePatient();
  const router = useRouter();
  const [f, set] = useState({ name: me.name, phone: me.phone, smsOptIn: me.sms_opt_in });
  const { busy, run } = useAction();
  return (
    <div className="space-y-5">
      <h1 className="text-[28px] font-bold">Settings</h1>
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <form className="card space-y-3 p-5" onSubmit={(e) => { e.preventDefault(); run(async () => { await api("/api/patient/profile", "PATCH", f); reload(); }, "Saved"); }}>
          <h2 className="text-sm font-bold">Your details</h2>
          <Field label="Name"><input className="input" required value={f.name} onChange={(e) => set({ ...f, name: e.target.value })} /></Field>
          <Field label="Cellphone"><input className="input" required value={f.phone} onChange={(e) => set({ ...f, phone: e.target.value })} /></Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.smsOptIn} onChange={(e) => set({ ...f, smsOptIn: e.target.checked })} />Send me SMS reminders</label>
          <button className="btn-primary" disabled={busy}>Save</button>
        </form>
        <PasswordForm />
        <section className="card space-y-3 p-5">
          <h2 className="text-sm font-bold">Your information (POPIA)</h2>
          <p className="text-sm text-muted">Download a copy of what we hold about you, or delete your account. Deleting cancels upcoming bookings and removes your name and number.</p>
          <div className="flex flex-wrap gap-2">
            <button className="btn-ghost" onClick={() => run(async () => {
              const data = await api("/api/patient/profile");
              const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
              Object.assign(document.createElement("a"), { href: url, download: "my-data.json" }).click();
              URL.revokeObjectURL(url);
            })}>Download my data</button>
            <button className="btn-danger" onClick={() => confirm("Delete your account permanently?") && run(async () => { await api("/api/patient/profile", "DELETE"); router.replace("/"); })}>Delete account</button>
          </div>
        </section>
      </div>
    </div>
  );
}
