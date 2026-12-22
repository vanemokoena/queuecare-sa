"use client";
import { useState } from "react";
import { api, Field, useAction } from "./ui";

export function PasswordForm() {
  const [f, set] = useState({ currentPassword: "", newPassword: "" });
  const { busy, run } = useAction();
  return (
    <form className="card space-y-3 p-5" onSubmit={(e) => { e.preventDefault(); run(async () => { await api("/api/patient/profile", "PATCH", f); set({ currentPassword: "", newPassword: "" }); }, "Password changed"); }}>
      <h2 className="text-sm font-bold">Change password</h2>
      <Field label="Current password"><input className="input" type="password" autoComplete="current-password" required value={f.currentPassword} onChange={(e) => set({ ...f, currentPassword: e.target.value })} /></Field>
      <Field label="New password (8+ characters)"><input className="input" type="password" autoComplete="new-password" minLength={8} required value={f.newPassword} onChange={(e) => set({ ...f, newPassword: e.target.value })} /></Field>
      <button className="btn-primary" disabled={busy}>Update password</button>
    </form>
  );
}
