import { NextResponse } from "next/server";
import { databaseUrl, q } from "@/lib/db";
import { authConfigured } from "@/lib/auth";
import { setupProblem } from "@/lib/api";

export const dynamic = "force-dynamic";

const TABLES = ["organisations", "clinics", "services", "users", "appointments", "queue_counters", "tickets", "sms_messages", "rate_limits"];

// Setup check. Reports yes/no only, never setting values.
export async function GET() {
  const problems: string[] = [];
  if (!databaseUrl()) problems.push("DATABASE_URL is missing");
  else {
    try {
      const rows = await q<{ name: string }>(`select name from unnest($1::text[]) as name where to_regclass(name) is null`, [TABLES]);
      if (rows.length) problems.push(`Missing tables: ${rows.map((r) => r.name).join(", ")} (run queuecare_neon.sql)`);
    } catch (e: any) {
      console.error(e);
      problems.push(setupProblem(e) ?? `Cannot reach the database (${e.code ?? "unknown error"})`);
    }
  }
  if (!authConfigured()) problems.push("AUTH_SECRET is missing or shorter than 32 characters");
  return NextResponse.json({ ok: !problems.length, problems }, { status: problems.length ? 503 : 200, headers: { "Cache-Control": "no-store" } });
}
