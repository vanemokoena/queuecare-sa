"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AuthCard } from "@/components/auth";
import { api, Field, useAction } from "@/components/ui";

export default function Register() {
  const router = useRouter();
  const [type, setType] = useState<"patient" | "practice">("patient");
  const [f, set] = useState({ name: "", email: "", password: "", phone: "", practice: "", consent: false });
  const { busy, run } = useAction();
  useEffect(() => { if (new URLSearchParams(location.search).get("type") === "practice") setType("practice"); }, []);
  return (
    <AuthCard title="Create an account">
      <div className="mb-4 grid grid-cols-2 gap-2">
        {(["patient", "practice"] as const).map((t) => <button key={t} type="button" aria-pressed={type === t} className={type === t ? "btn-primary" : "btn-ghost"} onClick={() => setType(t)}>{t === "patient" ? "Patient" : "Clinic / practice"}</button>)}
      </div>
      <form method="post" className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(async () => {
        const r = await api("/api/auth/register", "POST", { ...f, type });
        router.push(r.role === "patient" ? "/portal" : "/staff");
      }); }}>
        {type === "practice" && <Field label="Practice name"><input className="input" required value={f.practice} onChange={(e) => set({ ...f, practice: e.target.value })} /></Field>}
        <Field label="Your full name"><input className="input" required value={f.name} onChange={(e) => set({ ...f, name: e.target.value })} /></Field>
        {type === "patient" && <Field label="Cellphone"><input className="input" required inputMode="tel" placeholder="082 123 4567" value={f.phone} onChange={(e) => set({ ...f, phone: e.target.value })} /></Field>}
        <Field label="Email"><input className="input" type="email" required value={f.email} onChange={(e) => set({ ...f, email: e.target.value })} /></Field>
        <Field label="Password (8+ characters)"><input className="input" type="password" minLength={8} required autoComplete="new-password" value={f.password} onChange={(e) => set({ ...f, password: e.target.value })} /></Field>
        <label className="flex gap-2 text-xs text-muted"><input type="checkbox" required checked={f.consent} onChange={(e) => set({ ...f, consent: e.target.checked })} />
          <span>I have read the <Link href="/privacy" target="_blank" className="text-brand underline">privacy notice</Link> and agree to my information being used to manage appointments.</span></label>
        <button className="btn-primary w-full" disabled={busy}>Create account</button>
      </form>
      <p className="mt-4 text-sm text-muted">Already registered? <Link className="font-semibold text-brand" href="/login">Sign in</Link></p>
    </AuthCard>
  );
}
