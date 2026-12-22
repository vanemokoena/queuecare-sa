"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AuthCard } from "@/components/auth";
import { api, Field, useAction } from "@/components/ui";

export default function Login() {
  const router = useRouter();
  const [f, set] = useState({ email: "", password: "" });
  const { busy, run } = useAction();
  return (
    <AuthCard title="Sign in">
      <form method="post" className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(async () => {
        const r = await api("/api/auth/login", "POST", f);
        router.push(r.role === "patient" ? "/portal" : "/staff");
      }); }}>
        <Field label="Email"><input className="input" name="email" type="email" autoComplete="email" required value={f.email} onChange={(e) => set({ ...f, email: e.target.value })} /></Field>
        <Field label="Password"><input className="input" name="password" type="password" autoComplete="current-password" required value={f.password} onChange={(e) => set({ ...f, password: e.target.value })} /></Field>
        <button className="btn-primary w-full" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
      </form>
      <p className="mt-4 text-sm text-muted">New here? <Link className="font-semibold text-brand" href="/register">Create a patient account</Link> or <Link className="font-semibold text-brand" href="/register?type=practice">register a practice</Link>.</p>
    </AuthCard>
  );
}
